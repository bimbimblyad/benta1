import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ShieldCheck, ShoppingBag, Clock, CheckCircle2, XCircle, Image as ImageIcon, AlertTriangle } from 'lucide-react';
import { formatPHP } from '@/lib/utils';
import ListingReviewActions from '@/components/admin/ListingReviewActions';

export const dynamic = 'force-dynamic';

const STATUS_STYLES: Record<string, string> = {
  PENDING_REVIEW: 'bg-amber-100 text-amber-800',
  ACTIVE: 'bg-[#dcfce7] text-[#15803d]',
  REJECTED: 'bg-rose-100 text-rose-700',
  DRAFT: 'bg-gray-100 text-gray-700',
  HIDDEN: 'bg-amber-100 text-amber-700',
  SOLD_OUT: 'bg-gray-100 text-gray-700',
  REMOVED: 'bg-rose-100 text-rose-700',
};

const STATUS_LABELS: Record<string, string> = {
  PENDING_REVIEW: 'Pending review',
  ACTIVE: 'Active',
  REJECTED: 'Rejected',
  DRAFT: 'Draft',
  HIDDEN: 'Hidden',
  SOLD_OUT: 'Sold out',
  REMOVED: 'Removed',
};

const FILTERS = ['All', 'PENDING_REVIEW', 'ACTIVE', 'REJECTED', 'DRAFT', 'HIDDEN', 'SOLD_OUT', 'REMOVED'];

export default async function AdminListingsPage({ searchParams }: { searchParams: { status?: string } }) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== 'ADMIN') {
    redirect('/home');
  }

  const status = searchParams.status;

  const [pendingListings, listings] = await Promise.all([
    prisma.listing.findMany({
      where: { status: 'PENDING_REVIEW' },
      include: {
        seller: { select: { id: true, fullName: true, email: true } },
        category: { select: { name: true } },
        media: { take: 1, orderBy: { order: 'asc' }, select: { url: true, kind: true } },
      },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.listing.findMany({
      where: status && status !== 'All' ? { status: status as any } : {},
      include: {
        seller: { select: { id: true, fullName: true } },
        category: { select: { name: true } },
        _count: { select: { orderItems: true, favorites: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    }),
  ]);

  const showQueue = pendingListings.length > 0 && (!status || status === 'All' || status === 'PENDING_REVIEW');
  const tableListings = !status || status === 'All'
    ? listings.filter((listing) => listing.status !== 'PENDING_REVIEW')
    : listings;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link href="/admin" className="text-sm text-[#4b7a5e] hover:text-[#16a34a] mb-2 inline-flex items-center gap-1">
            <ShieldCheck className="w-4 h-4" />
            Admin Dashboard
          </Link>
          <h1 className="font-display text-3xl font-black text-[#0c1f13]">Listings</h1>
          <p className="text-sm text-[#4b7a5e] mt-1">
            Review new listings before they appear in the marketplace.
          </p>
        </div>
        <span className="px-3 py-1.5 rounded-full bg-amber-100 text-amber-800 text-xs font-bold uppercase tracking-wider font-mono-data flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5" />
          {pendingListings.length} waiting for review
        </span>
      </div>

      {/* Review queue */}
      {showQueue && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold text-[#0c1f13] flex items-center gap-2">
              <Clock className="w-5 h-5 text-amber-600" />
              Review queue ({pendingListings.length})
            </h2>
            <p className="text-xs text-[#4b7a5e]">Newest submissions are reviewed before the marketplace shows them.</p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {pendingListings.map((listing) => (
              <article key={listing.id} className="bg-white rounded-2xl border border-amber-200 p-5 shadow-sm space-y-4">
                <div className="flex gap-4">
                  <div className="w-20 h-20 rounded-xl overflow-hidden bg-[#f0fdf4] flex-shrink-0 border border-[#bbf7d0]">
                    {listing.media[0] ? (
                      listing.media[0].kind === 'VIDEO' ? (
                        <video src={listing.media[0].url} className="w-full h-full object-cover" muted />
                      ) : (
                        <img src={listing.media[0].url} alt="" className="w-full h-full object-cover" />
                      )
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[#bbf7d0]">
                        <ImageIcon className="w-6 h-6" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/marketplace/${listing.id}`}
                      className="font-semibold text-[#0c1f13] hover:text-[#16a34a] line-clamp-1"
                    >
                      {listing.title}
                    </Link>
                    <p className="text-xs text-[#4b7a5e] mt-0.5">
                      {listing.category.name} · {listing.type === 'PRODUCT' ? 'Product' : 'Service'} ·{' '}
                      <span className="font-mono-data font-semibold text-[#15803d]">{formatPHP(listing.priceCentavos)}</span>
                    </p>
                    <p className="text-xs text-[#4b7a5e] mt-1">
                      by{' '}
                      <Link href={`/admin/users/${listing.seller.id}`} className="font-medium hover:text-[#16a34a]">
                        {listing.seller.fullName}
                      </Link>{' '}
                      · {new Date(listing.createdAt).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })}
                    </p>
                  </div>
                </div>

                <p className="text-sm text-[#4b7a5e] line-clamp-2">{listing.description}</p>

                <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#4b7a5e]">
                  <span className="inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#16a34a]" />
                    {listing.condition.replace('_', ' ').toLowerCase()}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <ShoppingBag className="w-3.5 h-3.5" />
                    {listing.type === 'PRODUCT' ? `${listing.stock} in stock` : `${listing.slots || '∞'} slots`}
                  </span>
                  <Link href={`/marketplace/${listing.id}`} className="font-semibold text-[#16a34a] hover:underline">
                    View full listing →
                  </Link>
                </div>

                <ListingReviewActions listingId={listing.id} listingTitle={listing.title} />
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Filters */}
      <div className="flex flex-wrap gap-2 pt-2">
        {FILTERS.map((option) => {
          const active = (status ?? 'All') === option;
          return (
            <Link
              key={option}
              href={option === 'All' ? '/admin/listings' : `/admin/listings?status=${option}`}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                active
                  ? 'bg-[#16a34a] text-white border-[#16a34a]'
                  : 'bg-white text-[#4b7a5e] border-[#bbf7d0] hover:border-[#16a34a]'
              }`}
            >
              {STATUS_LABELS[option] || option}
              {option === 'PENDING_REVIEW' && pendingListings.length > 0 && (
                <span className={`ml-1.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold ${active ? 'bg-white/25' : 'bg-amber-100 text-amber-800'}`}>
                  {pendingListings.length}
                </span>
              )}
            </Link>
          );
        })}
      </div>

      {/* All other listings */}
      {tableListings.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#bbf7d0] p-12 text-center">
          <ShoppingBag className="w-12 h-12 text-[#bbf7d0] mx-auto mb-2" />
          <p className="text-sm text-[#4b7a5e]">No listings match this filter.</p>
        </div>
      ) : (
        <div className="overflow-x-auto bg-white rounded-2xl border border-[#bbf7d0]">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="text-left text-xs font-semibold text-[#4b7a5e] uppercase tracking-wider border-b border-[#bbf7d0]">
                <th className="py-3 px-4">Listing</th>
                <th className="py-3 px-4">Seller</th>
                <th className="py-3 px-4">Price</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#bbf7d0]/60">
              {tableListings.map((listing) => (
                <tr key={listing.id} className="hover:bg-[#f0fdf4] align-top">
                  <td className="py-3 px-4">
                    <Link href={`/marketplace/${listing.id}`} className="font-medium text-[#0c1f13] hover:text-[#16a34a] line-clamp-1">
                      {listing.title}
                    </Link>
                    <span className="text-xs text-[#4b7a5e]">{listing.category.name} · {listing.type}</span>
                    {listing.status === 'REJECTED' && listing.rejectionReason && (
                      <p className="mt-1 inline-flex items-start gap-1 text-[11px] text-rose-600">
                        <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                        {listing.rejectionReason}
                      </p>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <Link href={`/admin/users/${listing.seller.id}`} className="text-[#0c1f13] hover:text-[#16a34a]">
                      {listing.seller.fullName}
                    </Link>
                  </td>
                  <td className="py-3 px-4 font-mono-data font-semibold text-[#15803d]">{formatPHP(listing.priceCentavos)}</td>
                  <td className="py-3 px-4">
                    <span className={`px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${STATUS_STYLES[listing.status] ?? 'bg-gray-100 text-gray-700'}`}>
                      {STATUS_LABELS[listing.status] || listing.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-xs text-[#4b7a5e]">
                    {new Date(listing.createdAt).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
