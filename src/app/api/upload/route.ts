import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import crypto from 'crypto';
import sharp from 'sharp';
import { detectImageType, detectVideoType } from '@/lib/fileSignatures';
import { storeUpload, deleteStoredFile } from '@/lib/storage';

export const dynamic = 'force-dynamic';

const MAX_FILE_SIZE = 25 * 1024 * 1024; // 25MB
const MAX_IMAGE_DIMENSION = 1920;
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const ALLOWED_VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];

function processImage(buffer: Buffer): Promise<Buffer> {
  return sharp(buffer)
    .resize(MAX_IMAGE_DIMENSION, MAX_IMAGE_DIMENSION, { fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 85, mozjpeg: true })
    .toBuffer();
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).status !== 'VERIFIED') {
      return NextResponse.json({ error: 'Must be verified to upload' }, { status: 403 });
    }

    // Parse with the Web FormData API — formidable cannot consume a Next.js
    // Request/ReadableStream directly, which caused every upload to fail.
    const formData = await request.formData();

    const type = String(formData.get('type') || '') as 'IMAGE' | 'VIDEO';
    const listingId = String(formData.get('listingId') || '');
    const order = parseInt(String(formData.get('order') ?? '0'), 10) || 0;
    const fileEntry = formData.get('file');
    const file = fileEntry instanceof File ? fileEntry : null;

    if (!type || !listingId) {
      return NextResponse.json({ error: 'Missing type or listingId' }, { status: 400 });
    }

    if (type !== 'IMAGE' && type !== 'VIDEO') {
      return NextResponse.json({ error: 'Invalid upload type' }, { status: 400 });
    }

    // Verify listing ownership
    const listing = await prisma.listing.findUnique({ where: { id: listingId } });
    if (!listing) {
      return NextResponse.json({ error: 'Listing not found' }, { status: 404 });
    }
    if (listing.sellerId !== (session.user as any).id && (session.user as any).role !== 'ADMIN') {
      return NextResponse.json({ error: 'Not authorized' }, { status: 403 });
    }

    // Check media count limits (max 6 images, 1 video, 7 total)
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

    if (!file || file.size === 0) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json({ error: 'File exceeds the 25MB limit' }, { status: 400 });
    }

    // Validate the declared MIME type first, then verify the real bytes.
    const mimetype = file.type || '';
    const isImageMime = ALLOWED_IMAGE_TYPES.includes(mimetype);
    const isVideoMime = ALLOWED_VIDEO_TYPES.includes(mimetype);

    if (type === 'IMAGE' && !isImageMime) {
      return NextResponse.json({ error: 'Images must be JPEG, PNG, or WebP' }, { status: 400 });
    }
    if (type === 'VIDEO' && !isVideoMime) {
      return NextResponse.json({ error: 'Videos must be MP4, WebM, or MOV' }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const detectedImage = detectImageType(buffer);
    const detectedVideo = detectVideoType(buffer);

    if (type === 'IMAGE' && !detectedImage) {
      return NextResponse.json(
        { error: 'File content is not a valid JPEG, PNG, or WebP image' },
        { status: 400 }
      );
    }
    if (type === 'VIDEO' && !detectedVideo) {
      return NextResponse.json(
        { error: 'File content is not a valid MP4, WebM, or MOV video' },
        { status: 400 }
      );
    }

    // Derive the extension from the real file type, never from the client filename.
    const extension = type === 'IMAGE'
      ? 'jpg'
      : detectedVideo === 'video/quicktime'
        ? 'mov'
        : detectedVideo === 'video/webm'
          ? 'webm'
          : 'mp4';
    const fileName = `${type === 'IMAGE' ? 'img' : 'vid'}-${Date.now()}-${crypto.randomBytes(8).toString('hex')}.${extension}`;

    let stored: Buffer = buffer;
    let contentType = 'application/octet-stream';
    if (type === 'IMAGE') {
      stored = await processImage(buffer);
      contentType = 'image/jpeg';
    } else {
      contentType = detectedVideo || 'video/mp4';
    }

    const publicUrl = await storeUpload('listings', fileName, stored, contentType);

    const media = await prisma.listingMedia.create({
      data: {
        listingId,
        kind: type,
        url: publicUrl,
        order,
      },
    });

    await prisma.auditLog.create({
      data: {
        actorId: (session.user as any).id,
        action: 'MEDIA_UPLOADED',
        entityType: 'ListingMedia',
        entityId: media.id,
        metaJson: { listingId, type, fileName },
      },
    });

    return NextResponse.json({ media }, { status: 201 });
  } catch (error) {
    console.error('Upload error:', error);
    return NextResponse.json({ error: 'Upload failed' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const mediaId = searchParams.get('id');

    if (!mediaId) {
      return NextResponse.json({ error: 'Media ID required' }, { status: 400 });
    }

    const media = await prisma.listingMedia.findUnique({
      where: { id: mediaId },
      include: { listing: true },
    });

    if (!media) {
      return NextResponse.json({ error: 'Media not found' }, { status: 404 });
    }

    // Check ownership
    if (media.listing.sellerId !== (session.user as any).id && (session.user as any).role !== 'ADMIN') {
      return NextResponse.json({ error: 'Not authorized' }, { status: 403 });
    }

    // Delete the stored file (local disk or Vercel Blob)
    await deleteStoredFile(media.url);

    await prisma.listingMedia.delete({ where: { id: mediaId } });

    // Audit log
    await prisma.auditLog.create({
      data: {
        actorId: (session.user as any).id,
        action: 'MEDIA_DELETED',
        entityType: 'ListingMedia',
        entityId: mediaId,
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Media DELETE error:', error);
    return NextResponse.json({ error: 'Failed to delete media' }, { status: 500 });
  }
}