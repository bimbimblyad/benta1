import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { syncTrustScoreSafe } from '@/lib/trust/sync';
import { z } from 'zod';
import crypto from 'crypto';

const checkoutSchema = z
  .object({
    cartItemIds: z.array(z.string().cuid()).min(1, 'At least one item required').optional(),
    // Buy Now: order this single listing without touching the cart.
    listingId: z.string().cuid().optional(),
    qty: z.number().int().positive().max(99).default(1),
    meetupSpotId: z.string().cuid().optional(),
    meetupAt: z.string().datetime().optional(), // ISO string
    paymentMethod: z.enum(['PAYMONGO', 'CASH_MEETUP']),
  })
  .refine((data) => Boolean(data.listingId || data.cartItemIds?.length), {
    message: 'At least one item required',
    path: ['cartItemIds'],
  });

function generateOrderNumber(): string {
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `EBT-${timestamp}-${random}`;
}

function generateMeetupCode(): string {
  return crypto.randomInt(100000, 999999).toString();
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).status !== 'VERIFIED') {
      return NextResponse.json({ error: 'Must be verified to checkout' }, { status: 403 });
    }

    const buyer = await prisma.user.findUnique({
      where: { id: (session.user as any).id },
      select: { featuresRestrictedUntil: true },
    });
    if (buyer?.featuresRestrictedUntil && buyer.featuresRestrictedUntil > new Date()) {
      return NextResponse.json(
        { error: 'Your account is restricted from making purchases until ' + buyer.featuresRestrictedUntil.toLocaleDateString('en-PH') },
        { status: 403 }
      );
    }

    const body = await request.json();
    const parsed = checkoutSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const { cartItemIds, listingId, qty, meetupSpotId, meetupAt, paymentMethod } = parsed.data;
    const buyerId = (session.user as any).id;

    // Two ways in: the cart (many items) or Buy Now (exactly one listing). Both
    // become line items so everything below stays a single code path.
    const lineItems: {
      listingId: string;
      qty: number;
      listing: {
        id: string;
        title: string;
        priceCentavos: number;
        status: string;
        type: string;
        stock: number;
        slots: number;
        sellerId: string;
      };
    }[] = [];

    if (cartItemIds && cartItemIds.length > 0) {
      const cartItems = await prisma.cartItem.findMany({
        where: {
          id: { in: cartItemIds },
          userId: buyerId,
        },
        include: { listing: true },
      });

      if (cartItems.length === 0) {
        return NextResponse.json({ error: 'Cart is empty or invalid items' }, { status: 400 });
      }

      lineItems.push(
        ...cartItems.map((item) => ({
          listingId: item.listingId,
          qty: item.qty,
          listing: item.listing,
        }))
      );
    } else if (listingId) {
      const listing = await prisma.listing.findUnique({ where: { id: listingId } });
      if (!listing) {
        return NextResponse.json({ error: 'Listing not found' }, { status: 404 });
      }
      lineItems.push({ listingId: listing.id, qty, listing });
    } else {
      return NextResponse.json({ error: 'At least one item required' }, { status: 400 });
    }

    // Validate all items
    for (const item of lineItems) {
      const listing = item.listing;
      if (listing.status !== 'ACTIVE') {
        return NextResponse.json({ error: `"${listing.title}" is no longer available` }, { status: 400 });
      }
      if (listing.sellerId === buyerId) {
        return NextResponse.json({ error: `Cannot buy your own listing: "${listing.title}"` }, { status: 400 });
      }
      if (listing.type === 'PRODUCT' && listing.stock < item.qty) {
        return NextResponse.json({ error: `Not enough stock for "${listing.title}"` }, { status: 400 });
      }
      if (listing.type === 'SERVICE' && listing.slots > 0 && listing.slots < item.qty) {
        return NextResponse.json({ error: `Not enough slots for "${listing.title}"` }, { status: 400 });
      }
    }

    // Group by seller (for now, assume single seller per checkout)
    const sellers = [...new Set(lineItems.map(item => item.listing.sellerId))];
    if (sellers.length > 1) {
      return NextResponse.json({ error: 'Please checkout items from one seller at a time' }, { status: 400 });
    }
    const sellerId = sellers[0];

    // PayMongo escrow is only offered for sellers with a 4.5+ trust score.
    const seller = await prisma.user.findUnique({
      where: { id: sellerId },
      select: { trustScore: true },
    });
    const paymongoAllowed = (seller?.trustScore ?? 0) >= 4.5;
    if (paymentMethod === 'PAYMONGO' && !paymongoAllowed) {
      return NextResponse.json(
        {
          error:
            'Online payment is available only for sellers with a trust score of 4.5 or above. Please choose Cash at Meetup.',
        },
        { status: 403 }
      );
    }

    // Validate meetup spot if provided
    if (meetupSpotId) {
      const spot = await prisma.safeSpot.findUnique({ where: { id: meetupSpotId } });
      if (!spot || !spot.active) {
        return NextResponse.json({ error: 'Invalid meetup spot' }, { status: 400 });
      }
    }

    // Calculate totals
    const subtotalCentavos = lineItems.reduce(
      (sum, item) => sum + item.listing.priceCentavos * item.qty,
      0
    );

    // Platform fee (0% for thesis demo)
    const platformFeeBps = parseInt(process.env.PLATFORM_FEE_BPS || '0');
    const feeCentavos = Math.round(subtotalCentavos * platformFeeBps / 10000);
    const totalCentavos = subtotalCentavos + feeCentavos;

    // Create order with reservation
    const orderNumber = generateOrderNumber();
    const meetupCode = generateMeetupCode();
    const meetupCodeHash = crypto.createHash('sha256').update(meetupCode).digest('hex');
    const orderExpiryMinutes = parseInt(process.env.ORDER_EXPIRY_MINUTES || '30');
    const expiresAt = new Date(Date.now() + orderExpiryMinutes * 60 * 1000);

    const order = await prisma.$transaction(async (tx) => {
      // Reserve stock for products
      for (const item of lineItems) {
        if (item.listing.type === 'PRODUCT') {
          await tx.listing.update({
            where: { id: item.listingId },
            data: { stock: { decrement: item.qty } },
          });
        } else if (item.listing.type === 'SERVICE' && item.listing.slots > 0) {
          await tx.listing.update({
            where: { id: item.listingId },
            data: { slots: { decrement: item.qty } },
          });
        }
      }

      // Create order
      const order = await tx.order.create({
        data: {
          orderNumber,
          buyerId,
          sellerId,
          source: 'LISTING',
          status: paymentMethod === 'PAYMONGO' ? 'PENDING_PAYMENT' : 'PAID_HELD',
          subtotalCentavos,
          feeCentavos,
          totalCentavos,
          paymentMethod,
          meetupSpotId,
          meetupAt: meetupAt ? new Date(meetupAt) : null,
          meetupCodeHash,
          expiresAt,
          items: {
            create: lineItems.map(item => ({
              listingId: item.listingId,
              titleSnapshot: item.listing.title,
              unitPriceCentavos: item.listing.priceCentavos,
              qty: item.qty,
            })),
          },
        },
        include: {
          items: { include: { listing: { select: { id: true, title: true } } } },
          buyer: { select: { id: true, email: true, fullName: true } },
          seller: { select: { id: true, email: true, fullName: true } },
          meetupSpot: true,
        },
      });

      // Create payment record
      const payment = await tx.payment.create({
        data: {
          orderId: order.id,
          provider: 'PAYMONGO',
          method: paymentMethod === 'PAYMONGO' ? 'pending' : 'cash',
          status: paymentMethod === 'PAYMONGO' ? 'CREATED' : 'PAID',
          amountCentavos: totalCentavos,
        },
      });

      // Only the cart path clears cart rows; Buy Now leaves the cart untouched.
      if (cartItemIds && cartItemIds.length > 0) {
        await tx.cartItem.deleteMany({
          where: { id: { in: cartItemIds } },
        });
      }

      // Audit log
      await tx.auditLog.create({
        data: {
          actorId: buyerId,
          action: 'ORDER_CREATED',
          entityType: 'Order',
          entityId: order.id,
          metaJson: { orderNumber, paymentMethod, totalCentavos },
        },
      });

      return { order, payment, meetupCode };
    });

    // A new order changes the seller's completion-rate denominator.
    await syncTrustScoreSafe(sellerId, { broadcast: false });

    // If PayMongo, create checkout session
    if (paymentMethod === 'PAYMONGO') {
      // This will be handled by the frontend redirecting to /api/paymongo/checkout
      return NextResponse.json({
        order: {
          id: order.order.id,
          orderNumber: order.order.orderNumber,
          totalCentavos: order.order.totalCentavos,
          meetupCode, // Only return once for display
        },
        needsPayment: true,
      });
    } else {
      // Cash meetup - order is PAID_HELD immediately
      return NextResponse.json({
        order: {
          id: order.order.id,
          orderNumber: order.order.orderNumber,
          totalCentavos: order.order.totalCentavos,
          meetupCode,
          status: 'PAID_HELD',
        },
        needsPayment: false,
      });
    }
  } catch (error) {
    console.error('Checkout error:', error);
    return NextResponse.json({ error: 'Checkout failed' }, { status: 500 });
  }
}