import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

export const dynamic = 'force-dynamic';

const updateEventSchema = z.object({
  title: z.string().min(3).max(100),
  description: z.string().min(10).max(5000),
  type: z.enum(['PRODUCT_LAUNCH', 'CAMPUS_PROMO']),
  startsAt: z.string().min(1, 'Start date/time is required'),
  endsAt: z.string().min(1, 'End date/time is required'),
  locationTag: z.string().min(1).max(200),
  spotId: z.string().cuid().optional().nullable(),
}).refine((data) => new Date(data.startsAt) < new Date(data.endsAt), {
  message: 'End time must be after start time',
  path: ['endsAt'],
});

function isAdminUser(user: any): boolean {
  return user?.role === 'ADMIN';
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await auth();
    const user = session?.user as any;
    // Only administrators can edit events.
    if (!user || user.status !== 'VERIFIED' || !isAdminUser(user)) {
      return NextResponse.json({ error: 'Only administrators can edit events' }, { status: 403 });
    }

    const event = await prisma.event.findUnique({ where: { id: params.id } });
    if (!event) {
      return NextResponse.json({ error: 'Event not found' }, { status: 404 });
    }

    const body = await request.json();
    const parsed = updateEventSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const { title, description, type, startsAt, endsAt, locationTag, spotId } = parsed.data;

    if (spotId) {
      const spot = await prisma.safeSpot.findUnique({ where: { id: spotId } });
      if (!spot || !spot.active) {
        return NextResponse.json({ error: 'Invalid safe spot' }, { status: 400 });
      }
    }

    const updated = await prisma.event.update({
      where: { id: event.id },
      data: {
        title,
        description,
        type,
        startsAt: new Date(startsAt),
        endsAt: new Date(endsAt),
        locationTag,
        spotId: spotId ?? null,
      },
    });

    await prisma.auditLog.create({
      data: {
        actorId: user.id,
        action: 'EVENT_UPDATED',
        entityType: 'Event',
        entityId: event.id,
        metaJson: { title, type, startsAt },
      },
    });

    return NextResponse.json({ event: updated });
  } catch (error) {
    console.error('Event PATCH error:', error);
    return NextResponse.json({ error: 'Failed to update event' }, { status: 500 });
  }
}

export async function GET(
  _request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await auth();
    const user = session?.user as any;
    // Only administrators can access the edit payload.
    if (!user || !isAdminUser(user)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const event = await prisma.event.findUnique({ where: { id: params.id } });
    if (!event) {
      return NextResponse.json({ error: 'Event not found' }, { status: 404 });
    }

    return NextResponse.json({ event });
  } catch (error) {
    console.error('Event GET error:', error);
    return NextResponse.json({ error: 'Failed to fetch event' }, { status: 500 });
  }
}
