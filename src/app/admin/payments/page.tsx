import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ShieldCheck, CreditCard, Search, ChevronLeft, ChevronRight, DollarSign, RotateCcw, Clock, AlertTriangle } from 'lucide-react';
import { formatPHP } from '@/lib/utils';
import FilterSelect from '@/components/ui/FilterSelect';
import Pagination from '@/components/ui/Pagination';
import ExportCsvButton from '@/components/admin/ExportCsvButton';

async function getAdminSession() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== 'ADMIN') {
    redirect('/home');
  }
  return session;
}

async function getPayments(filters: { status?: string; method?: string; q?: string; page: number; limit: number }) {
  const where: any = {};

  if (filters.status && filters.status !== 'All') {
    where.status = filters.status;
  }
  if (filters.method && filters.method !== 'All') {
    where.method = filters.method;
  }
  if (filters.q) {
    where.OR = [
      { providerPaymentId: { contains: filters.q, mode: 'insensitive' } },
      { order: { orderNumber: { contains: filters.q, mode: 'insensitive' } } },
      { order: { buyer: { fullName: { contains: filters.q, mode: 'insensitive' } } } },
      { order: { items: { some: { titleSnapshot: { contains: filters.q, mode: 'insensitive' } } } } },
    ];
  }

  const [payments, total] = await Promise.all([
    prisma.payment.findMany({
      where,
      include: {
        order: {
          select: {
            orderNumber: true,
            buyer: { select: { fullName: true } },
            seller: { select: { fullName: true } },
            status: true,
            items: { select: { titleSnapshot: true } },
          },
        },
        refunds: { select: { amountCentavos: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip: (filters.page - 1) * filters.limit,
      take: filters.limit,
    }),
    prisma.payment.count({ where }),
  ]);

  return { payments, total };
}

async function getPaymentStats() {
  const [totalPaid, totalRefunded, pendingCount, failedCount] = await Promise.all([
    prisma.payment.aggregate({
      where: { status: 'PAID' },
      _sum: { amountCentavos: true },
      _count: true,
    }),
    prisma.refund.aggregate({
      where: { status: 'PROCESSED' },
      _sum: { amountCentavos: true },
    }),
    prisma.payment.count({ where: { status: 'CREATED' } }),
    prisma.payment.count({ where: { status: 'FAILED' } }),
  ]);

  return {
    totalPaid: totalPaid._sum.amountCentavos || 0,
    paidCount: totalPaid._count,
    totalRefunded: totalRefunded._sum.amountCentavos || 0,
    pendingCount,
    failedCount,
  };
}

const STATUS_CONFIG = {
  CREATED: { label: 'Created', color: 'bg-gray-100 text-gray-700' },
  PAID: { label: 'Paid', color: 'bg-[#dcfce7] text-[#15803d]' },
  FAILED: { label: 'Failed', color: 'bg-rose-100 text-rose-800' },
  REFUNDED: { label: 'Refunded', color: 'bg-blue-100 text-blue-800' },
  PARTIALLY_REFUNDED: { label: 'Partially Refunded', color: 'bg-amber-100 text-amber-800' },
};

const METHOD_LABELS: Record<string, string> = {
  gcash: 'GCash',
  paymaya: 'Maya',
  grab_pay: 'GrabPay',
  card: 'Card',
  qrph: 'QR Ph',
  cash: 'Cash Meetup',
  checkout_session: 'Checkout Session',
  pending: 'Pending',
};

export default async function AdminPaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; method?: string; q?: string; page?: string }>;
}) {
  const params = await searchParams;
  const session = await getAdminSession();
  const activeStatus = params.status || 'All';
  const activeMethod = params.method || 'All';
  const searchQuery = params.q || '';
  const page = parseInt(params.page || '1');
  const limit = 20;

  const [{ payments, total }, stats] = await Promise.all([
    getPayments({ status: activeStatus, method: activeMethod, q: searchQuery, page, limit }),
    getPaymentStats(),
  ]);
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
          <h1 className="font-display text-3xl font-black text-[#0c1f13]">Payments & Reconciliation</h1>
          <p className="text-sm text-[#4b7a5e] mt-1">View and reconcile all payment transactions</p>
        </div>
        <ExportCsvButton type="payments" variant="header" />
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard label="Total Paid" value={formatPHP(stats.totalPaid)} icon={<DollarSign className="w-6 h-6" />} color="bg-[#dcfce7] text-[#15803d]" />
        <StatCard label="Successful Payments" value={stats.paidCount.toLocaleString()} icon={<CreditCard className="w-6 h-6" />} color="bg-[#dcfce7] text-[#15803d]" />
        <StatCard label="Total Refunded" value={formatPHP(stats.totalRefunded)} icon={<RotateCcw className="w-6 h-6" />} color="bg-rose-100 text-rose-700" />
        <StatCard label="Pending" value={stats.pendingCount.toLocaleString()} icon={<Clock className="w-6 h-6" />} color="bg-amber-100 text-amber-700" />
        <StatCard label="Failed" value={stats.failedCount.toLocaleString()} icon={<AlertTriangle className="w-6 h-6" />} color="bg-rose-100 text-rose-700" />
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-[#bbf7d0] p-4 sm:p-6 space-y-4">
        <form className="flex flex-col sm:flex-row gap-4" method="GET">
          <div className="flex-1 relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#4b7a5e]" />
            <input
              type="text"
              name="q"
              defaultValue={searchQuery}
              placeholder="Search by payment ID, order number, or buyer..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#bbf7d0] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]"
            />
          </div>

<FilterSelect param="status" resetPage={false}
            name="status"
            defaultValue={activeStatus}
            className="w-full sm:w-40 px-4 py-2.5 rounded-xl border border-[#bbf7d0] bg-white text-sm text-[#4b7a5e] focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a] appearance-none pr-10"
            style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%234B7A5E' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E\")", backgroundPosition: 'right 0.75rem center', backgroundSize: '1rem' }}
          >
            <option value="All">All Status</option>
            <option value="CREATED">Created</option>
            <option value="PAID">Paid</option>
            <option value="FAILED">Failed</option>
            <option value="REFUNDED">Refunded</option>
            <option value="PARTIALLY_REFUNDED">Partially Refunded</option>
          </FilterSelect>

<FilterSelect param="method" resetPage={false}
            name="method"
            defaultValue={activeMethod}
            className="w-full sm:w-48 px-4 py-2.5 rounded-xl border border-[#bbf7d0] bg-white text-sm text-[#4b7a5e] focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a] appearance-none pr-10"
            style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%234B7A5E' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E\")", backgroundPosition: 'right 0.75rem center', backgroundSize: '1rem' }}
          >
            <option value="All">All Methods</option>
            <option value="gcash">GCash</option>
            <option value="paymaya">Maya</option>
            <option value="grab_pay">GrabPay</option>
            <option value="card">Card</option>
            <option value="qrph">QR Ph</option>
            <option value="cash">Cash Meetup</option>
          </FilterSelect>
        </form>
      </div>

      {/* Payments Table */}
      {payments.length === 0 ? (
        <div className="text-center py-16">
          <CreditCard className="w-12 h-12 text-[#bbf7d0] mx-auto mb-3" />
          <h3 className="font-display text-xl font-bold text-[#0c1f13]">No payments found</h3>
          <p className="text-sm text-[#4b7a5e] mt-1">Try adjusting your filters or search terms.</p>
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] text-sm">
              <thead>
                <tr className="text-left text-xs font-semibold text-[#4b7a5e] uppercase tracking-wider border-b border-[#bbf7d0]">
                  <th className="pb-3 px-2">Payment ID</th>
                  <th className="pb-3 px-2">Order</th>
                  <th className="pb-3 px-2">Item</th>
                  <th className="pb-3 px-2">Buyer → Seller</th>
                  <th className="pb-3 px-2">Method</th>
                  <th className="pb-3 px-2">Status</th>
                  <th className="pb-3 px-2">Amount</th>
                  <th className="pb-3 px-2">Order Status</th>
                  <th className="pb-3 px-2">Date</th>
                  <th className="pb-3 px-2">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#bbf7d0]/60">
                {payments.map((payment) => {
                  const statusConfig = STATUS_CONFIG[payment.status as keyof typeof STATUS_CONFIG] || { label: payment.status, color: 'bg-gray-100 text-gray-700' };
                  const methodLabel = METHOD_LABELS[payment.method || ''] || payment.method || 'Unknown';
                  return (
                    <tr key={payment.id} className="hover:bg-[#f0fdf4]">
                      <td className="py-3 px-2 font-mono-data text-xs text-[#4b7a5e] max-w-xs truncate">{payment.providerPaymentId || payment.id.slice(0, 20)}</td>
                      <td className="py-3 px-2">
                        <div className="font-mono-data font-semibold text-[#0c1f13]">{payment.order.orderNumber}</div>
                      </td>
                      <td className="py-3 px-2 max-w-[220px]">
                        <div className="font-medium text-[#0c1f13] truncate" title={payment.order.items[0]?.titleSnapshot || 'Untitled item'}>
                          {payment.order.items[0]?.titleSnapshot?.trim() || 'Untitled item'}
                        </div>
                        {payment.order.items.length > 1 && (
                          <div className="text-xs text-[#4b7a5e]">+{payment.order.items.length - 1} more</div>
                        )}
                      </td>
                      <td className="py-3 px-2 text-xs text-[#4b7a5e]">
                        <div>{payment.order.buyer.fullName}</div>
                        <div>→ {payment.order.seller.fullName}</div>
                      </td>
                      <td className="py-3 px-2">
                        <span className="px-2 py-0.5 rounded-full bg-gray-100 text-gray-700 text-[10px] font-bold uppercase tracking-wider font-mono-data">
                          {methodLabel}
                        </span>
                      </td>
                      <td className="py-3 px-2">
                        <span className={`px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider font-mono-data ${statusConfig.color}`}>
                          {statusConfig.label}
                        </span>
                      </td>
                      <td className="py-3 px-2 font-mono-data font-semibold text-[#15803d]">{formatPHP(payment.amountCentavos)}</td>
                      <td className="py-3 px-2">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider font-mono-data ${STATUS_COLORS[payment.order.status as keyof typeof STATUS_COLORS] || 'bg-gray-100 text-gray-700'}`}>
                          {payment.order.status.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="py-3 px-2 text-xs text-[#4b7a5e]">
                        {new Date(payment.createdAt).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </td>
                      <td className="py-3 px-2">
                        <button className="px-2 py-1 rounded-lg border border-[#bbf7d0] text-[#4b7a5e] text-xs hover:border-[#16a34a] hover:text-[#16a34a] transition-colors">
                          View
                        </button>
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

function StatCard({ label, value, icon, color }: { label: string; value: string | number; icon: React.ReactNode; color: string }) {
  return (
    <div className="p-5 rounded-2xl bg-white border border-[#bbf7d0] shadow-sm">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs text-[#4b7a5e] uppercase tracking-wider font-semibold">{label}</p>
          <p className="font-display font-black text-2xl sm:text-3xl text-[#0c1f13] mt-1">{value}</p>
        </div>
        <div className={`p-3 rounded-xl ${color}`}>{icon}</div>
      </div>
    </div>
  );
}

const STATUS_COLORS = {
  PENDING_PAYMENT: 'bg-amber-100 text-amber-800',
  PAID_HELD: 'bg-blue-100 text-blue-800',
  READY_FOR_MEETUP: 'bg-purple-100 text-purple-800',
  IN_PROGRESS: 'bg-indigo-100 text-indigo-800',
  DELIVERED: 'bg-teal-100 text-teal-800',
  COMPLETED: 'bg-[#dcfce7] text-[#15803d]',
  CANCELLED: 'bg-gray-100 text-gray-700',
  EXPIRED: 'bg-gray-100 text-gray-700',
  DISPUTED: 'bg-rose-100 text-rose-800',
  REFUND_PENDING: 'bg-orange-100 text-orange-800',
  REFUNDED: 'bg-gray-100 text-gray-700',
};

// Render on request: this page reads live data from the database.
export const dynamic = 'force-dynamic';
