import { prisma } from '@/lib/prisma';

export type ExportDefinition = {
  id: string;
  label: string;
  description: string;
  /** Prisma model delegate name used to fetch the rows. */
  model:
    | 'user'
    | 'order'
    | 'payment'
    | 'listing'
    | 'review'
    | 'report'
    | 'auditLog'
    | 'dispute'
    | 'tutoringSession';
  fields: string[];
};

export type ExportFilters = {
  role?: 'STUDENT' | 'EMPLOYEE' | 'ADMIN' | 'MODERATOR';
  courseOrDept?: string;
  userGroup?: 'all' | 'sellers' | 'buyers';
  accountStatus?: 'PENDING' | 'VERIFIED' | 'REJECTED' | 'SUSPENDED' | 'BANNED';
  /** Limit the export to a single user. */
  userId?: string;
  from?: string;
  to?: string;
};

export const EXPORT_ROLES = ['STUDENT', 'EMPLOYEE', 'ADMIN', 'MODERATOR'] as const;
export const EXPORT_STATUSES = [
  'PENDING',
  'VERIFIED',
  'REJECTED',
  'SUSPENDED',
  'BANNED',
] as const;
export const EXPORT_GROUPS = ['all', 'sellers', 'buyers'] as const;

export const EXPORT_DEFINITIONS: ExportDefinition[] = [
  {
    id: 'users',
    label: 'Users',
    description:
      'Users with verification status, roles, seller status, and activity/order counts',
    model: 'user',
    fields: [
      'id',
      'email',
      'fullName',
      'role',
      'status',
      'schoolIdNumber',
      'courseOrDept',
      'phone',
      'trustScore',
      'createdAt',
      'updatedAt',
      'isSeller',
      'listingCount',
      'ordersAsBuyerCount',
      'ordersAsSellerCount',
      'reviewsReceivedCount',
      'businessCount',
    ],
  },
  {
    id: 'orders',
    label: 'Orders',
    description:
      'Orders with buyer/seller details, amounts, status, and payment information',
    model: 'order',
    fields: [
      'id',
      'orderNumber',
      'buyerId',
      'sellerId',
      'source',
      'status',
      'subtotalCentavos',
      'feeCentavos',
      'totalCentavos',
      'paymentMethod',
      'meetupSpotId',
      'meetupAt',
      'createdAt',
      'completedAt',
      'buyerName',
      'buyerSchoolId',
      'buyerCourseOrDept',
      'buyerRole',
      'sellerName',
      'sellerSchoolId',
      'sellerCourseOrDept',
      'sellerRole',
    ],
  },
  {
    id: 'payments',
    label: 'Payments',
    description: 'Payment transactions with PayMongo details and refund status',
    model: 'payment',
    fields: [
      'id',
      'orderId',
      'provider',
      'providerPaymentId',
      'method',
      'status',
      'amountCentavos',
      'paidAt',
      'createdAt',
      'orderNumber',
      'buyerName',
      'sellerName',
    ],
  },
  {
    id: 'listings',
    label: 'Listings',
    description: 'Marketplace listings with seller, category, pricing, and status',
    model: 'listing',
    fields: [
      'id',
      'sellerId',
      'businessId',
      'type',
      'title',
      'description',
      'categoryId',
      'condition',
      'priceCentavos',
      'stock',
      'slots',
      'turnaroundDays',
      'status',
      'views',
      'createdAt',
      'sellerName',
      'sellerCourseOrDept',
      'categoryName',
    ],
  },
  {
    id: 'reviews',
    label: 'Reviews',
    description: 'Reviews with ratings, text, reviewer/reviewee, and seller replies',
    model: 'review',
    fields: [
      'id',
      'orderId',
      'reviewerId',
      'revieweeId',
      'rating',
      'text',
      'sellerReply',
      'createdAt',
      'reviewerName',
      'revieweeName',
      'orderNumber',
    ],
  },
  {
    id: 'reports',
    label: 'Reports',
    description: 'Community reports with status and resolution details',
    model: 'report',
    fields: [
      'id',
      'reporterId',
      'targetType',
      'targetId',
      'reason',
      'description',
      'status',
      'handledById',
      'resolutionNotes',
      'createdAt',
    ],
  },
  {
    id: 'audit_logs',
    label: 'Audit Logs',
    description: 'Administrative actions and system events for compliance',
    model: 'auditLog',
    fields: [
      'id',
      'actorId',
      'action',
      'entityType',
      'entityId',
      'metaJson',
      'createdAt',
    ],
  },
  {
    id: 'disputes',
    label: 'Disputes',
    description: 'Order disputes with resolution status',
    model: 'dispute',
    fields: [
      'id',
      'orderId',
      'openedById',
      'reason',
      'evidenceUrls',
      'status',
      'resolutionNotes',
      'resolvedById',
      'createdAt',
    ],
  },
  {
    id: 'tutoring_sessions',
    label: 'Tutoring Sessions',
    description: 'Scheduled and completed tutoring sessions',
    model: 'tutoringSession',
    fields: [
      'id',
      'tutorId',
      'learnerId',
      'subject',
      'startsAt',
      'endsAt',
      'mode',
      'spotId',
      'onlineLink',
      'status',
      'createdAt',
    ],
  },
];

export function getExportDefinition(id: string): ExportDefinition | undefined {
  return EXPORT_DEFINITIONS.find((item) => item.id === id);
}

function parseBoundary(value: string, endOfDay: boolean) {
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  return dateOnly
    ? new Date(`${value}T${endOfDay ? '23:59:59.999' : '00:00:00.000'}+08:00`)
    : new Date(value);
}

function buildDateRange(filters: ExportFilters) {
  const createdAt: Record<string, Date> = {};

  if (filters.from) {
    const from = parseBoundary(filters.from, false);
    if (!Number.isNaN(from.getTime())) createdAt.gte = from;
  }

  if (filters.to) {
    const to = parseBoundary(filters.to, true);
    if (!Number.isNaN(to.getTime())) createdAt.lte = to;
  }

  return Object.keys(createdAt).length ? { createdAt } : {};
}

/**
 * Read and validate the filter query string used by the export API and the
 * live-count preview endpoint. `course` is a program code (for example
 * "BSIT") or a full section (for example "BSIT 3A").
 */
export function parseExportFilters(params: URLSearchParams): {
  filters?: ExportFilters;
  error?: string;
} {
  const role = params.get('role')?.trim() || undefined;
  const accountStatus = params.get('status')?.trim() || undefined;
  const userGroup = params.get('group')?.trim() || undefined;
  const courseOrDept = params.get('course')?.trim() || undefined;
  const userId = params.get('user')?.trim() || undefined;
  const from = params.get('from')?.trim() || undefined;
  const to = params.get('to')?.trim() || undefined;

  if (role && !EXPORT_ROLES.includes(role as (typeof EXPORT_ROLES)[number])) {
    return { error: 'Invalid role filter' };
  }
  if (
    accountStatus &&
    !EXPORT_STATUSES.includes(accountStatus as (typeof EXPORT_STATUSES)[number])
  ) {
    return { error: 'Invalid status filter' };
  }
  if (userGroup && !EXPORT_GROUPS.includes(userGroup as (typeof EXPORT_GROUPS)[number])) {
    return { error: 'Invalid user group filter' };
  }
  if (from && Number.isNaN(parseBoundary(from, false).getTime())) {
    return { error: 'Invalid start date' };
  }
  if (to && Number.isNaN(parseBoundary(to, true).getTime())) {
    return { error: 'Invalid end date' };
  }

  return {
    filters: {
      role: role as ExportFilters['role'],
      accountStatus: accountStatus as ExportFilters['accountStatus'],
      userGroup: (userGroup as ExportFilters['userGroup']) ?? 'all',
      courseOrDept,
      userId,
      from,
      to,
    },
  };
}

function buildUserWhere(filters: ExportFilters, includeGroup: boolean) {
  const where: Record<string, unknown> = {};

  if (filters.userId) where.id = filters.userId;
  if (filters.role) where.role = filters.role;
  if (filters.courseOrDept) {
    where.courseOrDept = { startsWith: filters.courseOrDept, mode: 'insensitive' };
  }
  if (filters.accountStatus) where.status = filters.accountStatus;

  if (includeGroup) {
    if (filters.userGroup === 'sellers') {
      where.OR = [
        { sellerProfile: { isNot: null } },
        { listings: { some: {} } },
        { ordersAsSeller: { some: {} } },
      ];
    } else if (filters.userGroup === 'buyers') {
      where.ordersAsBuyer = { some: {} };
    }
  }

  return where;
}

function hasFilters(filters: ExportFilters) {
  return Boolean(
    filters.role ||
      filters.courseOrDept ||
      filters.accountStatus ||
      filters.userId ||
      (filters.userGroup && filters.userGroup !== 'all')
  );
}

/** Build the Prisma filter for an export type and its linked users. */
export function buildExportWhere(
  definition: ExportDefinition,
  filters: ExportFilters
): Record<string, unknown> {
  const dateRange = buildDateRange(filters);
  const baseUser = buildUserWhere(filters, false);
  const groupedUser = buildUserWhere(filters, true);
  const group = filters.userGroup ?? 'all';
  const anyUserFilters = hasFilters(filters);

  const orderWhere = anyUserFilters
    ? group === 'sellers'
      ? { seller: groupedUser }
      : group === 'buyers'
        ? { buyer: groupedUser }
        : { OR: [{ buyer: baseUser }, { seller: baseUser }] }
    : null;

  switch (definition.model) {
    case 'user':
      return { ...groupedUser, ...dateRange };

    case 'order':
      return { ...(orderWhere ?? {}), ...dateRange };

    case 'payment':
      return { ...(orderWhere ? { order: orderWhere } : {}), ...dateRange };

    case 'listing': {
      // Listings are always owned by a seller. For "sellers only" this adds
      // seller evidence; role/course/status still filter the seller either way.
      return {
        ...(Object.keys(groupedUser).length ? { seller: groupedUser } : {}),
        ...dateRange,
      };
    }

    case 'review':
      if (!anyUserFilters) return dateRange;
      if (group === 'sellers') return { reviewee: groupedUser, ...dateRange };
      if (group === 'buyers') return { reviewer: groupedUser, ...dateRange };
      return {
        OR: [{ reviewer: groupedUser }, { reviewee: groupedUser }],
        ...dateRange,
      };

    case 'report':
      return {
        ...(Object.keys(groupedUser).length ? { reporter: groupedUser } : {}),
        ...dateRange,
      };

    case 'auditLog':
      return {
        ...(Object.keys(groupedUser).length ? { actor: groupedUser } : {}),
        ...dateRange,
      };

    case 'dispute':
      return { ...(orderWhere ? { order: orderWhere } : {}), ...dateRange };

    case 'tutoringSession':
      if (!anyUserFilters) return dateRange;
      if (group === 'sellers') return { tutor: { user: groupedUser }, ...dateRange };
      if (group === 'buyers') return { learner: groupedUser, ...dateRange };
      return {
        OR: [{ tutor: { user: groupedUser } }, { learner: groupedUser }],
        ...dateRange,
      };

    default:
      return dateRange;
  }
}

function getUserSelect() {
  return {
    fullName: true,
    schoolIdNumber: true,
    courseOrDept: true,
    role: true,
  } as const;
}

function getExportInclude(model: ExportDefinition['model']) {
  switch (model) {
    case 'user':
      return {
        sellerProfile: { select: { id: true } },
        businesses: { select: { id: true } },
        _count: {
          select: {
            listings: true,
            ordersAsBuyer: true,
            ordersAsSeller: true,
            reviewsReceived: true,
          },
        },
      };
    case 'order':
      return {
        buyer: { select: getUserSelect() },
        seller: { select: getUserSelect() },
      };
    case 'payment':
      return {
        order: {
          select: {
            orderNumber: true,
            buyer: { select: getUserSelect() },
            seller: { select: getUserSelect() },
          },
        },
      };
    case 'listing':
      return {
        seller: { select: getUserSelect() },
        category: { select: { name: true } },
      };
    case 'review':
      return {
        reviewer: { select: getUserSelect() },
        reviewee: { select: getUserSelect() },
        order: { select: { orderNumber: true } },
      };
    default:
      return undefined;
  }
}

function normalizeRow(model: ExportDefinition['model'], row: any): Record<string, unknown> {
  switch (model) {
    case 'user': {
      const counts = row._count ?? {};
      return {
        ...row,
        isSeller:
          Boolean(row.sellerProfile) ||
          (counts.listings ?? 0) > 0 ||
          (counts.ordersAsSeller ?? 0) > 0,
        listingCount: counts.listings ?? 0,
        ordersAsBuyerCount: counts.ordersAsBuyer ?? 0,
        ordersAsSellerCount: counts.ordersAsSeller ?? 0,
        reviewsReceivedCount: counts.reviewsReceived ?? 0,
        businessCount: Array.isArray(row.businesses) ? row.businesses.length : 0,
      };
    }
    case 'order':
      return {
        ...row,
        buyerName: row.buyer?.fullName,
        buyerSchoolId: row.buyer?.schoolIdNumber,
        buyerCourseOrDept: row.buyer?.courseOrDept,
        buyerRole: row.buyer?.role,
        sellerName: row.seller?.fullName,
        sellerSchoolId: row.seller?.schoolIdNumber,
        sellerCourseOrDept: row.seller?.courseOrDept,
        sellerRole: row.seller?.role,
      };
    case 'payment':
      return {
        ...row,
        orderNumber: row.order?.orderNumber,
        buyerName: row.order?.buyer?.fullName,
        sellerName: row.order?.seller?.fullName,
      };
    case 'listing':
      return {
        ...row,
        sellerName: row.seller?.fullName,
        sellerCourseOrDept: row.seller?.courseOrDept,
        categoryName: row.category?.name,
      };
    case 'review':
      return {
        ...row,
        reviewerName: row.reviewer?.fullName,
        revieweeName: row.reviewee?.fullName,
        orderNumber: row.order?.orderNumber,
      };
    default:
      return row;
  }
}

function csvValue(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'object') return JSON.stringify(value);
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Fetch the rows for an export type, apply filters, and serialize as CSV. */
export async function buildExportCsv(
  definition: ExportDefinition,
  filters: ExportFilters = {},
  fields?: string[]
): Promise<string> {
  const delegate = (prisma as any)[definition.model];
  if (!delegate) throw new Error(`Unknown export model: ${definition.model}`);

  const include = getExportInclude(definition.model);
  const rows: Record<string, unknown>[] = await delegate.findMany({
    where: buildExportWhere(definition, filters),
    orderBy: { createdAt: 'desc' },
    ...(include ? { include } : {}),
  });

  const requested = (fields ?? []).filter((field) => definition.fields.includes(field));
  const finalFields = requested.length ? requested : definition.fields;

  const lines = [finalFields.join(',')];
  for (const row of rows.map((item) => normalizeRow(definition.model, item))) {
    lines.push(finalFields.map((field) => csvValue(row[field])).join(','));
  }
  return lines.join('\r\n') + '\r\n';
}

/** Count the rows for one export type under the same filters. */
export async function countExportRows(
  definition: ExportDefinition,
  filters: ExportFilters = {}
): Promise<number> {
  const delegate = (prisma as any)[definition.model];
  if (!delegate) throw new Error(`Unknown export model: ${definition.model}`);
  return delegate.count({ where: buildExportWhere(definition, filters) });
}

/** Count matching rows for every export type using the same filters. */
export async function buildExportCounts(
  filters: ExportFilters = {}
): Promise<Record<string, number>> {
  const entries = await Promise.all(
    EXPORT_DEFINITIONS.map(async (definition) => {
      const delegate = (prisma as any)[definition.model];
      const count: number = await delegate.count({
        where: buildExportWhere(definition, filters),
      });
      return [definition.id, count] as const;
    })
  );

  return Object.fromEntries(entries);
}
