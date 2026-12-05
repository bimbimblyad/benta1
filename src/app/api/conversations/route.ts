import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';
import { broadcastToUsers } from '@/lib/realtime';
import { storeChatMedia } from '@/lib/chatMedia';
import { safeMessagePreview } from '@/lib/notificationText';
import crypto from 'crypto';

const createConversationSchema = z.object({
  participantId: z.string().cuid('Invalid user ID'),
  listingId: z.string().cuid().optional(),
  orderId: z.string().cuid().optional(),
  initialMessage: z.string().min(1).max(5000).optional(),
  type: z.enum(['TEXT', 'IMAGE', 'VIDEO']).default('TEXT'),
});

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const userId = (session.user as any).id;

    const conversations = await prisma.conversation.findMany({
      where: {
        members: {
          some: { userId, hidden: false },
        },
      },
      include: {
        members: {
          where: { userId: { not: userId } },
          include: {
            user: {
              select: { id: true, fullName: true, avatarUrl: true, trustScore: true, courseOrDept: true },
            },
          },
        },
        messages: {
          take: 1,
          orderBy: { createdAt: 'desc' },
          include: { sender: { select: { id: true, fullName: true } } },
        },
        order: { select: { id: true, orderNumber: true, status: true } },
        _count: {
          select: {
            messages: { where: { senderId: { not: userId }, isRead: false } },
          },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });

    // Format conversations for UI — skip ones with no other participant
    // (e.g. the other account was deleted) so the chat list stays usable.
    const formatted = conversations.map((conv) => {
      const otherMember = conv.members[0]?.user;
      const lastMessage = conv.messages[0];
      const unreadCount = conv._count.messages;

      return {
        id: conv.id,
        type: conv.type,
        otherUser: otherMember,
        lastMessage: lastMessage ? {
          id: lastMessage.id,
          body: lastMessage.body,
          type: lastMessage.type,
          senderId: lastMessage.senderId,
          createdAt: lastMessage.createdAt,
        } : null,
        unreadCount,
        updatedAt: conv.updatedAt,
        order: conv.order,
      };
    }).filter((conv) => !!conv.otherUser);

    return NextResponse.json({ conversations: formatted });
  } catch (error) {
    console.error('Conversations GET error:', error);
    return NextResponse.json({ error: 'Failed to fetch conversations' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).status !== 'VERIFIED') {
      return NextResponse.json({ error: 'Must be verified to start conversations' }, { status: 403 });
    }

    const userId = (session.user as any).id;

    const sender = await prisma.user.findUnique({
      where: { id: userId },
      select: { messagingRestrictedUntil: true },
    });
    if (sender?.messagingRestrictedUntil && sender.messagingRestrictedUntil > new Date()) {
      return NextResponse.json({ error: 'Messaging is restricted on your account.' }, { status: 403 });
    }

    // JSON when simply opening a chat; multipart when the first message is media.
    const contentType = request.headers.get('content-type') || '';
    let rawPayload: any;
    let firstMediaFile: File | null = null;

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      const imageEntry = formData.get('image');
      firstMediaFile = imageEntry instanceof File && imageEntry.size > 0 ? imageEntry : null;
      const readField = (key: string) => {
        const value = formData.get(key);
        return typeof value === 'string' && value.length > 0 ? value : undefined;
      };
      rawPayload = {
        participantId: readField('participantId'),
        listingId: readField('listingId'),
        orderId: readField('orderId'),
        initialMessage: readField('body'),
        type: readField('type') ?? (firstMediaFile ? 'IMAGE' : 'TEXT'),
      };
    } else {
      rawPayload = await request.json();
    }

    const parsed = createConversationSchema.safeParse(rawPayload);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const { participantId, listingId, orderId, initialMessage, type } = parsed.data;

    if (participantId === userId) {
      return NextResponse.json({ error: 'Cannot start conversation with yourself' }, { status: 400 });
    }

    const participant = await prisma.user.findUnique({
      where: { id: participantId },
      select: {
        id: true,
        fullName: true,
        avatarUrl: true,
        trustScore: true,
        courseOrDept: true,
        status: true,
      },
    });

    if (!participant || participant.status !== 'VERIFIED') {
      return NextResponse.json({ error: 'User not found or not verified' }, { status: 404 });
    }

    const otherUser = {
      id: participant.id,
      fullName: participant.fullName,
      avatarUrl: participant.avatarUrl,
      trustScore: participant.trustScore,
      courseOrDept: participant.courseOrDept,
    };

    // No first message yet — hand back an unsaved draft. Nothing is written
    // to the database until the user actually sends something.
    if (!initialMessage && !firstMediaFile) {
      return NextResponse.json({
        conversation: {
          id: `draft-${crypto.randomUUID()}`,
          type: orderId ? 'ORDER' : 'DIRECT',
          otherUser,
          lastMessage: null,
          unreadCount: 0,
          updatedAt: new Date().toISOString(),
          order: null,
          draft: true,
          participantId,
          listingId: listingId ?? null,
          orderId: orderId ?? null,
        },
      });
    }

    // Check if conversation already exists (for direct messages)
    let conversation: any;

    if (!orderId) {
      conversation = await prisma.conversation.findFirst({
        where: {
          type: 'DIRECT',
          members: {
            every: { userId: { in: [userId, participantId] } },
          },
        },
        include: { members: true },
      });
    }

    if (!conversation) {
      conversation = await prisma.conversation.create({
        data: {
          type: orderId ? 'ORDER' : 'DIRECT',
          orderId,
          members: {
            create: [
              { userId, lastReadAt: new Date() },
              { userId: participantId, lastReadAt: new Date() },
            ],
          },
        },
        include: { members: true },
      });
    }

    // Rejoining: if either person had deleted/hidden this conversation, make
    // sure both memberships exist and are visible again.
    for (const memberId of [userId, participantId]) {
      await prisma.conversationMember.upsert({
        where: { conversationId_userId: { conversationId: conversation.id, userId: memberId } },
        create: { conversationId: conversation.id, userId: memberId, lastReadAt: new Date() },
        update: { hidden: false },
      });
    }

    // Build the first message — text or an uploaded image/video.
    let messageBody = initialMessage ?? '';
    let messageType: 'TEXT' | 'IMAGE' | 'VIDEO' = 'TEXT';

    if (firstMediaFile) {
      if (type !== 'IMAGE' && type !== 'VIDEO') {
        return NextResponse.json({ error: 'Invalid media type' }, { status: 400 });
      }
      try {
        const stored = await storeChatMedia(firstMediaFile, type);
        messageBody = stored.url;
        messageType = stored.type;
      } catch (e: any) {
        return NextResponse.json({ error: e.message || 'Failed to store attachment' }, { status: 400 });
      }
    }

    if (!messageBody.trim()) {
      return NextResponse.json({ error: 'Message body is required' }, { status: 400 });
    }

    const firstMessage = await prisma.message.create({
      data: {
        conversationId: conversation.id,
        senderId: userId,
        type: messageType,
        body: messageBody,
        listingId,
        orderId,
      },
      include: { sender: { select: { id: true, fullName: true, avatarUrl: true } } },
    });

    await prisma.conversation.update({
      where: { id: conversation.id },
      data: { updatedAt: new Date() },
    });

    await prisma.notification.create({
      data: {
        userId: participantId,
        type: 'NEW_MESSAGE',
        payloadJson: {
          conversationId: conversation.id,
          senderId: userId,
          preview: safeMessagePreview(
            messageType === 'IMAGE' ? 'Photo' : messageType === 'VIDEO' ? 'Video' : messageBody.slice(0, 100)
          ),
        },
      },
    });

    broadcastToUsers(
      conversation.members.map((m: { userId: string }) => m.userId),
      { type: 'new_message', data: { conversationId: conversation.id, message: firstMessage } }
    );

    // Fetch full conversation for response
    const fullConversation = await prisma.conversation.findUnique({
      where: { id: conversation.id },
      include: {
        members: {
          where: { userId: { not: userId } },
          include: { user: { select: { id: true, fullName: true, avatarUrl: true, trustScore: true, courseOrDept: true } } },
        },
        messages: { take: 1, orderBy: { createdAt: 'desc' }, include: { sender: { select: { id: true, fullName: true } } } },
        order: { select: { id: true, orderNumber: true, status: true } },
      },
    });

    return NextResponse.json(
      { conversation: fullConversation, message: firstMessage },
      { status: 201 }
    );
  } catch (error) {
    console.error('Conversations POST error:', error);
    return NextResponse.json({ error: 'Failed to create conversation' }, { status: 500 });
  }
}
