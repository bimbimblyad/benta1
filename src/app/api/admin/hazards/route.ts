import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

export const dynamic = 'force-dynamic';

const createSchema = z.object({
  name: z.string().trim().min(2).max(120),
  reason: z.string().trim().min(5).max(800),
  tip: z.string().trim().max(300).optional().or(z.literal('')),
  pinX: z.number().min(0).max(100),
  pinY: z.number().min(0).max(100),
  active: z.boolean().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).role !== 'ADMIN') {
      return NextResponse.json({ error: 'Admin only' }, { status: 403 });
    }

    const body = await request.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const { name, reason, tip, pinX, pinY, active } = parsed.data;
    const duplicate = await prisma.hazardSpot.findFirst({
      where: { name: { equals: name, mode: 'insensitive' } },
      select: { id: true },
    });
    if (duplicate) {
      return NextResponse.json(
        { error: 'A hazard area with this name already exists.' },
        { status: 409 }
      );
    }

    const hazard = await prisma.hazardSpot.create({
      data: {
        name,
        reason,
        tip: tip || null,
        pinX,
        pinY,
        active: active ?? true,
      },
    });

    await prisma.auditLog.create({
      data: {
        actorId: (session.user as any).id,
        action: 'HAZARD_SPOT_CREATED',
        entityType: 'HazardSpot',
        entityId: hazard.id,
        metaJson: { name: hazard.name, pinX, pinY },
      },
    });

    return NextResponse.json({ message: 'Hazard area created.', hazard }, { status: 201 });
  } catch (error) {
    console.error('Hazard spot create error:', error);
    return NextResponse.json({ error: 'Failed to create hazard area' }, { status: 500 });
  }
}
