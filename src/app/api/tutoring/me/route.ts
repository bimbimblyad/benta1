import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

export const dynamic = 'force-dynamic';

const updateSchema = z.object({
  subjects: z.array(z.string().min(1)).min(1),
  rateCentavos: z.number().int().nonnegative(),
  isFree: z.boolean(),
  bio: z.string().min(50).max(2000),
});

async function getOwnTutor(userId: string) {
  return prisma.tutorProfile.findUnique({
    where: { userId },
    include: { availability: true },
  });
}

export async function GET() {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const tutor = await getOwnTutor((session.user as any).id);
  return NextResponse.json({ tutor });
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).status !== 'VERIFIED') {
      return NextResponse.json({ error: 'Must be verified' }, { status: 403 });
    }
    const userId = (session.user as any).id;
    const existing = await getOwnTutor(userId);
    if (!existing) return NextResponse.json({ error: 'Tutor profile not found' }, { status: 404 });

    const body = await request.json();
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }
    const { subjects, rateCentavos, isFree, bio } = parsed.data;

    const updated = await prisma.tutorProfile.update({
      where: { id: existing.id },
      data: {
        subjects,
        rateCentavos: isFree ? 0 : rateCentavos,
        isFree,
        bio,
        // Editing a rejected application sends it back for admin review.
        ...(existing.status === 'REJECTED' ? { status: 'PENDING' as const } : {}),
      },
      include: { availability: true },
    });

    await prisma.auditLog.create({
      data: {
        actorId: userId,
        action: 'TUTOR_PROFILE_UPDATED',
        entityType: 'TutorProfile',
        entityId: existing.id,
        metaJson: { subjects, isFree, rateCentavos: isFree ? 0 : rateCentavos },
      },
    });

    return NextResponse.json({ tutor: updated });
  } catch (error) {
    console.error('Tutor update error:', error);
    return NextResponse.json({ error: 'Failed to update tutor profile' }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).status !== 'VERIFIED') {
      return NextResponse.json({ error: 'Must be verified' }, { status: 403 });
    }
    const userId = (session.user as any).id;
    const existing = await getOwnTutor(userId);
    if (!existing) return NextResponse.json({ error: 'Tutor profile not found' }, { status: 404 });

    await prisma.tutorProfile.delete({ where: { id: existing.id } });

    await prisma.auditLog.create({
      data: {
        actorId: userId,
        action: 'TUTOR_PROFILE_DELETED',
        entityType: 'TutorProfile',
        entityId: existing.id,
        metaJson: {},
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Tutor delete error:', error);
    return NextResponse.json(
      { error: 'Could not delete tutor profile while it has booked sessions.' },
      { status: 500 }
    );
  }
}
