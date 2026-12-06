import prisma from '@/lib/prisma';
import { auth } from '@/auth';
import Link from 'next/link';
import { Calendar, MapPin, Users, PlusCircle, ChevronLeft, ChevronRight, Building2, Clock, Megaphone, Heart } from 'lucide-react';
import CreatePromotionButton from '@/components/promotions/CreatePromotionButton';

const EVENT_TYPES = [
  { value: 'PRODUCT_LAUNCH', label: 'Product Launch', icon: '🚀' },
  { value: 'CAMPUS_PROMO', label: 'Campus Promotion', icon: '📢' },
];

export default async function EventsPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string; page?: string }>;
}) {
  const session = await auth();
  const isAdmin = (session?.user as any)?.role === 'ADMIN';

  const params = await searchParams;
  const activeType = params.type || 'All';
  const page = parseInt(params.page || '1');
  const limit = 12;

  // Fetch approved events that have not ended. Events that already started
  // stay published until their end time, so an approved event never disappears
  // from the calendar right after its start time passes.
  const where: any = {
    status: 'APPROVED',
    endsAt: { gte: new Date() },
  };

  if (activeType !== 'All') {
    where.type = activeType;
  }

  const [events, total] = await Promise.all([
    prisma.event.findMany({
      where,
      include: {
        organizer: { select: { id: true, fullName: true, courseOrDept: true, trustScore: true, avatarUrl: true } },
        business: { select: { name: true, slug: true, logo: true } },
        spot: { select: { name: true } },
        _count: { select: { rsvps: true } },
      },
      orderBy: { startsAt: 'asc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.event.count({ where }),
  ]);

  const totalPages = Math.ceil(total / limit);
  const hasNextPage = page < totalPages;
  const hasPrevPage = page > 1;

  const buildQuery = (overrides: Record<string, string | number | undefined>) => {
    const queryParams = new URLSearchParams();
    Object.entries({ ...params, ...overrides }).forEach(([key, value]) => {
      if (value !== undefined && value !== '' && value !== 'All') {
        queryParams.set(key, String(value));
      } else {
        queryParams.delete(key);
      }
    });
    const qs = queryParams.toString();
    return qs ? `/events?${qs}` : '/events';
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <span className="font-mono-data text-xs uppercase tracking-wider text-[#15803d] font-bold">
            Campus Calendar
          </span>
          <h1 className="font-display text-3xl font-black text-[#0c1f13]">Events & Promotions</h1>
          <p className="text-sm text-[#4b7a5e] mt-1">Discover campus events and student business promotions</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <CreatePromotionButton />
          {isAdmin && (
            <Link
              href="/events/new"
              className="px-5 py-2.5 rounded-xl bg-[#16a34a] text-white font-semibold text-sm hover:bg-[#15803d] shadow-sm transition-colors flex items-center gap-2"
            >
              <PlusCircle className="w-4 h-4" />
              Create Event
            </Link>
          )}
        </div>
      </div>

      {/* Type Filter */}
      <div className="flex flex-wrap gap-2">
        <Link
          href={buildQuery({ type: undefined, page: undefined })}
          className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-colors ${activeType === 'All' ? 'bg-[#16a34a] text-white border-[#16a34a]' : 'bg-white text-[#4b7a5e] border-[#bbf7d0] hover:border-[#16a34a] hover:text-[#16a34a]'}`}
        >
          All Events
        </Link>
        {EVENT_TYPES.map((type) => (
          <Link
            key={type.value}
            href={buildQuery({ type: type.value, page: undefined })}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-colors flex items-center gap-1.5 ${activeType === type.value ? 'bg-[#16a34a] text-white border-[#16a34a]' : 'bg-white text-[#4b7a5e] border-[#bbf7d0] hover:border-[#16a34a] hover:text-[#16a34a]'}`}
          >
            <span>{type.icon}</span>
            {type.label}
          </Link>
        ))}
        <Link
          href="/promotions"
          className="px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-colors flex items-center gap-1.5 bg-white text-[#4b7a5e] border-[#bbf7d0] hover:border-[#16a34a] hover:text-[#16a34a]"
        >
          <Megaphone className="w-3.5 h-3.5" />
          Business Promotion
        </Link>
      </div>

      {/* Events Grid */}
      {events.length === 0 ? (
        <div className="text-center py-20 space-y-3">
          <Calendar className="w-16 h-16 text-[#bbf7d0] mx-auto" />
          <h3 className="font-display text-xl font-bold text-[#0c1f13]">No upcoming events</h3>
          <p className="text-sm text-[#4b7a5e] max-w-md mx-auto">
            {activeType !== 'All' ? 'No events in this category.' : 'No upcoming events right now. Check back soon!'}
          </p>
          {isAdmin && (
            <Link
              href="/events/new"
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#16a34a] text-white text-sm font-semibold hover:bg-[#15803d] transition-colors"
            >
              Create Event <ChevronRight className="w-4 h-4" />
            </Link>
          )}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {events.map((event: any) => (
              <div
                key={event.id}
                className="group relative rounded-2xl bg-white border border-[#bbf7d0] overflow-hidden hover:shadow-lg hover:border-[#16a34a] transition-all"
              >
                <Link
                  href={`/events/${event.id}`}
                  className="absolute inset-0 z-0"
                  aria-label={`View event ${event.title}`}
                />
                {/* Banner */}
                <div className="relative aspect-video w-full overflow-hidden bg-gray-100">
                  {event.bannerUrl ? (
                    <img
                      src={event.bannerUrl}
                      alt={event.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-6xl">
                      {EVENT_TYPES.find(t => t.value === event.type)?.icon || '📅'}
                    </div>
                  )}
                  <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-white/90 backdrop-blur-sm text-[11px] font-semibold text-[#15803d] shadow-sm">
                    {EVENT_TYPES.find(t => t.value === event.type)?.label || event.type}
                  </span>
                  <span className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded bg-[#052e16]/80 text-white font-mono-data text-[10px] font-semibold">
                    Event
                  </span>
                </div>

                <div className="p-4 space-y-3">
                  <h3 className="font-semibold text-sm text-[#0c1f13] line-clamp-1 group-hover:text-[#16a34a] transition-colors">
                    {event.title}
                  </h3>

                  <p className="text-xs text-[#4b7a5e] line-clamp-2">{event.description}</p>

                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#4b7a5e]">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      {new Date(event.startsAt).toLocaleDateString('en-PH', { weekday: 'short', month: 'short', day: 'numeric' })}
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {new Date(event.startsAt).toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit' })}
                      {event.endsAt && ` – ${new Date(event.endsAt).toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit' })}`}
                    </span>
                    {event.locationTag && (
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5" />
                        {event.locationTag}
                      </span>
                    )}
                  </div>

                  <div className="pt-2 border-t border-[#bbf7d0]/60 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {event.business ? (
                        <Link href={`/businesses/${event.business.slug}`} className="relative z-10 flex items-center gap-1">
                          <span className="w-6 h-6 rounded-lg bg-amber-100 flex items-center justify-center">
                            {event.business.logo ? (
                              <img src={event.business.logo} alt="" className="w-full h-full object-cover rounded" />
                            ) : (
                              <Building2 className="w-4 h-4 text-amber-700" />
                            )}
                          </span>
                          <span className="font-medium text-[#0c1f13] truncate max-w-[120px]">{event.business.name}</span>
                        </Link>
                      ) : (
                        <Link href={`/profile/${event.organizer?.id}`} className="relative z-10 flex items-center gap-1">
                          <div className="w-6 h-6 rounded-full bg-[#16a34a] text-white font-bold text-xs flex items-center justify-center font-mono-data">
                            {event.organizer?.fullName.split(' ').map((n: string) => n[0]).join('').slice(0, 2)}
                          </div>
                          <span className="font-medium text-[#0c1f13] truncate max-w-[120px]">{event.organizer?.fullName}</span>
                        </Link>
                      )}
                    </div>
                    <span className="flex items-center gap-1 font-mono-data text-xs font-semibold text-rose-600 bg-rose-50 px-2 py-0.5 rounded">
                      <Heart className="w-3 h-3 fill-rose-500" />
                      {event._count.rsvps}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <nav className="flex items-center justify-center gap-2 mt-8" aria-label="Pagination">
              <Link
                href={hasPrevPage ? buildQuery({ page: page - 1 }) : '#'}
                className={`px-4 py-2 rounded-xl border font-semibold text-sm transition-colors ${hasPrevPage ? 'border-[#bbf7d0] text-[#4b7a5e] hover:border-[#16a34a] hover:text-[#16a34a]' : 'border-[#bbf7d0]/50 text-[#bbf7d0] cursor-not-allowed'}`}
                aria-label="Previous page"
                aria-disabled={!hasPrevPage}
              >
                <ChevronLeft className="w-4 h-4" />
              </Link>

              <div className="flex items-center gap-1">
                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                  let pageNum: number;
                  if (totalPages <= 5) pageNum = i + 1;
                  else if (page <= 3) pageNum = i + 1;
                  else if (page >= totalPages - 2) pageNum = totalPages - 4 + i;
                  else pageNum = page - 2 + i;
                  return (
                    <Link
                      key={pageNum}
                      href={buildQuery({ page: pageNum })}
                      className={`w-10 h-10 rounded-xl font-semibold text-sm transition-colors flex items-center justify-center ${page === pageNum ? 'bg-[#16a34a] text-white' : 'border border-[#bbf7d0] text-[#4b7a5e] hover:border-[#16a34a] hover:text-[#16a34a]'}`}
                    >
                      {pageNum}
                    </Link>
                  );
                })}
              </div>

              <Link
                href={hasNextPage ? buildQuery({ page: page + 1 }) : '#'}
                className={`px-4 py-2 rounded-xl border font-semibold text-sm transition-colors ${hasNextPage ? 'border-[#bbf7d0] text-[#4b7a5e] hover:border-[#16a34a] hover:text-[#16a34a]' : 'border-[#bbf7d0]/50 text-[#bbf7d0] cursor-not-allowed'}`}
                aria-label="Next page"
                aria-disabled={!hasNextPage}
              >
                <ChevronRight className="w-4 h-4" />
              </Link>
            </nav>
          )}
        </>
      )}
    </div>
  );
}

// Render on request: this page reads live data from the database.
export const dynamic = 'force-dynamic';
