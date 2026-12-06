import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { formatPHP } from '@/lib/utils';
import {
  Users,
  ShoppingBag,
  ShieldCheck,
  DollarSign,
  AlertTriangle,
  Clock,
  Star,
  MapPin,
  GraduationCap,
  Calendar,
  TrendingUp,
  Eye,
  Settings,
  Loader2,
  CheckCircle2,
} from 'lucide-react';

async function getAdminSession() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== 'ADMIN') {
    redirect('/home');
  }
  return session;
}

async function getStats() {
  const [
    totalUsers,
    pendingVerifications,
    verifiedUsers,
    totalListings,
    pendingListingReviews,
    activeListings,
    totalOrders,
    completedOrders,
    pendingDisputes,
    totalReports,
    activeTutors,
    activeEvents,
    activeSafeSpots,
    pendingEvents,
    pendingPromotions,
    pendingTutors,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { status: 'PENDING' } }),
    prisma.user.count({ where: { status: 'VERIFIED' } }),
    prisma.listing.count(),
    prisma.listing.count({ where: { status: 'PENDING_REVIEW' } }),
    prisma.listing.count({ where: { status: 'ACTIVE' } }),
    prisma.order.count(),
    prisma.order.count({ where: { status: { in: ['COMPLETED', 'DELIVERED'] } } }),
    prisma.dispute.count({ where: { status: { in: ['OPEN', 'INVESTIGATING'] } } }),
    prisma.report.count({ where: { status: { in: ['OPEN', 'REVIEWING'] } } }),
    prisma.tutorProfile.count({ where: { status: 'APPROVED' } }),
    prisma.event.count({ where: { status: 'APPROVED', startsAt: { gte: new Date() } } }),
    prisma.safeSpot.count({ where: { active: true } }),
    prisma.event.count({ where: { status: 'PENDING_REVIEW' } }),
    prisma.promotion.count({ where: { status: 'PENDING_REVIEW' } }),
    prisma.tutorProfile.count({ where: { status: 'PENDING' } }),
  ]);

  const revenueResult = await prisma.order.aggregate({
    where: { status: { in: ['COMPLETED', 'DELIVERED'] } },
    _sum: { totalCentavos: true },
  });

  return {
    totalUsers,
    pendingVerifications,
    verifiedUsers,
    totalListings,
    pendingListingReviews,
    activeListings,
    totalOrders,
    completedOrders,
    totalRevenue: revenueResult._sum.totalCentavos || 0,
    pendingDisputes,
    totalReports,
    activeTutors,
    activeEvents,
    activeSafeSpots,
    pendingEvents,
    pendingPromotions,
    pendingTutors,
  };
}

const STATS_CARDS = [
  { key: 'totalUsers', label: 'Total Users', icon: <Users className="w-6 h-6" />, color: 'bg-blue-100 text-blue-700' },
  { key: 'verifiedUsers', label: 'Verified Users', icon: <ShieldCheck className="w-6 h-6" />, color: 'bg-[#dcfce7] text-[#15803d]' },
  { key: 'pendingVerifications', label: 'Pending Verification', icon: <Clock className="w-6 h-6" />, color: 'bg-amber-100 text-amber-700' },
  { key: 'totalListings', label: 'Total Listings', icon: <ShoppingBag className="w-6 h-6" />, color: 'bg-purple-100 text-purple-700' },
  { key: 'pendingListingReviews', label: 'Listings to Review', icon: <Clock className="w-6 h-6" />, color: 'bg-amber-100 text-amber-700' },
  { key: 'activeListings', label: 'Active Listings', icon: <ShieldCheck className="w-6 h-6" />, color: 'bg-[#dcfce7] text-[#15803d]' },
  { key: 'totalOrders', label: 'Total Orders', icon: <TrendingUp className="w-6 h-6" />, color: 'bg-indigo-100 text-indigo-700' },
  { key: 'completedOrders', label: 'Completed Orders', icon: <CheckCircle2 className="w-6 h-6" />, color: 'bg-teal-100 text-teal-700' },
  { key: 'totalRevenue', label: 'Total Revenue', icon: <DollarSign className="w-6 h-6" />, color: 'bg-[#dcfce7] text-[#15803d]' },
  { key: 'pendingDisputes', label: 'Open Disputes', icon: <AlertTriangle className="w-6 h-6" />, color: 'bg-rose-100 text-rose-700' },
  { key: 'totalReports', label: 'Open Reports', icon: <AlertTriangle className="w-6 h-6" />, color: 'bg-orange-100 text-orange-700' },
  { key: 'activeTutors', label: 'Active Tutors', icon: <GraduationCap className="w-6 h-6" />, color: 'bg-emerald-100 text-emerald-700' },
  { key: 'activeEvents', label: 'Upcoming Events', icon: <Calendar className="w-6 h-6" />, color: 'bg-pink-100 text-pink-700' },
  { key: 'activeSafeSpots', label: 'Safe Meetup Spots', icon: <MapPin className="w-6 h-6" />, color: 'bg-sky-100 text-sky-700' },
];

export default async function AdminDashboardPage() {
  const session = await getAdminSession();
  const stats = await getStats();

  return (
    <div className="min-h-screen bg-[#f5faf6] px-4 py-8">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <Link href="/home" className="text-sm text-[#4b7a5e] hover:text-[#16a34a] mb-2 inline-flex items-center gap-1">
              ← Back to App
            </Link>
            <h1 className="font-display text-3xl font-black text-[#0c1f13]">Admin Dashboard</h1>
            <p className="text-sm text-[#4b7a5e] mt-1">Platform overview and management</p>
          </div>
          <div className="flex items-center gap-3">
            <span className="px-3 py-1.5 rounded-full bg-amber-100 text-amber-800 text-xs font-bold uppercase tracking-wider font-mono-data">
              ADMIN
            </span>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {STATS_CARDS.map((card) => (
            <StatCard
              key={card.key}
              label={card.label}
              value={stats[card.key as keyof typeof stats]}
              icon={card.icon}
              color={card.color}
            />
          ))}
        </div>

        {/* Quick Actions */}
        <div className="bg-white rounded-2xl border border-[#bbf7d0] p-6">
          <h2 className="font-display text-lg font-bold text-[#0c1f13] mb-4 flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-[#16a34a]" />
            Quick Actions
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <AdminActionCard
              title="User Verification"
              description="Review pending registrations"
              href="/admin/verification"
              icon={<ShieldCheck className="w-6 h-6" />}
              color="bg-[#dcfce7] text-[#15803d]"
              badge={stats.pendingVerifications}
            />
            <AdminActionCard
              title="Reports & Disputes"
              description="Moderate reports and disputes"
              href="/admin/reports"
              icon={<AlertTriangle className="w-6 h-6" />}
              color="bg-rose-100 text-rose-700"
              badge={stats.totalReports + stats.pendingDisputes}
            />
            <AdminActionCard
              title="Manage Users"
              description="View all users and accounts"
              href="/admin/users"
              icon={<Users className="w-6 h-6" />}
              color="bg-blue-100 text-blue-700"
            />
            <AdminActionCard
              title="Listing Approvals"
              description="Review new listings before they go live"
              href="/admin/listings?status=PENDING_REVIEW"
              icon={<Clock className="w-6 h-6" />}
              color="bg-amber-100 text-amber-700"
              badge={stats.pendingListingReviews}
            />
            <AdminActionCard
              title="Listings & Orders"
              description="Browse all marketplace activity"
              href="/admin/listings"
              icon={<ShoppingBag className="w-6 h-6" />}
              color="bg-purple-100 text-purple-700"
            />
            <AdminActionCard
              title="Payments & Payouts"
              description="Review transactions and payouts"
              href="/admin/payments"
              icon={<DollarSign className="w-6 h-6" />}
              color="bg-[#dcfce7] text-[#15803d]"
            />
            <AdminActionCard
              title="Tutors & Materials"
              description="Manage tutor profiles and study packs"
              href="/admin/tutors"
              icon={<GraduationCap className="w-6 h-6" />}
              color="bg-emerald-100 text-emerald-700"
              badge={stats.pendingTutors}
            />
            <AdminActionCard
              title="Events & Promotions"
              description="Approve events and promotions"
              href="/admin/events"
              icon={<Calendar className="w-6 h-6" />}
              color="bg-pink-100 text-pink-700"
              badge={stats.pendingEvents + stats.pendingPromotions}
            />
            <AdminActionCard
              title="Safe Spots"
              description="Manage campus meetup locations"
              href="/admin/safe-spots"
              icon={<MapPin className="w-6 h-6" />}
              color="bg-sky-100 text-sky-700"
            />
            <AdminActionCard
              title="Categories & Fees"
              description="Configure categories and platform fees"
              href="/admin/settings"
              icon={<Settings className="w-6 h-6" />}
              color="bg-gray-100 text-gray-700"
            />
            <AdminActionCard
              title="Audit Log"
              description="View all admin actions"
              href="/admin/audit"
              icon={<Eye className="w-6 h-6" />}
              color="bg-gray-100 text-gray-700"
            />
            <AdminActionCard
              title="Export Data"
              description="CSV exports for thesis analysis"
              href="/admin/export"
              icon={<TrendingUp className="w-6 h-6" />}
              color="bg-indigo-100 text-indigo-700"
            />
          </div>
        </div>

        {/* Recent Activity */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Recent Orders */}
          <RecentOrders />
          {/* Recent Reports */}
          <RecentReports />
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, icon, color }: { label: string; value: number | string; icon: React.ReactNode; color: string }) {
  return (
    <div className="p-5 rounded-2xl bg-white border border-[#bbf7d0] shadow-sm">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs text-[#4b7a5e] uppercase tracking-wider font-semibold">{label}</p>
          <p className="font-display font-black text-2xl sm:text-3xl text-[#0c1f13] mt-1">
            {typeof value === 'number' ? value.toLocaleString() : value}
          </p>
        </div>
        <div className={`p-3 rounded-xl ${color}`}>{icon}</div>
      </div>
    </div>
  );
}

function AdminActionCard({ title, description, href, icon, color, badge }: { title: string; description: string; href: string; icon: React.ReactNode; color: string; badge?: number | string }) {
  return (
    <Link href={href} className="p-4 rounded-xl border border-[#bbf7d0] hover:border-[#16a34a] hover:bg-[#f0fdf4] transition-colors">
      <div className="flex items-center gap-3">
        <div className={`p-2 rounded-lg ${color}`}>{icon}</div>
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-sm text-[#0c1f13] truncate">{title}</h3>
          <p className="text-[11px] text-[#4b7a5e] mt-0.5">{description}</p>
        </div>
        {badge !== undefined && badge !== 0 && badge !== '0' && (
          <span className="min-w-5 h-5 px-1.5 inline-flex items-center justify-center rounded-full bg-rose-500 text-white text-[10px] font-bold font-mono-data">
            {badge}
          </span>
        )}
      </div>
    </Link>
  );
}

async function RecentOrders() {
  const orders = await prisma.order.findMany({
    take: 5,
    orderBy: { createdAt: 'desc' },
    include: {
      buyer: { select: { fullName: true } },
      seller: { select: { fullName: true } },
    },
  });

  return (
    <div className="bg-white rounded-2xl border border-[#bbf7d0] p-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-display text-lg font-bold text-[#0c1f13]">Recent Orders</h2>
        <Link href="/admin/orders" className="text-xs font-semibold text-[#16a34a] hover:underline">View all →</Link>
      </div>
      <div className="space-y-3">
        {orders.length === 0 ? (
          <p className="text-sm text-[#4b7a5e] text-center py-4">No orders yet</p>
        ) : (
          orders.map((order) => (
            <div key={order.id} className="p-3 rounded-xl bg-[#f5faf6] border border-[#bbf7d0] flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-[#16a34a] text-white text-xs font-bold flex items-center justify-center">{order.orderNumber.slice(-3)}</div>
                <div>
                  <p className="font-medium text-sm text-[#0c1f13]">{order.orderNumber}</p>
                  <p className="text-[11px] text-[#4b7a5e]">{order.buyer.fullName} → {order.seller.fullName}</p>
                </div>
              </div>
              <div className="text-right">
                <p className="font-mono-data text-sm font-bold text-[#15803d]">{formatPHP(order.totalCentavos)}</p>
                <p className="text-[10px] text-[#4b7a5e] capitalize">{order.status.toLowerCase().replace(/_/g, ' ')}</p>
              </div>
            </div>
          )))}
      </div>
    </div>
  );
}

async function RecentReports() {
  const reports = await prisma.report.findMany({
    take: 5,
    orderBy: { createdAt: 'desc' },
    include: {
      reporter: { select: { fullName: true } },
    },
  });

  return (
    <div className="bg-white rounded-2xl border border-[#bbf7d0] p-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-display text-lg font-bold text-[#0c1f13]">Recent Reports</h2>
        <Link href="/admin/reports" className="text-xs font-semibold text-[#16a34a] hover:underline">View all →</Link>
      </div>
      <div className="space-y-3">
        {reports.length === 0 ? (
          <p className="text-sm text-[#4b7a5e] text-center py-4">No reports yet</p>
        ) : (
          reports.map((report) => (
            <div key={report.id} className="p-3 rounded-xl bg-[#f5faf6] border border-[#bbf7d0] flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-rose-100 text-rose-700 text-xs font-bold flex items-center justify-center">{report.targetType[0]}</div>
                <div>
                  <p className="font-medium text-sm text-[#0c1f13]">{report.reason}</p>
                  <p className="text-[11px] text-[#4b7a5e]">By {report.reporter.fullName} · {report.targetType}</p>
                </div>
              </div>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider font-mono-data ${report.status === 'OPEN' ? 'bg-amber-100 text-amber-700' : report.status === 'REVIEWING' ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-700'}`}>
                {report.status}
              </span>
            </div>
          )))}
      </div>
    </div>
  );
}

// Render on request: this page reads live data from the database.
export const dynamic = 'force-dynamic';
