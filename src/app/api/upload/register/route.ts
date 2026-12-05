import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

export const dynamic = 'force-dynamic';

const schema = z.object({
  listingId: z.string().min(1),
  type: z.enum(['IMAGE', 'VIDEO']),
  url: z.string().url(),
  order: z.number().int().min(0).max(20).optional(),
  contentType: z.string().optional(),
  size: z.number().int().positive().max(25 * 1024 * 1024).optional(),
});

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).status !== 'VERIFIED') {
      return NextResponse.json({ error: 'Must be verified to upload' }, { status: 403 });
    }

    const body = await request.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const { listingId, type, url, order = 0, contentType } = parsed.data;

    const listing = await prisma.listing.findUnique({ where: { id: listingId } });
    if (!listing) {
      return NextResponse.json({ error: 'Listing not found' }, { status: 404 });
    }
    if (listing.sellerId !== (session.user as any).id && (session.user as any).role !== 'ADMIN') {
      return NextResponse.json({ error: 'Not authorized' }, { status: 403 });
    }

    // Basic safety: only allow blob URLs or local uploads URLs.
    const isBlob = url.includes('.blob.vercel-storage.com/') || url.startsWith('/uploads/');
    if (!isBlob) {
      return NextResponse.json({ error: 'Invalid upload URL' }, { status: 400 });
    }

    if (type === 'IMAGE' && contentType && !['image/jpeg', 'image/png', 'image/webp'].includes(contentType)) {
      return NextResponse.json({ error: 'Invalid image type' }, { status: 400 });
    }
    if (type === 'VIDEO' && contentType && !['video/mp4', 'video/webm', 'video/quicktime'].includes(contentType)) {
      return NextResponse.json({ error: 'Invalid video type' }, { status: 400 });
    }

    const [existingMedia, videoCount] = await Promise.all([
      prisma.listingMedia.count({ where: { listingId } }),
      prisma.listingMedia.count({ where: { listingId, kind: 'VIDEO' } }),
    ]);
    if (existingMedia >= 7) {
      return NextResponse.json({ error: 'Maximum 7 media items (6 images + 1 video)' }, { status: 400 });
    }
    if (type === 'VIDEO' && videoCount >= 1) {
      return NextResponse.json({ error: 'Maximum 1 video per listing' }, { status: 400 });
    }

    const media = await prisma.listingMedia.create({
      data: {
        listingId,
        kind: type,
        url,
        order,
      },
    });

    await prisma.auditLog.create({
      data: {
        actorId: (session.user as any).id,
        action: 'MEDIA_UPLOADED',
        entityType: 'ListingMedia',
        entityId: media.id,
        metaJson: { listingId, type, url },
      },
    });

    return NextResponse.json({ media }, { status: 201 });
  } catch (error) {
    console.error('Upload register error:', error);
    return NextResponse.json({ error: 'Failed to register upload' }, { status: 500 });
  }
}
