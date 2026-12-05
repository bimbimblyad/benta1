import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { readStoredFile } from '@/lib/storage';
import { detectImageType } from '@/lib/fileSignatures';

export const dynamic = 'force-dynamic';

/**
 * Streams a school ID photo. Access is limited to the owner and to
 * admins/moderators — the files live outside `public/` on purpose.
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: { userId: string } }
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const role = (session.user as any).role;
  const isSelf = session.user.id === params.userId;
  if (!isSelf && role !== 'ADMIN' && role !== 'MODERATOR') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const user = await prisma.user.findUnique({
    where: { id: params.userId },
    select: { idPhotoKey: true },
  });

  if (!user?.idPhotoKey) {
    return NextResponse.json({ error: 'No ID photo on file' }, { status: 404 });
  }

  try {
    const buffer = await readStoredFile(user.idPhotoKey);
    if (!buffer) {
      return NextResponse.json({ error: 'ID photo file missing' }, { status: 404 });
    }
    const contentType = detectImageType(buffer) ?? 'application/octet-stream';

    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        'Content-Type': contentType,
        'Content-Length': String(buffer.length),
        // Personal data: never cache in shared/proxy caches.
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
        'Content-Disposition': 'inline',
      },
    });
  } catch {
    return NextResponse.json({ error: 'ID photo file missing' }, { status: 404 });
  }
}
