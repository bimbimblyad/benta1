import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

const awardSchema = z.object({
  commentId: z.string().cuid('Invalid comment ID'),
});

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).status !== 'VERIFIED') {
      return NextResponse.json({ error: 'Must be verified to award proposals' }, { status: 403 });
    }

    const { id } = await params;
    const userId = (session.user as any).id;

    const body = await request.json();
    const parsed = awardSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const { commentId } = parsed.data;

    const need = await prisma.needThread.findUnique({
      where: { id },
      include: {
        author: { select: { id: true, fullName: true, email: true } },
        comments: {
          where: { id: commentId },
          include: { author: { select: { id: true, fullName: true, email: true, trustScore: true } } },
        },
      },
    });

    if (!need) {
      return NextResponse.json({ error: 'Need not found' }, { status: 404 });
    }

    // Only author can award
    if (need.authorId !== userId) {
      return NextResponse.json({ error: 'Only the need author can award proposals' }, { status: 403 });
    }

    // Check need is open
    if (need.status !== 'OPEN') {
      return NextResponse.json({ error: 'This need is no longer open for awards' }, { status: 400 });
    }

    // Find the proposal comment
    const proposal = need.comments[0];
    if (!proposal) {
      return NextResponse.json({ error: 'Proposal not found' }, { status: 404 });
    }

    if (!proposal.isProposal) {
      return NextResponse.json({ error: 'Selected comment is not a proposal' }, { status: 400 });
    }

    // Award the proposal
    await prisma.$transaction(async (tx) => {
      // Update need thread
      await tx.needThread.update({
        where: { id },
        data: {
          status: 'AWARDED',
          awardedProposalId: commentId,
        },
      });

      // Create notification for proposer
      await tx.notification.create({
        data: {
          userId: proposal.authorId,
          type: 'PROPOSAL_SELECTED',
          payloadJson: { needId: id, needTitle: need.title, proposerName: proposal.author.fullName },
        },
      });

      // Create notification for other proposers (optional - could inform them they weren't selected)
      const otherProposals = await tx.needComment.findMany({
        where: { threadId: id, isProposal: true, id: { not: commentId } },
        select: { authorId: true },
      });

      if (otherProposals.length > 0) {
        await tx.notification.createMany({
          data: otherProposals.map(p => ({
            userId: p.authorId,
            type: 'PROPOSAL_NOT_SELECTED',
            payloadJson: { needId: id, needTitle: need.title },
          })),
        });
      }

      // Audit log
      await tx.auditLog.create({
        data: {
          actorId: userId,
          action: 'PROPOSAL_AWARDED',
          entityType: 'NeedThread',
          entityId: id,
          metaJson: { commentId, proposerId: proposal.authorId },
        },
      });
    });

    // Check if we should create an order from this proposal
    if (proposal.priceCentavos && proposal.priceCentavos > 0) {
      // The frontend can call create order from proposal
      return NextResponse.json({
        success: true,
        awarded: true,
        canCreateOrder: true,
        proposal: {
          id: proposal.id,
          priceCentavos: proposal.priceCentavos,
          proposerId: proposal.authorId,
        },
      });
    }

    return NextResponse.json({ success: true, awarded: true });
  } catch (error) {
    console.error('Award proposal error:', error);
    return NextResponse.json({ error: 'Failed to award proposal' }, { status: 500 });
  }
}