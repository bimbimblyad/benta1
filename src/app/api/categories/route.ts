import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

// Depends on the session/request, so never let Next evaluate this route at
// build time (doing so logs "Dynamic server usage" and can cache a stale body).
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type');

    const where = type ? { type } : {};

    const categories = await prisma.category.findMany({
      where,
      orderBy: { name: 'asc' },
      select: { id: true, name: true, slug: true, type: true },
    });

    return NextResponse.json({ categories });
  } catch (error) {
    console.error('Categories GET error:', error);
    return NextResponse.json({ error: 'Failed to fetch categories' }, { status: 500 });
  }
}