import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const token = searchParams.get('token');
  const email = searchParams.get('email');

  if (!token || !email) {
    return NextResponse.json(
      { error: 'Invalid verification link' },
      { status: 400 }
    );
  }

  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase() },
  });

  if (!user) {
    return NextResponse.json(
      { error: 'User not found' },
      { status: 404 }
    );
  }

  if (user.emailVerificationToken !== token) {
    return NextResponse.json(
      { error: 'Invalid or expired verification token' },
      { status: 400 }
    );
  }

  if (user.emailVerificationExpires && user.emailVerificationExpires < new Date()) {
    return NextResponse.json(
      { error: 'Verification link has expired. Please register again.' },
      { status: 400 }
    );
  }

  // Mark email as verified
  await prisma.user.update({
    where: { id: user.id },
    data: {
      emailVerified: new Date(),
      emailVerificationToken: null,
      emailVerificationExpires: null,
    },
  });

  // Create audit log
  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: 'EMAIL_VERIFIED',
      entityType: 'User',
      entityId: user.id,
    },
  });

  // The /verify-email page calls this endpoint with fetch() and expects JSON.
  return NextResponse.json({
    success: true,
    message: 'Email verified successfully! You can now sign in.',
  });
}