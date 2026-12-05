import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

/** Current account status from the database (the JWT can be stale). */
export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ status: null }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { id: (session.user as any).id },
    select: { status: true, restrictedUntil: true },
  });

  if (!user) {
    return NextResponse.json({ status: null }, { status: 404 });
  }

  return NextResponse.json({
    status: user.status,
    restrictedUntil: user.restrictedUntil?.toISOString() ?? null,
  });
}
