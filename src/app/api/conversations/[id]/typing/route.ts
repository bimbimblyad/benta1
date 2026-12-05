import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';
import { broadcastToUsers } from '@/lib/realtime';

export const dynamic = 'force-dynamic';

const typingSchema = z.object({ isTyping: z.boolean() });

/** Broadcast a typing state to the other members. Never persisted — live only. */
export async function POST(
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

    const body = await request.json().catch(() => ({}));
    const parsed = typingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid typing payload' }, { status: 400 });
    }

    const conversation = await prisma.conversation.findUnique({
      where: { id },
      select: { members: { select: { userId: true } } },
    });

    if (!conversation) {
      return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
    }
    if (!conversation.members.some((m) => m.userId === userId)) {
      return NextResponse.json({ error: 'Not a member of this conversation' }, { status: 403 });
    }

    const otherUserIds = conversation.members
      .map((m) => m.userId)
      .filter((memberId) => memberId !== userId);

    broadcastToUsers(otherUserIds, {
      type: 'typing',
      data: { conversationId: id, userId, isTyping: parsed.data.isTyping },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Typing broadcast error:', error);
    return NextResponse.json({ error: 'Failed to broadcast typing state' }, { status: 500 });
  }
}
