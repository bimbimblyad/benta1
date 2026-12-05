import { prisma } from '@/lib/prisma';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { Calendar, MapPin, ArrowLeft, Store, Heart } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function BusinessEventsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  const business = await prisma.business.findUnique({
    where: { slug },
    include: {
      owner: { select: { id: true, fullName: true, courseOrDept: true } },
      events: {
        orderBy: { startsAt: 'desc' },
        include: {
          spot: { select: { name: true } },
          _count: { select: { rsvps: true } },
        },
      },
    },
  });

  if (!business) notFound();

  const now = new Date();
  const published = business.events.filter((e) => e.status === 'APPROVED');
  const upcoming = published.filter((e) => e.endsAt >= now);
  const past = published.filter((e) => e.endsAt < now);

  return (
    <div className="min-h-screen bg-[#f5faf6] px-4 py-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <Link href={`/businesses/${business.slug}`} className="inline-flex items-center gap-1 text-sm text-[#4b7a5e] hover:text-[#16a34a]">
          <ArrowLeft className="w-4 h-4" />
          Back to {business.name}
        </Link>

        <div className="bg-white rounded-2xl border border-[#bbf7d0] p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-[#16a34a] text-white font-bold text-lg flex items-center justify-center font-mono-data overflow-hidden">
            {business.logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={business.logo} alt="" className="w-full h-full object-cover" />
            ) : (
              <Store className="w-6 h-6" />
            )}
          </div>
          <div>
            <h1 className="font-display text-2xl font-black text-[#0c1f13]">{business.name}</h1>
            <p className="text-sm text-[#4b7a5e]">by {business.owner.fullName} · {business.owner.courseOrDept}</p>
          </div>
        </div>

        <div className="flex gap-1 border-b border-[#bbf7d0]">
          <Link href={`/businesses/${business.slug}`} className="px-4 py-2.5 text-sm font-semibold border-b-2 border-transparent text-[#4b7a5e] hover:text-[#0c1f13]">
            Listings
          </Link>
          <Link href={`/businesses/${business.slug}/events`} className="px-4 py-2.5 text-sm font-semibold border-b-2 border-[#16a34a] text-[#16a34a]">
            Events
          </Link>
          <Link href={`/businesses/${business.slug}/reviews`} className="px-4 py-2.5 text-sm font-semibold border-b-2 border-transparent text-[#4b7a5e] hover:text-[#0c1f13]">
            Reviews
          </Link>
        </div>

        <Section title="Upcoming events" events={upcoming} empty="No upcoming events from this business." />
        {past.length > 0 && <Section title="Past events" events={past} empty="" muted />}
      </div>
    </div>
  );
}

function Section({
  title,
  events,
  empty,
  muted = false,
}: {
  title: string;
  empty: string;
  muted?: boolean;
  events: Array<{
    id: string;
    title: string;
    description: string;
    startsAt: Date;
    endsAt: Date;
    locationTag: string;
    bannerUrl: string | null;
    spot: { name: string } | null;
    _count: { rsvps: number };
  }>;
}) {
  return (
    <section className="space-y-4">
      <h2 className="font-display text-xl font-bold text-[#0c1f13]">{title}</h2>
      {events.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#bbf7d0] p-10 text-center">
          <Calendar className="w-10 h-10 text-[#bbf7d0] mx-auto mb-2" />
          <p className="text-sm text-[#4b7a5e]">{empty || 'Nothing here yet.'}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {events.map((event) => (
            <Link key={event.id} href={`/events/${event.id}`} className="block">
              <div className={`rounded-2xl bg-white border border-[#bbf7d0] overflow-hidden hover:border-[#16a34a] hover:shadow-md transition-all ${muted ? 'opacity-80' : ''}`}>
                <div className="h-28 bg-gradient-to-br from-[#dcfce7] to-[#16a34a] flex items-center justify-center overflow-hidden">
                  {event.bannerUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={event.bannerUrl} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <Calendar className="w-8 h-8 text-white/60" />
                  )}
                </div>
                <div className="p-4 space-y-1.5">
                  <h3 className="font-semibold text-sm text-[#0c1f13] line-clamp-1">{event.title}</h3>
                  <p className="text-xs text-[#4b7a5e] line-clamp-2">{event.description}</p>
                  <p className="text-xs text-[#4b7a5e] flex items-center gap-1 pt-1">
                    <Calendar className="w-3.5 h-3.5" />
                    {new Date(event.startsAt).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })}
                  </p>
                  <p className="text-xs text-[#4b7a5e] flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" />
                    {event.spot?.name || event.locationTag}
                  </p>
                  <p className="text-xs text-[#4b7a5e] flex items-center gap-1">
                    <Heart className="w-3.5 h-3.5 fill-rose-500 text-rose-500" />
                    {event._count.rsvps} likes
                  </p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
