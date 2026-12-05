import crypto from 'crypto';
import sharp from 'sharp';
import { detectImageType, detectVideoType } from '@/lib/fileSignatures';
import { storeUpload } from '@/lib/storage';

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5MB
export const MAX_VIDEO_BYTES = 25 * 1024 * 1024; // 25MB
const MAX_IMAGE_DIMENSION = 1600;

export type ChatMediaType = 'IMAGE' | 'VIDEO';

/** Validate and store a chat image/video, returning the public URL to use as the message body. */
export async function storeChatMedia(
  file: File,
  type: ChatMediaType
): Promise<{ url: string; type: ChatMediaType }> {
  const isVideo = type === 'VIDEO';

  if (isVideo) {
    if (!['video/mp4', 'video/webm'].includes(file.type)) {
      throw new Error('Videos must be MP4 or WebM');
    }
    if (file.size > MAX_VIDEO_BYTES) {
      throw new Error('Video must be less than 25MB');
    }
  } else {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      throw new Error('Images must be JPEG, PNG, or WebP');
    }
    if (file.size > MAX_IMAGE_BYTES) {
      throw new Error('Image must be less than 5MB');
    }
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (isVideo && !detectVideoType(buffer)) {
    throw new Error('File content is not a valid MP4 or WebM video');
  }
  if (!isVideo && !detectImageType(buffer)) {
    throw new Error('File content is not a valid JPEG, PNG, or WebP image');
  }

  const baseName = `msg-${Date.now()}-${crypto.randomBytes(8).toString('hex')}`;
  let fileName: string;
  let stored: Buffer = buffer;
  let contentType: string;

  if (isVideo) {
    fileName = `${baseName}${file.type === 'video/webm' ? '.webm' : '.mp4'}`;
    contentType = file.type;
  } else {
    fileName = `${baseName}.jpg`;
    contentType = 'image/jpeg';
    stored = await sharp(buffer)
      .resize(MAX_IMAGE_DIMENSION, MAX_IMAGE_DIMENSION, { fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 85, mozjpeg: true })
      .toBuffer();
  }

  const url = await storeUpload('messages', fileName, stored, contentType);
  return { url, type };
}
