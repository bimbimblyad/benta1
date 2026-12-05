import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import crypto from 'crypto';
import sharp from 'sharp';
import { detectImageType } from '@/lib/fileSignatures';
import { broadcastToAll } from '@/lib/realtime';
import { storeUpload } from '@/lib/storage';

export const dynamic = 'force-dynamic';

async function saveImage(
  file: File,
  userId: string,
  kind: 'avatar' | 'cover'
): Promise<string> {
  const maxBytes = kind === 'cover' ? 8 * 1024 * 1024 : 5 * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error(kind === 'cover' ? 'Cover photo must be 8MB or less' : 'Profile picture must be 5MB or less');
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const detected = detectImageType(buffer);
  if (!detected) {
    throw new Error('Image must be a valid JPEG, PNG, or WebP file');
  }

  const fileName = `${kind}-${userId}-${Date.now()}-${crypto.randomBytes(6).toString('hex')}.jpg`;

  let pipeline = sharp(buffer).rotate();
  if (kind === 'avatar') {
    pipeline = pipeline.resize(512, 512, { fit: 'cover', position: 'centre' });
  } else {
    pipeline = pipeline.resize(1500, 500, { fit: 'cover', position: 'centre' });
  }
  const out = await pipeline.jpeg({ quality: 88 }).toBuffer();

  return storeUpload('profiles', fileName, out, 'image/jpeg');
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const userId = (session.user as any).id;

    const formData = await request.formData();
    const avatarEntry = formData.get('avatar');
    const coverEntry = formData.get('cover');

    const avatar = avatarEntry instanceof File && avatarEntry.size > 0 ? avatarEntry : null;
    const cover = coverEntry instanceof File && coverEntry.size > 0 ? coverEntry : null;

    if (!avatar && !cover) {
      return NextResponse.json({ error: 'No image file provided' }, { status: 400 });
    }

    const data: { avatarUrl?: string; coverUrl?: string } = {};
    try {
      if (avatar) data.avatarUrl = await saveImage(avatar, userId, 'avatar');
      if (cover) data.coverUrl = await saveImage(cover, userId, 'cover');
    } catch (e: any) {
      return NextResponse.json({ error: e.message || 'Failed to process image' }, { status: 400 });
    }

    const user = await prisma.user.update({
      where: { id: userId },
      data,
      select: { id: true, avatarUrl: true, coverUrl: true },
    });

    await prisma.auditLog.create({
      data: {
        actorId: userId,
        action: 'PROFILE_IMAGES_UPDATED',
        entityType: 'User',
        entityId: userId,
        metaJson: { fields: Object.keys(data) },
      },
    });

    broadcastToAll({
      type: 'profile_updated',
      data: { userId, avatarUrl: user.avatarUrl, coverUrl: user.coverUrl },
    });

    return NextResponse.json({ user });
  } catch (error) {
    console.error('Profile image upload error:', error);
    return NextResponse.json({ error: 'Failed to upload image' }, { status: 500 });
  }
}
