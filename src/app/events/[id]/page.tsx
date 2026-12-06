import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { Calendar, MapPin, Clock, ShieldCheck, Star, Building2, ArrowLeft } from 'lucide-react';
import EventLikeSection from '@/components/events/EventLikeSection';

const EVENT_TYPES = {
  PRODUCT_LAUNCH: { label: 'Product Launch', icon: '🚀', color: 'bg-emerald-100 text-emerald-700' },
  CAMPUS_PROMO: { label: 'Campus Promotion', icon: '📢', color: 'bg-amber-100 text-amber-700' },
};

async function getEvent(id: string) {
  return prisma.event.findUnique({
    where: { id },
    include: {
      organizer: { select: { id: true, fullName: true, courseOrDept: true, trustScore: true, avatarUrl: true, bio: true } },
      business: { select: { id: true, ownerId: true, name: true, slug: true, logo: true, banner: true, trustScore: true } },
      spot: { select: { id: true, name: true, note: true, lat: true, lng: true, hours: true, photoUrl: true } },
      rsvps: { select: { userId: true } },
      _count: { select: { rsvps: true } },
    },
  });
}

async function getSession() {
  const session = await auth();
  return session;
}

export default async function EventDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await getSession();
  const event = await getEvent(id);

  if (!event) {
    notFound();
  }

  const userId = session?.user ? (session.user as any).id : null;
  const isAdmin = (session?.user as any)?.role === 'ADMIN';
  const isOrganizer = userId && (event.organizerUserId === userId || event.business?.ownerId === userId);
  // Unapproved events are private to their organizer and admins until published.
  if (event.status !== 'APPROVED' && !isAdmin && !isOrganizer) {
    notFound();
  }
  const isLiked = userId ? event.rsvps.some(r => r.userId === userId) : false;
  const eventType = EVENT_TYPES[event.type as keyof typeof EVENT_TYPES] || { label: event.type, icon: '📅', color: 'bg-gray-100 text-gray-700' };

  return (
    <div className="min-h-screen bg-[#f5faf6] px-4 py-8">
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex items-center gap-4">
          <Link href="/events" className="p-2 text-[#4b7a5e] hover:text-[#16a34a] rounded-lg hover:bg-[#f0fdf4] transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </Link>
        </div>

        {event.status !== 'APPROVED' && (
          <div className={`p-4 rounded-xl border text-sm ${
            event.status === 'REJECTED'
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-amber-50 border-amber-200 text-amber-800'
          }`} role="status">
            <strong className="font-semibold">
              {event.status === 'REJECTED' ? 'Not approved' : 'Awaiting admin approval'}
            </strong>
            {' — '}
            {event.status === 'REJECTED'
              ? 'This event is not published to other members. You can edit it and submit it again.'
              : 'This event is only visible to you and admins. It will appear on the Events page and the home-page slideshow once an admin approves it.'}
          </div>
        )}

        {/* Event Hero */}
        <div className="bg-white rounded-3xl border border-[#bbf7d0] overflow-hidden">
          {event.bannerUrl ? (
            <div className="relative aspect-video w-full">
              <img src={event.bannerUrl} alt={event.title} className="w-full h-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0c1f13]/60 to-transparent" />
              <div className="absolute bottom-0 left-0 right-0 p-6">
                <span className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-wider ${eventType.color}`}>
                  <span>{eventType.icon}</span>
                  {eventType.label}
                </span>
              </div>
            </div>
          ) : (
            <div className="aspect-video bg-gradient-to-br from-[#dcfce7] to-[#16a34a] flex items-center justify-center">
              <span className="text-8xl">{eventType.icon}</span>
            </div>
          )}

          <div className="p-6 md:p-8">
            <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4 mb-6">
              <div className="flex-1">
                <h1 className="font-display text-3xl font-black text-[#0c1f13]">{event.title}</h1>
                <p className="text-sm text-[#4b7a5e] mt-2">{event.description}</p>
              </div>
              {isOrganizer && (
                <div className="flex items-center gap-2">
                  <Link
                    href={`/events/${event.id}/edit`}
                    className="px-4 py-2 rounded-xl bg-[#16a34a] text-white text-sm font-semibold hover:bg-[#15803d] transition-colors"
                  >
                    Edit Event
                  </Link>
                </div>
              )}
            </div>

            {/* Event Details Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
              <div className="p-4 rounded-xl bg-[#f0fdf4] border border-[#bbf7d0]">
                <h3 className="font-semibold text-sm text-[#0c1f13] mb-3 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-[#16a34a]" />
                  Date & Time
                </h3>
                <div className="space-y-2 text-sm">
                  <div className="flex items-center gap-2 text-[#4b7a5e]">
                    <Calendar className="w-4 h-4 text-[#16a34a] shrink-0" />
                    <span>{new Date(event.startsAt).toLocaleDateString('en-PH', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</span>
                  </div>
                  <div className="flex items-center gap-2 text-[#4b7a5e]">
                    <Clock className="w-4 h-4 text-[#16a34a] shrink-0" />
                    <span>
                      {new Date(event.startsAt).toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit' })}
                      {event.endsAt && ` – ${new Date(event.endsAt).toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit' })}`}
                    </span>
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-blue-50 border border-blue-200">
                <h3 className="font-semibold text-sm text-blue-800 mb-3 flex items-center gap-2">
                  <MapPin className="w-4 h-4" />
                  Location
                </h3>
                <div className="space-y-2 text-sm text-blue-700">
                  {event.spot && (
                    <>
                      <div className="flex items-center gap-2">
                        <MapPin className="w-4 h-4 shrink-0" />
                        <span className="font-medium">{event.spot.name}</span>
                      </div>
                      <p className="text-xs text-blue-600">{event.spot.note}</p>
                      {event.spot.hours && (
                        <div className="flex items-center gap-1 text-xs text-blue-600">
                          <Clock className="w-3 h-3" />
                          {event.spot.hours}
                        </div>
                      )}
                    </>
                  )}
                  {event.locationTag && !event.spot && (
                    <div className="flex items-center gap-2">
                      <MapPin className="w-4 h-4 shrink-0" />
                      <span>{event.locationTag}</span>
                    </div>
                  )}
                  {!event.spot && !event.locationTag && (
                    <p className="text-xs text-blue-500">Location TBD</p>
                  )}
                </div>
              </div>
            </div>

            {/* Organizer / Business */}
            <div className="p-4 rounded-xl bg-white border border-[#bbf7d0] mb-6">
              <h3 className="font-semibold text-sm text-[#0c1f13] mb-3 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#16a34a]" />
                Organized by
              </h3>
              {event.business ? (
                <Link href={`/businesses/${event.business.slug}`} className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-xl bg-amber-100 flex items-center justify-center flex-shrink-0">
                    {event.business.logo ? (
                      <img src={event.business.logo} alt="" className="w-full h-full object-cover rounded-xl" />
                    ) : (
                      <Building2 className="w-6 h-6 text-amber-700" />
                    )}
                  </div>
                  <div>
                    <h4 className="font-semibold text-base text-[#0c1f13]">{event.business.name}</h4>
                    <p className="text-xs text-[#4b7a5e]">Student Business</p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="flex items-center gap-1 font-mono-data text-xs font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded">
                        <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                        {event.business.trustScore.toFixed(1)}
                      </span>
                    </div>
                  </div>
                </Link>
              ) : (
                <Link href={`/profile/${event.organizer?.id}`} className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-full bg-[#16a34a] text-white font-bold text-lg flex items-center justify-center font-mono-data">
                    {event.organizer?.fullName.split(' ').map(n => n[0]).join('').slice(0, 2)}
                  </div>
                  <div>
                    <h4 className="font-semibold text-base text-[#0c1f13]">{event.organizer?.fullName}</h4>
                    <p className="text-xs text-[#4b7a5e]">{event.organizer?.courseOrDept}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="flex items-center gap-1 font-mono-data text-xs font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded">
                        <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                        {event.organizer?.trustScore.toFixed(1)}
                      </span>
                      <span className="flex items-center gap-1 text-[10px] text-[#4b7a5e]">
                        <ShieldCheck className="w-3 h-3 text-[#16a34a]" />
                        Verified
                      </span>
                    </div>
                  </div>
                </Link>
              )}
            </div>

            {/* Likes Section */}
            <EventLikeSection
              eventId={event.id}
              initialLiked={isLiked}
              initialCount={event._count.rsvps}
              avatars={event.rsvps.slice(0, 10).map((r) => r.userId)}
              hasMore={event._count.rsvps > 10}
              userId={userId}
            />

            {/* Safe Meetup Info */}
            {event.spot && (
              <div className="mt-6 p-4 rounded-xl bg-[#f0fdf4] border border-[#bbf7d0]">
                <h4 className="font-semibold text-sm text-[#0c1f13] mb-2 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#16a34a]" />
                  Safe Meetup Spot
                </h4>
                <p className="text-xs text-[#15803d]">
                  This event uses a verified campus safe spot. Remember to use the 6-digit handover code for any transactions.
                  Guards are present during operating hours.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Related Events */}
        <section className="mt-8">
          <h2 className="font-display text-xl font-bold text-[#0c1f13] mb-4">More Events</h2>
          <RelatedEvents currentEventId={id} />
        </section>
      </div>
    </div>
  );
}

async function RelatedEvents({ currentEventId }: { currentEventId: string }) {
  const events = await prisma.event.findMany({
    where: {
      id: { not: currentEventId },
      status: 'APPROVED',
      startsAt: { gte: new Date() },
    },
    include: {
      organizer: { select: { fullName: true } },
      business: { select: { name: true } },
      _count: { select: { rsvps: true } },
    },
    orderBy: { startsAt: 'asc' },
    take: 4,
  });

  if (events.length === 0) return null;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
      {events.map((event) => {
        const eventType = EVENT_TYPES[event.type as keyof typeof EVENT_TYPES] || { label: event.type, icon: '📅' };
        return (
          <Link key={event.id} href={`/events/${event.id}`} className="block">
            <div className="group rounded-2xl bg-white border border-[#bbf7d0] overflow-hidden hover:shadow-lg hover:border-[#16a34a] transition-all">
              <div className="relative aspect-video w-full overflow-hidden bg-gray-100">
                {event.bannerUrl ? (
                  <img src={event.bannerUrl} alt={event.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-4xl">{eventType.icon}</div>
                )}
              </div>
              <div className="p-4 space-y-2">
                <h3 className="font-semibold text-sm text-[#0c1f13] line-clamp-1 group-hover:text-[#16a34a] transition-colors">
                  {event.title}
                </h3>
                <p className="text-xs text-[#4b7a5e] line-clamp-1">{new Date(event.startsAt).toLocaleDateString('en-PH', { weekday: 'short', month: 'short', day: 'numeric' })}</p>
              </div>
            </div>
          </Link>
        );
      })}
    </div>
  );
}

// Render on request: this page reads live data from the database.
export const dynamic = 'force-dynamic';
