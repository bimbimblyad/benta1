import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const userId = (session.user as any).id;
    const { searchParams } = new URL(request.url);
    const cursor = searchParams.get('cursor');
    const limit = parseInt(searchParams.get('limit') || '20');
    const unreadOnly = searchParams.get('unread') === 'true';

    const where: any = { userId };
    if (unreadOnly) where.isRead = false;
    if (cursor) where.createdAt = { lt: new Date(cursor) };

    const notifications = await prisma.notification.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: limit + 1,
    });

    let nextCursor: string | null = null;
    if (notifications.length > limit) {
      const next = notifications.pop();
      nextCursor = next!.createdAt.toISOString();
    }

    // Older notifications (and some producers) only stored the order number. Enrich
    // them with the item title here so users always see what the order is about,
    // without rewriting existing rows.
    const payloads = notifications.map((notification) => {
      const payload = notification.payloadJson;
      return payload && typeof payload === 'object' && !Array.isArray(payload)
        ? (payload as Record<string, any>)
        : {};
    });

    const orderIds = [
      ...new Set(
        payloads
          .filter((payload) => payload.orderId && !payload.itemTitle)
          .map((payload) => String(payload.orderId))
      ),
    ];

    const ordersWithItems =
      orderIds.length > 0
        ? await prisma.order.findMany({
            where: { id: { in: orderIds } },
            select: {
              id: true,
              items: { take: 1, select: { titleSnapshot: true } },
            },
          })
        : [];

    const itemTitleByOrder = new Map(
      ordersWithItems.map((order) => [order.id, order.items[0]?.titleSnapshot ?? null])
    );

    const senderIds = [
      ...new Set(
        notifications
          .filter((n) => n.type === 'NEW_MESSAGE' && (n.payloadJson as any)?.senderId)
          .map((n) => String((n.payloadJson as any).senderId))
      ),
    ];
    const senders = senderIds.length
      ? await prisma.user.findMany({
          where: { id: { in: senderIds } },
          select: { id: true, fullName: true },
        })
      : [];
    const senderNameById = new Map(senders.map((s) => [s.id, s.fullName]));

    const enriched = notifications.map((notification, index) => {
      const payload = payloads[index];
      if (payload.itemTitle) return notification;

      const itemTitle = payload.orderId
        ? itemTitleByOrder.get(String(payload.orderId))
        : null;
      const senderName = payload.senderId && !payload.senderName
        ? senderNameById.get(String(payload.senderId))
        : null;

      if (!itemTitle && !senderName) return notification;
      return {
        ...notification,
        payloadJson: {
          ...payload,
          ...(itemTitle ? { itemTitle } : {}),
          ...(senderName ? { senderName } : {}),
        },
      };
    });

    return NextResponse.json({ notifications: enriched, nextCursor });
  } catch (error) {
    console.error('Notifications GET error:', error);
    return NextResponse.json({ error: 'Failed to fetch notifications' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Admin only for creating notifications
    const userRole = (session.user as any).role;
    if (userRole !== 'ADMIN') {
      return NextResponse.json({ error: 'Admin only' }, { status: 403 });
    }

    const body = await request.json();
    const { userId, type, payloadJson } = body;

    const notification = await prisma.notification.create({
      data: { userId, type, payloadJson },
    });

    return NextResponse.json({ notification }, { status: 201 });
  } catch (error) {
    console.error('Notifications POST error:', error);
    return NextResponse.json({ error: 'Failed to create notification' }, { status: 500 });
  }
}