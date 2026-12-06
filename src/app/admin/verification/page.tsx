import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ShieldCheck, UserCheck, UserX, Eye, Mail, AlertCircle, CheckCircle2, XCircle, Clock, Image as ImageIcon, Download } from 'lucide-react';
import { formatPHP } from '@/lib/utils';
import VerificationActions from '@/components/admin/VerificationActions';

async function getAdminSession() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== 'ADMIN') {
    redirect('/home');
  }
  return session;
}

async function getPendingUsers() {
  return prisma.user.findMany({
    where: { status: 'PENDING' },
    orderBy: { createdAt: 'asc' },
    select: {
      id: true,
      fullName: true,
      email: true,
      role: true,
      schoolIdNumber: true,
      courseOrDept: true,
      phone: true,
      idPhotoKey: true,
      createdAt: true,
    },
  });
}

async function getAllUsers(status?: 'VERIFIED' | 'REJECTED' | 'SUSPENDED') {
  return prisma.user.findMany({
    where: status ? { status } : { status: { in: ['VERIFIED', 'REJECTED', 'SUSPENDED'] } },
    orderBy: { updatedAt: 'desc' },
    take: 50,
    select: {
      id: true,
      fullName: true,
      email: true,
      role: true,
      status: true,
      schoolIdNumber: true,
      courseOrDept: true,
      rejectionReason: true,
      restrictedUntil: true,
      createdAt: true,
      updatedAt: true,
    },
  });
}

const STATUS_COLORS = {
  PENDING: 'bg-amber-100 text-amber-800',
  VERIFIED: 'bg-[#dcfce7] text-[#15803d]',
  REJECTED: 'bg-rose-100 text-rose-800',
  SUSPENDED: 'bg-orange-100 text-orange-800',
};

export default async function AdminVerificationPage() {
  const session = await getAdminSession();
  const [pendingUsers, verifiedUsers, rejectedUsers] = await Promise.all([
    getPendingUsers(),
    getAllUsers('VERIFIED'),
    getAllUsers('REJECTED'),
  ]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <Link href="/admin" className="text-sm text-[#4b7a5e] hover:text-[#16a34a] mb-2 inline-flex items-center gap-1">
            <ShieldCheck className="w-4 h-4" />
            Admin Dashboard
          </Link>
          <h1 className="font-display text-3xl font-black text-[#0c1f13]">Verification Queue</h1>
          <p className="text-sm text-[#4b7a5e] mt-1">Review and approve new TAU member registrations</p>
        </div>
        <div className="flex items-center gap-3">
          <span className={`px-3 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider font-mono-data ${STATUS_COLORS.PENDING}`}>
            {pendingUsers.length} Pending
          </span>
          <span className={`px-3 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider font-mono-data ${STATUS_COLORS.VERIFIED}`}>
            {verifiedUsers.length} Verified
          </span>
          <span className={`px-3 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider font-mono-data ${STATUS_COLORS.REJECTED}`}>
            {rejectedUsers.length} Rejected
          </span>
        </div>
      </div>

      {/* Pending Users - Main Queue */}
      <section className="space-y-6">
        <h2 className="font-display text-xl font-bold text-[#0c1f13] flex items-center gap-2">
          <Clock className="w-5 h-5 text-amber-600" />
          Pending Verification ({pendingUsers.length})
        </h2>

        {pendingUsers.length === 0 ? (
          <div className="text-center py-16">
            <UserCheck className="w-12 h-12 text-[#bbf7d0] mx-auto mb-3" />
            <h3 className="font-display text-xl font-bold text-[#0c1f13]">No pending verifications</h3>
            <p className="text-sm text-[#4b7a5e] mt-1">All caught up! New registrations will appear here.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {pendingUsers.map((user: typeof pendingUsers[0]) => (
              <VerificationCard key={user.id} user={user} />
            ))}
          </div>
        )}
      </section>

      {/* Verified Users */}
      <section className="space-y-6">
        <h2 className="font-display text-xl font-bold text-[#0c1f13] flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 text-[#16a34a]" />
          Recently Verified ({verifiedUsers.length})
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="text-left text-xs font-semibold text-[#4b7a5e] uppercase tracking-wider border-b border-[#bbf7d0]">
                <th className="pb-3 px-2">User</th>
                <th className="pb-3 px-2">Role</th>
                <th className="pb-3 px-2">ID Number</th>
                <th className="pb-3 px-2">Course/Dept</th>
                <th className="pb-3 px-2">Verified At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#bbf7d0]/60">
              {verifiedUsers.slice(0, 20).map((user: typeof verifiedUsers[0]) => (
                <tr key={user.id} className="hover:bg-[#f0fdf4]">
                  <td className="py-3 px-2">
                    <div className="font-medium text-[#0c1f13]">{user.fullName}</div>
                    <div className="text-xs text-[#4b7a5e]">{user.email}</div>
                  </td>
                  <td className="py-3 px-2">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider font-mono-data
                      ${user.role === 'ADMIN' ? 'bg-amber-100 text-amber-800' :
                       user.role === 'EMPLOYEE' ? 'bg-blue-100 text-blue-800' :
                       'bg-[#dcfce7] text-[#15803d]'}`}>
                      {user.role}
                    </span>
                  </td>
                  <td className="py-3 px-2 font-mono-data text-xs text-[#4b7a5e]">{user.schoolIdNumber}</td>
                  <td className="py-3 px-2 text-xs text-[#4b7a5e]">{user.courseOrDept}</td>
                  <td className="py-3 px-2 text-xs text-[#4b7a5e]">
                    {user.updatedAt.toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Rejected Users */}
      <section className="space-y-6">
        <h2 className="font-display text-xl font-bold text-[#0c1f13] flex items-center gap-2">
          <XCircle className="w-5 h-5 text-rose-600" />
          Recently Rejected ({rejectedUsers.length})
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="text-left text-xs font-semibold text-[#4b7a5e] uppercase tracking-wider border-b border-[#bbf7d0]">
                <th className="pb-3 px-2">User</th>
                <th className="pb-3 px-2">Role</th>
                <th className="pb-3 px-2">ID Number</th>
                <th className="pb-3 px-2">Reason</th>
                <th className="pb-3 px-2">Rejected At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#bbf7d0]/60">
              {rejectedUsers.slice(0, 20).map((user: typeof rejectedUsers[0]) => (
                <tr key={user.id} className="hover:bg-rose-50">
                  <td className="py-3 px-2">
                    <div className="font-medium text-[#0c1f13]">{user.fullName}</div>
                    <div className="text-xs text-[#4b7a5e]">{user.email}</div>
                  </td>
                  <td className="py-3 px-2">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider font-mono-data
                      ${user.role === 'ADMIN' ? 'bg-amber-100 text-amber-800' :
                       user.role === 'EMPLOYEE' ? 'bg-blue-100 text-blue-800' :
                       'bg-[#dcfce7] text-[#15803d]'}`}>
                      {user.role}
                    </span>
                  </td>
                  <td className="py-3 px-2 font-mono-data text-xs text-[#4b7a5e]">{user.schoolIdNumber}</td>
                  <td className="py-3 px-2 text-xs text-rose-600">{user.rejectionReason || 'No reason provided'}</td>
                  <td className="py-3 px-2 text-xs text-[#4b7a5e]">
                    {user.updatedAt.toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

// Verification Card Component
interface VerificationCardProps {
  user: {
    id: string;
    fullName: string;
    email: string;
    role: string;
    schoolIdNumber: string;
    courseOrDept: string;
    phone: string;
    idPhotoKey: string | null;
    createdAt: Date;
  };
}

async function VerificationCard({ user }: VerificationCardProps) {
  return (
    <div className="p-5 rounded-2xl bg-white border border-[#bbf7d0] shadow-sm">
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
        {/* User Info */}
        <div className="lg:col-span-2 space-y-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-[#16a34a] text-white font-bold text-sm flex items-center justify-center font-mono-data">
              {user.fullName.split(' ').map((n: string) => n[0]).join('').slice(0, 2)}
            </div>
            <div>
              <h3 className="font-semibold text-base text-[#0c1f13]">{user.fullName}</h3>
              <p className="text-sm text-[#4b7a5e]">{user.email}</p>
            </div>
            <span className={`ml-auto px-2 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider font-mono-data ${STATUS_COLORS.PENDING}`}>
              Pending
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
            <div>
              <p className="text-[10px] text-[#4b7a5e] uppercase tracking-wider font-semibold">Role</p>
              <p className="font-medium text-[#0c1f13] capitalize">{user.role.toLowerCase()}</p>
            </div>
            <div>
              <p className="text-[10px] text-[#4b7a5e] uppercase tracking-wider font-semibold">ID Number</p>
              <p className="font-mono-data font-semibold text-[#0c1f13]">{user.schoolIdNumber}</p>
            </div>
            <div>
              <p className="text-[10px] text-[#4b7a5e] uppercase tracking-wider font-semibold">Course/Dept</p>
              <p className="font-medium text-[#0c1f13]">{user.courseOrDept}</p>
            </div>
            <div>
              <p className="text-[10px] text-[#4b7a5e] uppercase tracking-wider font-semibold">Phone</p>
              <p className="font-medium text-[#0c1f13]">{user.phone}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-[#4b7a5e]">
            <Clock className="w-3.5 h-3.5" />
            <span>Registered {user.createdAt.toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
          </div>
        </div>

        {/* ID Photo */}
        <div className="lg:col-span-1 space-y-3">
          <p className="text-[10px] text-[#4b7a5e] uppercase tracking-wider font-semibold">School ID Photo</p>
          {user.idPhotoKey ? (
            <div className="relative aspect-square rounded-xl overflow-hidden bg-gray-100 border border-[#bbf7d0]">
              <img
                src={`/api/id-photo/${user.id}`}
                alt={`${user.fullName}'s School ID`}
                className="w-full h-full object-cover"
              />
            </div>
          ) : (
            <div className="aspect-square rounded-xl border-2 border-dashed border-[#bbf7d0] flex items-center justify-center bg-gray-50">
              <div className="text-center space-y-1">
                <ImageIcon className="w-8 h-8 text-[#bbf7d0] mx-auto" />
                <p className="text-xs text-[#4b7a5e]">No ID photo uploaded</p>
              </div>
            </div>
          )}
          <div className="flex gap-2">
            {user.idPhotoKey && (
              <a
                href={`/api/id-photo/${user.id}`}
                download
                className="flex-1 px-3 py-2 rounded-lg bg-[#f0fdf4] text-[#16a34a] text-xs font-semibold hover:bg-[#dcfce7] transition-colors flex items-center justify-center gap-1"
              >
                <Download className="w-3.5 h-3.5" />
                Download
              </a>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="lg:col-span-1 space-y-3">
          <p className="text-[10px] text-[#4b7a5e] uppercase tracking-wider font-semibold">Actions</p>
          <div className="space-y-2">
            <VerificationActions userId={user.id} fullName={user.fullName} />
            <Link
              href={`/admin/users/${user.id}`}
              className="w-full px-4 py-2.5 rounded-xl border border-[#bbf7d0] text-[#4b7a5e] font-semibold text-sm hover:border-[#16a34a] hover:text-[#16a34a] transition-colors flex items-center justify-center gap-2 text-center"
            >
              <Eye className="w-4 h-4" />
              View Details
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

// Render on request: this page reads live data from the database.
export const dynamic = 'force-dynamic';
