import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

/** Toggle a like on a published event. Any signed-in user can like it. */
export async function POST(
  _request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await auth();
    const userId = (session?.user as any)?.id;
    if (!userId) {
      return NextResponse.json({ error: 'Sign in to like this event' }, { status: 401 });
    }

    const event = await prisma.event.findUnique({
      where: { id: params.id },
      select: { id: true, status: true },
    });
    if (!event || event.status !== 'APPROVED') {
      return NextResponse.json({ error: 'Event not found' }, { status: 404 });
    }

    const existing = await prisma.eventRsvp.findUnique({
      where: { eventId_userId: { eventId: event.id, userId } },
      select: { id: true },
    });

    if (existing) {
      await prisma.eventRsvp.delete({ where: { id: existing.id } });
    } else {
      await prisma.eventRsvp.create({ data: { eventId: event.id, userId } });
    }

    const count = await prisma.eventRsvp.count({ where: { eventId: event.id } });
    return NextResponse.json(
      { liked: !existing, count },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    console.error('Event like error:', error);
    return NextResponse.json({ error: 'Could not update like' }, { status: 500 });
  }
}
