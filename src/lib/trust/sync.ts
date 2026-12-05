import { prisma } from '@/lib/prisma';
import { broadcastToAll } from '@/lib/realtime';
import { updateUserTrustScore } from '@/lib/trust/calculateTrustScore';
import { scoreFromSnapshot, type TrustMessageRow, type TrustSnapshot } from '@/lib/trust/score';

/**
 * Keep one user's stored score current (identity, reviews, orders, replies...).
 *
 * `broadcast` is false for high-frequency events (chat replies): every message
 * would otherwise make every open tab refresh. Those small changes are picked
 * up on the next page load or by the scheduled full sync.
 */
export async function syncTrustScore(
  userId: string,
  options: { broadcast?: boolean } = {}
) {
  const result = await updateUserTrustScore(userId);
  if (options.broadcast !== false) {
    broadcastToAll({
      type: 'trust_updated',
      data: { userId, userIds: [userId], trustScore: result.trustScore },
    });
  }
  return result;
}

/** Same as syncTrustScore, but never lets a scoring problem break the caller. */
export async function syncTrustScoreSafe(
  userId: string,
  options: { broadcast?: boolean } = {}
) {
  try {
    return await syncTrustScore(userId, options);
  } catch (error) {
    console.error('[trust] sync failed for', userId, error);
    return null;
  }
}

/**
 * Recompute and persist stored scores from one snapshot of the DB.
 *
 * Without `userIds` this refreshes every account (scheduled/admin action).
 * With `userIds` it refreshes just those accounts, which is what a new review
 * needs: the platform-wide average only affects users who have a rating.
 */
export async function syncAllTrustScores(
  options: { userIds?: string[] } = {}
): Promise<{ count: number }> {
  const targetIds = options.userIds ? [...new Set(options.userIds)] : undefined;
  if (targetIds && targetIds.length === 0) return { count: 0 };

  const userWhere = targetIds ? { id: { in: targetIds } } : {};
  const sellerOrderWhere = targetIds ? { sellerId: { in: targetIds } } : {};
  const disputeWhere = targetIds ? { openedById: { in: targetIds } } : {};
  const memberWhere = targetIds ? { userId: { in: targetIds } } : {};

  const [users, reviews, orders, disputes, members] = await Promise.all([
    prisma.user.findMany({
      where: userWhere,
      select: { id: true, status: true, idPhotoKey: true, createdAt: true, trustScore: true },
    }),
    // All ratings are needed for the platform-wide Bayesian average.
    prisma.review.findMany({ select: { revieweeId: true, rating: true } }),
    prisma.order.findMany({ where: sellerOrderWhere, select: { sellerId: true, status: true } }),
    prisma.dispute.findMany({ where: disputeWhere, select: { openedById: true } }),
    prisma.conversationMember.findMany({
      where: memberWhere,
      select: { userId: true, conversationId: true },
    }),
  ]);

  const conversationIds = [...new Set(members.map((m) => m.conversationId))];
  const messages = conversationIds.length
    ? await prisma.message.findMany({
        where: { conversationId: { in: conversationIds } },
        select: { conversationId: true, senderId: true, createdAt: true },
        orderBy: { createdAt: 'asc' },
      })
    : [];

  const allRatings = reviews.map((r) => r.rating);
  const groupBy = <T>(items: T[], key: (item: T) => string): Map<string, T[]> => {
    const map = new Map<string, T[]>();
    for (const item of items) {
      const k = key(item);
      const list = map.get(k) || [];
      list.push(item);
      map.set(k, list);
    }
    return map;
  };

  const reviewsByUser = groupBy(reviews, (r) => r.revieweeId);
  const ordersByUser = groupBy(orders, (o) => o.sellerId);
  const disputesByUser = groupBy(disputes, (d) => d.openedById);
  const conversationsByUser = groupBy(members, (m) => m.userId);
  const messagesByConversation = groupBy(messages, (m) => m.conversationId);

  const rows: { id: string; score: number; inputs: string }[] = [];

  for (const user of users) {
    const userConversationIds = (conversationsByUser.get(user.id) || []).map(
      (m) => m.conversationId
    );
    const userMessages: TrustMessageRow[] = userConversationIds.flatMap(
      (id) => messagesByConversation.get(id) || []
    );

    const snapshot: TrustSnapshot = {
      user,
      reviews: (reviewsByUser.get(user.id) || []).map((r) => ({ rating: r.rating })),
      allRatings,
      sellerOrders: (ordersByUser.get(user.id) || []).map((o) => ({ status: o.status })),
      disputesCount: (disputesByUser.get(user.id) || []).length,
      conversationIds: userConversationIds,
      messages: userMessages,
    };

    const result = scoreFromSnapshot(user.id, snapshot);
    rows.push({
      id: user.id,
      score: result.trustScore,
      inputs: JSON.stringify(result.inputs),
    });
  }

  // Bulk write in chunks so the parameter arrays stay reasonably sized.
  for (let i = 0; i < rows.length; i += 400) {
    const chunk = rows.slice(i, i + 400);
    await prisma.$executeRaw`
      UPDATE "User" AS u
      SET "trustScore" = d.score,
          "trustInputsJson" = d.inputs::jsonb
      FROM unnest(
        ${chunk.map((r) => r.id)}::text[],
        ${chunk.map((r) => r.score)}::float8[],
        ${chunk.map((r) => r.inputs)}::jsonb[]
      ) AS d(id, score, inputs)
      WHERE u.id = d.id
    `;
  }

  // A full refresh sends an empty list (refresh everyone); a partial refresh
  // sends only the affected accounts so other tabs stay quiet.
  broadcastToAll({
    type: 'trust_updated',
    data: { userIds: targetIds ? rows.map((r) => r.id) : [], all: !targetIds },
  });
  return { count: rows.length };
}

/** Full refresh that never throws, for background/scheduled callers. */
export async function syncAllTrustScoresSafe(
  options: { userIds?: string[] } = {}
): Promise<{ count: number }> {
  try {
    return await syncAllTrustScores(options);
  } catch (error) {
    console.error('[trust] full sync failed', error);
    return { count: 0 };
  }
}
