import { prisma } from '@/lib/prisma';
import { auth } from '@/auth';
import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { Star, ArrowLeft, MessageSquare, ShieldCheck, Heart, Package, ClipboardList } from 'lucide-react';
import { calculateTrustScore } from '@/lib/trust/calculateTrustScore';
import { SafeAvatarImage } from '@/components/profile/SafeProfileImage';
import { getProfileIdentity } from '@/lib/profile';

export const dynamic = 'force-dynamic';

async function getProfile(userId: string) {
  return prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      username: true,
      fullName: true,
      courseOrDept: true,
      trustScore: true,
      status: true,
      avatarUrl: true,
      _count: { select: { reviewsReceived: true } },
      reviewsReceived: {
        orderBy: { createdAt: 'desc' },
        include: {
          reviewer: { select: { id: true, username: true, fullName: true, avatarUrl: true, trustScore: true, courseOrDept: true } },
          order: {
            select: {
              items: { take: 1, select: { titleSnapshot: true } },
            },
          },
        },
      },
    },
  });
}

export default async function ProfileReviewsPage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const identity = await getProfileIdentity(username);
  if (!identity) notFound();
  if (identity.username && identity.username !== username) {
    redirect(`/profile/${encodeURIComponent(identity.username)}/reviews`);
  }
  const [session, user] = await Promise.all([auth(), getProfile(identity.id)]);

  if (!user) notFound();
  const soldOutCount = await prisma.listing.count({
    where: { sellerId: user.id, status: 'SOLD_OUT' },
  });
  const isOwnProfile = !!session?.user && (session.user as any).id === user.id;
  const closedNeedsCount = isOwnProfile
    ? await prisma.needThread.count({ where: { authorId: user.id, status: 'CLOSED' } })
    : 0;

  const reviews = user.reviewsReceived;
  const average = reviews.length
    ? Math.round((reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length) * 10) / 10
    : 0;
  const trust = await calculateTrustScore(user.id);

  return (
    <div className="min-h-screen bg-[#f5faf6] px-4 py-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <Link href={`/profile/${user.username || user.id}`} className="inline-flex items-center gap-1 text-sm text-[#4b7a5e] hover:text-[#16a34a]">
          <ArrowLeft className="w-4 h-4" />
          Back to {user.fullName}
        </Link>

        <ProfileHeader user={user} />

        <div className="flex gap-1 border-b border-[#bbf7d0] overflow-x-auto">
          <Link href={`/profile/${user.username || user.id}`} className="px-4 py-2.5 text-sm font-semibold border-b-2 border-transparent text-[#4b7a5e] hover:text-[#0c1f13] whitespace-nowrap">
            Listings
          </Link>
          <Link href={`/profile/${user.username || user.id}/sold`} className="px-4 py-2.5 text-sm font-semibold border-b-2 border-transparent text-[#4b7a5e] hover:text-[#0c1f13] whitespace-nowrap inline-flex items-center gap-1.5">
            <Package className="w-4 h-4" />
            Sold out ({soldOutCount})
          </Link>
          {isOwnProfile && (
            <Link href={`/profile/${user.username || user.id}/closed-needs`} className="px-4 py-2.5 text-sm font-semibold border-b-2 border-transparent text-[#4b7a5e] hover:text-[#0c1f13] whitespace-nowrap inline-flex items-center gap-1.5">
              <ClipboardList className="w-4 h-4" />
              Closed Needs ({closedNeedsCount})
            </Link>
          )}
          <Link href={`/profile/${user.username || user.id}/reviews`} className="px-4 py-2.5 text-sm font-semibold border-b-2 border-[#15803d] text-[#15803d] whitespace-nowrap">
            Reviews ({user._count.reviewsReceived})
          </Link>
          {isOwnProfile && (
            <Link href="/favorites" className="px-4 py-2.5 text-sm font-semibold border-b-2 border-transparent text-[#4b7a5e] hover:text-[#0c1f13] whitespace-nowrap inline-flex items-center gap-1.5">
              <Heart className="w-4 h-4" />
              Wishlist
            </Link>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-[#bbf7d0] p-5 space-y-3">
          <div className="flex items-center gap-4">
            <p className="font-display font-black text-4xl text-[#0c1f13]">{(average || user.trustScore).toFixed(1)}</p>
            <div>
              <Stars rating={Math.round(average || user.trustScore)} />
              <p className="text-xs text-[#4b7a5e] mt-1">
                {reviews.length ? `Based on ${reviews.length} review${reviews.length === 1 ? '' : 's'} (avg ${average.toFixed(1)}★)` : 'No reviews yet'}
              </p>
              <p className="text-xs font-semibold text-[#15803d] mt-0.5">Current trust score: {trust.trustScore.toFixed(1)}/5</p>
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#f0fdf4] border border-[#bbf7d0] text-xs text-[#4b7a5e] space-y-1">
            <p className="font-semibold text-[#0c1f13]">How ratings affect trust score</p>
            <p>1–5★ reviews feed the ratings component (25% weight, Bayesian average against the campus average). Other factors: verified identity (20%), completed seller orders (15%), replies within 24h (15%), disputes (10%), activity (10%), and tenure (5%).</p>
            <p className="text-[11px]">Inputs now: {trust.inputs.reviewCount} review(s), {trust.inputs.completedOrdersAsSeller}/{trust.inputs.totalOrdersAsSeller} completed seller orders, {trust.inputs.accountAgeDays} days old.</p>
          </div>
        </div>

        {reviews.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#bbf7d0] p-12 text-center space-y-2">
            <Star className="w-12 h-12 text-[#bbf7d0] mx-auto" />
            <h2 className="font-display text-lg font-bold text-[#0c1f13]">No reviews yet</h2>
            <p className="text-sm text-[#4b7a5e]">Reviews appear after a completed order.</p>
          </div>
        ) : (
          <ul className="space-y-4">
            {reviews.map((review) => (
              <li key={review.id} className="bg-white rounded-2xl border border-[#bbf7d0] p-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-[#16a34a] text-white text-sm font-bold flex items-center justify-center overflow-hidden">
                      <SafeAvatarImage
                        src={review.reviewer.avatarUrl}
                        userId={review.reviewer.id}
                        className="w-full h-full object-cover"
                        fallback={
                          review.reviewer.fullName.split(' ').map((n) => n[0]).join('').slice(0, 2)
                        }
                      />
                    </div>
                    <div>
                      <Link href={`/profile/${review.reviewer.username || review.reviewer.id}`} className="font-semibold text-sm text-[#0c1f13] hover:text-[#16a34a]">
                        {review.reviewer.fullName}
                      </Link>
                      <p className="text-xs text-[#4b7a5e]">{review.reviewer.courseOrDept}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <Stars rating={review.rating} />
                    <p className="text-[11px] text-[#4b7a5e] mt-1">
                      {new Date(review.createdAt).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })}
                    </p>
                  </div>
                </div>

                <p className="text-sm text-[#4b7a5e] leading-relaxed mt-3 whitespace-pre-wrap">{review.text}</p>

                {review.sellerReply && (
                  <div className="mt-3 p-3 rounded-xl bg-[#f0fdf4] border border-[#bbf7d0]">
                    <p className="text-[11px] font-semibold text-[#15803d] uppercase tracking-wider">Reply</p>
                    <p className="text-sm text-[#4b7a5e] mt-1 whitespace-pre-wrap">{review.sellerReply}</p>
                  </div>
                )}

                <p className="text-[11px] text-[#4b7a5e] mt-3 flex items-center gap-1">
                  <MessageSquare className="w-3 h-3" />
                  Purchased: {review.order.items[0]?.titleSnapshot || 'Marketplace item'}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function ProfileHeader({ user }: { user: { fullName: string; courseOrDept: string; trustScore: number; status: string } }) {
  return (
    <div className="bg-white rounded-2xl border border-[#bbf7d0] p-5 flex items-center justify-between gap-4">
      <div>
        <h1 className="font-display text-2xl font-black text-[#0c1f13]">{user.fullName}</h1>
        <p className="text-sm text-[#4b7a5e]">{user.courseOrDept}</p>
      </div>
      <div className="flex items-center gap-2">
        {user.status === 'VERIFIED' && (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#dcfce7] text-[#15803d] text-xs font-bold">
            <ShieldCheck className="w-3.5 h-3.5" />
            Verified
          </span>
        )}
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 text-xs font-bold font-mono-data">
          <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
          {user.trustScore.toFixed(1)}
        </span>
      </div>
    </div>
  );
}

function Stars({ rating }: { rating: number }) {
  return (
    <div className="flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={`w-4 h-4 ${n <= rating ? 'fill-amber-500 text-amber-500' : 'text-[#d1d5db]'}`}
        />
      ))}
    </div>
  );
}
