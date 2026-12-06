import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ShieldCheck, ShoppingBag, Search, Filter, ChevronLeft, ChevronRight, DollarSign, Clock, AlertTriangle } from 'lucide-react';
import { formatPHP } from '@/lib/utils';
import FilterSelect from '@/components/ui/FilterSelect';
import Pagination from '@/components/ui/Pagination';

async function getAdminSession() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== 'ADMIN') {
    redirect('/home');
  }
  return session;
}

async function getOrders(filters: { status?: string; paymentMethod?: string; q?: string; page: number; limit: number }) {
  const where: any = {};

  if (filters.status && filters.status !== 'All') {
    where.status = filters.status;
  }
  if (filters.paymentMethod && filters.paymentMethod !== 'All') {
    where.paymentMethod = filters.paymentMethod;
  }
  if (filters.q) {
    where.OR = [
      { orderNumber: { contains: filters.q, mode: 'insensitive' } },
      { buyer: { fullName: { contains: filters.q, mode: 'insensitive' } } },
      { seller: { fullName: { contains: filters.q, mode: 'insensitive' } } },
      { items: { some: { titleSnapshot: { contains: filters.q, mode: 'insensitive' } } } },
    ];
  }

  const [orders, total] = await Promise.all([
    prisma.order.findMany({
      where,
      include: {
        buyer: { select: { fullName: true, email: true } },
        seller: { select: { fullName: true, email: true } },
        items: {
          select: {
            titleSnapshot: true,
            qty: true,
            listing: { select: { title: true } },
          },
        },
        payments: { select: { status: true, method: true, amountCentavos: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip: (filters.page - 1) * filters.limit,
      take: filters.limit,
    }),
    prisma.order.count({ where }),
  ]);

  return { orders, total };
}

async function getRevenueStats() {
  const completedOrders = await prisma.order.aggregate({
    where: { status: { in: ['COMPLETED', 'DELIVERED'] } },
    _sum: { totalCentavos: true },
    _count: true,
  });

  const pendingOrders = await prisma.order.count({
    where: { status: { in: ['PENDING_PAYMENT', 'PAID_HELD'] } },
  });

  const disputedOrders = await prisma.order.count({
    where: { status: 'DISPUTED' },
  });

  return {
    totalRevenue: completedOrders._sum.totalCentavos || 0,
    completedCount: completedOrders._count,
    pendingCount: pendingOrders,
    disputedCount: disputedOrders,
  };
}

const STATUS_CONFIG = {
  PENDING_PAYMENT: { label: 'Pending Payment', color: 'bg-amber-100 text-amber-800' },
  PAID_HELD: { label: 'Paid (Held)', color: 'bg-blue-100 text-blue-800' },
  READY_FOR_MEETUP: { label: 'Ready for Meetup', color: 'bg-purple-100 text-purple-800' },
  IN_PROGRESS: { label: 'In Progress', color: 'bg-indigo-100 text-indigo-800' },
  DELIVERED: { label: 'Delivered', color: 'bg-teal-100 text-teal-800' },
  COMPLETED: { label: 'Completed', color: 'bg-[#dcfce7] text-[#15803d]' },
  CANCELLED: { label: 'Cancelled', color: 'bg-gray-100 text-gray-700' },
  EXPIRED: { label: 'Expired', color: 'bg-gray-100 text-gray-700' },
  DISPUTED: { label: 'Disputed', color: 'bg-rose-100 text-rose-800' },
  REFUND_PENDING: { label: 'Refund Pending', color: 'bg-orange-100 text-orange-800' },
  REFUNDED: { label: 'Refunded', color: 'bg-gray-100 text-gray-700' },
};

const SOURCE_CONFIG = {
  LISTING: { label: 'Marketplace', color: 'bg-blue-100 text-blue-700' },
  PROPOSAL: { label: 'Proposal', color: 'bg-purple-100 text-purple-700' },
  TUTORING: { label: 'Tutoring', color: 'bg-emerald-100 text-emerald-700' },
  COMMISSION: { label: 'Commission', color: 'bg-amber-100 text-amber-700' },
};

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; paymentMethod?: string; q?: string; page?: string }>;
}) {
  const params = await searchParams;
  const session = await getAdminSession();
  const activeStatus = params.status || 'All';
  const activePayment = params.paymentMethod || 'All';
  const searchQuery = params.q || '';
  const page = parseInt(params.page || '1');
  const limit = 20;

  const [{ orders, total }, stats] = await Promise.all([
    getOrders({ status: activeStatus, paymentMethod: activePayment, q: searchQuery, page, limit }),
    getRevenueStats(),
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
          <h1 className="font-display text-3xl font-black text-[#0c1f13]">Orders & Payments</h1>
          <p className="text-sm text-[#4b7a5e] mt-1">View and manage all platform transactions</p>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Revenue" value={formatPHP(stats.totalRevenue)} icon={<DollarSign className="w-6 h-6" />} color="bg-[#dcfce7] text-[#15803d]" />
        <StatCard label="Completed Orders" value={stats.completedCount.toLocaleString()} icon={<ShieldCheck className="w-6 h-6" />} color="bg-[#dcfce7] text-[#15803d]" />
        <StatCard label="Pending Orders" value={stats.pendingCount.toLocaleString()} icon={<Clock className="w-6 h-6" />} color="bg-amber-100 text-amber-700" />
        <StatCard label="Disputes" value={stats.disputedCount.toLocaleString()} icon={<AlertTriangle className="w-6 h-6" />} color="bg-rose-100 text-rose-700" />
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
              placeholder="Search by order number, buyer, or seller..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#bbf7d0] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]"
            />
          </div>

<FilterSelect param="status" resetPage={false}
            name="status"
            defaultValue={activeStatus}
            className="w-full sm:w-48 px-4 py-2.5 rounded-xl border border-[#bbf7d0] bg-white text-sm text-[#4b7a5e] focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a] appearance-none pr-10"
            style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%234B7A5E' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E\")", backgroundPosition: 'right 0.75rem center', backgroundSize: '1rem' }}
          >
            <option value="All">All Status</option>
            <option value="PENDING_PAYMENT">Pending Payment</option>
            <option value="PAID_HELD">Paid (Held)</option>
            <option value="READY_FOR_MEETUP">Ready for Meetup</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="DELIVERED">Delivered</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
            <option value="EXPIRED">Expired</option>
            <option value="DISPUTED">Disputed</option>
            <option value="REFUND_PENDING">Refund Pending</option>
            <option value="REFUNDED">Refunded</option>
          </FilterSelect>

<FilterSelect param="paymentMethod" resetPage={false}
            name="paymentMethod"
            defaultValue={activePayment}
            className="w-full sm:w-48 px-4 py-2.5 rounded-xl border border-[#bbf7d0] bg-white text-sm text-[#4b7a5e] focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a] appearance-none pr-10"
            style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%234B7A5E' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E\")", backgroundPosition: 'right 0.75rem center', backgroundSize: '1rem' }}
          >
            <option value="All">All Payment Methods</option>
            <option value="PAYMONGO">PayMongo</option>
            <option value="CASH_MEETUP">Cash Meetup</option>
          </FilterSelect>
        </form>
      </div>

      {/* Orders Table */}
      {orders.length === 0 ? (
        <div className="text-center py-16">
          <ShoppingBag className="w-12 h-12 text-[#bbf7d0] mx-auto mb-3" />
          <h3 className="font-display text-xl font-bold text-[#0c1f13]">No orders found</h3>
          <p className="text-sm text-[#4b7a5e] mt-1">Try adjusting your filters or search terms.</p>
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] text-sm">
              <thead>
                <tr className="text-left text-xs font-semibold text-[#4b7a5e] uppercase tracking-wider border-b border-[#bbf7d0]">
                  <th className="pb-3 px-2">Order</th>
                  <th className="pb-3 px-2">Item</th>
                  <th className="pb-3 px-2">Buyer → Seller</th>
                  <th className="pb-3 px-2">Source</th>
                  <th className="pb-3 px-2">Status</th>
                  <th className="pb-3 px-2">Payment</th>
                  <th className="pb-3 px-2">Amount</th>
                  <th className="pb-3 px-2">Meetup</th>
                  <th className="pb-3 px-2">Date</th>
                  <th className="pb-3 px-2">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#bbf7d0]/60">
                {orders.map((order) => {
                  const statusConfig = STATUS_CONFIG[order.status as keyof typeof STATUS_CONFIG] || { label: order.status, color: 'bg-gray-100 text-gray-700' };
                  const sourceConfig = SOURCE_CONFIG[order.source as keyof typeof SOURCE_CONFIG] || { label: order.source, color: 'bg-gray-100 text-gray-700' };
                  const payment = order.payments[0];
                  return (
                    <tr key={order.id} className="hover:bg-[#f0fdf4]">
                      <td className="py-3 px-2">
                        <div className="font-mono-data font-semibold text-[#0c1f13]">{order.orderNumber}</div>
                        <div className="text-xs text-[#4b7a5e]">{order.items.length} item{order.items.length !== 1 ? 's' : ''}</div>
                      </td>
                      <td className="py-3 px-2 max-w-[220px]">
                        <div className="font-medium text-[#0c1f13] truncate" title={itemTitle(order.items[0]?.titleSnapshot, order.items[0]?.listing?.title)}>
                          {itemTitle(order.items[0]?.titleSnapshot, order.items[0]?.listing?.title)}
                        </div>
                        {order.items.length > 1 && (
                          <div className="text-xs text-[#4b7a5e]">+{order.items.length - 1} more</div>
                        )}
                      </td>
                      <td className="py-3 px-2">
                        <div className="font-medium text-[#0c1f13]">{order.buyer.fullName}</div>
                        <div className="text-xs text-[#4b7a5e]">→ {order.seller.fullName}</div>
                      </td>
                      <td className="py-3 px-2">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider font-mono-data ${sourceConfig.color}`}>
                          {sourceConfig.label}
                        </span>
                      </td>
                      <td className="py-3 px-2">
                        <span className={`px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider font-mono-data ${statusConfig.color}`}>
                          {statusConfig.label}
                        </span>
                      </td>
                      <td className="py-3 px-2">
                        <div className="text-xs text-[#4b7a5e] capitalize">{order.paymentMethod === 'PAYMONGO' ? 'PayMongo' : 'Cash Meetup'}</div>
                        {payment && (
                          <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${payment.status === 'PAID' ? 'bg-[#dcfce7] text-[#15803d]' : payment.status === 'FAILED' ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700'}`}>
                            {payment.method?.toUpperCase() || payment.status}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-2 font-mono-data font-semibold text-[#15803d]">{formatPHP(order.totalCentavos)}</td>
                      <td className="py-3 px-2 text-xs text-[#4b7a5e]">
                        {order.meetupAt ? new Date(order.meetupAt).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'TBD'}
                      </td>
                      <td className="py-3 px-2 text-xs text-[#4b7a5e]">
                        {new Date(order.createdAt).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })}
                      </td>
                      <td className="py-3 px-2">
                        <div className="flex items-center gap-1">
                          <button className="px-2 py-1 rounded-lg border border-[#bbf7d0] text-[#4b7a5e] text-xs hover:border-[#16a34a] hover:text-[#16a34a] transition-colors">
                            View
                          </button>
                          {order.status === 'DISPUTED' && (
                            <button className="px-2 py-1 rounded-lg border border-rose-300 text-rose-600 text-xs hover:bg-rose-50 transition-colors">
                              Resolve
                            </button>
                          )}
                        </div>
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

function itemTitle(snapshot?: string | null, listingTitle?: string | null) {
  return snapshot?.trim() || listingTitle?.trim() || 'Untitled item';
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

// Render on request: this page reads live data from the database.
export const dynamic = 'force-dynamic';
