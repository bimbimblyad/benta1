import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

export const dynamic = 'force-dynamic';

const reviewSchema = z.object({
  action: z.enum(['approve', 'reject']),
  reason: z.string().max(500).optional(),
});

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).role !== 'ADMIN') {
      return NextResponse.json({ error: 'Admin only' }, { status: 403 });
    }

    const { id } = await params;
    const body = await request.json();
    const parsed = reviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const { action, reason } = parsed.data;
    const adminId = (session.user as any).id;

    const promo = await prisma.promotion.findUnique({
      where: { id },
      include: { owner: { select: { id: true, fullName: true } } },
    });
    if (!promo) return NextResponse.json({ error: 'Promotion not found' }, { status: 404 });
    if (promo.status !== 'PENDING_REVIEW') {
      return NextResponse.json({ error: 'This promotion has already been reviewed' }, { status: 400 });
    }

    const status = action === 'approve' ? 'ACTIVE' : 'REJECTED';
    const updated = await prisma.promotion.update({
      where: { id },
      data: { status },
      select: { id: true, status: true },
    });

    await prisma.notification.create({
      data: {
        userId: promo.owner.id,
        type: action === 'approve' ? 'PROMOTION_APPROVED' : 'PROMOTION_REJECTED',
        payloadJson: {
          promotionId: id,
          title: promo.title,
          message:
            action === 'approve'
              ? `Your promotion "${promo.title}" is now live.`
              : `Your promotion "${promo.title}" was not approved. ${reason || ''}`,
        },
      },
    });

    await prisma.auditLog.create({
      data: {
        actorId: adminId,
        action: action === 'approve' ? 'PROMOTION_APPROVED' : 'PROMOTION_REJECTED',
        entityType: 'Promotion',
        entityId: id,
        metaJson: { ownerId: promo.owner.id, reason },
      },
    });

    return NextResponse.json({ success: true, status: updated.status });
  } catch (error) {
    console.error('Promotion review error:', error);
    return NextResponse.json({ error: 'Failed to review promotion' }, { status: 500 });
  }
}
