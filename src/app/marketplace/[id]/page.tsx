import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ListingGallery } from '@/components/marketplace/ListingGallery';
import { formatPHP } from '@/lib/utils';
import { OtherListings } from '@/components/marketplace/OtherListings';
import { BuyBox } from '@/components/marketplace/BuyBox';
import { ReportButton } from '@/components/marketplace/ReportButton';
import { OwnerListingActions } from '@/components/marketplace/OwnerListingActions';
import { SafeAvatarImage } from '@/components/profile/SafeProfileImage';
import {
  Star,
  MapPin,
  ShieldCheck,
  MessageSquare,
  Flag,
  ChevronRight,
  Eye,
  Building2,
  Package,
  Clock,
  AlertTriangle,
} from 'lucide-react';

interface ListingMedia {
  id: string;
  url: string;
  kind: string;
  order: number;
}

interface ListingData {
  id: string;
  type: string;
  title: string;
  description: string;
  condition: string;
  priceCentavos: number;
  stock: number;
  slots: number;
  turnaroundDays: number;
  status: string;
  views: number;
  meetupSpotIds: string[];
  rejectionReason: string | null;
  sellerId: string;
  businessId: string | null;
  categoryId: string;
  createdAt: Date;
  updatedAt: Date;
  seller: {
    id: string;
    fullName: string;
    courseOrDept: string;
    trustScore: number;
    avatarUrl: string | null;
    bio: string | null;
    socialHandle: string | null;
    createdAt: Date;
  };
  business: {
    id: string;
    name: string;
    slug: string;
    logo: string | null;
    banner: string | null;
    trustScore: number;
  } | null;
  category: {
    id: string;
    name: string;
    slug: string;
  };
  media: ListingMedia[];
  _count: {
    favorites: number;
    orderItems: number;
  };
}

async function getListing(id: string) {
  const listing = await prisma.listing.findUnique({
    where: { id },
    include: {
      seller: {
        select: {
          id: true,
          fullName: true,
          courseOrDept: true,
          trustScore: true,
          avatarUrl: true,
          bio: true,
          socialHandle: true,
          createdAt: true,
        },
      },
      business: {
        select: {
          id: true,
          name: true,
          slug: true,
          logo: true,
          banner: true,
          trustScore: true,
        },
      },
      category: {
        select: { id: true, name: true, slug: true },
      },
      media: {
        select: { id: true, url: true, kind: true, order: true },
        orderBy: { order: 'asc' },
      },
      _count: {
        select: { favorites: true, orderItems: true },
      },
    },
  });

  return listing as ListingData | null;
}

async function getSession() {
  const session = await auth();
  return session;
}

async function checkFavorited(userId: string, listingId: string) {
  const fav = await prisma.favorite.findUnique({
    where: { userId_listingId: { userId, listingId } },
  });
  return !!fav;
}

async function checkInCart(userId: string, listingId: string) {
  const item = await prisma.cartItem.findUnique({
    where: { userId_listingId: { userId, listingId } },
  });
  return !!item;
}

export const dynamic = 'force-dynamic';

const CONDITION_LABELS: Record<string, string> = {
  NEW: 'New',
  USED_GOOD: 'Used – Good',
  USED_FAIR: 'Used – Fair',
  UPCYCLED: 'Upcycled',
  DIGITAL: 'Digital',
};

const STATUS_LABELS: Record<string, string> = {
  PENDING_REVIEW: 'Pending review',
  ACTIVE: 'Active',
  REJECTED: 'Needs changes',
  SOLD_OUT: 'Sold Out',
  HIDDEN: 'Hidden',
  DRAFT: 'Draft',
  REMOVED: 'Removed',
};

export default async function MarketplaceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await getSession();
  const listing = await getListing(id);

  if (!listing) {
    notFound();
  }

  const isOwner = session?.user && (session.user as any).id === listing.sellerId;
  const isAdmin = session?.user && (session.user as any).role === 'ADMIN';
  const canEdit = isOwner || isAdmin;

  // Pending/rejected/hidden listings are private. Sold-out items stay
  // viewable so buyers can see what a seller has already sold.
  if (
    listing.status !== 'ACTIVE' &&
    listing.status !== 'SOLD_OUT' &&
    !isOwner &&
    !isAdmin
  ) {
    notFound();
  }

  const isFavorited = session?.user ? await checkFavorited((session.user as any).id, id) : false;
  const inCart = session?.user ? await checkInCart((session.user as any).id, id) : false;

  const meetupSpotIds = Array.isArray(listing.meetupSpotIds) ? listing.meetupSpotIds : [];
  const meetupSpots = meetupSpotIds.length > 0
    ? await prisma.safeSpot.findMany({
        where: { id: { in: meetupSpotIds } },
        select: { id: true, name: true },
      })
    : [];
  const meetupSpotNames = meetupSpotIds.map((spotId) => meetupSpots.find((s) => s.id === spotId)?.name ?? 'Verified campus spot');

  const conditionLabel = CONDITION_LABELS[listing.condition] || listing.condition;
  const statusLabel = STATUS_LABELS[listing.status] || listing.status;

  return (
    <div className="min-h-screen bg-[#f5faf6]">
      {/* Breadcrumb */}
      <nav className="bg-white border-b border-[#bbf7d0] px-4 sm:px-6 lg:px-8 py-3" aria-label="Breadcrumb">
        <ol className="max-w-7xl mx-auto flex items-center gap-2 text-sm text-[#4b7a5e]">
          <li>
            <Link href="/" className="hover:text-[#16a34a] transition-colors flex items-center gap-1">
              <span className="font-display font-semibold">e-benTAU</span>
            </Link>
          </li>
          <li className="flex items-center gap-2">
            <ChevronRight className="w-4 h-4" />
            <Link href="/marketplace" className="hover:text-[#16a34a] transition-colors">Marketplace</Link>
          </li>
          <li className="flex items-center gap-2">
            <ChevronRight className="w-4 h-4" />
            <Link href={`/marketplace?category=${encodeURIComponent(listing.category.name)}`} className="hover:text-[#16a34a] transition-colors">
              {listing.category.name}
            </Link>
          </li>
          <li className="flex items-center gap-2">
            <ChevronRight className="w-4 h-4" />
            <span className="text-[#0c1f13] font-medium truncate max-w-[200px]">{listing.title}</span>
          </li>
        </ol>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Review status */}
        {listing.status === 'PENDING_REVIEW' && (isOwner || isAdmin) && (
          <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 flex items-start gap-3">
            <Clock className="w-5 h-5 text-amber-700 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-sm text-amber-900">Waiting for admin review</p>
              <p className="text-xs text-amber-800 mt-1">
                This listing is not visible in the marketplace yet. Only you and admins can see this page
                until it is approved.
              </p>
            </div>
          </div>
        )}
        {listing.status === 'REJECTED' && (isOwner || isAdmin) && (
          <div className="mb-6 rounded-2xl border border-rose-200 bg-rose-50 p-4 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-rose-700 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-sm text-rose-900">This listing needs changes</p>
              <p className="text-xs text-rose-800 mt-1">
                {listing.rejectionReason || 'An admin asked for changes before this listing can go live.'}
              </p>
              <Link href={`/sell/${listing.id}/edit`} className="text-xs font-semibold text-rose-800 underline mt-2 inline-block">
                Edit listing and resubmit →
              </Link>
            </div>
          </div>
        )}

        {/* Owner/Admin Actions */}
        {(isOwner || isAdmin) && (
          <div className="mb-6 flex items-center justify-end gap-2">
            <Link
              href={`/sell/${listing.id}/edit`}
              className="px-4 py-2 rounded-xl bg-[#16a34a] text-white text-sm font-semibold hover:bg-[#15803d] shadow-sm transition-colors flex items-center gap-2"
            >
              <Package className="w-4 h-4" />
              Edit Listing
            </Link>
            {listing.status === 'ACTIVE' && (
              <OwnerListingActions listingId={listing.id} status={listing.status} />
            )}
            {(listing.status === 'HIDDEN' || listing.status === 'SOLD_OUT') && (
              <OwnerListingActions listingId={listing.id} status={listing.status} />
            )}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left: Gallery & Details */}
          <div className="lg:col-span-2 space-y-6">
            {/* Gallery */}
            <div className="bg-white rounded-2xl border border-[#bbf7d0] overflow-hidden">
              <ListingGallery
                media={listing.media.map((m) => ({ id: m.id, url: m.url, kind: m.kind, order: m.order }))}
                title={listing.title}
              />
            </div>

            {/* Category, Condition, Status Tags */}
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/marketplace?category=${encodeURIComponent(listing.category.name)}`}
                className="px-3 py-1 rounded-full bg-[#dcfce7] text-[#15803d] text-[11px] font-bold uppercase tracking-wider hover:bg-[#bbf7d0] transition-colors"
              >
                {listing.category.name}
              </Link>
              <span className="px-3 py-1 rounded-full bg-[#f0fdf4] text-[#15803d] text-[11px] font-semibold">
                {conditionLabel}
              </span>
              <span className={`px-3 py-1 rounded-full text-[11px] font-semibold ${
                listing.status === 'ACTIVE' ? 'bg-[#dcfce7] text-[#15803d]' :
                listing.status === 'PENDING_REVIEW' ? 'bg-amber-100 text-amber-800' :
                listing.status === 'REJECTED' ? 'bg-rose-100 text-rose-700' :
                listing.status === 'SOLD_OUT' ? 'bg-rose-100 text-rose-700' :
                listing.status === 'HIDDEN' ? 'bg-amber-100 text-amber-700' :
                'bg-gray-100 text-gray-700'
              }`}>
                {statusLabel}
              </span>
              {listing.business && (
                <Link
                  href={`/businesses/${listing.business.slug}`}
                  className="px-3 py-1 rounded-full bg-amber-50 text-amber-700 text-[11px] font-semibold hover:bg-amber-100 transition-colors flex items-center gap-1"
                >
                  <Building2 className="w-3 h-3" />
                  {listing.business.name}
                </Link>
              )}
            </div>

            {/* Title & Price */}
            <div className="space-y-2">
              <h1 className="font-display text-3xl font-black text-[#0c1f13]">{listing.title}</h1>
              <p className="font-mono-data text-3xl font-black text-[#15803d]">{formatPHP(listing.priceCentavos)}</p>
            </div>

            {/* Seller Card */}
            <div className="p-4 rounded-xl bg-white border border-[#bbf7d0] flex items-center gap-4">
              <div className="relative w-14 h-14 rounded-full bg-[#16a34a] text-white font-bold text-lg flex items-center justify-center font-mono-data overflow-hidden shrink-0">
                <SafeAvatarImage
                  src={listing.seller.avatarUrl}
                  userId={listing.seller.id}
                  className="absolute inset-0 w-full h-full object-cover"
                  fallback={<span>{listing.seller.fullName.split(' ').map(n => n[0]).join('').slice(0, 2)}</span>}
                />
              </div>
              <div className="flex-1 min-w-0">
                <Link href={`/profile/${listing.seller.id}`} className="font-semibold text-base text-[#0c1f13] hover:text-[#16a34a] transition-colors">
                  {listing.seller.fullName}
                </Link>
                <p className="text-sm text-[#4b7a5e]">{listing.seller.courseOrDept}</p>
                <div className="flex items-center gap-3 mt-2 text-sm">
                  <span className="flex items-center gap-1 font-mono-data text-xs font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded">
                    <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                    {listing.seller.trustScore.toFixed(1)}
                  </span>
                  <span className="flex items-center gap-1 text-[#4b7a5e]">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#16a34a]" />
                    Verified
                  </span>
                  <span className="flex items-center gap-1 text-[#4b7a5e]">
                    <Eye className="w-3.5 h-3.5" />
                    {listing.views} views
                  </span>
                </div>
              </div>
              {!isOwner && (
                <Link
                  href={`/messages?userId=${listing.seller.id}`}
                  className="px-4 py-2 rounded-xl bg-[#16a34a] text-white text-sm font-semibold hover:bg-[#15803d] shadow-sm transition-colors flex items-center gap-2"
                >
                  <MessageSquare className="w-4 h-4" />
                  Message
                </Link>
              )}
            </div>

            {/* Description */}
            <div className="bg-white rounded-2xl border border-[#bbf7d0] p-6">
              <h2 className="font-display text-lg font-bold text-[#0c1f13] mb-4">Description</h2>
              <div className="prose prose-sm max-w-none text-[#4b7a5e] whitespace-pre-wrap">
                {listing.description}
              </div>
            </div>

            {/* Meetup Spots */}
            {meetupSpotNames.length > 0 && (
              <div className="bg-white rounded-2xl border border-[#bbf7d0] p-6">
                <h2 className="font-display text-lg font-bold text-[#0c1f13] mb-4 flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-[#16a34a]" />
                  Preferred Meetup Spot{meetupSpotNames.length > 1 ? 's' : ''}
                </h2>
                <p className="text-sm text-[#4b7a5e] mb-3">
                  {meetupSpotNames.length > 1
                    ? 'This seller prefers to meet at these safe campus locations:'
                    : 'This seller prefers to meet at this safe campus location:'}
                </p>
                <div className="flex flex-wrap gap-2">
                  {meetupSpotNames.map((name, idx) => (
                    <span key={`${name}-${idx}`} className="px-3 py-1.5 rounded-full bg-[#f0fdf4] text-[#16a34a] text-sm font-medium border border-[#bbf7d0] flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" />
                      {name}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Report Button */}
            <div className="bg-white rounded-2xl border border-[#bbf7d0] p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Flag className="w-6 h-6 text-rose-500" />
                <div>
                  <p className="font-semibold text-sm text-[#0c1f13]">See something wrong?</p>
                  <p className="text-xs text-[#4b7a5e]">Report this listing for scams, fake items, or policy violations.</p>
                </div>
              </div>
              <ReportButton targetType="LISTING" targetId={listing.id} targetLabel={listing.title} />
            </div>
          </div>

          {/* Right: Buy Box */}
          <div className="lg:col-span-1">
            <div className="sticky top-24 bg-white rounded-2xl border border-[#bbf7d0] p-6 shadow-sm space-y-4">
              {/* Price */}
              <div className="border-b border-[#bbf7d0] pb-4">
                <p className="font-mono-data text-2xl font-black text-[#15803d]">{formatPHP(listing.priceCentavos)}</p>
                <p className="text-xs text-[#4b7a5e]">Price is fixed. No hidden fees.</p>
              </div>

              {/* Stock/Availability */}
              {listing.type === 'PRODUCT' && (
                <div className="flex items-center justify-between text-sm">
                  <span className="text-[#4b7a5e]">Stock:</span>
                  <span className="font-semibold text-[#0c1f13]">{listing.stock} available</span>
                </div>
              )}
              {listing.type === 'SERVICE' && (
                <div className="space-y-2 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-[#4b7a5e]">Open Slots:</span>
                    <span className="font-semibold text-[#0c1f13]">{listing.slots > 0 ? listing.slots : 'Unlimited'}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#4b7a5e]">Turnaround:</span>
                    <span className="font-semibold text-[#0c1f13]">{listing.turnaroundDays} day(s)</span>
                  </div>
                </div>
              )}

              {/* Actions */}
              {listing.status !== 'ACTIVE' ? (
                <div className="rounded-xl border border-[#bbf7d0] bg-[#f0fdf4] p-4 text-center">
                  <p className="text-sm font-semibold text-[#0c1f13]">Not available for purchase yet</p>
                  <p className="text-xs text-[#4b7a5e] mt-1">
                    {listing.status === 'PENDING_REVIEW'
                      ? 'This listing will accept orders once an admin approves it.'
                      : 'This listing is not currently accepting orders.'}
                  </p>
                </div>
              ) : session?.user && (session.user as any).status === 'VERIFIED' && (session.user as any).id !== listing.sellerId ? (
                <>
                  <BuyBox
                    listingId={listing.id}
                    title={listing.title}
                    type={listing.type}
                    status={listing.status}
                    stock={listing.stock}
                    initialFavorited={isFavorited}
                    initialInCart={inCart}
                  />
                </>
              ) : session?.user ? (
                <div className="space-y-3 text-center">
                  <p className="text-sm text-[#4b7a5e]">
                    {(session.user as any).id === listing.sellerId
                      ? 'This is your listing.'
                      : 'Your account must be verified before you can buy.'}
                  </p>
                  {(session.user as any).id !== listing.sellerId && (
                    <Link
                      href="/verify-email"
                      className="w-full py-3 px-4 rounded-xl bg-[#16a34a] text-white text-sm font-semibold hover:bg-[#15803d] shadow-sm transition-colors inline-block"
                    >
                      Check verification status
                    </Link>
                  )}
                </div>
              ) : (
                <div className="space-y-3 text-center">
                  <p className="text-sm text-[#4b7a5e]">Sign in to buy, save, or message the seller.</p>
                  <Link
                    href="/login"
                    className="w-full py-3 px-4 rounded-xl bg-[#16a34a] text-white text-sm font-semibold hover:bg-[#15803d] shadow-sm transition-colors inline-block"
                  >
                    Sign In
                  </Link>
                  <Link
                    href="/register"
                    className="w-full py-3 px-4 rounded-xl border border-[#bbf7d0] text-[#4b7a5e] text-sm font-semibold hover:border-[#16a34a] hover:text-[#16a34a] transition-colors inline-block"
                  >
                    Create Account
                  </Link>
                </div>
              )}


            </div>
          </div>
        </div>

        {/* Seller's Other Listings */}
        <section className="mt-16">
          <div className="flex items-center justify-between mb-6">
            <h2 className="font-display text-2xl font-bold text-[#0c1f13]">More from this seller</h2>
            <Link
              href={`/profile/${listing.seller.id}`}
              className="text-sm font-semibold text-[#16a34a] hover:underline"
            >
              View all listings →
            </Link>
          </div>

          <OtherListings sellerId={listing.sellerId} excludeId={listing.id} />
        </section>
      </main>
    </div>
  );
}