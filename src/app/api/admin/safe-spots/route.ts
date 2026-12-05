import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { SAFE_SPOT_HOURS } from '@/lib/safe-spots';
import { z } from 'zod';

export const dynamic = 'force-dynamic';

const createSchema = z.object({
  name: z.string().trim().min(2).max(120),
  note: z.string().trim().max(500).optional().or(z.literal('')),
  hours: z.string().trim().max(120).optional().or(z.literal('')),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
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

    const { name, note, lat, lng, pinX, pinY, active } = parsed.data;
    const duplicate = await prisma.safeSpot.findFirst({
      where: { name: { equals: name, mode: 'insensitive' } },
      select: { id: true },
    });
    if (duplicate) {
      return NextResponse.json(
        { error: 'A safe spot with this name already exists.' },
        { status: 409 }
      );
    }

    const spot = await prisma.safeSpot.create({
      data: {
        name,
        note: note || 'No additional notes.',
        hours: SAFE_SPOT_HOURS,
        lat: lat ?? 15.63505,
        lng: lng ?? 120.41504,
        pinX,
        pinY,
        active: active ?? true,
      },
      select: {
        id: true,
        name: true,
        note: true,
        hours: true,
        pinX: true,
        pinY: true,
        active: true,
      },
    });

    await prisma.auditLog.create({
      data: {
        actorId: (session.user as any).id,
        action: 'SAFE_SPOT_CREATED',
        entityType: 'SafeSpot',
        entityId: spot.id,
        metaJson: { name: spot.name, pinX, pinY },
      },
    });

    return NextResponse.json({ message: 'Safe spot created.', spot }, { status: 201 });
  } catch (error) {
    console.error('Safe spot create error:', error);
    return NextResponse.json({ error: 'Failed to create safe spot' }, { status: 500 });
  }
}
