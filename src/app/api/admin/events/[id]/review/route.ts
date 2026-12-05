import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

export const dynamic = 'force-dynamic';

const reviewSchema = z.object({
  action: z.enum(['approve', 'reject']),
  reason: z.string().max(500).optional(),
});

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).role !== 'ADMIN') {
      return NextResponse.json({ error: 'Admin only' }, { status: 403 });
    }

    const { id } = await params;
    const body = await request.json();
    const parsed = reviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const { action, reason } = parsed.data;
    const adminId = (session.user as any).id;

    const event = await prisma.event.findUnique({
      where: { id },
      include: {
        organizer: { select: { id: true, fullName: true } },
        business: { select: { ownerId: true, name: true } },
      },
    });
    if (!event) return NextResponse.json({ error: 'Event not found' }, { status: 404 });
    if (event.status !== 'PENDING_REVIEW') {
      return NextResponse.json({ error: 'This event has already been reviewed' }, { status: 400 });
    }

    const now = new Date();
    const approved = action === 'approve';
    // An approved event with a past end date would still be invisible to
    // members, so roll it into the current window when publishing it.
    const dateAdjusted = approved && event.endsAt < now;
    const data = approved
      ? {
          status: 'APPROVED',
          ...(dateAdjusted
            ? { startsAt: now, endsAt: new Date(now.getTime() + 24 * 60 * 60 * 1000) }
            : {}),
        }
      : { status: 'REJECTED' };

    const updated = await prisma.event.update({
      where: { id },
      data,
      select: { id: true, status: true, startsAt: true, endsAt: true },
    });

    // Notify the organizer (or the business owner) so they know it went live.
    const recipientIds = Array.from(
      new Set([event.organizer?.id, event.business?.ownerId].filter(Boolean) as string[])
    );
    if (recipientIds.length) {
      await prisma.notification.createMany({
        data: recipientIds.map((userId) => ({
          userId,
          type: approved ? 'EVENT_APPROVED' : 'EVENT_REJECTED',
          payloadJson: {
            eventId: id,
            eventTitle: event.title,
            message: approved
              ? `Your event "${event.title}" is now published and visible to TAU members.`
              : `Your event "${event.title}" was not approved. ${reason || 'You may edit and resubmit it.'}`,
          },
        })),
      });
    }

    await prisma.auditLog.create({
      data: {
        actorId: adminId,
        action: approved ? 'EVENT_APPROVED' : 'EVENT_REJECTED',
        entityType: 'Event',
        entityId: id,
        metaJson: {
          title: event.title,
          reason,
          recipientIds,
          dateAdjusted,
        },
      },
    });

    return NextResponse.json({ success: true, ...updated, dateAdjusted });
  } catch (error) {
    console.error('Event review error:', error);
    return NextResponse.json({ error: 'Failed to review event' }, { status: 500 });
  }
}
