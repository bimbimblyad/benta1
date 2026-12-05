import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { broadcastToAll } from '@/lib/realtime';
import { z } from 'zod';

export const dynamic = 'force-dynamic';

const schema = z.object({
  username: z.string()
    .min(3, 'Username must be at least 3 characters')
    .max(20, 'Username must be 20 characters or less')
    .regex(/^[a-z0-9][a-z0-9._]*$/, 'Use lowercase letters, numbers, dots or underscores only'),
});

/** Change only the signed-in user's public profile username. */
export async function PATCH(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const userId = (session.user as any).id;

    const body = await request.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const username = parsed.data.username;
    const taken = await prisma.user.findUnique({ where: { username } });
    if (taken && taken.id !== userId) {
      return NextResponse.json({ error: 'That username is already taken' }, { status: 400 });
    }

    const user = await prisma.user.update({
      where: { id: userId },
      data: { username },
      select: { id: true, username: true, fullName: true, avatarUrl: true },
    });

    await prisma.auditLog.create({
      data: {
        actorId: userId,
        action: 'USERNAME_CHANGED',
        entityType: 'User',
        entityId: userId,
        metaJson: { username },
      },
    });

    broadcastToAll({ type: 'profile_updated', data: { userId, avatarUrl: user.avatarUrl } });

    return NextResponse.json({ user });
  } catch (error) {
    console.error('Username update error:', error);
    return NextResponse.json({ error: 'Failed to update username' }, { status: 500 });
  }
}
