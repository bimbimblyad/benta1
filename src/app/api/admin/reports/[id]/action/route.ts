import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';
import { broadcastToUsers } from '@/lib/realtime';

export const dynamic = 'force-dynamic';

const ACTIONS = [
  'WARN',
  'TEMP_SUSPEND',
  'RESTRICT_MESSAGING',
  'RESTRICT_FEATURES',
  'REMOVE_MESSAGES',
  'SUSPEND',
  'BAN',
  'DISMISS',
  'REQUEST_INFO',
] as const;

const actionSchema = z.object({
  action: z.enum(ACTIONS),
  durationDays: z.number().int().min(1).max(365).optional(),
  notes: z.string().max(2000).optional().or(z.literal('')),
});

const REQUIRES_DURATION: string[] = ['TEMP_SUSPEND', 'RESTRICT_MESSAGING', 'RESTRICT_FEATURES'];

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).role !== 'ADMIN') {
      return NextResponse.json({ error: 'Admin only' }, { status: 403 });
    }

    const adminId = (session.user as any).id;
    const { id } = await params;

    const body = await request.json();
    const parsed = actionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const { action, durationDays, notes } = parsed.data;
    if (REQUIRES_DURATION.includes(action) && !durationDays) {
      return NextResponse.json({ error: 'Choose a duration for this action' }, { status: 400 });
    }

    const report = await prisma.report.findUnique({ where: { id } });
    if (!report) {
      return NextResponse.json({ error: 'Report not found' }, { status: 404 });
    }

    // Resolve the reported user from either a USER or MESSAGE target.
    let targetUserId: string | null = null;
    let reportedMessage: { id: string; conversationId: string; senderId: string; body: string } | null = null;

    if (report.targetType === 'USER') {
      targetUserId = report.targetId;
    } else if (report.targetType === 'MESSAGE') {
      reportedMessage = await prisma.message.findUnique({
        where: { id: report.targetId },
        select: { id: true, conversationId: true, senderId: true, body: true },
      });
      targetUserId = reportedMessage?.senderId ?? null;
    }

    if (!targetUserId) {
      return NextResponse.json(
        { error: 'This report has no user to act on' },
        { status: 400 }
      );
    }

    if (targetUserId === adminId) {
      return NextResponse.json({ error: 'You cannot act on your own account' }, { status: 400 });
    }
    const targetUser = await prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, fullName: true, role: true, status: true },
    });
    if (!targetUser) {
      return NextResponse.json({ error: 'Reported user no longer exists' }, { status: 404 });
    }
    if (targetUser.role === 'ADMIN') {
      return NextResponse.json({ error: 'Admin accounts cannot be sanctioned here' }, { status: 403 });
    }

    const until = durationDays
      ? new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000)
      : null;
    const reason = notes?.trim() || report.reason;
    const resolutionNotes = notes?.trim() || null;

    const userUpdate: Record<string, unknown> = {};
    let sanctionType: 'WARNING' | 'SUSPENSION' | 'RESTRICTION' | null = null;
    let notificationType = 'MODERATION_ACTION';
    let notificationMessage = `An administrator took action on a report: ${reason}`;
    let nextStatus: 'UPHELD' | 'DISMISSED' | 'REVIEWING' = 'UPHELD';

    switch (action) {
      case 'WARN':
        sanctionType = 'WARNING';
        notificationMessage = `Warning: ${reason}`;
        break;
      case 'TEMP_SUSPEND':
        userUpdate.status = 'SUSPENDED';
        userUpdate.restrictedUntil = until;
        sanctionType = 'SUSPENSION';
        notificationMessage = `Your account is temporarily suspended for ${durationDays} day(s): ${reason}`;
        break;
      case 'RESTRICT_MESSAGING':
        userUpdate.messagingRestrictedUntil = until;
        sanctionType = 'RESTRICTION';
        notificationMessage = `Messaging is restricted for ${durationDays} day(s): ${reason}`;
        break;
      case 'RESTRICT_FEATURES':
        userUpdate.featuresRestrictedUntil = until;
        sanctionType = 'RESTRICTION';
        notificationMessage = `Some account features are restricted for ${durationDays} day(s): ${reason}`;
        break;
      case 'SUSPEND':
        userUpdate.status = 'SUSPENDED';
        userUpdate.restrictedUntil = null;
        sanctionType = 'SUSPENSION';
        notificationMessage = `Your account has been suspended: ${reason}`;
        break;
      case 'BAN':
        userUpdate.status = 'BANNED';
        userUpdate.restrictedUntil = null;
        sanctionType = 'SUSPENSION';
        notificationMessage = `Your account has been permanently banned: ${reason}`;
        break;
      case 'DISMISS':
        nextStatus = 'DISMISSED';
        notificationMessage = '';
        break;
      case 'REQUEST_INFO':
        nextStatus = 'REVIEWING';
        notificationType = 'REPORT_INFO_REQUESTED';
        notificationMessage = '';
        break;
      case 'REMOVE_MESSAGES':
        // Handled below so we can broadcast the exact message ids.
        break;
    }

    const removedMessageIds: string[] = [];
    if (action === 'REMOVE_MESSAGES') {
      const evidence = (report.evidence || {}) as Record<string, unknown>;
      const conversationId =
        reportedMessage?.conversationId ||
        (typeof evidence.conversationId === 'string' ? evidence.conversationId : null);

      if (reportedMessage) {
        removedMessageIds.push(reportedMessage.id);
        await prisma.message.delete({ where: { id: reportedMessage.id } });
      } else if (conversationId) {
        const messages = await prisma.message.findMany({
          where: { conversationId, senderId: targetUserId },
          select: { id: true },
        });
        removedMessageIds.push(...messages.map((m) => m.id));
        await prisma.message.deleteMany({
          where: { conversationId, senderId: targetUserId },
        });
      } else {
        return NextResponse.json(
          { error: 'No message or conversation is attached to this report' },
          { status: 400 }
        );
      }

      if (conversationId) {
        const conversation = await prisma.conversation.findUnique({
          where: { id: conversationId },
          select: { members: { select: { userId: true } } },
        });
        for (const messageId of removedMessageIds) {
          broadcastToUsers(
            (conversation?.members || []).map((m) => m.userId),
            { type: 'message_unsent', data: { conversationId, messageId } }
          );
        }
      }
    }

    await prisma.$transaction([
      ...(Object.keys(userUpdate).length
        ? [
            prisma.user.update({
              where: { id: targetUserId },
              data: userUpdate as any,
            }),
          ]
        : []),
      ...(sanctionType
        ? [
            prisma.sanction.create({
              data: {
                userId: targetUserId,
                reportId: report.id,
                type: sanctionType,
                reason,
                ...(until ? { expiresAt: until } : {}),
              },
            }),
          ]
        : []),
      prisma.report.update({
        where: { id: report.id },
        data: {
          status: nextStatus,
          resolutionNotes,
          handledById: adminId,
        },
      }),
      prisma.auditLog.create({
        data: {
          actorId: adminId,
          action: `REPORT_ACTION_${action}`,
          entityType: 'Report',
          entityId: report.id,
          metaJson: {
            targetUserId,
            durationDays: durationDays ?? null,
            removedMessages: removedMessageIds.length,
          },
        },
      }),
    ]);

    if (notificationMessage) {
      await prisma.notification.create({
        data: {
          userId: targetUserId,
          type: notificationType,
          payloadJson: { reportId: report.id, message: notificationMessage },
        },
      });
    }

    if (action === 'REQUEST_INFO') {
      await prisma.notification.create({
        data: {
          userId: report.reporterId,
          type: 'REPORT_INFO_REQUESTED',
          payloadJson: {
            reportId: report.id,
            message: notes?.trim() || 'Please provide more information about this report.',
          },
        },
      });
    }

    return NextResponse.json({
      success: true,
      action,
      removedMessages: removedMessageIds.length,
    });
  } catch (error) {
    console.error('Admin report action error:', error);
    return NextResponse.json({ error: 'Failed to apply action' }, { status: 500 });
  }
}
