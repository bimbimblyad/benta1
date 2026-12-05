import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

export const dynamic = 'force-dynamic';

const updateSchema = z.object({
  name: z.string().trim().min(2).max(120),
  reason: z.string().trim().min(5).max(800),
  tip: z.string().trim().max(300).optional().or(z.literal('')),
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

    const existing = await prisma.hazardSpot.findUnique({
      where: { id },
      select: { id: true, name: true },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Hazard area not found' }, { status: 404 });
    }

    const { name, reason, tip, pinX, pinY, active } = parsed.data;
    const duplicate = await prisma.hazardSpot.findFirst({
      where: {
        name: { equals: name, mode: 'insensitive' },
        id: { not: id },
      },
      select: { id: true },
    });
    if (duplicate) {
      return NextResponse.json(
        { error: 'A hazard area with this name already exists.' },
        { status: 409 }
      );
    }

    const updated = await prisma.hazardSpot.update({
      where: { id },
      data: {
        name,
        reason,
        tip: tip || null,
        ...(pinX === undefined ? {} : { pinX }),
        ...(pinY === undefined ? {} : { pinY }),
        ...(active === undefined ? {} : { active }),
      },
    });

    await prisma.auditLog.create({
      data: {
        actorId: (session.user as any).id,
        action: 'HAZARD_SPOT_UPDATED',
        entityType: 'HazardSpot',
        entityId: id,
        metaJson: { before: existing.name, after: updated.name },
      },
    });

    return NextResponse.json({ message: 'Hazard area updated.', hazard: updated });
  } catch (error) {
    console.error('Hazard spot update error:', error);
    return NextResponse.json({ error: 'Failed to update hazard area' }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).role !== 'ADMIN') {
      return NextResponse.json({ error: 'Admin only' }, { status: 403 });
    }

    const { id } = await params;
    const existing = await prisma.hazardSpot.findUnique({
      where: { id },
      select: { id: true, name: true },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Hazard area not found' }, { status: 404 });
    }

    await prisma.hazardSpot.delete({ where: { id } });
    await prisma.auditLog.create({
      data: {
        actorId: (session.user as any).id,
        action: 'HAZARD_SPOT_DELETED',
        entityType: 'HazardSpot',
        entityId: id,
        metaJson: { name: existing.name },
      },
    });

    return NextResponse.json({ message: 'Hazard area deleted.' });
  } catch (error) {
    console.error('Hazard spot delete error:', error);
    return NextResponse.json({ error: 'Failed to delete hazard area' }, { status: 500 });
  }
}
