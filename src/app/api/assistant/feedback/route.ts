import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

const feedbackSchema = z.object({
  messageId: z.string().uuid(),
  feedback: z.enum(['up', 'down']),
  comment: z.string().max(500).optional(),
});

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).status !== 'VERIFIED') {
      return NextResponse.json({ error: 'Must be verified' }, { status: 403 });
    }

    const body = await request.json();
    const parsed = feedbackSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const { messageId, feedback, comment } = parsed.data;
    const userId = (session.user as any).id;

    // Store feedback (could create a dedicated table, for now log to audit)
    await prisma.auditLog.create({
      data: {
        actorId: userId,
        action: 'ASSISTANT_FEEDBACK',
        entityType: 'AssistantMessage',
        entityId: messageId,
        metaJson: { feedback, comment },
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Assistant feedback error:', error);
    return NextResponse.json({ error: 'Failed to submit feedback' }, { status: 500 });
  }
}