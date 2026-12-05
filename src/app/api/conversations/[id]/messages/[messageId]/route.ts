import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { broadcastToUsers } from '@/lib/realtime';

export const dynamic = 'force-dynamic';

/** Unsend (remove for everyone) a message the signed-in user sent. */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; messageId: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id, messageId } = await params;
    const userId = (session.user as any).id;

    const message = await prisma.message.findFirst({
      where: { id: messageId, conversationId: id },
      select: { id: true, senderId: true },
    });

    if (!message) {
      return NextResponse.json({ error: 'Message not found' }, { status: 404 });
    }
    if (message.senderId !== userId) {
      return NextResponse.json({ error: 'You can only unsend your own messages' }, { status: 403 });
    }

    await prisma.message.delete({ where: { id: messageId } });

    const conversation = await prisma.conversation.findUnique({
      where: { id },
      select: { members: { select: { userId: true } } },
    });

    broadcastToUsers(
      (conversation?.members || []).map((m) => m.userId),
      { type: 'message_unsent', data: { conversationId: id, messageId } }
    );

    return NextResponse.json({ success: true, messageId });
  } catch (error) {
    console.error('Unsend message error:', error);
    return NextResponse.json({ error: 'Failed to unsend message' }, { status: 500 });
  }
}
