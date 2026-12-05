import { describe, expect, it } from 'vitest';
import { scoreFromSnapshot, type TrustSnapshot } from '@/lib/trust/score';

const createdAt = new Date(Date.now() - 4 * 24 * 60 * 60 * 1000);

function snapshot(overrides: Partial<TrustSnapshot> = {}): TrustSnapshot {
  return {
    user: {
      id: 'christian',
      status: 'VERIFIED',
      idPhotoKey: null,
      createdAt,
      trustScore: 5,
    },
    reviews: [],
    allRatings: [],
    sellerOrders: [],
    disputesCount: 0,
    conversationIds: [],
    messages: [],
    ...overrides,
  };
}

describe('scoreFromSnapshot', () => {
  it('keeps the stored score for a verified user with no activity', () => {
    // Identity (3, no ID photo) + a 4-day tenure alone used to score 2.4.
    expect(scoreFromSnapshot('christian', snapshot()).trustScore).toBe(5);
  });

  it('uses the 1.0 baseline for a newly verified account', () => {
    const snap = snapshot();
    snap.user = { id: 'christian', status: 'VERIFIED', idPhotoKey: null, createdAt, trustScore: 0 };
    expect(scoreFromSnapshot('christian', snap).trustScore).toBe(1);
  });

  it('starts a newly registered pending account at the 1.0 baseline', () => {
    const snap = snapshot();
    snap.user = { id: 'christian', status: 'PENDING', idPhotoKey: null, createdAt, trustScore: 0 };
    expect(scoreFromSnapshot('christian', snap).trustScore).toBe(1);
  });

  it('keeps the stored score for a user with no activity who already has one', () => {
    const snap = snapshot();
    snap.user = { id: 'christian', status: 'VERIFIED', idPhotoKey: null, createdAt, trustScore: 2.5 };
    expect(scoreFromSnapshot('christian', snap).trustScore).toBe(2.5);
  });

  it('still scores real activity from the weighted signals', () => {
    const snap = snapshot({
      reviews: [{ rating: 5 }, { rating: 4 }],
      allRatings: [5, 4],
      sellerOrders: [{ status: 'COMPLETED' }, { status: 'COMPLETED' }],
    });
    const result = scoreFromSnapshot('christian', snap);
    expect(result.trustScore).not.toBe(5);
    expect(result.inputs.reviewCount).toBe(2);
    expect(result.inputs.completedOrdersAsSeller).toBe(2);
  });
});
