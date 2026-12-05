import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

export const dynamic = 'force-dynamic';

const updateReportSchema = z.object({
  status: z.enum(['OPEN', 'REVIEWING', 'UPHELD', 'DISMISSED']),
  resolutionNotes: z.string().max(2000).optional().or(z.literal('')),
});

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).role !== 'ADMIN') {
      return NextResponse.json({ error: 'Admin only' }, { status: 403 });
    }

    const adminId = (session.user as any).id;
    const body = await request.json();
    const parsed = updateReportSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const report = await prisma.report.findUnique({ where: { id: params.id } });
    if (!report) {
      return NextResponse.json({ error: 'Report not found' }, { status: 404 });
    }

    const { status, resolutionNotes } = parsed.data;

    const updated = await prisma.report.update({
      where: { id: report.id },
      data: {
        status,
        resolutionNotes: resolutionNotes || null,
        handledById: adminId,
      },
    });

    await prisma.auditLog.create({
      data: {
        actorId: adminId,
        action: 'REPORT_UPDATED',
        entityType: 'Report',
        entityId: report.id,
        metaJson: { from: report.status, to: status },
      },
    });

    return NextResponse.json({ report: updated });
  } catch (error) {
    console.error('Report PATCH error:', error);
    return NextResponse.json({ error: 'Failed to update report' }, { status: 500 });
  }
}
