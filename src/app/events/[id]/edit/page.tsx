import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { notFound, redirect } from 'next/navigation';
import { EditEventForm } from '@/components/events/EditEventForm';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Edit Event — e-benTAU' };

export default async function EditEventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await auth();

  if (!session?.user) {
    redirect(`/login?callbackUrl=/events/${id}/edit`);
  }

  const isAdmin = (session.user as any).role === 'ADMIN';
  // Only administrators can edit events.
  if (!isAdmin) {
    redirect(`/events/${id}`);
  }

  const event = await prisma.event.findUnique({
    where: { id },
  });

  if (!event) notFound();

  const spots = await prisma.safeSpot.findMany({
    where: { active: true },
    select: { id: true, name: true },
    orderBy: { name: 'asc' },
  });

  return (
    <EditEventForm
      event={{
        id: event.id,
        title: event.title,
        description: event.description,
        type: event.type,
        startsAt: event.startsAt.toISOString(),
        endsAt: event.endsAt.toISOString(),
        locationTag: event.locationTag,
        spotId: event.spotId,
      }}
      safeSpots={spots}
    />
  );
}
