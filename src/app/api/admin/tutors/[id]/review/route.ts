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

    const tutor = await prisma.tutorProfile.findUnique({
      where: { id },
      include: { user: { select: { id: true, fullName: true } } },
    });
    if (!tutor) {
      return NextResponse.json({ error: 'Tutor profile not found' }, { status: 404 });
    }
    if (tutor.status !== 'PENDING') {
      return NextResponse.json({ error: 'This application was already reviewed' }, { status: 400 });
    }

    const status = action === 'approve' ? 'APPROVED' : 'REJECTED';
    const updated = await prisma.tutorProfile.update({
      where: { id },
      data: { status },
      select: { id: true, status: true },
    });

    await prisma.notification.create({
      data: {
        userId: tutor.user.id,
        type: action === 'approve' ? 'TUTOR_APPROVED' : 'TUTOR_REJECTED',
        payloadJson: {
          tutorId: id,
          message:
            action === 'approve'
              ? 'Your tutor profile was approved and is now published to students.'
              : `Your tutor application was not approved. ${reason || 'You may edit and resubmit it.'}`,
        },
      },
    });

    await prisma.auditLog.create({
      data: {
        actorId: adminId,
        action: action === 'approve' ? 'TUTOR_APPROVED' : 'TUTOR_REJECTED',
        entityType: 'TutorProfile',
        entityId: id,
        metaJson: { applicantId: tutor.user.id, reason },
      },
    });

    return NextResponse.json({ success: true, status: updated.status });
  } catch (error) {
    console.error('Tutor review error:', error);
    return NextResponse.json({ error: 'Failed to review tutor application' }, { status: 500 });
  }
}
