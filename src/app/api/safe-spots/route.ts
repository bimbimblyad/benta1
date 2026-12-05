import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(request: NextRequest) {
  try {
    const spots = await prisma.safeSpot.findMany({
      where: { active: true },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, note: true, lat: true, lng: true, hours: true, photoUrl: true },
    });

    return NextResponse.json({ spots });
  } catch (error) {
    console.error('Safe spots GET error:', error);
    return NextResponse.json({ error: 'Failed to fetch safe spots' }, { status: 500 });
  }
}