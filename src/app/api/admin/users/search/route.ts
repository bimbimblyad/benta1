import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

const ROLE_LABELS: Record<string, string> = {
  STUDENT: 'Student',
  EMPLOYEE: 'Employee',
  ADMIN: 'Admin',
  MODERATOR: 'Moderator',
};

/** Live user search for the admin export page. Always reads the current DB. */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).role !== 'ADMIN') {
      return NextResponse.json({ error: 'Admin only' }, { status: 403 });
    }

    const q = (request.nextUrl.searchParams.get('q') || '').trim().slice(0, 120);
    const where = q
      ? {
          OR: [
            { fullName: { contains: q, mode: 'insensitive' as const } },
            { email: { contains: q, mode: 'insensitive' as const } },
            { schoolIdNumber: { contains: q, mode: 'insensitive' as const } },
            { courseOrDept: { contains: q, mode: 'insensitive' as const } },
            { username: { contains: q, mode: 'insensitive' as const } },
          ],
        }
      : {};

    const users = await prisma.user.findMany({
      where,
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        status: true,
        courseOrDept: true,
      },
      orderBy: q ? { fullName: 'asc' } : { createdAt: 'desc' },
      take: q ? 20 : 8,
    });

    return NextResponse.json(
      {
        users: users.map((user) => ({
          id: user.id,
          label: `${user.fullName} — ${user.courseOrDept} (${ROLE_LABELS[user.role] ?? user.role})`,
          email: user.email,
          role: user.role,
          status: user.status,
          courseOrDept: user.courseOrDept,
        })),
        hasQuery: Boolean(q),
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    console.error('Admin user search error:', error);
    return NextResponse.json({ error: 'Failed to search users' }, { status: 500 });
  }
}
