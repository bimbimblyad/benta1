import { prisma } from '@/lib/prisma';
import {
  scoreFromSnapshot,
  type TrustScoreBreakdown,
  type TrustScoreInputs,
  type TrustSnapshot,
} from '@/lib/trust/score';

export type { TrustScoreInputs, TrustScoreBreakdown } from '@/lib/trust/score';

/** Load the real signals for one user and compute their score. */
export async function calculateTrustScore(userId: string): Promise<TrustScoreBreakdown> {
  const [user, reviews, allReviews, sellerOrders, disputes, membership] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, status: true, idPhotoKey: true, createdAt: true, trustScore: true },
    }),
    prisma.review.findMany({ where: { revieweeId: userId }, select: { rating: true } }),
    prisma.review.findMany({ select: { rating: true } }),
    prisma.order.findMany({ where: { sellerId: userId }, select: { status: true } }),
    prisma.dispute.count({ where: { openedById: userId } }),
    prisma.conversationMember.findMany({
      where: { userId },
      select: { conversationId: true },
    }),
  ]);

  const conversationIds = membership.map((m) => m.conversationId);
  const messages = conversationIds.length
    ? await prisma.message.findMany({
        where: { conversationId: { in: conversationIds } },
        select: { conversationId: true, senderId: true, createdAt: true },
        orderBy: { createdAt: 'asc' },
      })
    : [];

  const snapshot: TrustSnapshot = {
    user,
    reviews,
    allRatings: allReviews.map((r) => r.rating),
    sellerOrders,
    disputesCount: disputes,
    conversationIds,
    messages,
  };

  return scoreFromSnapshot(userId, snapshot);
}

/** Recalculate and persist the score for a single user. */
export async function updateUserTrustScore(userId: string): Promise<TrustScoreBreakdown> {
  const result = await calculateTrustScore(userId);

  // Write with raw SQL so Prisma's @updatedAt is untouched: a score change is
  // not a profile edit, and bumping updatedAt would make every open tab think
  // the avatar changed and refetch the page.
  await prisma.$executeRaw`
    UPDATE "User"
    SET "trustScore" = ${result.trustScore},
        "trustInputsJson" = ${JSON.stringify(result.inputs)}::jsonb
    WHERE id = ${userId}
  `;

  return result;
}
