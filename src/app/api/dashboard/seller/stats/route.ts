import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';

// Depends on the session/request, so never let Next evaluate this route at
// build time (doing so logs "Dynamic server usage" and can cache a stale body).
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).status !== 'VERIFIED') {
      return NextResponse.json({ error: 'Must be verified' }, { status: 403 });
    }

    const userId = (session.user as any).id;

    const [totalListings, activeListings, pendingReviewListings, totalSales, totalViews, revenueResult, trustScore] = await Promise.all([
      prisma.listing.count({ where: { sellerId: userId } }),
      prisma.listing.count({ where: { sellerId: userId, status: 'ACTIVE' } }),
      prisma.listing.count({ where: { sellerId: userId, status: 'PENDING_REVIEW' } }),
      prisma.orderItem.count({
        where: { listing: { sellerId: userId }, order: { status: { in: ['COMPLETED', 'DELIVERED'] } } },
      }),
      prisma.listing.aggregate({ where: { sellerId: userId }, _sum: { views: true } }),
      prisma.order.aggregate({
        where: { sellerId: userId, status: { in: ['COMPLETED', 'DELIVERED'] } },
        _sum: { totalCentavos: true },
      }),
      prisma.user.findUnique({ where: { id: userId }, select: { trustScore: true } }),
    ]);

    return NextResponse.json({
      totalListings,
      activeListings,
      pendingReviewListings,
      totalSales,
      totalViews: totalViews._sum.views || 0,
      totalRevenue: revenueResult._sum.totalCentavos || 0,
      avgTrustScore: trustScore?.trustScore || 4.0,
    });
  } catch (error) {
    console.error('Seller stats error:', error);
    return NextResponse.json({ error: 'Failed to fetch stats' }, { status: 500 });
  }
}