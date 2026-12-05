// Pure trust-score math shared by single-user and all-user syncs.
// No database access here — callers provide a snapshot of the real signals.

export const WEIGHTS = {
  identity: 0.2,
  rating: 0.25,
  completion: 0.15,
  response: 0.15,
  dispute: 0.1,
  volume: 0.1,
  tenure: 0.05,
} as const;

/** Starting trust score for accounts with no activity yet (new users). */
const NEW_ACCOUNT_BASELINE_SCORE = 1;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface TrustScoreInputs {
  identityScore: number | null;
  ratingScore: number | null;
  completionScore: number | null;
  responseScore: number | null;
  disputeScore: number | null;
  volumeScore: number | null;
  tenureScore: number;
  avgRating: number;
  reviewCount: number;
  completionRate: number;
  responseRate: number | null;
  disputeRate: number;
  totalOrdersAsSeller: number;
  completedOrdersAsSeller: number;
  disputesCount: number;
  accountAgeDays: number;
}

export interface TrustScoreBreakdown {
  trustScore: number;
  breakdown: Record<keyof typeof WEIGHTS, number>;
  inputs: TrustScoreInputs;
  /** True when the stored/baseline score was used because there is no activity. */
  baselineUsed: boolean;
}

export interface TrustUserRow {
  id: string;
  status: string;
  idPhotoKey: string | null;
  createdAt: Date;
  /** Persisted score — the baseline for accounts with no activity yet. */
  trustScore: number;
}

export interface TrustMessageRow {
  conversationId: string;
  senderId: string;
  createdAt: Date;
}

export interface TrustSnapshot {
  user: TrustUserRow | null;
  reviews: { rating: number }[];
  allRatings: number[];
  sellerOrders: { status: string }[];
  disputesCount: number;
  conversationIds: string[];
  messages: TrustMessageRow[];
}

const clamp = (value: number, min = 0, max = 5) => Math.min(max, Math.max(min, value));
const round1 = (value: number) => Math.round(value * 10) / 10;

/** Fraction of incoming messages that got a reply from this user within 24h. */
export function responseRateFromMessages(
  userId: string,
  messages: TrustMessageRow[]
): number | null {
  if (!messages.length) return null;

  const byConversation = new Map<string, TrustMessageRow[]>();
  for (const message of messages) {
    const list = byConversation.get(message.conversationId) || [];
    list.push(message);
    byConversation.set(message.conversationId, list);
  }

  let incoming = 0;
  let replied = 0;
  for (const list of byConversation.values()) {
    list.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
    for (let i = 0; i < list.length; i++) {
      const message = list[i];
      if (message.senderId === userId) continue;
      incoming++;
      const answer = list
        .slice(i + 1)
        .find(
          (next) =>
            next.senderId === userId &&
            next.createdAt.getTime() - message.createdAt.getTime() <= DAY_MS
        );
      if (answer) replied++;
    }
  }

  return incoming ? replied / incoming : null;
}

export function scoreFromSnapshot(userId: string, snapshot: TrustSnapshot): TrustScoreBreakdown {
  const { user, reviews, allRatings, sellerOrders, disputesCount, conversationIds, messages } = snapshot;

  // 1. Identity — verified account with an approved school ID photo.
  const identityScore = user?.status === 'VERIFIED' ? (user.idPhotoKey ? 5 : 3) : 0;

  // 2. Ratings — simple average of this user's received reviews.
  const reviewCount = reviews.length;
  const avgRating = reviewCount
    ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviewCount
    : 0;
  const ratingScore = reviewCount ? clamp(avgRating) : null;

  // 3. Completion — share of this seller's orders that were completed.
  const totalOrdersAsSeller = sellerOrders.length;
  const completedOrdersAsSeller = sellerOrders.filter((o) =>
    ['COMPLETED', 'DELIVERED'].includes(o.status)
  ).length;
  const completionRate = totalOrdersAsSeller ? completedOrdersAsSeller / totalOrdersAsSeller : 0;
  const completionScore = totalOrdersAsSeller ? clamp(completionRate * 5) : null;

  // 4. Response — did they reply within 24h to messages sent to them?
  const responseRate = responseRateFromMessages(userId, conversationIds.length ? messages : []);
  const responseScore = responseRate === null ? null : clamp(responseRate * 5);

  // 5. Disputes — fewer opened disputes means a higher score.
  const disputeRate = totalOrdersAsSeller ? disputesCount / totalOrdersAsSeller : 0;
  const disputeScore = totalOrdersAsSeller ? clamp((1 - disputeRate) * 5) : null;

  // 6. Activity — real review count and order volume.
  const volumeScore = reviewCount || totalOrdersAsSeller
    ? clamp(reviewCount * 0.5 + totalOrdersAsSeller * 0.1)
    : null;

  // 7. Tenure — how long the account has existed (always measurable).
  const accountAgeDays = user
    ? Math.floor((Date.now() - user.createdAt.getTime()) / DAY_MS)
    : 0;
  const tenureScore = clamp(accountAgeDays / 30);

  const scores: Record<keyof typeof WEIGHTS, number | null> = {
    identity: identityScore,
    rating: ratingScore,
    completion: completionScore,
    response: responseScore,
    dispute: disputeScore,
    volume: volumeScore,
    tenure: tenureScore,
  };

  let weighted = 0;
  let totalWeight = 0;
  for (const key of Object.keys(WEIGHTS) as (keyof typeof WEIGHTS)[]) {
    if (scores[key] === null) continue;
    weighted += (scores[key] as number) * WEIGHTS[key];
    totalWeight += WEIGHTS[key];
  }

  // Accounts with no activity yet (e.g. newly registered users) start at the
  // new-user baseline instead of being dragged down by identity/tenure signals.
  const hasActivity =
    reviewCount > 0 || totalOrdersAsSeller > 0 || responseRate !== null || disputesCount > 0;
  const baselineUsed = !hasActivity && !!user;
  const baselineScore = user && user.trustScore > 0 ? user.trustScore : NEW_ACCOUNT_BASELINE_SCORE;
  const trustScore = baselineUsed
    ? round1(clamp(baselineScore))
    : totalWeight
      ? round1(clamp(weighted / totalWeight))
      : 0;

  const breakdown = {} as Record<keyof typeof WEIGHTS, number>;
  for (const key of Object.keys(WEIGHTS) as (keyof typeof WEIGHTS)[]) {
    breakdown[key] = round1(scores[key] ?? 0);
  }

  return {
    trustScore,
    breakdown,
    baselineUsed,
    inputs: {
      identityScore,
      ratingScore,
      completionScore,
      responseScore,
      disputeScore,
      volumeScore,
      tenureScore,
      avgRating: round1(avgRating),
      reviewCount,
      completionRate: round1(completionRate),
      responseRate,
      disputeRate: round1(disputeRate),
      totalOrdersAsSeller,
      completedOrdersAsSeller,
      disputesCount,
      accountAgeDays,
    },
  };
}
