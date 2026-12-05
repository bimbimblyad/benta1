import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import {
  buildExportCsv,
  countExportRows,
  getExportDefinition,
  parseExportFilters,
  type ExportFilters,
} from '@/lib/admin-export';

export const dynamic = 'force-dynamic';

function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

function buildFilename(id: string, filters: ExportFilters, stamp: string) {
  const parts = [id];
  if (filters.role) parts.push(filters.role.toLowerCase());
  if (filters.courseOrDept) parts.push(slugify(filters.courseOrDept));
  if (filters.userGroup && filters.userGroup !== 'all') parts.push(filters.userGroup);
  if (filters.accountStatus) parts.push(filters.accountStatus.toLowerCase());
  if (filters.userId) parts.push(`user-${filters.userId.slice(-6)}`);
  if (filters.from) parts.push(`from-${filters.from}`);
  if (filters.to) parts.push(`to-${filters.to}`);
  return `ebentau-${parts.filter(Boolean).join('-')}-${stamp}.csv`;
}

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).role !== 'ADMIN') {
      return NextResponse.json({ error: 'Admin only' }, { status: 403 });
    }

    const params = request.nextUrl.searchParams;
    const type = params.get('type') || '';
    const definition = getExportDefinition(type);
    if (!definition) {
      return NextResponse.json({ error: 'Unknown export type' }, { status: 400 });
    }

    const parsed = parseExportFilters(params);
    if (parsed.error || !parsed.filters) {
      return NextResponse.json({ error: parsed.error ?? 'Invalid filters' }, { status: 400 });
    }
    const filters = parsed.filters;

    const requestedFields = (params.get('fields') || '')
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean);

    const csv = await buildExportCsv(definition, filters, requestedFields);
    const stamp = new Date().toISOString().slice(0, 10);
    const filename = buildFilename(definition.id, filters, stamp);
    const rowCount = await countExportRows(definition, filters);

    await prisma.auditLog.create({
      data: {
        actorId: (session.user as any).id,
        action: 'DATA_EXPORTED',
        entityType: 'Export',
        entityId: definition.id,
        metaJson: { label: definition.label, filename, filters, fields: requestedFields, rowCount },
      },
    });

    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('Admin export error:', error);
    return NextResponse.json({ error: 'Failed to generate export' }, { status: 500 });
  }
}
