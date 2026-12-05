import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

async function getUserId() {
  const session = await auth();
  const id = (session?.user as any)?.id;
  return typeof id === 'string' ? id : null;
}

export async function GET() {
  const userId = await getUserId();
  if (!userId) return NextResponse.json({ messages: [] }, { status: 401 });

  const chats = await prisma.assistantChat.findMany({
    where: { userId },
    orderBy: { createdAt: 'asc' },
    take: 50,
  });

  const messages: Array<{
    id: string;
    role: 'user' | 'assistant';
    content: string;
    createdAt: string;
  }> = [];

  for (const chat of chats) {
    const raw = chat.messagesJson as unknown;
    if (!Array.isArray(raw)) continue;
    raw.forEach((item: any, index: number) => {
      if (!item || (item.role !== 'user' && item.role !== 'assistant')) return;
      if (typeof item.content !== 'string') return;
      messages.push({
        id: `${chat.id}-${index}`,
        role: item.role,
        content: item.content,
        createdAt: (chat.createdAt instanceof Date ? chat.createdAt : new Date(chat.createdAt)).toISOString(),
      });
    });
  }

  return NextResponse.json({ messages });
}

export async function DELETE(_request: NextRequest) {
  const userId = await getUserId();
  if (!userId) return NextResponse.json({ ok: false }, { status: 401 });

  await prisma.assistantChat.deleteMany({ where: { userId } });
  return NextResponse.json({ ok: true });
}
