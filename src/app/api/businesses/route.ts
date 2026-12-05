import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';
import crypto from 'crypto';
import sharp from 'sharp';
import { detectImageType } from '@/lib/fileSignatures';
import { storeUpload } from '@/lib/storage';

const businessSchema = z.object({
  name: z.string().min(2).max(80),
  slug: z.string().min(2).max(50).regex(/^[a-z0-9-]+$/),
  description: z.string().max(2000).optional(),
  categories: z.array(z.string()).optional(),
  socials: z.object({
    facebook: z.string().url().optional().or(z.literal('')),
    instagram: z.string().url().optional().or(z.literal('')),
    twitter: z.string().url().optional().or(z.literal('')),
    tiktok: z.string().url().optional().or(z.literal('')),
  }).optional(),
});

function generateFileName(prefix: string): string {
  const timestamp = Date.now();
  const random = crypto.randomBytes(8).toString('hex');
  return `${prefix}-${timestamp}-${random}.jpg`;
}

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    const userId = session?.user ? (session.user as any).id : null;

    const { searchParams } = new URL(request.url);
    const myBusinesses = searchParams.get('my') === 'true';
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');

    const where: any = {};
    if (myBusinesses && userId) {
      where.ownerId = userId;
    }

    const [businesses, total] = await Promise.all([
      prisma.business.findMany({
        where,
        include: {
          owner: { select: { id: true, fullName: true, courseOrDept: true, trustScore: true } },
          _count: { select: { listings: true, supporters: true, events: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.business.count({ where }),
    ]);

    return NextResponse.json({
      businesses,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error('Businesses GET error:', error);
    return NextResponse.json({ error: 'Failed to fetch businesses' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).status !== 'VERIFIED') {
      return NextResponse.json({ error: 'Must be verified to create a business' }, { status: 403 });
    }

    const formData = await request.formData();

    const field = (name: string) => {
      const value = formData.get(name);
      return typeof value === 'string' ? value : null;
    };

    const rawCategories = field('categories');
    const rawSocials = field('socials');

    const body = {
      name: field('name'),
      slug: field('slug'),
      description: field('description') ?? undefined,
      categories: rawCategories ? JSON.parse(rawCategories) : [],
      socials: rawSocials ? JSON.parse(rawSocials) : {},
    };

    const parsed = businessSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const { name, slug, description, categories, socials } = parsed.data;
    const userId = (session.user as any).id;

    // Check slug uniqueness
    const existingSlug = await prisma.business.findUnique({ where: { slug } });
    if (existingSlug) {
      return NextResponse.json({ error: 'This slug is already taken' }, { status: 409 });
    }

    // Check if user already has a business with this name
    const existingName = await prisma.business.findFirst({ where: { ownerId: userId, name } });
    if (existingName) {
      return NextResponse.json({ error: 'You already have a business with this name' }, { status: 409 });
    }

    // Upload logo (required)
    const logoEntry = formData.get('logo');
    const logo = logoEntry instanceof File && logoEntry.size > 0 ? logoEntry : null;

    if (!logo) {
      return NextResponse.json({ error: 'Business logo is required' }, { status: 400 });
    }

    // Upload banner (optional)
    const bannerEntry = formData.get('banner');
    const banner = bannerEntry instanceof File && bannerEntry.size > 0 ? bannerEntry : null;

    // Process logo
    if (logo.size > 5 * 1024 * 1024) {
      return NextResponse.json({ error: 'Logo must be 5MB or less' }, { status: 400 });
    }
    const logoBuffer = Buffer.from(await logo.arrayBuffer());
    if (!detectImageType(logoBuffer)) {
      return NextResponse.json(
        { error: 'Logo must be a valid JPEG, PNG, or WebP image' },
        { status: 400 }
      );
    }
    const logoFileName = generateFileName('business-logo');

    const resizedLogo = await sharp(logoBuffer)
      .resize(400, 400, { fit: 'cover', position: 'center' })
      .jpeg({ quality: 90 })
      .toBuffer();

    const logoKey = await storeUpload('businesses', logoFileName, resizedLogo, 'image/jpeg');

    // Process banner if provided
    let bannerKey: string | null = null;
    if (banner) {
      if (banner.size > 5 * 1024 * 1024) {
        return NextResponse.json({ error: 'Banner must be 5MB or less' }, { status: 400 });
      }
      const bannerBuffer = Buffer.from(await banner.arrayBuffer());
      if (!detectImageType(bannerBuffer)) {
        return NextResponse.json(
          { error: 'Banner must be a valid JPEG, PNG, or WebP image' },
          { status: 400 }
        );
      }
      const bannerFileName = generateFileName('business-banner');

      const resizedBanner = await sharp(bannerBuffer)
        .resize(1200, 400, { fit: 'cover', position: 'center' })
        .jpeg({ quality: 85 })
        .toBuffer();

      bannerKey = await storeUpload('businesses', bannerFileName, resizedBanner, 'image/jpeg');
    }

    // Create business
    const business = await prisma.business.create({
      data: {
        ownerId: userId,
        name,
        slug,
        description,
        logo: logoKey,
        banner: bannerKey,
        categories: (categories?.length ?? 0) > 0 ? categories : undefined,
        socials: socials && Object.keys(socials).some(k => socials[k as keyof typeof socials]) ? socials : undefined,
      },
      include: {
        owner: { select: { id: true, fullName: true, courseOrDept: true, trustScore: true } },
        _count: { select: { listings: true, supporters: true, events: true } },
      },
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        actorId: userId,
        action: 'BUSINESS_CREATED',
        entityType: 'Business',
        entityId: business.id,
        metaJson: { name, slug, categories },
      },
    });

    return NextResponse.json({ business }, { status: 201 });
  } catch (error) {
    console.error('Business POST error:', error);
    return NextResponse.json({ error: 'Failed to create business' }, { status: 500 });
  }
}