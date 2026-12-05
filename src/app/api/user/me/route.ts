import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

/** Lightweight profile endpoint used by client-side polling for avatar sync. */
export async function GET(_request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const id = (session.user as any).id;
    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        fullName: true,
        avatarUrl: true,
        courseOrDept: true,
        trustScore: true,
        updatedAt: true,
      },
    });
    if (!user) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json({
      ...user,
      updatedAt: user.updatedAt.toISOString(),
    });
  } catch (error) {
    console.error('User me error:', error);
    return NextResponse.json({ error: 'Failed to load profile' }, { status: 500 });
  }
}
