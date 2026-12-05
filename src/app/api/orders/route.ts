import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

const orderQuerySchema = z.object({
  status: z.string().optional(),
  page: z.string().optional(),
  limit: z.string().optional(),
});

// Depends on the session/request, so never let Next evaluate this route at
// build time (doing so logs "Dynamic server usage" and can cache a stale body).
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const parsed = orderQuerySchema.safeParse(Object.fromEntries(searchParams));
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid query parameters' }, { status: 400 });
    }

    const { status, page = '1', limit = '20' } = parsed.data;
    const userId = (session.user as any).id;
    const userRole = (session.user as any).role;

    const where: any = {
      OR: [
        { buyerId: userId },
        { sellerId: userId },
      ],
    };

    if (status) {
      where.status = status;
    }

    // Admin can see all orders
    if (userRole === 'ADMIN') {
      delete where.OR;
    }

    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where,
        include: {
          buyer: { select: { id: true, fullName: true, email: true, avatarUrl: true, trustScore: true, courseOrDept: true } },
          seller: { select: { id: true, fullName: true, email: true, avatarUrl: true, trustScore: true, courseOrDept: true } },
          items: {
            include: {
              listing: { select: { id: true, title: true, media: { select: { url: true, kind: true }, orderBy: { order: 'asc' }, take: 1 } } },
            },
          },
          payments: { select: { id: true, provider: true, method: true, status: true, amountCentavos: true, providerPaymentId: true, paidAt: true } },
          dispute: { select: { id: true, status: true } },
          meetupSpot: { select: { id: true, name: true, note: true, hours: true } },
          review: { select: { id: true, rating: true, text: true, sellerReply: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (parseInt(page) - 1) * parseInt(limit),
        take: parseInt(limit),
      }),
      prisma.order.count({ where }),
    ]);

    return NextResponse.json({
      orders,
      pagination: { page: parseInt(page), limit: parseInt(limit), total, totalPages: Math.ceil(total / parseInt(limit)) },
    });
  } catch (error) {
    console.error('Orders GET error:', error);
    return NextResponse.json({ error: 'Failed to fetch orders' }, { status: 500 });
  }
}