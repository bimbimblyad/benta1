import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; commentId: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).status !== 'VERIFIED') {
      return NextResponse.json({ error: 'Must be verified to like proposals' }, { status: 403 });
    }

    const { id, commentId } = await params;
    const userId = (session.user as any).id;

    const comment = await prisma.needComment.findFirst({
      where: { id: commentId, threadId: id, isProposal: true },
      select: { id: true, likedBy: true },
    });

    if (!comment) {
      return NextResponse.json({ error: 'Proposal not found' }, { status: 404 });
    }

    const likedBy: string[] =
      comment.likedBy && Array.isArray(comment.likedBy)
        ? (comment.likedBy as unknown as string[])
        : [];
    const alreadyLiked = likedBy.includes(userId);
    const nextLikedBy = alreadyLiked
      ? likedBy.filter((id) => id !== userId)
      : [...likedBy, userId];

    const updated = await prisma.needComment.update({
      where: { id: commentId },
      data: { likedBy: nextLikedBy as any },
      select: { likedBy: true },
    });

    return NextResponse.json({
      liked: !alreadyLiked,
      likedBy: updated.likedBy,
      likeCount: nextLikedBy.length,
    });
  } catch (error) {
    console.error('Proposal like error:', error);
    return NextResponse.json({ error: 'Failed to like proposal' }, { status: 500 });
  }
}
