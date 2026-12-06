import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ShieldCheck, Search, ChevronLeft, ChevronRight, Clock, User, AlertTriangle, CheckCircle2, XCircle, Edit, Trash2, Eye, Shield, DollarSign, Flag, Star, Building2, ShoppingBag } from 'lucide-react';
import FilterSelect from '@/components/ui/FilterSelect';
import Pagination from '@/components/ui/Pagination';

async function getAdminSession() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== 'ADMIN') {
    redirect('/home');
  }
  return session;
}

async function getAuditLogs(filters: { actorId?: string; action?: string; entityType?: string; page: number; limit: number }) {
  const where: any = {};

  if (filters.actorId) {
    where.actorId = filters.actorId;
  }
  if (filters.action) {
    where.action = { contains: filters.action, mode: 'insensitive' };
  }
  if (filters.entityType) {
    where.entityType = filters.entityType;
  }

  const [logs, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      include: {
        actor: { select: { id: true, fullName: true, email: true, role: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip: (filters.page - 1) * filters.limit,
      take: filters.limit,
    }),
    prisma.auditLog.count({ where }),
  ]);

  return { logs, total };
}

const ACTION_COLORS: Record<string, string> = {
  USER_REGISTERED: 'bg-blue-100 text-blue-800',
  USER_VERIFIED: 'bg-[#dcfce7] text-[#15803d]',
  USER_REJECTED: 'bg-rose-100 text-rose-800',
  USER_SUSPENDED: 'bg-orange-100 text-orange-800',
  LISTING_CREATED: 'bg-emerald-100 text-emerald-800',
  LISTING_UPDATED: 'bg-blue-100 text-blue-800',
  LISTING_REMOVED: 'bg-rose-100 text-rose-800',
  ORDER_CREATED: 'bg-purple-100 text-purple-800',
  ORDER_STATUS_UPDATED: 'bg-indigo-100 text-indigo-800',
  ORDER_PAID: 'bg-[#dcfce7] text-[#15803d]',
  PAYMENT_SIMULATED: 'bg-amber-100 text-amber-800',
  PROPOSAL_CREATED: 'bg-violet-100 text-violet-800',
  PROPOSAL_AWARDED: 'bg-blue-100 text-blue-800',
  NEED_POSTED: 'bg-teal-100 text-teal-800',
  REVIEW_CREATED: 'bg-amber-100 text-amber-800',
  REPORT_CREATED: 'bg-rose-100 text-rose-800',
  REPORT_RESOLVED: 'bg-green-100 text-green-800',
  BUSINESS_CREATED: 'bg-amber-100 text-amber-800',
  BUSINESS_UPDATED: 'bg-blue-100 text-blue-800',
  DEFAULT: 'bg-gray-100 text-gray-800',
};

const ENTITY_ICONS: Record<string, React.ReactNode> = {
  User: <User className="w-4 h-4" />,
  Listing: <ShoppingBag className="w-4 h-4" />,
  Order: <DollarSign className="w-4 h-4" />,
  NeedThread: <Flag className="w-4 h-4" />,
  Review: <Star className="w-4 h-4" />,
  Report: <AlertTriangle className="w-4 h-4" />,
  Business: <Building2 className="w-4 h-4" />,
  Payment: <DollarSign className="w-4 h-4" />,
};

function getEntityIcon(entityType: string) {
  return ENTITY_ICONS[entityType] || <ShoppingBag className="w-4 h-4" />;
}

export default async function AdminAuditPage({
  searchParams,
}: {
  searchParams: Promise<{ action?: string; entityType?: string; actorId?: string; page?: string }>;
}) {
  const params = await searchParams;
  const session = await getAdminSession();
  const action = params.action || '';
  const entityType = params.entityType || '';
  const actorId = params.actorId || '';
  const page = parseInt(params.page || '1');
  const limit = 50;

  const { logs, total } = await getAuditLogs({ action, entityType, actorId, page, limit });
  const totalPages = Math.ceil(total / limit);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <Link href="/admin" className="text-sm text-[#4b7a5e] hover:text-[#16a34a] mb-2 inline-flex items-center gap-1">
            <ShieldCheck className="w-4 h-4" />
            Admin Dashboard
          </Link>
          <h1 className="font-display text-3xl font-black text-[#0c1f13]">Audit Log</h1>
          <p className="text-sm text-[#4b7a5e] mt-1">Track all administrative actions and system events</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="px-3 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider font-mono-data bg-gray-100 text-gray-700">
            {total} Total Events
          </span>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-[#bbf7d0] p-4 sm:p-6 space-y-4">
        <form className="flex flex-col sm:flex-row gap-4" method="GET">
          <div className="flex-1 relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#4b7a5e]" />
            <input
              type="text"
              name="action"
              defaultValue={action}
              placeholder="Filter by action (e.g., ORDER_CREATED, USER_VERIFIED)..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#bbf7d0] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]"
            />
          </div>

<FilterSelect param="entityType" resetPage={false}
            name="entityType"
            defaultValue={entityType}
            className="w-full sm:w-48 px-4 py-2.5 rounded-xl border border-[#bbf7d0] bg-white text-sm text-[#4b7a5e] focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a] appearance-none pr-10"
            style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%234B7A5E' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E\")", backgroundPosition: 'right 0.75rem center', backgroundSize: '1rem' }}
          >
            <option value="">All Entity Types</option>
            <option value="User">User</option>
            <option value="Listing">Listing</option>
            <option value="Order">Order</option>
            <option value="NeedThread">Need Thread</option>
            <option value="Review">Review</option>
            <option value="Report">Report</option>
            <option value="Business">Business</option>
            <option value="Payment">Payment</option>
          </FilterSelect>

          <input
            type="text"
            name="actorId"
            defaultValue={actorId}
            placeholder="Actor ID (optional)"
            className="w-full sm:w-48 px-4 py-2.5 rounded-xl border border-[#bbf7d0] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]"
          />
        </form>
      </div>

      {/* Audit Log Table */}
      {logs.length === 0 ? (
        <div className="text-center py-16">
          <Clock className="w-12 h-12 text-[#bbf7d0] mx-auto mb-3" />
          <h3 className="font-display text-xl font-bold text-[#0c1f13]">No audit logs found</h3>
          <p className="text-sm text-[#4b7a5e] mt-1">Try adjusting your filters.</p>
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="text-left text-xs font-semibold text-[#4b7a5e] uppercase tracking-wider border-b border-[#bbf7d0]">
                  <th className="pb-3 px-2">Time</th>
                  <th className="pb-3 px-2">Actor</th>
                  <th className="pb-3 px-2">Action</th>
                  <th className="pb-3 px-2">Entity</th>
                  <th className="pb-3 px-2">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#bbf7d0]/60">
                {logs.map((log) => {
                  const actionColor = ACTION_COLORS[log.action] || ACTION_COLORS.DEFAULT;
                  const entityIcon = getEntityIcon(log.entityType);
                  return (
                    <tr key={log.id} className="hover:bg-[#f0fdf4]">
                      <td className="py-3 px-2 text-xs text-[#4b7a5e] whitespace-nowrap">
                        {new Date(log.createdAt).toLocaleDateString('en-PH', {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </td>
                      <td className="py-3 px-2">
                        {log.actor ? (
                          <>
                            <div className="font-medium text-[#0c1f13]">{log.actor.fullName}</div>
                            <div className="text-xs text-[#4b7a5e]">{log.actor.email}</div>
                            <div className="text-[10px] text-[#4b7a5e]">{log.actor.role}</div>
                          </>
                        ) : (
                          <div className="text-xs text-[#4b7a5e]">System</div>
                        )}
                      </td>
                      <td className="py-3 px-2">
                        <span className={`px-2 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider font-mono-data ${actionColor}`}>
                          {log.action}
                        </span>
                      </td>
                      <td className="py-3 px-2 flex items-center gap-2">
                        <span className="text-[#16a34a]">{entityIcon}</span>
                        <span className="font-medium text-[#0c1f13]">{log.entityType}</span>
                        {log.entityId && (
                          <span className="font-mono-data text-xs text-[#4b7a5e]">{log.entityId.slice(0, 12)}...</span>
                        )}
                      </td>
                      <td className="py-3 px-2">
                        {log.metaJson && (
                          <pre className="text-[10px] text-[#4b7a5e] max-h-16 overflow-auto bg-gray-50 rounded p-2 font-mono-data whitespace-pre-wrap">
                            {JSON.stringify(log.metaJson, null, 2)}
                          </pre>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>


          <Pagination page={page} totalPages={totalPages} searchParams={params} />
        </>
      )}
    </div>
  );
}



// Render on request: this page reads live data from the database.
export const dynamic = 'force-dynamic';
