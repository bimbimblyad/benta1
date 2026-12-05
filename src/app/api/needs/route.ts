import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';
import { sanitizeSearchQuery } from '@/lib/profanity';

const createNeedSchema = z.object({
  title: z.string().min(5, 'Title must be at least 5 characters').max(100),
  body: z.string().min(20, 'Description must be at least 20 characters').max(5000),
  categoryId: z.string().cuid('Invalid category'),
  budgetMinCentavos: z.number().int().nonnegative().optional(),
  budgetMaxCentavos: z.number().int().nonnegative().optional(),
  deadline: z.string().datetime().optional(),
  media: z.array(z.object({
    url: z.string().url(),
    order: z.number().int().nonnegative(),
  })).max(4).optional(),
});

const needQuerySchema = z.object({
  category: z.string().optional(),
  status: z.enum(['OPEN']).optional(),
  q: z.string().optional(),
  page: z.string().optional(),
  limit: z.string().optional(),
});

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    const userId = session?.user ? (session.user as any).id : null;

    const { searchParams } = new URL(request.url);
    const parsed = needQuerySchema.safeParse(Object.fromEntries(searchParams));

    const { category, status, q, page = '1', limit = '20' } = parsed.success ? parsed.data : {};
    const safeQ = q ? sanitizeSearchQuery(q) : undefined;

    const where: any = {};

    if (category && category !== 'All') {
      where.category = { name: category };
    }

    if (status) {
      where.status = status;
    } else {
      where.status = 'OPEN';
    }

    if (safeQ) {
      where.OR = [
        { title: { contains: safeQ, mode: 'insensitive' } },
        { body: { contains: safeQ, mode: 'insensitive' } },
      ];
    }

    const [needs, total] = await Promise.all([
      prisma.needThread.findMany({
        where,
        include: {
          author: { select: { id: true, fullName: true, courseOrDept: true, trustScore: true, avatarUrl: true } },
          category: { select: { id: true, name: true, slug: true } },
          comments: { select: { id: true } },
          media: { select: { url: true, kind: true, order: true }, orderBy: { order: 'asc' } },
          _count: { select: { comments: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (parseInt(page) - 1) * parseInt(limit),
        take: parseInt(limit),
      }),
      prisma.needThread.count({ where }),
    ]);

    return NextResponse.json({
      needs,
      pagination: { page: parseInt(page), limit: parseInt(limit), total, totalPages: Math.ceil(total / parseInt(limit)) },
    });
  } catch (error) {
    console.error('Needs GET error:', error);
    return NextResponse.json({ error: 'Failed to fetch needs' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).status !== 'VERIFIED') {
      return NextResponse.json({ error: 'Must be verified to post a need' }, { status: 403 });
    }

    const body = await request.json();
    const parsed = createNeedSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const { title, body: needBody, categoryId, budgetMinCentavos, budgetMaxCentavos, deadline, media } = parsed.data;
    const authorId = (session.user as any).id;

    // Verify category exists
    const category = await prisma.category.findUnique({ where: { id: categoryId } });
    if (!category) {
      return NextResponse.json({ error: 'Invalid category' }, { status: 400 });
    }

    // Basic academic integrity check
    const combinedText = `${title} ${needBody}`.toLowerCase();
    const academicViolationPatterns = [
      'do my assignment', 'do my homework', 'answer my exam', 'take my quiz',
      'write my thesis', 'write my essay', 'solve my problem set', 'complete my project',
      'do it for me', 'answers for', 'cheat on', 'plagiarize',
    ];

    for (const pattern of academicViolationPatterns) {
      if (combinedText.includes(pattern)) {
        return NextResponse.json({
          error: 'Your post appears to request academic work that violates our Academic Integrity Policy. Please rephrase to ask for concept explanations or study support instead.',
        }, { status: 400 });
      }
    }

    const need = await prisma.needThread.create({
      data: {
        authorId,
        title,
        body: needBody,
        categoryId,
        budgetMinCentavos,
        budgetMaxCentavos,
        deadline: deadline ? new Date(deadline) : null,
        status: 'OPEN',
        media: media ? { create: media } : undefined,
      },
      include: {
        author: { select: { id: true, fullName: true, courseOrDept: true, trustScore: true, avatarUrl: true } },
        category: { select: { id: true, name: true } },
        media: { orderBy: { order: 'asc' } },
      },
    });

    // Create notification for tutors in relevant subjects (optional)
    // For now, just audit log
    await prisma.auditLog.create({
      data: {
        actorId: authorId,
        action: 'NEED_POSTED',
        entityType: 'NeedThread',
        entityId: need.id,
        metaJson: { title, categoryId, hasBudget: !!budgetMinCentavos },
      },
    });

    return NextResponse.json({ need }, { status: 201 });
  } catch (error) {
    console.error('Need POST error:', error);
    return NextResponse.json({ error: 'Failed to create need' }, { status: 500 });
  }
}