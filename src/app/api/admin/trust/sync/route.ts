import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { syncAllTrustScores } from '@/lib/trust/sync';

export const dynamic = 'force-dynamic';

/** Admin-triggered full refresh of every user's stored trust score. */
export async function POST(_request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    const result = await syncAllTrustScores();
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    console.error('Trust sync error:', error);
    return NextResponse.json({ error: 'Failed to sync trust scores' }, { status: 500 });
  }
}
