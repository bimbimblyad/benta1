import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ShieldCheck, Calendar, MapPin, Users, Megaphone, Heart } from 'lucide-react';
import PromotionReviewActions from '@/components/admin/PromotionReviewActions';
import EventReviewActions from '@/components/admin/EventReviewActions';
import AdminCreatePostPanel from '@/components/admin/AdminCreatePostPanel';

export const dynamic = 'force-dynamic';

export default async function AdminEventsPage() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== 'ADMIN') {
    redirect('/home');
  }

  const events = await prisma.event.findMany({
    include: {
      organizer: { select: { id: true, fullName: true } },
      business: { select: { name: true, slug: true } },
      spot: { select: { name: true } },
      _count: { select: { rsvps: true } },
    },
    orderBy: { startsAt: 'desc' },
    take: 100,
  });

  const pendingEvents = await prisma.event.findMany({
    where: { status: 'PENDING_REVIEW' },
    include: {
      organizer: { select: { id: true, fullName: true } },
      business: { select: { name: true, slug: true } },
    },
    orderBy: { createdAt: 'asc' },
    take: 50,
  });

  const pendingPromotions = await prisma.promotion.findMany({
    where: { status: 'PENDING_REVIEW' },
    include: { owner: { select: { id: true, fullName: true, courseOrDept: true } } },
    orderBy: { createdAt: 'asc' },
    take: 50,
  });

  const now = new Date();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <Link href="/admin" className="text-sm text-[#4b7a5e] hover:text-[#16a34a] mb-2 inline-flex items-center gap-1">
          <ShieldCheck className="w-4 h-4" />
          Admin Dashboard
        </Link>
        <h1 className="font-display text-3xl font-black text-[#0c1f13]">Events &amp; Promotions</h1>
        <p className="text-sm text-[#4b7a5e] mt-1">All campus events ({events.length} shown)</p>
      </div>

      {/* Admin-created posts: product launches, campus promotions, business promotions */}
      <AdminCreatePostPanel />

            {/* Member-submitted events waiting for admin approval */}
      {pendingEvents.length > 0 && (
        <section className="bg-white rounded-2xl border border-[#bbf7d0] overflow-hidden">
          <div className="p-5 border-b border-[#bbf7d0] flex items-center gap-2">
            <Calendar className="w-5 h-5 text-[#15803d]" />
            <h2 className="font-display text-lg font-bold text-[#0c1f13]">
              Events awaiting approval ({pendingEvents.length} pending)
            </h2>
          </div>
          <div className="divide-y divide-[#bbf7d0]/60">
            {pendingEvents.map((event) => (
              <div key={event.id} className="p-4 flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="font-medium text-sm text-[#0c1f13]">{event.title}</p>
                  <p className="text-xs text-[#4b7a5e] mt-0.5">
                    {event.business ? event.business.name : event.organizer?.fullName ?? 'Unknown organizer'} • {event.locationTag}
                  </p>
                  <p className="text-[11px] text-[#7ba58c] font-mono-data mt-1">
                    {new Date(event.startsAt).toLocaleDateString('en-PH')} – {new Date(event.endsAt).toLocaleDateString('en-PH')}
                  </p>
                </div>
                <EventReviewActions eventId={event.id} eventTitle={event.title} />
              </div>
            ))}
          </div>
        </section>
      )}

            {/* Student Business Promotions */}
      <section className="bg-white rounded-2xl border border-[#bbf7d0] overflow-hidden">
        <div className="p-5 border-b border-[#bbf7d0] flex items-center gap-2">
          <Megaphone className="w-5 h-5 text-[#15803d]" />
          <h2 className="font-display text-lg font-bold text-[#0c1f13]">
            Student Business Promotions ({pendingPromotions.length} pending)
          </h2>
        </div>
        {pendingPromotions.length === 0 ? (
          <p className="p-6 text-sm text-[#4b7a5e]">No promotions are waiting for review.</p>
        ) : (
          <div className="divide-y divide-[#bbf7d0]/60">
            {pendingPromotions.map((promo) => (
              <div key={promo.id} className="p-4 flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-start gap-4 min-w-0">
                  {promo.mediaKey && (
                    <a href={promo.mediaKey} target="_blank" rel="noopener noreferrer" className="shrink-0 block">
                      {promo.type === 'VIDEO' ? (
                        <video src={promo.mediaKey} className="w-24 h-24 sm:w-28 sm:h-28 rounded-xl object-cover bg-gray-100 border border-[#bbf7d0]" muted playsInline preload="metadata" />
                      ) : (
                        <img src={promo.mediaKey} alt={promo.title} className="w-24 h-24 sm:w-28 sm:h-28 rounded-xl object-cover bg-gray-100 border border-[#bbf7d0]" />
                      )}
                    </a>
                  )}
                  <div className="min-w-0">
                    <p className="font-medium text-sm text-[#0c1f13]">{promo.title}</p>
                    <p className="text-xs text-[#4b7a5e] mt-0.5">
                      {promo.owner.fullName} • {promo.owner.courseOrDept} • {promo.type?.toLowerCase() || 'promotion'}
                    </p>
                    <p className="text-[11px] text-[#7ba58c] font-mono-data mt-1">
                      {new Date(promo.startsAt).toLocaleDateString('en-PH')} – {new Date(promo.endsAt).toLocaleDateString('en-PH')}
                    </p>
                    {promo.mediaKey && (
                      <a href={promo.mediaKey} target="_blank" rel="noopener noreferrer" className="inline-block mt-2 text-[11px] font-semibold text-[#15803d] hover:underline">
                        View full media
                      </a>
                    )}
                  </div>
                </div>
                <PromotionReviewActions promotionId={promo.id} />
              </div>
            ))}
          </div>
        )}
      </section>

      {events.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#bbf7d0] p-12 text-center">
          <Calendar className="w-12 h-12 text-[#bbf7d0] mx-auto mb-2" />
          <p className="text-sm text-[#4b7a5e]">No events have been created yet.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {events.map((event) => {
            const upcoming = event.endsAt >= now;
            return (
              <Link key={event.id} href={`/events/${event.id}`} className="block">
                <div className="bg-white rounded-2xl border border-[#bbf7d0] p-5 hover:border-[#16a34a] hover:shadow-md transition-all space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="font-semibold text-base text-[#0c1f13] line-clamp-1">{event.title}</h2>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                      event.status === 'APPROVED'
                        ? 'bg-[#dcfce7] text-[#15803d]'
                        : event.status === 'REJECTED'
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-amber-100 text-amber-800'
                    }`}>
                      {event.status === 'APPROVED' ? 'Approved · Live' : event.status}
                    </span>
                  </div>
                  <p className="text-xs text-[#4b7a5e] line-clamp-2">{event.description}</p>
                  <div className="flex flex-wrap gap-3 text-xs text-[#4b7a5e] pt-1">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      {new Date(event.startsAt).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })}
                      {upcoming ? '' : ' (past)'}
                    </span>
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" />
                      {event.spot?.name || event.locationTag}
                    </span>
                    <span className="flex items-center gap-1">
                      <Heart className="w-3.5 h-3.5 fill-rose-500 text-rose-500" />
                      {event._count.rsvps} likes
                    </span>
                  </div>
                  <p className="text-xs text-[#4b7a5e]">
                    By {event.business ? event.business.name : event.organizer?.fullName ?? 'Unknown'}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
