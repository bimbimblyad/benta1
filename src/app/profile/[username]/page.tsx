import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { formatPHP } from '@/lib/utils';
import {
  User,
  ShieldCheck,
  Star,
  Store,
  MessageSquare,
  ShoppingBag,
  Heart,
  Calendar,
  ChevronRight,
  Settings,
  Clock,
  GraduationCap,
  Package,
  ClipboardList,
} from 'lucide-react';
import { SafeAvatarImage, SafeCoverImage } from '@/components/profile/SafeProfileImage';
import { ListingThumbnail } from '@/components/marketplace/ListingThumbnail';
import { getProfileIdentity } from '@/lib/profile';
import UsernameEditor from '@/components/profile/UsernameEditor';

async function getProfileUser(userId: string) {
  return prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      username: true,
      fullName: true,
      email: true,
      role: true,
      status: true,
      courseOrDept: true,
      phone: true,
      avatarUrl: true,
      coverUrl: true,
      bio: true,
      trustScore: true,
      trustInputsJson: true,
      createdAt: true,
      _count: {
        select: {
          listings: true,
          ordersAsBuyer: true,
          ordersAsSeller: true,
          reviewsReceived: true,
          reviewsWritten: true,
        },
      },
      listings: {
        where: { status: 'ACTIVE' },
        include: { category: { select: { name: true } }, media: { take: 1, orderBy: { order: 'asc' } } },
        orderBy: { createdAt: 'desc' },
        take: 6,
      },
      reviewsReceived: {
        include: {
          reviewer: { select: { fullName: true, avatarUrl: true, trustScore: true } },
          order: { select: { orderNumber: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 5,
      },
    },
  });
}

async function getSession() {
  const session = await auth();
  return session;
}

const STATUS_BADGES: Record<string, string> = {
  VERIFIED: 'bg-[#dcfce7] text-[#15803d]',
  PENDING: 'bg-amber-100 text-amber-800',
  REJECTED: 'bg-rose-100 text-rose-700',
  SUSPENDED: 'bg-gray-100 text-gray-700',
};

const ROLE_BADGES: Record<string, string> = {
  STUDENT: 'bg-[#dcfce7] text-[#15803d]',
  EMPLOYEE: 'bg-blue-100 text-blue-800',
  ADMIN: 'bg-amber-100 text-amber-800',
  MODERATOR: 'bg-purple-100 text-purple-800',
};

export default async function ProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  const identity = await getProfileIdentity(username);
  if (!identity) notFound();
  // Old ID-based links resolve to the canonical username URL.
  if (identity.username && identity.username !== username) {
    redirect(`/profile/${encodeURIComponent(identity.username)}`);
  }

  const session = await getSession();
  const user = await getProfileUser(identity.id);

  if (!user) {
    notFound();
  }

  const soldOutCount = await prisma.listing.count({
    where: { sellerId: user.id, status: 'SOLD_OUT' },
  });
  const isOwnProfile = session?.user && (session.user as any).id === user.id;
  const closedNeedsCount = isOwnProfile
    ? await prisma.needThread.count({ where: { authorId: user.id, status: 'CLOSED' } })
    : 0;
  const initials = user.fullName.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();

  return (
    <div className="min-h-screen bg-[#f5faf6] px-4 py-8">
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex items-center justify-between">
          <Link href="/home" className="p-2 text-[#4b7a5e] hover:text-[#16a34a] rounded-lg hover:bg-[#f0fdf4] transition-colors">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
          </Link>
        </div>

        {/* Profile Header */}
        <div className="bg-white rounded-3xl border border-[#bbf7d0] overflow-hidden shadow-sm">
          {/* Cover */}
          <div className="relative h-36 sm:h-44 md:h-52 bg-gradient-to-r from-[#14532d] via-[#15803d] to-[#16a34a]">
            {user.coverUrl ? (
              <SafeCoverImage src={user.coverUrl} className="absolute inset-0 w-full h-full object-cover" />
            ) : null}
            {!user.coverUrl && (
              <div className="absolute inset-0 opacity-20 bg-[radial-gradient(circle_at_1px_1px,white_1px,transparent_0)] [background-size:20px_20px]" />
            )}
            {user.coverUrl && (
              <div className="absolute inset-0 opacity-0" aria-hidden="true" />
            )}
            {isOwnProfile && (
              <>
                <Link
                  href="/settings"
                  className="absolute top-3 right-28 sm:right-32 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/90 backdrop-blur text-[#0c1f13] text-xs font-semibold hover:bg-white shadow-sm transition-colors"
                >
                  <Settings className="w-3.5 h-3.5" />
                  Edit profile
                </Link>
                <UsernameEditor username={user.username || ''} />
              </>
            )}
          </div>

          <div className="px-4 sm:px-6 md:px-8 pb-6 md:pb-8">
            <div className="flex flex-col md:flex-row md:items-end gap-4 md:gap-6 -mt-12 sm:-mt-14">
              <div className="flex-shrink-0 self-center md:self-auto">
                <div className="relative w-24 h-24 sm:w-28 sm:h-28 md:w-32 md:h-32 rounded-full border-4 border-white bg-[#15803d] text-white font-bold text-3xl md:text-4xl flex items-center justify-center font-mono-data shadow-md overflow-hidden">
                  <SafeAvatarImage
                    src={user.avatarUrl}
                    userId={user.id}
                    className="absolute inset-0 w-full h-full object-cover"
                    fallback={<span>{initials}</span>}
                  />
                </div>
              </div>

              <div className="flex-1 min-w-0 text-center md:text-left md:pb-1">
                <div className="flex flex-col md:flex-row md:items-center gap-2 md:gap-3 mb-1.5">
                  <h1 className="font-display text-2xl sm:text-3xl font-black text-[#0c1f13] break-words">{user.fullName}</h1>
                  <div className="flex items-center justify-center md:justify-start gap-2 flex-wrap">
                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${ROLE_BADGES[user.role] || 'bg-gray-100 text-gray-700'}`}>
                      {user.role}
                    </span>
                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${STATUS_BADGES[user.status] || 'bg-gray-100 text-gray-700'}`}>
                      {user.status}
                    </span>
                  </div>
                </div>

                <p className="text-sm text-[#4b7a5e]">{user.courseOrDept}</p>
              </div>

              <div className="flex flex-wrap gap-2 justify-center md:justify-end md:pb-1 shrink-0">
                {!isOwnProfile && (
                  <Link
                    href={`/messages?userId=${user.id}`}
                    className="px-4 py-2 rounded-xl bg-[#15803d] text-white font-semibold text-sm hover:bg-[#14532d] shadow-sm transition-colors flex items-center gap-2"
                  >
                    <MessageSquare className="w-4 h-4" />
                    Message
                  </Link>
                )}
                {isOwnProfile && (
                  <Link
                    href="/settings"
                    className="px-4 py-2 rounded-xl border border-[#bbf7d0] text-[#4b7a5e] font-semibold text-sm hover:border-[#15803d] hover:text-[#15803d] transition-colors flex items-center gap-2"
                  >
                    <Settings className="w-4 h-4" />
                    Settings
                  </Link>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center md:justify-start gap-x-4 gap-y-2 text-xs mt-4">
              {user.status === 'VERIFIED' && (
                <span className="flex items-center gap-1 text-[#4b7a5e]">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#15803d]" />
                  Verified member
                </span>
              )}
              <span className="flex items-center gap-1 text-[#4b7a5e]">
                <Calendar className="w-3.5 h-3.5" />
                Joined {new Date(user.createdAt).toLocaleDateString('en-PH', { month: 'long', year: 'numeric' })}
              </span>
            </div>

            <Link
              href={`/trust-score?user=${encodeURIComponent(user.username || user.id)}`}
              className="mt-5 flex items-center justify-between gap-3 p-4 rounded-2xl bg-[#f0fdf4] dark:bg-[#14251b] border border-[#bbf7d0] group hover:border-[#16a34a] transition-colors"
            >
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#0c1f13] flex items-center gap-2">
                  <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
                  Trust Score
                  <span className="font-display font-black text-lg text-[#15803d]">
                    {user.trustScore.toFixed(1)}
                  </span>
                </p>
                <p className="text-xs text-[#4b7a5e] mt-0.5">
                  {isOwnProfile
                    ? 'See how your score is built from real activity'
                    : 'See how this score is built from real activity'}
                </p>
              </div>
              <span className="text-[#16a34a] font-semibold text-sm group-hover:translate-x-1 transition-transform">View →</span>
            </Link>


            {user.bio && (
              <div className="mt-5 pt-5 border-t border-[#bbf7d0]/60">
                <p className="text-sm text-[#4b7a5e] whitespace-pre-wrap">{user.bio}</p>
              </div>
            )}

          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard label="Listings" value={user._count.listings} icon={<Store className="w-5 h-5" />} color="bg-[#dcfce7] text-[#15803d]" />
          <StatCard label="Purchases" value={user._count.ordersAsBuyer} icon={<ShoppingBag className="w-5 h-5" />} color="bg-blue-100 text-blue-700" />
          <StatCard label="Sales" value={user._count.ordersAsSeller} icon={<ShoppingBag className="w-5 h-5" />} color="bg-purple-100 text-purple-700" />
          <StatCard label="Reviews" value={user._count.reviewsReceived} icon={<Star className="w-5 h-5 fill-amber-500 text-amber-500" />} color="bg-amber-100 text-amber-700" />
        </div>

        {/* Tabs */}
        <div className="flex gap-1 border-b border-[#bbf7d0] overflow-x-auto">
          <Link
            href={`/profile/${username}`}
            className="px-4 py-2.5 text-sm font-semibold border-b-2 border-[#15803d] text-[#15803d] whitespace-nowrap"
          >
            Listings
          </Link>
          <Link
            href={`/profile/${username}/sold`}
            className="px-4 py-2.5 text-sm font-semibold border-b-2 border-transparent text-[#4b7a5e] hover:text-[#0c1f13] whitespace-nowrap inline-flex items-center gap-1.5"
          >
            <Package className="w-4 h-4" />
            Sold out ({soldOutCount})
          </Link>
          {isOwnProfile && (
            <Link
              href={`/profile/${username}/closed-needs`}
              className="px-4 py-2.5 text-sm font-semibold border-b-2 border-transparent text-[#4b7a5e] hover:text-[#0c1f13] whitespace-nowrap inline-flex items-center gap-1.5"
            >
              <ClipboardList className="w-4 h-4" />
              Closed Needs ({closedNeedsCount})
            </Link>
          )}
          <Link
            href={`/profile/${username}/reviews`}
            className="px-4 py-2.5 text-sm font-semibold border-b-2 border-transparent text-[#4b7a5e] hover:text-[#0c1f13] whitespace-nowrap"
          >
            Reviews ({user._count.reviewsReceived})
          </Link>
          {isOwnProfile && (
            <Link
              href="/favorites"
              className="px-4 py-2.5 text-sm font-semibold border-b-2 border-transparent text-[#4b7a5e] hover:text-[#0c1f13] whitespace-nowrap inline-flex items-center gap-1.5"
            >
              <Heart className="w-4 h-4" />
              Wishlist
            </Link>
          )}
        </div>

        {/* Active Listings */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-xl font-bold text-[#0c1f13]">Active Listings</h2>
            {isOwnProfile && (
              <Link href="/sell/new" className="px-3 py-1.5 rounded-xl bg-[#16a34a] text-white text-sm font-semibold hover:bg-[#15803d] transition-colors flex items-center gap-1">
                <ShoppingBag className="w-4 h-4" />
                Add Listing
              </Link>
            )}
          </div>

          {user.listings.length === 0 ? (
            <div className="text-center py-12 space-y-2">
              <ShoppingBag className="w-12 h-12 text-[#bbf7d0] mx-auto" />
              <h3 className="font-display text-lg font-bold text-[#0c1f13]">No active listings</h3>
              <p className="text-sm text-[#4b7a5e]">{isOwnProfile ? 'Start selling by creating your first listing!' : 'This user has no active listings yet.'}</p>
              {isOwnProfile && (
                <Link href="/sell/new" className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#16a34a] text-white text-sm font-semibold hover:bg-[#15803d] transition-colors">
                  <ShoppingBag className="w-4 h-4" />
                  Create Listing
                </Link>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {user.listings.map((listing) => (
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

function StatCard({ label, value, icon, color }: { label: string; value: number; icon: React.ReactNode; color: string }) {
  return (
    <div className="p-4 rounded-2xl bg-white border border-[#bbf7d0] shadow-sm text-center">
      <div className={`p-2 rounded-lg ${color} mx-auto w-fit mb-2`}>{icon}</div>
      <p className="font-display font-black text-2xl text-[#0c1f13]">{value}</p>
      <p className="text-xs text-[#4b7a5e] font-medium mt-1">{label}</p>
    </div>
  );
}

// Render on request: this page reads live data from the database.
export const dynamic = 'force-dynamic';
