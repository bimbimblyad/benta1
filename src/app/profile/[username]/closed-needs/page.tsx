import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, ClipboardList, MessageSquare } from 'lucide-react';
import { formatPHP } from '@/lib/utils';
import { getProfileIdentity } from '@/lib/profile';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Closed needs — e-benTAU' };

export default async function ClosedNeedsPage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  const identity = await getProfileIdentity(username);
  if (!identity) notFound();
  if (identity.username && identity.username !== username) {
    redirect(`/profile/${encodeURIComponent(identity.username)}/closed-needs`);
  }
  const session = await auth();
  const viewerId = session?.user ? (session.user as any).id : null;

  // Closed needs are private — only the author can see their own list.
  if (!viewerId || viewerId !== identity.id) notFound();

  const [user, closedNeeds, soldOutCount] = await Promise.all([
    prisma.user.findUnique({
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
    }),
    prisma.needThread.findMany({
      where: { authorId: username, status: 'CLOSED' },
      orderBy: { updatedAt: 'desc' },
      include: {
        category: { select: { name: true } },
        _count: { select: { comments: true } },
        media: { select: { url: true, kind: true }, orderBy: { order: 'asc' }, take: 1 },
      },
    }),
    prisma.listing.count({ where: { sellerId: username, status: 'SOLD_OUT' } }),
  ]);

  if (!user) notFound();

  return (
    <div className="min-h-screen bg-[#f5faf6] px-4 py-8 sm:py-12">
      <div className="max-w-4xl mx-auto space-y-6">
        <Link
          href={`/profile/${user.username || user.id}`}
          className="inline-flex items-center gap-1 text-sm text-[#4b7a5e] hover:text-[#16a34a] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to profile
        </Link>

        <div className="flex gap-1 border-b border-[#bbf7d0] overflow-x-auto">
          <Link href={`/profile/${user.username || user.id}`} className="px-4 py-2.5 text-sm font-semibold border-b-2 border-transparent text-[#4b7a5e] hover:text-[#0c1f13] whitespace-nowrap">Listings</Link>
          <Link href={`/profile/${user.username || user.id}/sold`} className="px-4 py-2.5 text-sm font-semibold border-b-2 border-transparent text-[#4b7a5e] hover:text-[#0c1f13] whitespace-nowrap">Sold out ({soldOutCount})</Link>
          <Link href={`/profile/${user.username || user.id}/closed-needs`} className="px-4 py-2.5 text-sm font-semibold border-b-2 border-[#15803d] text-[#15803d] whitespace-nowrap inline-flex items-center gap-1.5">
            <ClipboardList className="w-4 h-4" />
            Closed Needs ({closedNeeds.length})
          </Link>
          <Link href={`/profile/${user.username || user.id}/reviews`} className="px-4 py-2.5 text-sm font-semibold border-b-2 border-transparent text-[#4b7a5e] hover:text-[#0c1f13] whitespace-nowrap">Reviews ({user._count.reviewsReceived})</Link>
          <Link href="/favorites" className="px-4 py-2.5 text-sm font-semibold border-b-2 border-transparent text-[#4b7a5e] hover:text-[#0c1f13] whitespace-nowrap">Wishlist</Link>
        </div>

        <header className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-black text-[#0c1f13] flex items-center gap-2">
            <ClipboardList className="w-6 h-6 text-[#16a34a]" />
            Closed needs
          </h1>
          <p className="text-sm text-[#4b7a5e]">
            Your closed need threads. These are private — other users never see them on the Needs Board.
          </p>
        </header>

        {closedNeeds.length === 0 ? (
          <div className="bg-white dark:bg-[#122018] rounded-2xl border border-[#bbf7d0] p-12 text-center">
            <MessageSquare className="w-12 h-12 text-[#bbf7d0] mx-auto mb-3" />
            <h2 className="font-display text-lg font-bold text-[#0c1f13]">No closed needs</h2>
            <p className="text-sm text-[#4b7a5e] mt-1">Needs you close will appear here for your reference only.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {closedNeeds.map((need) => (
              <Link
                key={need.id}
                href={`/needs/${need.id}`}
                className="block bg-white dark:bg-[#122018] rounded-2xl border border-[#bbf7d0] p-4 hover:border-[#16a34a] transition-colors"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="font-semibold text-sm sm:text-base text-[#0c1f13]">{need.title}</h2>
                    <p className="text-xs text-[#4b7a5e] mt-1 line-clamp-2">{need.body}</p>
                  </div>
                  <span className="px-2 py-1 rounded-lg bg-gray-100 text-gray-700 text-[10px] font-bold uppercase tracking-wider">Closed</span>
                </div>
                <div className="flex flex-wrap items-center gap-3 mt-3 pt-3 border-t border-[#bbf7d0]/60 text-xs text-[#4b7a5e]">
                  <span>{need.category?.name || 'Uncategorized'}</span>
                  <span>{need._count.comments} proposal{need._count.comments === 1 ? '' : 's'}</span>
                  {need.budgetMinCentavos != null && <span>{formatPHP(need.budgetMinCentavos)}</span>}
                  <span className="ml-auto text-[#16a34a] font-semibold">View →</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
