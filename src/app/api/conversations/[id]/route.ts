import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const userId = (session.user as any).id;

    const conversation = await prisma.conversation.findUnique({
      where: { id },
      include: {
        members: {
          include: {
            user: { select: { id: true, fullName: true, avatarUrl: true, trustScore: true, courseOrDept: true, email: true } },
          },
        },
        messages: {
          orderBy: { createdAt: 'asc' },
          include: { sender: { select: { id: true, fullName: true, avatarUrl: true } } },
        },
        order: { select: { id: true, orderNumber: true, status: true, totalCentavos: true } },
      },
    });

    if (!conversation) {
      return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
    }

    // Check if user is a member
    const member = conversation.members.find((m) => m.userId === userId);
    if (!member) {
      return NextResponse.json({ error: 'Not authorized' }, { status: 403 });
    }

    const visibleMessages = member.hiddenAt
      ? { createdAt: { gt: member.hiddenAt } }
      : {};

    // Only return/mark messages this member can see after a soft delete.
    conversation.messages = conversation.messages.filter(
      (m) => !member.hiddenAt || m.createdAt > member.hiddenAt
    );

    // Mark messages as read
    await prisma.message.updateMany({
      where: {
        conversationId: id,
        senderId: { not: userId },
        isRead: false,
        ...visibleMessages,
      },
      data: { isRead: true, readAt: new Date() },
    });

    // Update member's lastReadAt
    await prisma.conversationMember.update({
      where: { conversationId_userId: { conversationId: id, userId } },
      data: { lastReadAt: new Date() },
    });

    return NextResponse.json({ conversation });
  } catch (error) {
    console.error('Conversation GET error:', error);
    return NextResponse.json({ error: 'Failed to fetch conversation' }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const userId = (session.user as any).id;
    const { action } = await request.json();

    const conversation = await prisma.conversation.findUnique({
      where: { id },
      include: { members: true },
    });

    if (!conversation) {
      return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
    }

    const isMember = conversation.members.some((m) => m.userId === userId);
    if (!isMember) {
      return NextResponse.json({ error: 'Not authorized' }, { status: 403 });
    }

    if (action === 'block') {
      // Get the other user
      const otherMember = conversation.members.find((m) => m.userId !== userId);
      if (!otherMember) {
        return NextResponse.json({ error: 'No other participant' }, { status: 400 });
      }

      await prisma.block.create({
        data: { blockerId: userId, blockedId: otherMember.userId },
      });

      return NextResponse.json({ success: true, action: 'blocked' });
    }

    if (action === 'unblock') {
      const otherMember = conversation.members.find((m) => m.userId !== userId);
      if (!otherMember) {
        return NextResponse.json({ error: 'No other participant' }, { status: 400 });
      }

      await prisma.block.delete({
        where: { blockerId_blockedId: { blockerId: userId, blockedId: otherMember.userId } },
      }).catch(() => {});

      return NextResponse.json({ success: true, action: 'unblocked' });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error) {
    console.error('Conversation PUT error:', error);
    return NextResponse.json({ error: 'Failed to update conversation' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const userId = (session.user as any).id;

    const conversation = await prisma.conversation.findUnique({
      where: { id },
      include: { members: true },
    });

    if (!conversation) {
      return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
    }

    const isMember = conversation.members.some((m) => m.userId === userId);
    if (!isMember) {
      return NextResponse.json({ error: 'Not authorized' }, { status: 403 });
    }

    // Soft delete — hide it only for the caller. The other person keeps the
    // conversation (and both participant records) until they delete it too.
    await prisma.conversationMember.update({
      where: { conversationId_userId: { conversationId: id, userId } },
      data: { hidden: true, hiddenAt: new Date() },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Conversation DELETE error:', error);
    return NextResponse.json({ error: 'Failed to delete conversation' }, { status: 500 });
  }
}