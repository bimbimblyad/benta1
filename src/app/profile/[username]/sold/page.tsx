import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, ClipboardList, Heart, Package, ShoppingBag } from 'lucide-react';
import { formatPHP } from '@/lib/utils';
import { ListingThumbnail } from '@/components/marketplace/ListingThumbnail';
import { getProfileIdentity } from '@/lib/profile';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Sold out items — e-benTAU' };

export default async function SoldOutPage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  const identity = await getProfileIdentity(username);
  if (!identity) notFound();
  if (identity.username && identity.username !== username) {
    redirect(`/profile/${encodeURIComponent(identity.username)}/sold`);
  }
  const session = await auth();

  const user = await prisma.user.findUnique({
    where: { id: identity.id },
    select: {
      id: true,
      username: true,
      fullName: true,
      courseOrDept: true,
      trustScore: true,
      status: true,
      _count: { select: { reviewsReceived: true } },
    },
  });

  if (!user) notFound();

  const soldOutListings = await prisma.listing.findMany({
    where: { sellerId: user.id, status: 'SOLD_OUT' },
    orderBy: { updatedAt: 'desc' },
    include: {
      category: { select: { name: true } },
      media: { select: { url: true, kind: true }, orderBy: { order: 'asc' } },
    },
  });

  const isOwn = session?.user && (session.user as any).id === user.id;
  const closedNeedsCount = isOwn
    ? await prisma.needThread.count({ where: { authorId: user.id, status: 'CLOSED' } })
    : 0;

  return (
    <div className="min-h-screen bg-[#f5faf6] px-4 py-8 sm:py-12">
      <div className="max-w-5xl mx-auto space-y-6">
        <Link
          href={`/profile/${user.username || user.id}`}
          className="inline-flex items-center gap-1 text-sm text-[#4b7a5e] hover:text-[#16a34a] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to profile
        </Link>

        <div className="flex gap-1 border-b border-[#bbf7d0] overflow-x-auto">
          <Link
            href={`/profile/${user.username || user.id}`}
            className="px-4 py-2.5 text-sm font-semibold border-b-2 border-transparent text-[#4b7a5e] hover:text-[#0c1f13] whitespace-nowrap"
          >
            Listings
          </Link>
          <Link
            href={`/profile/${user.username || user.id}/sold`}
            className="px-4 py-2.5 text-sm font-semibold border-b-2 border-[#15803d] text-[#15803d] whitespace-nowrap inline-flex items-center gap-1.5"
          >
            <Package className="w-4 h-4" />
            Sold out ({soldOutListings.length})
          </Link>
          {isOwn && (
            <Link href={`/profile/${user.username || user.id}/closed-needs`} className="px-4 py-2.5 text-sm font-semibold border-b-2 border-transparent text-[#4b7a5e] hover:text-[#0c1f13] whitespace-nowrap inline-flex items-center gap-1.5">
              <ClipboardList className="w-4 h-4" />
              Closed Needs ({closedNeedsCount})
            </Link>
          )}
          <Link
            href={`/profile/${user.username || user.id}/reviews`}
            className="px-4 py-2.5 text-sm font-semibold border-b-2 border-transparent text-[#4b7a5e] hover:text-[#0c1f13] whitespace-nowrap"
          >
            Reviews ({user._count.reviewsReceived})
          </Link>
          {isOwn && (
            <Link
              href="/favorites"
              className="px-4 py-2.5 text-sm font-semibold border-b-2 border-transparent text-[#4b7a5e] hover:text-[#0c1f13] whitespace-nowrap inline-flex items-center gap-1.5"
            >
              <Heart className="w-4 h-4" />
              Wishlist
            </Link>
          )}
        </div>

        <header className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-black text-[#0c1f13] flex items-center gap-2">
            <Package className="w-6 h-6 text-[#16a34a]" />
            Sold out items
          </h1>
          <p className="text-sm text-[#4b7a5e]">
            {isOwn ? 'Items you have marked as sold.' : `Items ${user.fullName} has already sold.`}{' '}
            {soldOutListings.length} item{soldOutListings.length === 1 ? '' : 's'}.
          </p>
        </header>

        {soldOutListings.length === 0 ? (
          <div className="bg-white dark:bg-[#122018] rounded-2xl border border-[#bbf7d0] p-12 text-center">
            <ShoppingBag className="w-12 h-12 text-[#bbf7d0] mx-auto mb-3" />
            <h2 className="font-display text-lg font-bold text-[#0c1f13]">No sold out items yet</h2>
            <p className="text-sm text-[#4b7a5e] mt-1">
              {isOwn
                ? 'Items you mark as sold will appear here.'
                : 'This seller has no sold out items yet.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {soldOutListings.map((listing) => (
              <Link
                key={listing.id}
                href={`/marketplace/${listing.id}`}
                className="group bg-white dark:bg-[#122018] rounded-2xl border border-[#bbf7d0] overflow-hidden hover:border-[#16a34a] transition-colors"
              >
                <div className="relative aspect-[4/3] bg-[#f0fdf4]">
                  <ListingThumbnail media={listing.media} title={listing.title} />
                  <span className="absolute top-2 left-2 px-2 py-1 rounded-lg bg-rose-600 text-white text-[10px] font-bold uppercase tracking-wider">
                    Sold out
                  </span>
                </div>
                <div className="p-4 space-y-2">
                  <p className="font-mono-data text-[10px] uppercase tracking-wider text-[#4b7a5e]">
                    {listing.category?.name || 'Uncategorized'}
                  </p>
                  <h3 className="font-semibold text-sm text-[#0c1f13] line-clamp-2 group-hover:text-[#16a34a] transition-colors">
                    {listing.title}
                  </h3>
                  <div className="flex items-center justify-between pt-1">
                    <span className="font-mono-data font-black text-[#15803d]">
                      {formatPHP(listing.priceCentavos)}
                    </span>
                    <span className="text-xs text-[#16a34a] font-semibold">View details →</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
