import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import crypto from 'crypto';
import path from 'path';
import { idPhotoKeyFor } from '@/lib/idPhoto';
import { detectImageType } from '@/lib/fileSignatures';
import { storeUpload, usesCloudStorage } from '@/lib/storage';
import { sendVerificationEmail } from '@/lib/email';
import { syncTrustScoreSafe } from '@/lib/trust/sync';

const MAX_ID_PHOTO_BYTES = 5 * 1024 * 1024;

const registerSchema = z.object({
  role: z.enum(['STUDENT', 'EMPLOYEE']),
  fullName: z.string().min(2, 'Full name must be at least 2 characters').max(100),
  username: z.string()
    .min(3, 'Username must be at least 3 characters')
    .max(20, 'Username must be 20 characters or less')
    .regex(/^[a-zA-Z0-9][a-zA-Z0-9._]*$/, 'Use letters, numbers, dots or underscores only'),
  email: z.string().email('Invalid email address'),
  schoolIdNumber: z.string().min(5, 'School ID number is required'),
  courseOrDept: z.string().min(2, 'Course/Department is required'),
  phone: z.string().regex(/^(\+63|0)9\d{9}$/, 'Invalid PH phone number format'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  confirmPassword: z.string(),
  agreedToTerms: z.boolean().refine((v) => v === true, { message: 'You must agree to the Terms of Service' }),
  agreedToPrivacy: z.boolean().refine((v) => v === true, { message: 'You must agree to the Privacy Notice' }),
  agreedToAcademicIntegrity: z.boolean().refine((v) => v === true, { message: 'You must agree to the Academic Integrity Policy' }),
  agreedToSafeMeetup: z.boolean().refine((v) => v === true, { message: 'You must agree to the Safe Meetup Policy' }),
}).refine((data) => data.password === data.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
});

function generateVerificationToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

function generateFileName(originalName: string): string {
  const ext = path.extname(originalName).toLowerCase();
  const timestamp = Date.now();
  const random = crypto.randomBytes(8).toString('hex');
  return `id-photo-${timestamp}-${random}${ext}`;
}

export async function POST(request: NextRequest) {
  try {
    // Parse multipart form data with the Web FormData API
    const formData = await request.formData();

    const getField = (name: string) => {
      const value = formData.get(name);
      return typeof value === 'string' ? value : undefined;
    };

    const body = {
      role: getField('role'),
      fullName: getField('fullName'),
      username: getField('username')?.toLowerCase(),
      email: getField('email'),
      schoolIdNumber: getField('schoolIdNumber'),
      courseOrDept: getField('courseOrDept'),
      phone: getField('phone'),
      password: getField('password'),
      confirmPassword: getField('confirmPassword'),
      agreedToTerms: getField('agreedToTerms') === 'true',
      agreedToPrivacy: getField('agreedToPrivacy') === 'true',
      agreedToAcademicIntegrity: getField('agreedToAcademicIntegrity') === 'true',
      agreedToSafeMeetup: getField('agreedToSafeMeetup') === 'true',
    };

    const parsed = registerSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0].message },
        { status: 400 }
      );
    }

    const { username } = parsed.data;
    const existingUsername = await prisma.user.findUnique({ where: { username } });
    if (existingUsername) {
      return NextResponse.json({ error: 'That username is already taken' }, { status: 400 });
    }

    // Check ID photo
    const idPhotoEntry = formData.get('idPhoto');
    const idPhoto =
      idPhotoEntry instanceof File && idPhotoEntry.size > 0 ? idPhotoEntry : null;

    if (!idPhoto) {
      return NextResponse.json(
        { error: 'School ID photo is required' },
        { status: 400 }
      );
    }

    if (idPhoto.size > MAX_ID_PHOTO_BYTES) {
      return NextResponse.json(
        { error: 'School ID photo must be 5MB or smaller' },
        { status: 400 }
      );
    }

    if (!idPhoto.type.startsWith('image/')) {
      return NextResponse.json(
        { error: 'School ID photo must be an image file' },
        { status: 400 }
      );
    }

    const { role, fullName, email, schoolIdNumber, courseOrDept, phone, password, ...consents } = parsed.data;

    // Check email domain if restricted
    const allowedDomains = (process.env.ALLOWED_EMAIL_DOMAINS || '')
      .split(',')
      .map((d) => d.trim().toLowerCase())
      .filter(Boolean);
    const emailDomain = email.split('@')[1]?.toLowerCase();
    if (allowedDomains.length > 0 && emailDomain && !allowedDomains.includes(emailDomain)) {
      return NextResponse.json(
        { error: 'Registration is restricted to approved email domains' },
        { status: 403 }
      );
    }

    // Check if email already exists
    const existingEmail = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });
    if (existingEmail) {
      return NextResponse.json(
        { error: 'An account with this email already exists' },
        { status: 409 }
      );
    }

    // Check if school ID already exists
    const existingId = await prisma.user.findUnique({
      where: { schoolIdNumber },
    });
    if (existingId) {
      return NextResponse.json(
        { error: 'This school ID number is already registered' },
        { status: 409 }
      );
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 12);

    // Generate email verification token
    const verificationToken = generateVerificationToken();
    const verificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

    // Save ID photo to private storage (never under public/)
    // In production, this would upload to S3/R2
    const fileBuffer = Buffer.from(await idPhoto.arrayBuffer());

    // Reject anything whose bytes are not a real image, regardless of the
    // MIME type the browser claimed.
    const detectedType = detectImageType(fileBuffer);
    if (!detectedType) {
      return NextResponse.json(
        { error: 'School ID photo must be a JPEG, PNG, or WebP image' },
        { status: 400 }
      );
    }

    const fileName = generateFileName(idPhoto.name || 'id-photo.jpg');
    // Private storage: served only through /api/id-photo/[userId].
    const stored = await storeUpload('id-photos', fileName, fileBuffer, detectedType, 'private');
    const idPhotoKey = usesCloudStorage() ? stored : idPhotoKeyFor(fileName);

    // Create user with PENDING status (awaiting admin approval)
    const user = await prisma.user.create({
      data: {
        role,
        email: email.toLowerCase(),
        username,
        passwordHash,
        fullName,
        schoolIdNumber,
        courseOrDept,
        phone,
        status: 'PENDING',
        idPhotoKey,
        emailVerificationToken: verificationToken,
        emailVerificationExpires: verificationExpires,
      },
    });

    // Send the real verification link. Do not log the token — email is the
    // only channel that should carry it.
    const emailSent = await sendVerificationEmail(
      email.toLowerCase(),
      fullName,
      verificationToken
    ).catch((error) => {
      console.error('[register] verification email failed:', error);
      return false;
    });

    if (!emailSent) {
      console.warn(`[register] verification email was not delivered to ${email}`);
    }

    // Compute initial trust score from real signals (stored score defaults to 0).
    await syncTrustScoreSafe(user.id, { broadcast: false });

    // Create audit log
    await prisma.auditLog.create({
      data: {
        actorId: user.id,
        action: 'USER_REGISTERED',
        entityType: 'User',
        entityId: user.id,
        metaJson: { role, email: email.toLowerCase(), schoolIdNumber },
      },
    });

    return NextResponse.json({
      message: 'Registration successful! Your account is pending admin approval. You will be notified once verified.',
      userId: user.id,
    });
  } catch (error) {
    console.error('Registration error:', error);
    return NextResponse.json(
      { error: 'An error occurred during registration. Please try again.' },
      { status: 500 }
    );
  }
}