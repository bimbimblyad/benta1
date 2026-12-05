import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';
import { REPORT_REASON_VALUES, reportReasonLabel } from '@/lib/reportReasons';

export const dynamic = 'force-dynamic';

const REPORTABLE_TYPES = [
  'USER',
  'LISTING',
  'BUSINESS',
  'THREAD',
  'COMMENT',
  'MESSAGE',
  'TUTOR',
  'EVENT',
  'REVIEW',
] as const;

const createReportSchema = z.object({
  targetType: z.enum(REPORTABLE_TYPES),
  targetId: z.string().min(1, 'Missing report target'),
  reason: z.enum(REPORT_REASON_VALUES),
  description: z
    .string()
    .min(10, 'Please describe the problem in at least 10 characters')
    .max(2000, 'Description is too long'),
  evidence: z.record(z.any()).optional(),
});

/** Confirms the reported entity actually exists and returns its display label. */
async function resolveTarget(targetType: (typeof REPORTABLE_TYPES)[number], targetId: string) {
  switch (targetType) {
    case 'USER': {
      const user = await prisma.user.findUnique({ where: { id: targetId }, select: { fullName: true } });
      return user ? { label: user.fullName } : null;
    }
    case 'LISTING': {
      const listing = await prisma.listing.findUnique({ where: { id: targetId }, select: { title: true } });
      return listing ? { label: listing.title } : null;
    }
    case 'BUSINESS': {
      const business = await prisma.business.findUnique({ where: { id: targetId }, select: { name: true } });
      return business ? { label: business.name } : null;
    }
    case 'THREAD': {
      const thread = await prisma.needThread.findUnique({ where: { id: targetId }, select: { title: true } });
      return thread ? { label: thread.title } : null;
    }
    case 'COMMENT': {
      const comment = await prisma.needComment.findUnique({
        where: { id: targetId },
        select: { body: true },
      });
      return comment ? { label: comment.body.slice(0, 80) } : null;
    }
    case 'MESSAGE': {
      const message = await prisma.message.findUnique({ where: { id: targetId }, select: { body: true } });
      return message ? { label: message.body.slice(0, 80) } : null;
    }
    case 'TUTOR': {
      const tutor = await prisma.tutorProfile.findUnique({
        where: { id: targetId },
        select: { user: { select: { fullName: true } } },
      });
      return tutor ? { label: tutor.user.fullName } : null;
    }
    case 'EVENT': {
      const event = await prisma.event.findUnique({ where: { id: targetId }, select: { title: true } });
      return event ? { label: event.title } : null;
    }
    case 'REVIEW': {
      const review = await prisma.review.findUnique({ where: { id: targetId }, select: { id: true } });
      return review ? { label: `Review ${targetId}` } : null;
    }
    default:
      return null;
  }
}

/**
 * Creates a moderation report. Any signed-in user may report anything public;
 * duplicates (same reporter + target while still OPEN/REVIEWING) are rejected so
 * the queue cannot be flooded with the same complaint.
 */
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'Sign in to submit a report' }, { status: 401 });
    }

    const reporterId = (session.user as any).id;
    const body = await request.json();
    const parsed = createReportSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const { targetType, targetId, reason, description, evidence } = parsed.data;

    const target = await resolveTarget(targetType, targetId);
    if (!target) {
      return NextResponse.json({ error: 'The reported item no longer exists' }, { status: 404 });
    }

    const targetOwnerId = await ownerOf(targetType, targetId);
    if (targetOwnerId && targetOwnerId === reporterId) {
      return NextResponse.json({ error: 'You cannot report your own content' }, { status: 400 });
    }

    const existing = await prisma.report.findFirst({
      where: {
        reporterId,
        targetType,
        targetId,
        status: { in: ['OPEN', 'REVIEWING'] },
      },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json(
        { error: 'You already have an open report for this item' },
        { status: 409 }
      );
    }

    const report = await prisma.report.create({
      data: {
        reporterId,
        targetType,
        targetId,
        reason: reportReasonLabel(reason),
        description,
        evidence: evidence || undefined,
        status: 'OPEN',
      },
    });

    // Notify every admin so the report is not missed.
    const admins = await prisma.user.findMany({
      where: { role: 'ADMIN' },
      select: { id: true },
    });

    if (admins.length > 0) {
      await prisma.notification.createMany({
        data: admins.map((admin) => ({
          userId: admin.id,
          type: 'NEW_REPORT',
          payloadJson: {
            reportId: report.id,
            targetType,
            targetId,
            targetLabel: target.label,
            reason: report.reason,
          },
        })),
      });
    }

    await prisma.auditLog.create({
      data: {
        actorId: reporterId,
        action: 'REPORT_CREATED',
        entityType: 'Report',
        entityId: report.id,
        metaJson: { targetType, targetId, reason },
      },
    });

    return NextResponse.json({ report: { id: report.id, status: report.status } }, { status: 201 });
  } catch (error) {
    console.error('Report POST error:', error);
    return NextResponse.json({ error: 'Failed to submit report' }, { status: 500 });
  }
}

/** Returns the id of the user who owns the reported entity, when there is one. */
async function ownerOf(targetType: (typeof REPORTABLE_TYPES)[number], targetId: string) {
  switch (targetType) {
    case 'USER':
      return targetId;
    case 'LISTING': {
      const listing = await prisma.listing.findUnique({ where: { id: targetId }, select: { sellerId: true } });
      return listing?.sellerId ?? null;
    }
    case 'BUSINESS': {
      const business = await prisma.business.findUnique({ where: { id: targetId }, select: { ownerId: true } });
      return business?.ownerId ?? null;
    }
    case 'THREAD': {
      const thread = await prisma.needThread.findUnique({ where: { id: targetId }, select: { authorId: true } });
      return thread?.authorId ?? null;
    }
    case 'COMMENT': {
      const comment = await prisma.needComment.findUnique({ where: { id: targetId }, select: { authorId: true } });
      return comment?.authorId ?? null;
    }
    case 'MESSAGE': {
      const message = await prisma.message.findUnique({ where: { id: targetId }, select: { senderId: true } });
      return message?.senderId ?? null;
    }
    case 'TUTOR': {
      const tutor = await prisma.tutorProfile.findUnique({ where: { id: targetId }, select: { userId: true } });
      return tutor?.userId ?? null;
    }
    case 'EVENT': {
      const event = await prisma.event.findUnique({ where: { id: targetId }, select: { organizerUserId: true } });
      return event?.organizerUserId ?? null;
    }
    default:
      return null;
  }
}
