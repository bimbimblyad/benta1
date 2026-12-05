import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { sendApprovalEmail, sendRejectionEmail } from '@/lib/email';
import { syncTrustScoreSafe } from '@/lib/trust/sync';
import { z } from 'zod';

const verifySchema = z.object({
  userId: z.string().cuid('Invalid user ID'),
  action: z.enum(['approve', 'reject']),
  reason: z.string().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).role !== 'ADMIN') {
      return NextResponse.json({ error: 'Admin only' }, { status: 403 });
    }

    const body = await request.json();
    const parsed = verifySchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const { userId, action, reason } = parsed.data;
    const adminId = (session.user as any).id;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, fullName: true, status: true, role: true },
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    if (user.status !== 'PENDING') {
      return NextResponse.json({ error: `User is already ${user.status.toLowerCase()}` }, { status: 400 });
    }

    let updatedUser;
    let emailSent = false;
    let trustScore: number | undefined;

    if (action === 'approve') {
      updatedUser = await prisma.user.update({
        where: { id: userId },
        data: {
          status: 'VERIFIED',
        },
      });

      // Create notification for user
      await prisma.notification.create({
        data: {
          userId: userId,
          type: 'VERIFICATION_RESULT',
          payloadJson: { approved: true, reason: 'Your account has been verified by an administrator.' },
        },
      });

      // Create wallet for new verified user
      await prisma.wallet.create({
        data: { userId: userId, balanceCentavos: 0 },
      });

      emailSent = await sendApprovalEmail(user.email, user.fullName).catch((err) => {
        console.error('[verify-user] approval email failed:', err);
        return false;
      });
    } else {
      updatedUser = await prisma.user.update({
        where: { id: userId },
        data: {
          status: 'REJECTED',
          rejectionReason: reason || 'No reason provided',
        },
      });

      // Create notification for user
      await prisma.notification.create({
        data: {
          userId: userId,
          type: 'VERIFICATION_RESULT',
          payloadJson: { approved: false, reason: reason || 'No reason provided' },
        },
      });

      emailSent = await sendRejectionEmail(user.email, user.fullName, reason).catch((err) => {
        console.error('[verify-user] rejection email failed:', err);
        return false;
      });
    }

    // Trust score is derived from the account's real data at review time.
    trustScore = (await syncTrustScoreSafe(userId))?.trustScore;

    // Audit log
    await prisma.auditLog.create({
      data: {
        actorId: adminId,
        action: action === 'approve' ? 'USER_VERIFIED' : 'USER_REJECTED',
        entityType: 'User',
        entityId: userId,
        metaJson: { userEmail: user.email, userName: user.fullName, reason },
      },
    });

    return NextResponse.json({
      message: `User ${action}d successfully`,
      emailSent,
      trustScore,
      user: {
        id: updatedUser.id,
        email: updatedUser.email,
        fullName: updatedUser.fullName,
        status: updatedUser.status,
        role: updatedUser.role,
      },
    });
  } catch (error) {
    console.error('Verify user error:', error);
    return NextResponse.json({ error: 'Failed to verify user' }, { status: 500 });
  }
}