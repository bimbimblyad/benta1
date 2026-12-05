import fs from 'fs/promises';
import path from 'path';
import { put, get, del } from '@vercel/blob';

export type UploadFolder =
  | 'profiles'
  | 'messages'
  | 'listings'
  | 'materials'
  | 'events'
  | 'reviews'
  | 'promotions'
  | 'businesses'
  | 'id-photos';

/**
 * Vercel serverless functions have a read-only filesystem (except /tmp), so
 * uploads must go to Vercel Blob there. Local development keeps using disk.
 */
export function usesCloudStorage(): boolean {
  return (
    process.env.STORAGE_DRIVER === 'blob' ||
    Boolean(process.env.BLOB_READ_WRITE_TOKEN) ||
    Boolean(process.env.VERCEL)
  );
}

function blobToken(): string {
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token) {
    throw new Error('BLOB_READ_WRITE_TOKEN is not configured. Enable Vercel Blob and add the token.');
  }
  return token;
}

/** Store an upload and return the URL/key to persist in the database. */
export async function storeUpload(
  folder: UploadFolder,
  fileName: string,
  data: Buffer | Uint8Array,
  contentType: string,
  access: 'public' | 'private' = 'public'
): Promise<string> {
  const bytes = Buffer.isBuffer(data) ? Buffer.from(data) : Buffer.from(data);

  if (usesCloudStorage()) {
    const { url } = await put(`${folder}/${fileName}`, bytes, {
      access,
      contentType,
      token: blobToken(),
      addRandomSuffix: false,
    });
    return url;
  }

  const root = access === 'private'
    ? path.join(process.cwd(), 'private', 'uploads')
    : path.join(process.cwd(), 'public', 'uploads');
  const dir = path.join(root, folder);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, fileName), bytes);
  return access === 'private'
    ? `uploads/${folder}/${fileName}`
    : `/uploads/${folder}/${fileName}`;
}

/** Delete a stored file by the URL/key returned from `storeUpload`. */
export async function deleteStoredFile(keyOrUrl: string): Promise<void> {
  if (usesCloudStorage()) {
    try {
      await del(keyOrUrl, { token: blobToken() });
    } catch {
      /* already gone */
    }
    return;
  }
  const clean = keyOrUrl.replace(/^\//, '');
  const absolute = clean.startsWith('uploads/')
    ? path.join(process.cwd(), 'private', clean)
    : path.join(process.cwd(), 'public', clean);
  await fs.unlink(absolute).catch(() => {});
}

/** Read a stored file by the URL/key returned from `storeUpload`. */
export async function readStoredFile(keyOrUrl: string): Promise<Buffer | null> {
  if (usesCloudStorage()) {
    // Public blob URLs can be fetched directly.
    if (keyOrUrl.startsWith('http')) {
      try {
        const res = await fetch(keyOrUrl);
        if (res.ok) return Buffer.from(await res.arrayBuffer());
      } catch {
        /* fall through to private read */
      }
    }
    try {
      const result = await get(keyOrUrl, { token: blobToken(), access: 'private' });
      if (!result || result.statusCode !== 200 || !result.stream) return null;
      return Buffer.from(await new Response(result.stream).arrayBuffer());
    } catch {
      return null;
    }
  }

  const clean = keyOrUrl.replace(/^\//, '');
  const absolute = clean.startsWith('uploads/')
    ? path.join(process.cwd(), 'private', clean)
    : path.join(process.cwd(), 'public', clean);
  try {
    return await fs.readFile(absolute);
  } catch {
    return null;
  }
}
