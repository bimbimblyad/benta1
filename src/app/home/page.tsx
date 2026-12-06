import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ShoppingBag, MessageSquare, GraduationCap, ShieldCheck, ArrowRight, TrendingUp, Star, Heart, Calendar, Store } from 'lucide-react';
import { formatPHP } from '@/lib/utils';
import { ListingThumbnail } from '@/components/marketplace/ListingThumbnail';
import EventSlideshow from '@/components/home/EventSlideshow';
import { getPublishedEvents, toHomeEvents } from '@/lib/events';

async function getUserData() {
  const session = await auth();
  if (!session?.user) {
    redirect('/login');
  }

  const user = await prisma.user.findUnique({
    where: { id: (session.user as any).id },
    select: {
      id: true,
      fullName: true,
      role: true,
      status: true,
      courseOrDept: true,
      avatarUrl: true,
      trustScore: true,
      trustInputsJson: true,
    },
  });

  return { session, user };
}

async function getFeaturedListings() {
  return prisma.listing.findMany({
    where: { status: 'ACTIVE', type: 'PRODUCT' },
    include: {
      seller: { select: { fullName: true, courseOrDept: true, trustScore: true } },
      category: { select: { name: true } },
      media: { select: { url: true }, orderBy: { order: 'asc' }, take: 1 },
    },
    orderBy: { createdAt: 'desc' },
    take: 8,
  });
}

async function getActiveNeeds() {
  return prisma.needThread.findMany({
    where: { status: 'OPEN' },
    include: {
      author: { select: { fullName: true, courseOrDept: true, trustScore: true } },
      category: { select: { name: true } },
      comments: { select: { id: true } },
      media: { select: { url: true }, take: 1 },
    },
    orderBy: { createdAt: 'desc' },
    take: 4,
  });
}

async function getApprovedTutors() {
  return prisma.tutorProfile.findMany({
    where: { status: 'APPROVED' },
    include: {
      user: { select: { fullName: true, courseOrDept: true, trustScore: true, avatarUrl: true } },
      availability: true,
    },
    take: 4,
  });
}

async function getPromotions() {
  return prisma.promotion.findMany({
    where: {
      status: 'ACTIVE',
      startsAt: { lte: new Date() },
      endsAt: { gte: new Date() },
    },
    include: {
      owner: { select: { fullName: true, trustScore: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 3,
  });
}

const CATEGORIES = [
  { name: 'Books & Notes', slug: 'books', icon: '📚' },
  { name: 'Electronics', slug: 'electronics', icon: '💻' },
  { name: 'Uniforms & Wear', slug: 'uniforms', icon: '👕' },
  { name: 'Art & Crafts', slug: 'art-crafts', icon: '🎨' },
  { name: 'Campus Services', slug: 'services', icon: '⚡' },
  { name: 'Food & Treats', slug: 'food', icon: '🍱' },
  { name: 'Dorm Items', slug: 'dorm', icon: '📦' },
  { name: 'Peer Tutoring', slug: 'tutoring', icon: '🎓' },
  { name: 'Others', slug: 'others', icon: '🗂️' },
];

export default async function HomePage() {
  const { session, user } = await getUserData();

  if (user?.status === 'SUSPENDED' || user?.status === 'BANNED') {
    redirect('/suspended');
  }
  if (!user || user.status !== 'VERIFIED') {
    redirect('/pending-approval');
  }

  const [featuredListings, upcomingEvents, activeNeeds, approvedTutors, promotions] = await Promise.all([
    getFeaturedListings(),
    getPublishedEvents(),
    getActiveNeeds(),
    getApprovedTutors(),
    getPromotions(),
  ]);

  const firstName = user.fullName.split(' ')[0];

  const slideEvents = toHomeEvents(upcomingEvents);

  return (
    <div className="space-y-16 pb-20">
      {/* Welcome Hero */}
      <section className="relative overflow-hidden bg-[#052e16] text-white pt-12 pb-16 px-4 sm:px-6 lg:px-8">
        <div
          className="absolute inset-0 opacity-15 pointer-events-none"
          style={{
            backgroundImage:
              'radial-gradient(circle at 15% 85%, #16a34a 0%, transparent 50%), radial-gradient(circle at 85% 15%, #15803d 0%, transparent 50%)',
          }}
        />

        <div className="relative mx-auto max-w-5xl mb-8">
          {slideEvents.length > 0 && (
            <>
              <p className="mb-3 flex items-center justify-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#86efac]">
                <Calendar className="h-3.5 w-3.5" />
                Upcoming Campus Events
              </p>
              <EventSlideshow events={slideEvents} />
            </>
          )}
        </div>

        <div className="relative max-w-7xl mx-auto">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-semibold px-3 py-1.5 rounded-full bg-[#15803d] text-white font-mono-data uppercase tracking-wider">
                <ShieldCheck className="w-4 h-4" />
                Welcome back, {firstName}
              </div>
              <h1 className="font-display text-3xl sm:text-4xl font-black leading-tight tracking-tight mt-2">
                What's happening on campus today?
              </h1>
              <p className="text-emerald-100/90 mt-2 max-w-xl">
                Browse listings, find tutors, post needs, or discover campus events — all in one safe place.
              </p>
            </div>
            <Link
              href="/sell/new"
              className="px-6 py-3 rounded-xl bg-[#15803d] hover:bg-[#14532d] text-white font-semibold text-sm shadow-lg shadow-emerald-950/40 transition-all flex items-center gap-2 shrink-0"
            >
              <ShoppingBag className="w-4 h-4" />
              Post a Listing
            </Link>
          </div>
        </div>
      </section>

      {/* Promotions Carousel */}
      {promotions.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="font-mono-data text-xs uppercase tracking-wider text-[#15803d] font-bold">
                Campus Promotions
              </span>
              <h2 className="font-display text-2xl font-black text-[#0c1f13] mt-1">
                Featured Promotions
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {promotions.map((promo: typeof promotions[0]) => (
              <div key={promo.id} className="rounded-2xl bg-white border border-[#bbf7d0] overflow-hidden hover:shadow-lg hover:border-[#16a34a] transition-all">
                {promo.mediaKey && (
                  <div className="relative aspect-video w-full overflow-hidden bg-gray-100">
                    <img
                      src={promo.mediaKey}
                      alt={promo.title}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-white/90 backdrop-blur-sm text-[11px] font-semibold text-[#15803d] shadow-sm">
                      {promo.type}
                    </span>
                  </div>
                )}
                <div className="p-4 space-y-2">
                  <h3 className="font-semibold text-sm text-[#0c1f13] line-clamp-1">{promo.title}</h3>
                  <p className="text-xs text-[#4b7a5e]">Posted by {promo.owner.fullName}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Featured Marketplace Listings */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="font-mono-data text-xs uppercase tracking-wider text-[#15803d] font-bold">
              Fresh on Campus
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-black text-[#0c1f13] mt-1">
              Featured Listings
            </h2>
          </div>
          <Link
            href="/marketplace"
            className="text-sm font-semibold text-[#15803d] hover:text-[#14532d] flex items-center gap-1"
          >
            View all <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {featuredListings.length === 0 ? (
          <div className="text-center py-20 space-y-3">
            <ShoppingBag className="w-12 h-12 text-[#bbf7d0] mx-auto" />
            <h3 className="font-display text-xl font-bold text-[#0c1f13]">No listings yet</h3>
            <p className="text-sm text-[#4b7a5e]">Be the first to post a listing!</p>
            <Link
              href="/sell/new"
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#15803d] text-white text-sm font-semibold hover:bg-[#14532d] transition-colors"
            >
              Post a Listing <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {featuredListings.map((listing: typeof featuredListings[0]) => (
              <Link
                key={listing.id}
                href={`/marketplace/${listing.id}`}
                className="group rounded-2xl bg-white border border-[#bbf7d0] overflow-hidden hover:shadow-lg hover:border-[#16a34a] transition-all flex flex-col"
              >
                <div className="relative aspect-square w-full overflow-hidden bg-gray-100">
                  <ListingThumbnail
                    media={listing.media}
                    title={listing.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-white/90 backdrop-blur-sm text-[11px] font-semibold text-[#15803d] shadow-sm">
                    {listing.category.name}
                  </span>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                  <div>
                    <h3 className="font-semibold text-sm text-[#0c1f13] line-clamp-2 leading-snug group-hover:text-[#14532d] transition-colors">
                      {listing.title}
                    </h3>
                    <p className="font-mono-data text-base font-black text-[#15803d] mt-1">
                      {formatPHP(listing.priceCentavos)}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-[#bbf7d0]/60 flex items-center justify-between text-xs text-[#4b7a5e]">
                    <span className="font-medium text-[#0c1f13]">{listing.seller.fullName}</span>
                    <div className="flex items-center gap-1 font-mono-data text-xs font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded">
                      <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                      {(listing.seller.trustScore ?? 0).toFixed(1)}
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Category Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="font-mono-data text-xs uppercase tracking-wider text-[#15803d] font-bold">
              Browse by Department & Needs
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-black text-[#0c1f13] mt-1">
              Popular Categories
            </h2>
          </div>
          <Link
            href="/marketplace"
            className="text-sm font-semibold text-[#15803d] hover:text-[#14532d] flex items-center gap-1"
          >
            All categories <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
          {CATEGORIES.map((cat) => (
            <Link
              key={cat.slug}
              href={`/marketplace?category=${encodeURIComponent(cat.name)}`}
              className="p-4 rounded-xl bg-white border border-[#bbf7d0] hover:border-[#16a34a] hover:shadow-md transition-all flex items-center gap-3.5 group"
            >
              <span className="text-2xl group-hover:scale-110 transition-transform">
                {cat.icon}
              </span>
              <div>
                <h3 className="text-sm font-semibold text-[#0c1f13] group-hover:text-[#14532d] transition-colors">
                  {cat.name}
                </h3>
                <span className="text-[11px] text-[#4b7a5e]">Browse listings</span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Upcoming Events */}
      {upcomingEvents.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="font-mono-data text-xs uppercase tracking-wider text-[#15803d] font-bold">
                Campus Calendar
              </span>
              <h2 className="font-display text-2xl font-black text-[#0c1f13] mt-1">
                Upcoming Events
              </h2>
            </div>
            <Link
              href="/events"
              className="text-sm font-semibold text-[#15803d] hover:text-[#14532d] flex items-center gap-1"
            >
              View all <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {upcomingEvents.map((event: typeof upcomingEvents[0]) => (
              <Link
                key={event.id}
                href={`/events/${event.id}`}
                className="p-5 rounded-2xl bg-white border border-[#bbf7d0] hover:border-[#16a34a] hover:shadow-md transition-all space-y-3"
              >
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-lg bg-[#dcfce7]">
                    <Calendar className="w-5 h-5 text-[#15803d]" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-sm text-[#0c1f13] line-clamp-1">{event.title}</h3>
                    <p className="text-[11px] text-[#4b7a5e]">{event.locationTag}</p>
                  </div>
                </div>
                <p className="text-xs text-[#4b7a5e] line-clamp-2">{event.description}</p>
                <div className="pt-2 border-t border-[#bbf7d0]/60 flex items-center justify-between text-xs">
                  <span className="font-mono-data text-[#15803d] font-semibold">
                    {event.startsAt.toLocaleDateString('en-PH', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                  </span>
                  <span className="text-[#4b7a5e]">
                    {event.business ? event.business.name : event.organizer?.fullName}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Active Needs Board Threads */}
      {activeNeeds.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="font-mono-data text-xs uppercase tracking-wider text-[#15803d] font-bold">
                Community Requests
              </span>
              <h2 className="font-display text-2xl font-black text-[#0c1f13] mt-1">
                Active Needs Board
              </h2>
            </div>
            <Link
              href="/needs"
              className="text-sm font-semibold text-[#15803d] hover:text-[#14532d] flex items-center gap-1"
            >
              View all <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="space-y-4">
            {activeNeeds.map((thread: typeof activeNeeds[0]) => (
              <Link
                key={thread.id}
                href={`/needs/${thread.id}`}
                className="block p-5 rounded-2xl bg-white border border-[#bbf7d0] hover:border-[#16a34a] hover:shadow-md transition-all"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1.5">
                      <span className="px-2 py-0.5 rounded-full bg-[#dcfce7] text-[#15803d] text-[10px] font-bold uppercase tracking-wider">
                        {thread.status}
                      </span>
                      <span className="text-[10px] text-[#4b7a5e]">{thread.category.name}</span>
                    </div>
                    <h3 className="font-semibold text-base text-[#0c1f13] line-clamp-1">{thread.title}</h3>
                    <p className="text-sm text-[#4b7a5e] line-clamp-2 mt-1">{thread.body}</p>
                  </div>
                  {thread.media.length > 0 && (
                    <div className="w-16 h-16 rounded-lg overflow-hidden bg-gray-100 shrink-0">
                      <img src={thread.media[0].url} alt="" className="w-full h-full object-cover" />
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-4 mt-3 pt-3 border-t border-[#bbf7d0]/60 text-xs text-[#4b7a5e]">
                  <span className="font-medium text-[#0c1f13]">{thread.author.fullName}</span>
                  <span className="text-[10px]">{thread.author.courseOrDept}</span>
                  <span className="ml-auto flex items-center gap-1">
                    <MessageSquare className="w-3.5 h-3.5" />
                    {thread.comments.length} replies
                  </span>
                  {thread.budgetMinCentavos && (
                    <span className="flex items-center gap-1 font-mono-data font-semibold text-[#15803d]">
                      Budget: ₱{(thread.budgetMinCentavos / 100).toLocaleString()}
                      {thread.budgetMaxCentavos ? `–₱${(thread.budgetMaxCentavos / 100).toLocaleString()}` : '+'}
                    </span>
                  )}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Featured Tutors */}
      {approvedTutors.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="font-mono-data text-xs uppercase tracking-wider text-[#15803d] font-bold">
                Peer Learning Network
              </span>
              <h2 className="font-display text-2xl font-black text-[#0c1f13] mt-1">
                Available Tutors
              </h2>
            </div>
            <Link
              href="/tutoring"
              className="text-sm font-semibold text-[#15803d] hover:text-[#14532d] flex items-center gap-1"
            >
              View all <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {approvedTutors.map((tutor: typeof approvedTutors[0]) => {
              const subjects = Array.isArray(tutor.subjects) ? tutor.subjects : [];
              return (
                <Link
                  key={tutor.id}
                  href={`/tutoring/${tutor.id}`}
                  className="p-5 rounded-2xl bg-white border border-[#bbf7d0] hover:border-[#16a34a] hover:shadow-md transition-all space-y-4"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-full bg-[#15803d] text-white font-bold flex items-center justify-center font-mono-data">
                      {tutor.user.fullName.split(' ').map((n: string) => n[0]).join('').slice(0, 2)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-sm text-[#0c1f13] truncate">{tutor.user.fullName}</h3>
                      <p className="text-[11px] text-[#4b7a5e]">{tutor.user.courseOrDept}</p>
                    </div>
                    <div className="flex items-center gap-1 font-mono-data text-xs font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded">
                      <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                      {(tutor.user.trustScore ?? 0).toFixed(1)}
                    </div>
                  </div>

                  <p className="text-xs text-[#4b7a5e] line-clamp-2">{tutor.bio}</p>

                  <div className="flex flex-wrap gap-1.5">
                    {(subjects as string[]).slice(0, 3).map((subject: string) => (
                      <span key={subject} className="px-2 py-0.5 rounded-full bg-[#dcfce7] text-[#15803d] text-[10px] font-semibold">
                        {subject}
                      </span>
                    ))}
                    {subjects.length > 3 && (
                      <span className="px-2 py-0.5 rounded-full bg-[#dcfce7] text-[#15803d] text-[10px] font-semibold">
                        +{subjects.length - 3} more
                      </span>
                    )}
                  </div>

                  <div className="pt-3 border-t border-[#bbf7d0]/60 flex items-center justify-between">
                    <span className="font-mono-data text-sm font-black text-[#15803d]">
                      {tutor.isFree ? 'Free' : `₱${(tutor.rateCentavos / 100).toLocaleString()}/hr`}
                    </span>
                    <span className="px-3 py-1.5 rounded-lg bg-[#f0fdf4] text-[#15803d] text-xs font-semibold">
                      Book Session
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

    </div>
  );
}

// Render on request: this page reads live data from the database.
export const dynamic = 'force-dynamic';
