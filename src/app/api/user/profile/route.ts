import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { broadcastToAll } from '@/lib/realtime';
import { z } from 'zod';

export const dynamic = 'force-dynamic';

const imageUrlField = z
  .string()
  .max(500)
  .refine(
    (v) => v === '' || /^https?:\/\//i.test(v) || v.startsWith('/'),
    'Invalid image URL'
  )
  .optional()
  .or(z.literal(''));

const profileSchema = z.object({
  username: z.string()
    .min(3, 'Username must be at least 3 characters')
    .max(20, 'Username must be 20 characters or less')
    .regex(/^[a-z0-9][a-z0-9._]*$/, 'Use letters, numbers, dots or underscores only'),
  fullName: z.string().min(2).max(100),
  courseOrDept: z.string().min(1).max(100),
  phone: z.string().min(7).max(20),
  bio: z.string().max(1000).optional().or(z.literal('')),
  socialHandle: z.string().max(60).optional().or(z.literal('')),
  avatarUrl: imageUrlField,
  coverUrl: imageUrlField,
});

/** Update the signed-in user's editable profile fields. */
export async function PATCH(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const userId = (session.user as any).id;
    const body = await request.json();
    const parsed = profileSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const { username, fullName, courseOrDept, phone, bio, socialHandle, avatarUrl, coverUrl } = parsed.data;

    const taken = await prisma.user.findUnique({ where: { username } });
    if (taken && taken.id !== userId) {
      return NextResponse.json({ error: 'That username is already taken' }, { status: 400 });
    }

    const user = await prisma.user.update({
      where: { id: userId },
      data: {
        username,
        fullName,
        courseOrDept,
        phone,
        bio: bio || null,
        socialHandle: socialHandle || null,
        avatarUrl: avatarUrl || null,
        coverUrl: coverUrl || null,
      },
      select: {
        id: true,
        username: true,
        fullName: true,
        courseOrDept: true,
        phone: true,
        bio: true,
        socialHandle: true,
        avatarUrl: true,
        coverUrl: true,
      },
    });

    await prisma.auditLog.create({
      data: {
        actorId: userId,
        action: 'PROFILE_UPDATED',
        entityType: 'User',
        entityId: userId,
        metaJson: { fields: Object.keys(parsed.data) },
      },
    });

    broadcastToAll({
      type: 'profile_updated',
      data: {
        userId,
        fullName: user.fullName,
        avatarUrl: user.avatarUrl,
        coverUrl: user.coverUrl,
      },
    });

    return NextResponse.json({ user });
  } catch (error) {
    console.error('Profile update error:', error);
    return NextResponse.json({ error: 'Failed to update profile' }, { status: 500 });
  }
}
