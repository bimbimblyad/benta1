import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { syncAllTrustScoresSafe } from '@/lib/trust/sync';

export const dynamic = 'force-dynamic';

/**
 * Scheduled full refresh of every stored trust score.
 *
 * Called by Vercel Cron (see vercel.json) with `Authorization: Bearer
 * $CRON_SECRET`, or manually by a signed-in admin. Scores also refresh on the
 * events that change them, so this mainly catches time-based signals (tenure,
 * 24-hour reply windows).
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const isCron = Boolean(secret) && request.headers.get('authorization') === `Bearer ${secret}`;

  if (!isCron) {
    const session = await auth();
    const isAdmin = Boolean(session?.user) && (session!.user as any).role === 'ADMIN';
    if (!isAdmin) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
  }

  const result = await syncAllTrustScoresSafe();
  return NextResponse.json({
    ok: true,
    count: result.count,
    syncedAt: new Date().toISOString(),
  });
}
