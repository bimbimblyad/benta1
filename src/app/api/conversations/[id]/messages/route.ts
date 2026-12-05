import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';
import { storeChatMedia } from '@/lib/chatMedia';
import { broadcastToUsers } from '@/lib/realtime';
import { safeMessagePreview } from '@/lib/notificationText';
import { syncTrustScoreSafe } from '@/lib/trust/sync';
import { maskProfanity } from '@/lib/profanity';

const sendMessageSchema = z.object({
  body: z.string().max(5000).default(''),
  type: z.enum(['TEXT', 'IMAGE', 'VIDEO', 'OFFER_CARD', 'ORDER_CARD', 'SYSTEM']).default('TEXT'),
  listingId: z.string().cuid().optional(),
  orderId: z.string().cuid().optional(),
  replyToId: z.string().cuid().optional(),
});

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
    const { searchParams } = new URL(request.url);
    const cursor = searchParams.get('cursor');
    const limit = parseInt(searchParams.get('limit') || '50');

    // Verify membership
    const member = await prisma.conversationMember.findUnique({
      where: { conversationId_userId: { conversationId: id, userId } },
    });

    if (!member) {
      return NextResponse.json({ error: 'Not a member of this conversation' }, { status: 403 });
    }

    const where: any = { conversationId: id };
    // If this member deleted the conversation, only messages that arrived
    // afterwards are visible when it is revived by a new chat.
    if (member.hiddenAt) {
      where.createdAt = { gt: member.hiddenAt };
    }
    if (cursor) {
      where.createdAt = {
        ...(where.createdAt || {}),
        lt: new Date(cursor),
      };
    }

    const messages = await prisma.message.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: limit + 1,
      include: {
        sender: { select: { id: true, fullName: true, avatarUrl: true } },
      },
    });

    let nextCursor: string | null = null;
    if (messages.length > limit) {
      const nextMessage = messages.pop();
      nextCursor = nextMessage!.createdAt.toISOString();
    }

    // Mark the messages this member can actually see as read.
    await prisma.message.updateMany({
      where: {
        conversationId: id,
        senderId: { not: userId },
        isRead: false,
        ...(member.hiddenAt ? { createdAt: { gt: member.hiddenAt } } : {}),
      },
      data: { isRead: true, readAt: new Date() },
    });

    await prisma.conversationMember.update({
      where: { conversationId_userId: { conversationId: id, userId } },
      data: { lastReadAt: new Date() },
    });

    return NextResponse.json({ messages: messages.reverse(), nextCursor });
  } catch (error) {
    console.error('Messages GET error:', error);
    return NextResponse.json({ error: 'Failed to fetch messages' }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).status !== 'VERIFIED') {
      return NextResponse.json({ error: 'Must be verified to send messages' }, { status: 403 });
    }

    const { id } = await params;
    const userId = (session.user as any).id;

    const sender = await prisma.user.findUnique({
      where: { id: userId },
      select: { messagingRestrictedUntil: true },
    });
    if (sender?.messagingRestrictedUntil && sender.messagingRestrictedUntil > new Date()) {
      return NextResponse.json(
        { error: 'Messaging is restricted on your account until ' + sender.messagingRestrictedUntil.toLocaleDateString('en-PH') },
        { status: 403 }
      );
    }

    // Text messages arrive as JSON; image uploads arrive as multipart/form-data.
    const contentType = request.headers.get('content-type') || '';
    let rawPayload: unknown;
    let imageFile: File | null = null;

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      const imageEntry = formData.get('image');
      imageFile = imageEntry instanceof File && imageEntry.size > 0 ? imageEntry : null;

      const readField = (key: string) => {
        const value = formData.get(key);
        return typeof value === 'string' && value.length > 0 ? value : undefined;
      };

      rawPayload = {
        body: readField('body') ?? '',
        type: imageFile ? readField('type') ?? 'IMAGE' : readField('type') ?? 'TEXT',
        listingId: readField('listingId'),
        orderId: readField('orderId'),
        replyToId: readField('replyToId'),
      };
    } else {
      rawPayload = await request.json();
    }

    const parsed = sendMessageSchema.safeParse(rawPayload);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const { type, listingId, orderId, replyToId } = parsed.data;
    let messageBody = parsed.data.body;

    // Verify membership
    const conversation = await prisma.conversation.findUnique({
      where: { id },
      include: {
        members: { select: { userId: true } },
        order: { select: { id: true, orderNumber: true, status: true } },
      },
    });

    if (!conversation) {
      return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
    }

    const isMember = conversation.members.some((m) => m.userId === userId);
    if (!isMember) {
      return NextResponse.json({ error: 'Not a member of this conversation' }, { status: 403 });
    }

    // Check for blocks
    const otherMember = conversation.members.find((m) => m.userId !== userId);
    if (otherMember) {
      const block = await prisma.block.findFirst({
        where: {
          OR: [
            { blockerId: userId, blockedId: otherMember.userId },
            { blockerId: otherMember.userId, blockedId: userId },
          ],
        },
      });
      if (block) {
        return NextResponse.json({ error: 'Cannot send message: user blocked' }, { status: 403 });
      }
    }

    // Validate listing/order references
    if (listingId) {
      const listing = await prisma.listing.findUnique({ where: { id: listingId } });
      if (!listing) {
        return NextResponse.json({ error: 'Listing not found' }, { status: 404 });
      }
    }
    if (orderId) {
      const order = await prisma.order.findUnique({ where: { id: orderId } });
      if (!order) {
        return NextResponse.json({ error: 'Order not found' }, { status: 404 });
      }
    }

    // Store the attached image/video and use its public URL as the message body.
    if (imageFile) {
      if (type !== 'IMAGE' && type !== 'VIDEO') {
        return NextResponse.json({ error: 'Media uploads must be IMAGE or VIDEO messages' }, { status: 400 });
      }
      try {
        const stored = await storeChatMedia(imageFile, type);
        messageBody = stored.url;
      } catch (e: any) {
        return NextResponse.json({ error: e.message || 'Failed to store attachment' }, { status: 400 });
      }
    }

    if (!messageBody.trim()) {
      return NextResponse.json({ error: 'Message body is required' }, { status: 400 });
    }

    // Check for scam links and offensive language in text messages
    let filteredBody = messageBody;
    if (type === 'TEXT') {
      filteredBody = maskProfanity(filteredBody);
      const scamPatterns = [
        /gcash\s*[\.\:]?\s*me/i,
        /paymaya\s*[\.\:]?\s*me/i,
        /send\s*to\s*my\s*(gcash|maya|paypal)/i,
        /transfer\s*to\s*[\d\s\-]+/i,
        /my\s*(gcash|maya|paypal)\s*(number|account)/i,
        /outside\s*(of|the)\s*platform/i,
        /direct\s*(payment|transfer)/i,
      ];
      for (const pattern of scamPatterns) {
        if (pattern.test(messageBody)) {
          filteredBody = filteredBody + '\n\n⚠️ **Reminder:** For your protection, please complete all payments through e-benTAU. External payment requests may be scams.';
          break;
        }
      }
    }

    // Create message
    const message = await prisma.message.create({
      data: {
        conversationId: id,
        senderId: userId,
        type,
        body: filteredBody,
        listingId,
        orderId,
        replyToId,
      },
      include: { sender: { select: { id: true, fullName: true, avatarUrl: true } } },
    });

    // Update conversation timestamp
    await prisma.conversation.update({
      where: { id },
      data: { updatedAt: new Date() },
    });

    // A new message revives the conversation for anyone who had hidden it.
    await prisma.conversationMember.updateMany({
      where: { conversationId: id },
      data: { hidden: false },
    });

    // Update sender's lastReadAt
    await prisma.conversationMember.update({
      where: { conversationId_userId: { conversationId: id, userId } },
      data: { lastReadAt: new Date() },
    });

    // Create notification for other participants. Media message bodies are
    // storage URLs, so keep the internal directory path out of notifications.
    const notificationPreview = safeMessagePreview(
      type === 'IMAGE' ? 'Photo' : type === 'VIDEO' ? 'Video' : filteredBody.slice(0, 100)
    );
    const otherMembers = conversation.members.filter((m) => m.userId !== userId);
    await prisma.notification.createMany({
      data: otherMembers.map((m) => ({
        userId: m.userId,
        type: 'NEW_MESSAGE',
        payloadJson: { conversationId: id, senderId: userId, preview: notificationPreview },
      })),
    });

    // Push to every member's open SSE stream (the sender ignores its own echo).
    broadcastToUsers(
      conversation.members.map((m) => m.userId),
      { type: 'new_message', data: { conversationId: id, message } }
    );

    // Replying affects the sender's response-rate signal. Do not broadcast:
    // a chat message should never refresh every open tab.
    await syncTrustScoreSafe(userId, { broadcast: false });

    return NextResponse.json({ message }, { status: 201 });
  } catch (error) {
    console.error('Messages POST error:', error);
    return NextResponse.json({ error: 'Failed to send message' }, { status: 500 });
  }
}