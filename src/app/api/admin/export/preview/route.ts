import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { buildExportCounts, parseExportFilters } from '@/lib/admin-export';

export const dynamic = 'force-dynamic';

/** Live row counts for every export type under the current filter selection. */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).role !== 'ADMIN') {
      return NextResponse.json({ error: 'Admin only' }, { status: 403 });
    }

    const parsed = parseExportFilters(request.nextUrl.searchParams);
    if (parsed.error || !parsed.filters) {
      return NextResponse.json({ error: parsed.error ?? 'Invalid filters' }, { status: 400 });
    }

    const counts = await buildExportCounts(parsed.filters);
    return NextResponse.json({ counts }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Admin export preview error:', error);
    return NextResponse.json({ error: 'Failed to count export rows' }, { status: 500 });
  }
}
