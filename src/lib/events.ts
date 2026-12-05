import { prisma } from '@/lib/prisma';
import type { HomeEvent } from '@/components/home/EventSlideshow';

/**
 * Events that members can see: an admin has approved them and they have not
 * ended yet. An event that has already started but is still running stays
 * published, so approving/creating an event never makes it vanish from the
 * calendar or the home-page slideshow.
 */
export async function getPublishedEvents(take = 4) {
  return prisma.event.findMany({
    where: {
      status: 'APPROVED',
      endsAt: { gte: new Date() },
    },
    include: {
      organizer: { select: { fullName: true } },
      business: { select: { name: true } },
    },
    orderBy: { startsAt: 'asc' },
    take,
  });
}

export function toHomeEvents(
  events: Awaited<ReturnType<typeof getPublishedEvents>>
): HomeEvent[] {
  return events.map((event) => ({
    id: event.id,
    title: event.title,
    description: event.description,
    type: event.type,
    startsAt: event.startsAt.toISOString(),
    endsAt: event.endsAt ? event.endsAt.toISOString() : null,
    locationTag: event.locationTag || 'Campus',
    bannerUrl: event.bannerUrl ?? null,
  }));
}
