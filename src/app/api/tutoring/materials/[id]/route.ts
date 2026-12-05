import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

/**
 * Removes (soft-deletes) a study material. Only the owner or an admin may do it.
 */
export async function DELETE(
  _request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const userId = (session.user as any).id;
    const role = (session.user as any).role;

    const material = await prisma.material.findUnique({
      where: { id: params.id },
      select: { id: true, ownerId: true },
    });

    if (!material) {
      return NextResponse.json({ error: 'Material not found' }, { status: 404 });
    }
    if (material.ownerId !== userId && role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    await prisma.material.update({
      where: { id: material.id },
      data: { status: 'REMOVED' },
    });

    await prisma.auditLog.create({
      data: {
        actorId: userId,
        action: 'MATERIAL_REMOVED',
        entityType: 'Material',
        entityId: material.id,
        metaJson: {},
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Material DELETE error:', error);
    return NextResponse.json({ error: 'Failed to remove material' }, { status: 500 });
  }
}
