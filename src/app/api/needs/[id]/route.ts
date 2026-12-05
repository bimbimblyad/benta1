import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

interface NeedMediaInput {
  url: string;
  order: number;
}

interface UpdateNeedInput {
  title?: string;
  body?: string;
  categoryId?: string;
  budgetMinCentavos?: number;
  budgetMaxCentavos?: number;
  deadline?: string | null;
  status?: 'OPEN' | 'AWARDED' | 'CLOSED';
  media?: NeedMediaInput[];
}

const updateNeedSchema = z.object({
  title: z.string().min(5).max(100).optional(),
  body: z.string().min(20).max(5000).optional(),
  categoryId: z.string().cuid().optional(),
  budgetMinCentavos: z.number().int().nonnegative().optional(),
  budgetMaxCentavos: z.number().int().nonnegative().optional(),
  deadline: z.string().datetime().optional().nullable(),
  status: z.enum(['OPEN', 'AWARDED', 'CLOSED']).optional(),
  media: z.array(z.object({
    url: z.string().url(),
    order: z.number().int().nonnegative(),
  })).max(4).optional(),
});

const createProposalSchema = z.object({
  body: z.string().min(10, 'Proposal must be at least 10 characters').max(5000),
  priceCentavos: z.number().int().nonnegative().optional(),
  etaDays: z.number().int().positive().optional(),
  listingId: z.string().cuid().optional(),
  attachments: z.array(z.string().url()).max(4).optional(),
});

const updateCommentSchema = z.object({
  body: z.string().min(1).max(5000),
  isProposal: z.boolean().optional(),
  priceCentavos: z.number().int().nonnegative().optional(),
  etaDays: z.number().int().positive().optional(),
  listingId: z.string().cuid().optional(),
  attachments: z.array(z.string().url()).max(4).optional(),
});

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    const userId = session?.user ? (session.user as any).id : null;

    const { id } = await params;

    const need = await prisma.needThread.findUnique({
      where: { id },
      include: {
        author: { select: { id: true, fullName: true, courseOrDept: true, trustScore: true, avatarUrl: true, bio: true } },
        category: { select: { id: true, name: true, slug: true } },
        media: { select: { url: true, kind: true, order: true }, orderBy: { order: 'asc' } },
        comments: {
          include: {
            author: { select: { id: true, fullName: true, courseOrDept: true, trustScore: true, avatarUrl: true } },
            replies: {
              include: { author: { select: { id: true, fullName: true, trustScore: true, avatarUrl: true } } },
              orderBy: { createdAt: 'asc' },
            },
          },
          orderBy: { createdAt: 'asc' },
        },
        _count: { select: { comments: true } },
      },
    });

    if (!need) {
      return NextResponse.json({ error: 'Need not found' }, { status: 404 });
    }

    // Closed threads are private to their author.
    if (need.status === 'CLOSED' && need.authorId !== userId) {
      return NextResponse.json({ error: 'Need not found' }, { status: 404 });
    }

    // Check if user has awarded a proposal
    const isAuthor = need.authorId === userId;
    const canAward = isAuthor && need.status === 'OPEN';

    return NextResponse.json({ need, isAuthor, canAward });
  } catch (error) {
    console.error('Need GET error:', error);
    return NextResponse.json({ error: 'Failed to fetch need' }, { status: 500 });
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

    const need = await prisma.needThread.findUnique({ where: { id } });
    if (!need) {
      return NextResponse.json({ error: 'Need not found' }, { status: 404 });
    }

    // Only author or admin can update
    if (need.authorId !== userId && (session.user as any).role !== 'ADMIN') {
      return NextResponse.json({ error: 'Not authorized' }, { status: 403 });
    }

    const body = await request.json();
    const parsed = updateNeedSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const { media, ...data } = parsed.data as UpdateNeedInput;

    const updated = await prisma.needThread.update({
      where: { id },
      data: {
        ...data,
        deadline: data.deadline ? new Date(data.deadline) : null,
        media: media ? {
          deleteMany: {},
          create: media,
        } : undefined,
      },
      include: {
        author: { select: { id: true, fullName: true, courseOrDept: true, trustScore: true, avatarUrl: true } },
        category: { select: { id: true, name: true } },
        media: { orderBy: { order: 'asc' } },
      },
    });

    await prisma.auditLog.create({
      data: {
        actorId: userId,
        action: 'NEED_UPDATED',
        entityType: 'NeedThread',
        entityId: id,
        metaJson: { changes: Object.keys(data) },
      },
    });

    return NextResponse.json({ need: updated });
  } catch (error) {
    console.error('Need PUT error:', error);
    return NextResponse.json({ error: 'Failed to update need' }, { status: 500 });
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

    const need = await prisma.needThread.findUnique({ where: { id } });
    if (!need) {
      return NextResponse.json({ error: 'Need not found' }, { status: 404 });
    }

    if (need.authorId !== userId && (session.user as any).role !== 'ADMIN') {
      return NextResponse.json({ error: 'Not authorized' }, { status: 403 });
    }

    await prisma.needThread.delete({ where: { id } });

    await prisma.auditLog.create({
      data: {
        actorId: userId,
        action: 'NEED_DELETED',
        entityType: 'NeedThread',
        entityId: id,
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Need DELETE error:', error);
    return NextResponse.json({ error: 'Failed to delete need' }, { status: 500 });
  }
}

// Proposals (Comments with isProposal=true)
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).status !== 'VERIFIED') {
      return NextResponse.json({ error: 'Must be verified to post proposals' }, { status: 403 });
    }

    const { id } = await params;
    const userId = (session.user as any).id;
    const body = await request.json();

    // Check if this is a proposal or regular comment
    const isProposal = body.priceCentavos !== undefined || body.etaDays !== undefined || body.listingId !== undefined;

    const parsed = isProposal ? createProposalSchema.safeParse(body) : updateCommentSchema.safeParse({ body: body.body });

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const need = await prisma.needThread.findUnique({ where: { id } });
    if (!need) {
      return NextResponse.json({ error: 'Need not found' }, { status: 404 });
    }

    if (need.status !== 'OPEN') {
      return NextResponse.json({ error: 'This need is no longer accepting proposals' }, { status: 400 });
    }

    if (need.authorId === userId) {
      return NextResponse.json({ error: 'Cannot propose on your own need' }, { status: 400 });
    }

    const data = parsed.data;

    // Validate listing if provided
    if (data.listingId) {
      const listing = await prisma.listing.findUnique({ where: { id: data.listingId } });
      if (!listing) {
        return NextResponse.json({ error: 'Listing not found' }, { status: 404 });
      }
      if (listing.sellerId !== userId) {
        return NextResponse.json({ error: 'Can only link your own listings' }, { status: 403 });
      }
    }

    const comment = await prisma.needComment.create({
      data: {
        threadId: id,
        authorId: userId,
        body: data.body,
        isProposal: isProposal,
        priceCentavos: data.priceCentavos,
        etaDays: data.etaDays,
        listingId: data.listingId,
        attachments: data.attachments,
      },
      include: {
        author: { select: { id: true, fullName: true, courseOrDept: true, trustScore: true, avatarUrl: true } },
        listing: { select: { id: true, title: true, priceCentavos: true } },
      },
    });

    // Notify thread author
    await prisma.notification.create({
      data: {
        userId: need.authorId,
        type: isProposal ? 'NEW_PROPOSAL' : 'NEW_COMMENT',
        payloadJson: { needId: id, needTitle: need.title, commentId: comment.id, isProposal },
      },
    });

    await prisma.auditLog.create({
      data: {
        actorId: userId,
        action: isProposal ? 'PROPOSAL_CREATED' : 'COMMENT_CREATED',
        entityType: 'NeedComment',
        entityId: comment.id,
        metaJson: { needId: id, isProposal },
      },
    });

    return NextResponse.json({ comment }, { status: 201 });
  } catch (error) {
    console.error('Need comment POST error:', error);
    return NextResponse.json({ error: 'Failed to post comment' }, { status: 500 });
  }
}