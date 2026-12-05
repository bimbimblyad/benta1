import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

const applySchema = z.object({
  subjects: z.array(z.string().min(1)).min(1, 'At least one subject required'),
  rateCentavos: z.number().int().nonnegative(),
  isFree: z.boolean(),
  bio: z.string().min(50).max(2000),
  availability: z.array(z.object({
    weekday: z.number().int().min(0).max(6),
    startTime: z.string().regex(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/),
    endTime: z.string().regex(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/),
  })).optional(),
});

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).status !== 'VERIFIED') {
      return NextResponse.json({ error: 'Must be verified to apply as tutor' }, { status: 403 });
    }

    const body = await request.json();
    const parsed = applySchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const { subjects, rateCentavos, isFree, bio, availability } = parsed.data;
    const userId = (session.user as any).id;

    // Check if user already has a tutor profile
    const existing = await prisma.tutorProfile.findUnique({ where: { userId } });
    if (existing) {
      return NextResponse.json({ error: 'You already have a tutor profile' }, { status: 400 });
    }

    const tutor = await prisma.tutorProfile.create({
      data: {
        userId,
        subjects,
        rateCentavos: isFree ? 0 : rateCentavos,
        isFree,
        bio,
        status: 'PENDING',
        integrityAgreedAt: new Date(),
        availability: availability?.length ? {
          create: availability.map(a => ({
            weekday: a.weekday,
            startTime: a.startTime,
            endTime: a.endTime,
          })),
        } : undefined,
      },
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        actorId: userId,
        action: 'TUTOR_APPLICATION_SUBMITTED',
        entityType: 'TutorProfile',
        entityId: tutor.id,
        metaJson: { subjects, isFree, rateCentavos: isFree ? 0 : rateCentavos },
      },
    });

    // Notify admins
    const admins = await prisma.user.findMany({
      where: { role: 'ADMIN' },
      select: { id: true },
    });

    await prisma.notification.createMany({
      data: admins.map(admin => ({
        userId: admin.id,
        type: 'TUTOR_APPLICATION',
        payloadJson: { tutorId: tutor.id, applicantName: (session.user as any).name },
      })),
    });

    return NextResponse.json({ tutor }, { status: 201 });
  } catch (error) {
    console.error('Tutor apply error:', error);
    return NextResponse.json({ error: 'Failed to submit tutor application' }, { status: 500 });
  }
}