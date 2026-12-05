import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { SAFE_SPOT_HOURS } from '@/lib/safe-spots';
import { z } from 'zod';

export const dynamic = 'force-dynamic';

const updateSchema = z.object({
  name: z.string().min(2).max(120),
  note: z.string().max(500).optional().or(z.literal('')),
  hours: z.string().max(120).optional().or(z.literal('')),
  pinX: z.number().min(0).max(100).nullable().optional(),
  pinY: z.number().min(0).max(100).nullable().optional(),
  active: z.boolean().optional(),
});

export async function PATCH(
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
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const existing = await prisma.safeSpot.findUnique({
      where: { id },
      select: { id: true, name: true, note: true, hours: true, pinX: true, pinY: true, active: true },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Safe spot not found' }, { status: 404 });
    }

    const { name, note, pinX, pinY, active } = parsed.data;
    const updated = await prisma.safeSpot.update({
      where: { id },
      data: {
        name: name.trim(),
        note: note?.trim() || 'No additional notes.',
        hours: SAFE_SPOT_HOURS,
        ...(pinX === undefined ? {} : { pinX }),
        ...(pinY === undefined ? {} : { pinY }),
        ...(active === undefined ? {} : { active }),
      },
      select: { id: true, name: true, note: true, hours: true, pinX: true, pinY: true, active: true },
    });

    await prisma.auditLog.create({
      data: {
        actorId: (session.user as any).id,
        action: 'SAFE_SPOT_UPDATED',
        entityType: 'SafeSpot',
        entityId: id,
        metaJson: { before: existing.name, after: updated.name },
      },
    });

    return NextResponse.json({ message: 'Safe spot updated.', spot: updated });
  } catch (error) {
    console.error('Safe spot update error:', error);
    return NextResponse.json({ error: 'Failed to update safe spot' }, { status: 500 });
  }
}
