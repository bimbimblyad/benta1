import { prisma } from '@/lib/prisma';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { Star, ArrowLeft, MessageSquare, Store } from 'lucide-react';
import { SafeAvatarImage } from '@/components/profile/SafeProfileImage';

export const dynamic = 'force-dynamic';

export default async function BusinessReviewsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  const business = await prisma.business.findUnique({
    where: { slug },
    include: {
      owner: { select: { id: true, fullName: true, courseOrDept: true, trustScore: true } },
      _count: { select: { listings: true, supporters: true } },
    },
  });

  if (!business) notFound();

  // Reviews in this schema belong to the seller (the business owner), not to a
  // Business row, so a business's reviews are the owner's received reviews.
  const reviews = await prisma.review.findMany({
    where: { revieweeId: business.ownerId },
    orderBy: { createdAt: 'desc' },
    include: {
      reviewer: { select: { id: true, fullName: true, avatarUrl: true, courseOrDept: true } },
      order: {
        select: {
          items: { take: 1, select: { titleSnapshot: true } },
        },
      },
    },
  });

  const average = reviews.length
    ? Math.round((reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length) * 10) / 10
    : 0;

  return (
    <div className="min-h-screen bg-[#f5faf6] px-4 py-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <Link href={`/businesses/${business.slug}`} className="inline-flex items-center gap-1 text-sm text-[#4b7a5e] hover:text-[#16a34a]">
          <ArrowLeft className="w-4 h-4" />
          Back to {business.name}
        </Link>

        <div className="bg-white rounded-2xl border border-[#bbf7d0] p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-[#16a34a] text-white font-bold text-lg flex items-center justify-center font-mono-data overflow-hidden">
            {business.logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={business.logo} alt="" className="w-full h-full object-cover" />
            ) : (
              <Store className="w-6 h-6" />
            )}
          </div>
          <div>
            <h1 className="font-display text-2xl font-black text-[#0c1f13]">{business.name}</h1>
            <p className="text-sm text-[#4b7a5e]">by {business.owner.fullName} · {business.owner.courseOrDept}</p>
          </div>
        </div>

        <div className="flex gap-1 border-b border-[#bbf7d0]">
          <Link href={`/businesses/${business.slug}`} className="px-4 py-2.5 text-sm font-semibold border-b-2 border-transparent text-[#4b7a5e] hover:text-[#0c1f13]">
            Listings
          </Link>
          <Link href={`/businesses/${business.slug}/events`} className="px-4 py-2.5 text-sm font-semibold border-b-2 border-transparent text-[#4b7a5e] hover:text-[#0c1f13]">
            Events
          </Link>
          <Link href={`/businesses/${business.slug}/reviews`} className="px-4 py-2.5 text-sm font-semibold border-b-2 border-[#16a34a] text-[#16a34a]">
            Reviews
          </Link>
        </div>

        {reviews.length > 0 && (
          <div className="bg-white rounded-2xl border border-[#bbf7d0] p-5 flex items-center gap-4">
            <p className="font-display font-black text-4xl text-[#0c1f13]">{average.toFixed(1)}</p>
            <div>
              <Stars rating={Math.round(average)} />
              <p className="text-xs text-[#4b7a5e] mt-1">
                Based on {reviews.length} review{reviews.length === 1 ? '' : 's'}
              </p>
            </div>
          </div>
        )}

        {reviews.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#bbf7d0] p-12 text-center space-y-2">
            <Star className="w-12 h-12 text-[#bbf7d0] mx-auto" />
            <h2 className="font-display text-lg font-bold text-[#0c1f13]">No reviews yet</h2>
            <p className="text-sm text-[#4b7a5e]">This business has not received a review.</p>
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
                      <Link href={`/profile/${review.reviewer.id}`} className="font-semibold text-sm text-[#0c1f13] hover:text-[#16a34a]">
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
                    <p className="text-[11px] font-semibold text-[#15803d] uppercase tracking-wider">Reply from {business.name}</p>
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

function Stars({ rating }: { rating: number }) {
  return (
    <div className="flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} className={`w-4 h-4 ${n <= rating ? 'fill-amber-500 text-amber-500' : 'text-[#d1d5db]'}`} />
      ))}
    </div>
  );
}
