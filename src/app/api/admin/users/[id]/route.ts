import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { sendApprovalEmail } from '@/lib/email';
import { syncTrustScoreSafe } from '@/lib/trust/sync';
import bcrypt from 'bcryptjs';
import { z } from 'zod';

export const dynamic = 'force-dynamic';

const updateSchema = z.object({
  fullName: z.string().min(2).max(100).optional(),
  phone: z.string().min(7).max(20).optional(),
  courseOrDept: z.string().min(1).max(100).optional(),
  role: z.enum(['STUDENT', 'EMPLOYEE', 'ADMIN', 'MODERATOR']).optional(),
  status: z.enum(['PENDING', 'VERIFIED', 'REJECTED', 'SUSPENDED']).optional(),
  adminPassword: z.string().min(1).optional(),
});

async function verifyAdminPassword(adminId: string, adminPassword?: string) {
  if (!adminPassword) {
    return { ok: false as const, error: 'Admin password is required.' };
  }
  const admin = await prisma.user.findUnique({
    where: { id: adminId },
    select: { passwordHash: true },
  });
  if (!admin?.passwordHash) {
    return { ok: false as const, error: 'Could not verify admin account.' };
  }
  const valid = await bcrypt.compare(adminPassword, admin.passwordHash);
  if (!valid) {
    return { ok: false as const, error: 'Incorrect admin password.' };
  }
  return { ok: true as const };
}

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
    const adminId = (session.user as any).id;
    if (id === adminId) {
      return NextResponse.json(
        { error: 'Use Profile Settings to change your own account.' },
        { status: 400 }
      );
    }

    const body = await request.json();
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const target = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        status: true,
        trustScore: true,
      },
    });

    if (!target) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    if (target.role === 'ADMIN') {
      return NextResponse.json(
        { error: 'Admin accounts cannot be changed here.' },
        { status: 403 }
      );
    }

    const { adminPassword, ...updates } = parsed.data;
    const changes: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(updates)) {
      if (value === undefined) continue;
      if ((target as any)[key] !== value) changes[key] = value;
    }

    if (changes.status === 'SUSPENDED' || changes.status === 'VERIFIED') {
      changes.restrictedUntil = null;
    }

    const sensitiveStatusChange =
      changes.status === 'SUSPENDED' || (target.status === 'SUSPENDED' && changes.status === 'VERIFIED');
    if (sensitiveStatusChange) {
      const passwordCheck = await verifyAdminPassword(adminId, adminPassword);
      if (!passwordCheck.ok) {
        return NextResponse.json({ error: passwordCheck.error }, { status: 401 });
      }
    }

    if (Object.keys(changes).length === 0) {
      return NextResponse.json({ message: 'No changes to save.', user: target });
    }

    const updated = await prisma.user.update({
      where: { id },
      data: changes,
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        status: true,
        trustScore: true,
      },
    });

    let emailSent = false;
    let trustScore: number | undefined;
    const statusChanged = typeof changes.status === 'string' && changes.status !== target.status;

    if (target.status === 'PENDING' && changes.status === 'VERIFIED') {
      await prisma.wallet.upsert({
        where: { userId: id },
        create: { userId: id, balanceCentavos: 0 },
        update: {},
      });
      emailSent = await sendApprovalEmail(target.email, target.fullName).catch((err) => {
        console.error('[admin-users] approval email failed:', err);
        return false;
      });
    }

    if (statusChanged) {
      trustScore = (await syncTrustScoreSafe(id))?.trustScore;
    }

    const action =
      changes.status === 'SUSPENDED'
        ? 'USER_SUSPENDED'
        : changes.status === 'VERIFIED'
          ? 'USER_REINSTATED'
          : 'USER_UPDATED';

    await prisma.auditLog.create({
      data: {
        actorId: adminId,
        action,
        entityType: 'User',
        entityId: id,
        metaJson: { userEmail: target.email, changes: changes as any },
      },
    });

    return NextResponse.json({ message: 'User updated.', emailSent, trustScore, user: updated });
  } catch (error) {
    console.error('Admin user update error:', error);
    return NextResponse.json({ error: 'Failed to update user' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).role !== 'ADMIN') {
      return NextResponse.json({ error: 'Admin only' }, { status: 403 });
    }

    const { id } = await params;
    const adminId = (session.user as any).id;
    if (id === adminId) {
      return NextResponse.json({ error: 'You cannot delete your own account here.' }, { status: 400 });
    }

    const body = await request.json().catch(() => ({}));
    const adminPassword = typeof body?.adminPassword === 'string' ? body.adminPassword : undefined;
    const passwordCheck = await verifyAdminPassword(adminId, adminPassword);
    if (!passwordCheck.ok) {
      return NextResponse.json({ error: passwordCheck.error }, { status: 401 });
    }

    const target = await prisma.user.findUnique({
      where: { id },
      select: { id: true, fullName: true, email: true, role: true },
    });
    if (!target) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }
    if (target.role === 'ADMIN') {
      return NextResponse.json({ error: 'Admin accounts cannot be deleted here.' }, { status: 403 });
    }

    await prisma.user.delete({ where: { id } });

    await prisma.auditLog.create({
      data: {
        actorId: adminId,
        action: 'USER_DELETED',
        entityType: 'User',
        entityId: id,
        metaJson: { userEmail: target.email, userName: target.fullName, role: target.role },
      },
    });

    return NextResponse.json({ message: 'User deleted.' });
  } catch (error) {
    console.error('Admin user delete error:', error);
    return NextResponse.json({ error: 'Failed to delete user' }, { status: 500 });
  }
}
