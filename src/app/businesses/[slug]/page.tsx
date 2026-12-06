import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { formatPHP } from '@/lib/utils';
import { ListingThumbnail } from '@/components/marketplace/ListingThumbnail';
import {
  Store,
  Star,
  ShieldCheck,
  MessageSquare,
  Users,
  Calendar,
  ShoppingBag,
  Heart,
  MapPin,
  ArrowRight,
  Building2,
  Clock,
  ChevronRight,
} from 'lucide-react';

async function getBusiness(slug: string) {
  return prisma.business.findUnique({
    where: { slug },
    include: {
      owner: { select: { id: true, fullName: true, courseOrDept: true, trustScore: true, avatarUrl: true, bio: true } },
      listings: {
        where: { status: 'ACTIVE' },
        include: { category: { select: { name: true } }, media: { take: 1, orderBy: { order: 'asc' } } },
        orderBy: { createdAt: 'desc' },
        take: 8,
      },
      events: {
        where: { status: 'APPROVED', endsAt: { gte: new Date() } },
        orderBy: { startsAt: 'asc' },
        take: 4,
      },
      supporters: { select: { userId: true } },
      _count: { select: { listings: true, supporters: true, events: true } },
    },
  });
}

async function getSession() {
  const session = await auth();
  return session;
}

export default async function BusinessProfilePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const session = await getSession();
  const business = await getBusiness(slug);

  if (!business) {
    notFound();
  }

  const userId = session?.user ? (session.user as any).id : null;
  const isOwner = userId === business.ownerId;
  const isSupporter = userId ? business.supporters.some(s => s.userId === userId) : false;

  return (
    <div className="min-h-screen bg-[#f5faf6] px-4 py-8">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex items-center justify-between">
          <Link href="/businesses" className="p-2 text-[#4b7a5e] hover:text-[#16a34a] rounded-lg hover:bg-[#f0fdf4] transition-colors">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
          </Link>
        </div>

        {/* Business Hero */}
        <div className="bg-white rounded-3xl border border-[#bbf7d0] overflow-hidden">
          {business.banner ? (
            <div className="relative h-64 w-full">
              <img src={business.banner} alt="" className="w-full h-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0c1f13]/60 to-transparent" />
            </div>
          ) : (
            <div className="h-64 bg-gradient-to-br from-[#dcfce7] to-[#16a34a] flex items-center justify-center">
              <Store className="w-24 h-24 text-white/30" />
            </div>
          )}

          <div className="p-6 md:p-8">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="relative">
                  {business.logo ? (
                    <img src={business.logo} alt={business.name} className="w-20 h-20 rounded-2xl object-cover" />
                  ) : (
                    <div className="w-20 h-20 rounded-2xl bg-[#16a34a] text-white font-bold text-3xl flex items-center justify-center font-mono-data">
                      {business.name.split(' ').map(n => n[0]).join('').slice(0, 2)}
                    </div>
                  )}
                </div>
                <div>
                  <h1 className="font-display text-3xl font-black text-[#0c1f13]">{business.name}</h1>
                  <p className="text-sm text-[#4b7a5e] mt-1">by {business.owner.fullName} · {business.owner.courseOrDept}</p>
                  <div className="flex items-center gap-3 mt-2 text-xs">
                    <span className="flex items-center gap-1 font-mono-data text-xs font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded">
                      <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                      {business.trustScore.toFixed(1)}
                    </span>
                    <span className="flex items-center gap-1 text-[#4b7a5e]">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#16a34a]" />
                      Verified
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {isOwner ? (
                  <span className="px-3 py-1.5 rounded-full bg-[#16a34a] text-white text-xs font-semibold">Your Business</span>
                ) : (
                  <>
                    <button
                      className={`px-4 py-2 rounded-xl font-semibold text-sm transition-colors flex items-center gap-2 ${isSupporter ? 'bg-gray-100 text-gray-500' : 'bg-[#16a34a] text-white hover:bg-[#15803d]'}`}
                      disabled={isSupporter}
                    >
                      <Users className="w-4 h-4" />
                      {isSupporter ? 'Supporting' : 'Support'}
                    </button>
                    <Link
                      href={`/messages?userId=${business.ownerId}`}
                      className="px-4 py-2 rounded-xl border border-[#bbf7d0] text-[#4b7a5e] text-sm font-semibold hover:border-[#16a34a] hover:text-[#16a34a] transition-colors flex items-center gap-2"
                    >
                      <MessageSquare className="w-4 h-4" />
                      Message
                    </Link>
                  </>
                )}
              </div>
            </div>

            {business.description && (
              <div className="mt-6 pt-6 border-t border-[#bbf7d0]/60">
                <p className="text-[#4b7a5e] whitespace-pre-wrap">{business.description}</p>
              </div>
            )}

            {/* Stats */}
            <div className="mt-6 grid grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-[#f0fdf4] border border-[#bbf7d0] text-center">
                <p className="font-display font-black text-2xl text-[#15803d]">{business._count.listings}</p>
                <p className="text-xs text-[#4b7a5e]">Active Listings</p>
              </div>
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-center">
                <p className="font-display font-black text-2xl text-amber-700">{business._count.supporters}</p>
                <p className="text-xs text-[#4b7a5e]">Supporters</p>
              </div>
              <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 text-center">
                <p className="font-display font-black text-2xl text-blue-700">{business._count.events}</p>
                <p className="text-xs text-[#4b7a5e]">Events</p>
              </div>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 border-b border-[#bbf7d0]">
          <Link href={`/businesses/${slug}`} className="px-4 py-2.5 text-sm font-semibold border-b-2 border-[#16a34a] text-[#16a34a]">
            Listings
          </Link>
          <Link href={`/businesses/${slug}/events`} className="px-4 py-2.5 text-sm font-semibold border-b-2 border-transparent text-[#4b7a5e] hover:text-[#0c1f13]">
            Events
          </Link>
          <Link href={`/businesses/${slug}/reviews`} className="px-4 py-2.5 text-sm font-semibold border-b-2 border-transparent text-[#4b7a5e] hover:text-[#0c1f13]">
            Reviews
          </Link>
        </div>

        {/* Listings */}
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold text-[#0c1f13]">Products & Services</h2>
            {isOwner && (
              <Link href="/sell/new" className="px-4 py-2 rounded-xl bg-[#16a34a] text-white text-sm font-semibold hover:bg-[#15803d] transition-colors flex items-center gap-2">
                <ShoppingBag className="w-4 h-4" />
                Add Listing
              </Link>
            )}
          </div>

          {business.listings.length === 0 ? (
            <div className="text-center py-16 space-y-3">
              <ShoppingBag className="w-12 h-12 text-[#bbf7d0] mx-auto" />
              <h3 className="font-display text-lg font-bold text-[#0c1f13]">No listings yet</h3>
              <p className="text-sm text-[#4b7a5e]">This business hasn't added any products or services yet.</p>
              {isOwner && (
                <Link href="/sell/new" className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#16a34a] text-white text-sm font-semibold hover:bg-[#15803d] transition-colors">
                  <ShoppingBag className="w-4 h-4" />
                  Add Your First Listing
                </Link>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {business.listings.map((listing) => (
                <Link key={listing.id} href={`/marketplace/${listing.id}`} className="block">
                  <div className="group rounded-2xl bg-white border border-[#bbf7d0] overflow-hidden hover:shadow-lg hover:border-[#16a34a] transition-all flex flex-col">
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
                        <h3 className="font-semibold text-sm text-[#0c1f13] line-clamp-2 leading-snug group-hover:text-[#16a34a] transition-colors">
                          {listing.title}
                        </h3>
                        <p className="font-mono-data text-base font-black text-[#15803d] mt-1">
                          {formatPHP(listing.priceCentavos)}
                        </p>
                      </div>
                      <div className="pt-2 border-t border-[#bbf7d0]/60 flex items-center justify-between text-xs text-[#4b7a5e]">
                        <span className="font-medium text-[#0c1f13]">{listing.type === 'SERVICE' ? 'Service' : 'Product'}</span>
                        <span className="flex items-center gap-1 font-mono-data text-xs font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded">
                          <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                          {business.trustScore.toFixed(1)}
                        </span>
                      </div>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// Render on request: this page reads live data from the database.
export const dynamic = 'force-dynamic';
