import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { syncTrustScoreSafe } from '@/lib/trust/sync';
import { z } from 'zod';
import crypto from 'crypto';

export const dynamic = 'force-dynamic';

const bookSchema = z.object({
  tutorId: z.string().cuid('Invalid tutor'),
  subject: z.string().min(1).max(80),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime(),
  mode: z.enum(['SAFE_SPOT', 'ONLINE']).default('SAFE_SPOT'),
  spotId: z.string().cuid().optional(),
  onlineLink: z.string().url().max(500).optional(),
});

function generateOrderNumber(): string {
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `EBT-${timestamp}-${random}`;
}

/**
 * Books a tutoring session. Free tutors get a REQUESTED session straight away;
 * paid tutors also get an escrow order that the learner pays at checkout.
 */
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).status !== 'VERIFIED') {
      return NextResponse.json({ error: 'Must be verified to book a tutor' }, { status: 403 });
    }

    const userId = (session.user as any).id;
    const body = await request.json();
    const parsed = bookSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const { tutorId, subject, startsAt, endsAt, mode, spotId, onlineLink } = parsed.data;
    const start = new Date(startsAt);
    const end = new Date(endsAt);

    if (start >= end) {
      return NextResponse.json({ error: 'End time must be after start time' }, { status: 400 });
    }
    if (start < new Date()) {
      return NextResponse.json({ error: 'Cannot book a slot in the past' }, { status: 400 });
    }
    if (mode === 'SAFE_SPOT' && !spotId) {
      return NextResponse.json({ error: 'Choose a verified safe spot' }, { status: 400 });
    }
    if (mode === 'ONLINE' && !onlineLink) {
      return NextResponse.json({ error: 'Provide an online meeting link' }, { status: 400 });
    }

    const tutor = await prisma.tutorProfile.findUnique({
      where: { id: tutorId },
      include: { user: { select: { id: true, fullName: true } } },
    });

    if (!tutor || tutor.status !== 'APPROVED') {
      return NextResponse.json({ error: 'Tutor not available' }, { status: 404 });
    }
    if (tutor.userId === userId) {
      return NextResponse.json({ error: 'You cannot book yourself' }, { status: 400 });
    }

    if (spotId) {
      const spot = await prisma.safeSpot.findUnique({ where: { id: spotId } });
      if (!spot || !spot.active) {
        return NextResponse.json({ error: 'Invalid safe spot' }, { status: 400 });
      }
    }

    // Reject overlapping bookings for the same tutor.
    const clash = await prisma.tutoringSession.findFirst({
      where: {
        tutorId,
        status: { in: ['REQUESTED', 'CONFIRMED'] },
        startsAt: { lt: end },
        endsAt: { gt: start },
      },
    });
    if (clash) {
      return NextResponse.json({ error: 'That slot was just taken. Pick another.' }, { status: 409 });
    }

    const rate = tutor.isFree ? 0 : tutor.rateCentavos;
    const platformFeeBps = parseInt(process.env.PLATFORM_FEE_BPS || '0');
    const feeCentavos = Math.round(rate * platformFeeBps / 10000);
    const totalCentavos = rate + feeCentavos;
    const requiresPayment = totalCentavos > 0;

    const result = await prisma.$transaction(async (tx) => {
      let orderId: string | null = null;

      if (requiresPayment) {
        const order = await tx.order.create({
          data: {
            orderNumber: generateOrderNumber(),
            buyerId: userId,
            sellerId: tutor.userId,
            source: 'TUTORING',
            status: 'PENDING_PAYMENT',
            subtotalCentavos: rate,
            feeCentavos,
            totalCentavos,
            paymentMethod: 'PAYMONGO',
            meetupSpotId: mode === 'SAFE_SPOT' ? spotId : null,
            meetupAt: start,
            expiresAt: new Date(Date.now() + parseInt(process.env.ORDER_EXPIRY_MINUTES || '30') * 60 * 1000),
            items: {
              create: {
                titleSnapshot: `Tutoring: ${subject}`,
                unitPriceCentavos: rate,
                qty: 1,
              },
            },
          },
        });
        orderId = order.id;

        await tx.payment.create({
          data: {
            orderId,
            provider: 'PAYMONGO',
            method: 'pending',
            status: 'CREATED',
            amountCentavos: totalCentavos,
          },
        });
      }

      const created = await tx.tutoringSession.create({
        data: {
          tutorId,
          learnerId: userId,
          subject,
          startsAt: start,
          endsAt: end,
          mode,
          spotId: mode === 'SAFE_SPOT' ? spotId : null,
          onlineLink: mode === 'ONLINE' ? onlineLink : null,
          status: 'REQUESTED',
          orderId,
        },
      });

      await tx.notification.create({
        data: {
          userId: tutor.userId,
          type: 'TUTORING_REQUEST',
          payloadJson: {
            sessionId: created.id,
            subject,
            startsAt: start.toISOString(),
            learnerName: (session.user as any).name || 'A student',
          },
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: userId,
          action: 'TUTORING_BOOKED',
          entityType: 'TutoringSession',
          entityId: created.id,
          metaJson: { tutorId, subject, mode, orderId },
        },
      });

      return { session: created, orderId };
    });

    // A new tutoring order changes the tutor's completion-rate denominator.
    await syncTrustScoreSafe(tutor.userId, { broadcast: false });

    return NextResponse.json(
      {
        session: result.session,
        orderId: result.orderId,
        needsPayment: requiresPayment,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Tutoring booking error:', error);
    return NextResponse.json({ error: 'Failed to book session' }, { status: 500 });
  }
}
