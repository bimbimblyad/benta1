import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ShieldCheck, Users, Search, Filter, ChevronLeft, ChevronRight, Star } from 'lucide-react';
import FilterSelect from '@/components/ui/FilterSelect';
import Pagination from '@/components/ui/Pagination';
import UserRowActions from '@/components/admin/UserRowActions';
import AdminTrustSyncButton from '@/components/admin/AdminTrustSyncButton';

async function getAdminSession() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== 'ADMIN') {
    redirect('/home');
  }
  return session;
}

async function getUsers(filters: { status?: string; role?: string; q?: string; page: number; limit: number }) {
  const where: any = {};

  if (filters.status && filters.status !== 'All') {
    where.status = filters.status;
  }
  if (filters.role && filters.role !== 'All') {
    where.role = filters.role;
  }
  if (filters.q) {
    where.OR = [
      { fullName: { contains: filters.q, mode: 'insensitive' } },
      { email: { contains: filters.q, mode: 'insensitive' } },
      { schoolIdNumber: { contains: filters.q, mode: 'insensitive' } },
    ];
  }

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (filters.page - 1) * filters.limit,
      take: filters.limit,
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        status: true,
        schoolIdNumber: true,
        courseOrDept: true,
        phone: true,
        trustScore: true,
        restrictedUntil: true,
        createdAt: true,
        _count: {
          select: { listings: true, ordersAsBuyer: true, ordersAsSeller: true, reviewsReceived: true },
        },
      },
    }),
    prisma.user.count({ where }),
  ]);

  return { users, total };
}

const STATUS_COLORS = {
  VERIFIED: 'bg-[#dcfce7] text-[#15803d]',
  PENDING: 'bg-amber-100 text-amber-800',
  REJECTED: 'bg-rose-100 text-rose-800',
  SUSPENDED: 'bg-orange-100 text-orange-800',
};

const ROLE_COLORS = {
  STUDENT: 'bg-[#dcfce7] text-[#15803d]',
  EMPLOYEE: 'bg-blue-100 text-blue-800',
  ADMIN: 'bg-amber-100 text-amber-800',
  MODERATOR: 'bg-purple-100 text-purple-800',
};

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; role?: string; q?: string; page?: string }>;
}) {
  const params = await searchParams;
  const session = await getAdminSession();
  const activeStatus = params.status || 'All';
  const activeRole = params.role || 'All';
  const searchQuery = params.q || '';
  const page = parseInt(params.page || '1');
  const limit = 20;

  const { users, total } = await getUsers({ status: activeStatus, role: activeRole, q: searchQuery, page, limit });
  const totalPages = Math.ceil(total / limit);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link href="/admin" className="text-sm text-[#4b7a5e] hover:text-[#16a34a] mb-2 inline-flex items-center gap-1">
            <ShieldCheck className="w-4 h-4" />
            Admin Dashboard
          </Link>
          <h1 className="font-display text-3xl font-black text-[#0c1f13]">User Management</h1>
          <p className="text-sm text-[#4b7a5e] mt-1">Manage all TAU community members</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="px-3 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider font-mono-data bg-blue-100 text-blue-700">
            {total} Total
          </span>
          <AdminTrustSyncButton />
        </div>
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
              placeholder="Search users by name, email, or ID number..."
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
            <option value="VERIFIED">Verified</option>
            <option value="PENDING">Pending</option>
            <option value="REJECTED">Rejected</option>
            <option value="SUSPENDED">Suspended</option>
          </FilterSelect>

<FilterSelect param="role" resetPage={false}
            name="role"
            defaultValue={activeRole}
            className="w-full sm:w-40 px-4 py-2.5 rounded-xl border border-[#bbf7d0] bg-white text-sm text-[#4b7a5e] focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a] appearance-none pr-10"
            style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%234B7A5E' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E\")", backgroundPosition: 'right 0.75rem center', backgroundSize: '1rem' }}
          >
            <option value="All">All Roles</option>
            <option value="STUDENT">Student</option>
            <option value="EMPLOYEE">Employee</option>
            <option value="ADMIN">Admin</option>
            <option value="MODERATOR">Moderator</option>
          </FilterSelect>
        </form>
      </div>

      {/* Users Table */}
      {users.length === 0 ? (
        <div className="text-center py-16">
          <Users className="w-12 h-12 text-[#bbf7d0] mx-auto mb-3" />
          <h3 className="font-display text-xl font-bold text-[#0c1f13]">No users found</h3>
          <p className="text-sm text-[#4b7a5e] mt-1">Try adjusting your filters or search terms.</p>
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="text-left text-xs font-semibold text-[#4b7a5e] uppercase tracking-wider border-b border-[#bbf7d0]">
                  <th className="pb-3 px-2">User</th>
                  <th className="pb-3 px-2">Role</th>
                  <th className="pb-3 px-2">Status</th>
                  <th className="pb-3 px-2">ID Number</th>
                  <th className="pb-3 px-2">Course/Dept</th>
                  <th className="pb-3 px-2">Trust Score</th>
                  <th className="pb-3 px-2">Activity</th>
                  <th className="pb-3 px-2">Joined</th>
                  <th className="pb-3 px-2">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#bbf7d0]/60">
                {users.map((user) => (
                  <tr key={user.id} className="hover:bg-[#f0fdf4]">
                    <td className="py-3 px-2">
                      <div className="font-medium text-[#0c1f13]">{user.fullName}</div>
                      <div className="text-xs text-[#4b7a5e]">{user.email}</div>
                    </td>
                    <td className="py-3 px-2">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider font-mono-data ${ROLE_COLORS[user.role as keyof typeof ROLE_COLORS] || 'bg-gray-100 text-gray-700'}`}>
                        {user.role}
                      </span>
                    </td>
                    <td className="py-3 px-2">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider font-mono-data ${STATUS_COLORS[user.status as keyof typeof STATUS_COLORS] || 'bg-gray-100 text-gray-700'}`}>
                        {user.status}
                      </span>
                      {user.restrictedUntil && (
                        <div className="text-[10px] text-rose-600 mt-1">Restricted until {new Date(user.restrictedUntil).toLocaleDateString()}</div>
                      )}
                    </td>
                    <td className="py-3 px-2 font-mono-data text-xs text-[#4b7a5e]">{user.schoolIdNumber}</td>
                    <td className="py-3 px-2 text-xs text-[#4b7a5e]">{user.courseOrDept}</td>
                    <td className="py-3 px-2">
                      <span className="flex items-center gap-1 font-mono-data text-xs font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded">
                        <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                        {user.trustScore.toFixed(1)}
                      </span>
                    </td>
                    <td className="py-3 px-2 text-xs text-[#4b7a5e]">
                      <div>{user._count.listings} listings</div>
                      <div>{user._count.ordersAsBuyer + user._count.ordersAsSeller} orders</div>
                      <div>{user._count.reviewsReceived} reviews</div>
                    </td>
                    <td className="py-3 px-2 text-xs text-[#4b7a5e]">
                      {new Date(user.createdAt).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })}
                    </td>
                    <td className="py-3 px-2">
                      <UserRowActions
                        user={{
                          id: user.id,
                          fullName: user.fullName,
                          role: user.role,
                          status: user.status,
                          trustScore: user.trustScore,
                          phone: user.phone,
                          courseOrDept: user.courseOrDept,
                          isSelf: user.id === (session.user as any).id,
                        }}
                      />
                    </td>
                  </tr>
                ))}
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
