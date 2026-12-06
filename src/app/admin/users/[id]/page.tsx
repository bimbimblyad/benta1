import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  ShieldCheck,
  Mail,
  Phone,
  GraduationCap,
  Calendar,
  Star,
  Wallet,
  Image as ImageIcon,
  Download,
  Package,
  ShoppingBag,
  MessageSquare,
} from 'lucide-react';
import VerificationActions from '@/components/admin/VerificationActions';

const STATUS_COLORS = {
  PENDING: 'bg-amber-100 text-amber-800',
  VERIFIED: 'bg-[#dcfce7] text-[#15803d]',
  REJECTED: 'bg-rose-100 text-rose-800',
  SUSPENDED: 'bg-orange-100 text-orange-800',
};

const ROLE_COLORS = {
  STUDENT: 'bg-[#dcfce7] text-[#15803d]',
  EMPLOYEE: 'bg-blue-100 text-blue-800',
  ADMIN: 'bg-amber-100 text-amber-800',
  MODERATOR: 'bg-purple-100 text-purple-800',
};

function peso(centavos: number) {
  return `₱${(centavos / 100).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default async function AdminUserDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== 'ADMIN') {
    redirect('/home');
  }

  const { id } = await params;

  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      fullName: true,
      email: true,
      phone: true,
      role: true,
      status: true,
      schoolIdNumber: true,
      idPhotoKey: true,
      courseOrDept: true,
      bio: true,
      trustScore: true,
      emailVerified: true,
      rejectionReason: true,
      restrictedUntil: true,
      createdAt: true,
      updatedAt: true,
      wallet: { select: { balanceCentavos: true } },
      _count: {
        select: {
          listings: true,
          ordersAsBuyer: true,
          ordersAsSeller: true,
          reviewsReceived: true,
          needThreads: true,
        },
      },
    },
  });

  if (!user) {
    notFound();
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <Link
          href="/admin/verification"
          className="text-sm text-[#4b7a5e] hover:text-[#16a34a] mb-2 inline-flex items-center gap-1"
        >
          <ArrowLeft className="w-4 h-4" />
          Verification Queue
        </Link>
        <h1 className="font-display text-3xl font-black text-[#0c1f13]">User Details</h1>
        <p className="text-sm text-[#4b7a5e] mt-1">Full record for {user.fullName}</p>
      </div>

      {/* Identity */}
      <section className="bg-white rounded-2xl border border-[#bbf7d0] shadow-sm p-6">
        <div className="flex flex-wrap items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-[#16a34a] text-white font-bold flex items-center justify-center font-mono-data">
            {user.fullName.split(' ').map((n) => n[0]).join('').slice(0, 2)}
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-xl font-bold text-[#0c1f13]">{user.fullName}</h2>
            <p className="text-sm text-[#4b7a5e]">{user.email}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2 ml-auto">
            <span
              className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider font-mono-data ${
                ROLE_COLORS[user.role as keyof typeof ROLE_COLORS] || 'bg-gray-100 text-gray-700'
              }`}
            >
              {user.role}
            </span>
            <span
              className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider font-mono-data ${
                STATUS_COLORS[user.status as keyof typeof STATUS_COLORS] || 'bg-gray-100 text-gray-700'
              }`}
            >
              {user.status}
            </span>
            <span className="flex items-center gap-1 font-mono-data text-xs font-semibold text-amber-700 bg-amber-50 px-2 py-1 rounded">
              <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
              {user.trustScore.toFixed(1)}
            </span>
          </div>
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 mt-6 text-sm">
          <div>
            <dt className="text-[10px] text-[#4b7a5e] uppercase tracking-wider font-semibold flex items-center gap-1">
              <Mail className="w-3 h-3" /> Email
            </dt>
            <dd className="font-medium text-[#0c1f13] break-words">{user.email}</dd>
            <p className="text-xs text-[#4b7a5e] mt-0.5">
              {user.emailVerified ? 'Email verified' : 'Email not verified'}
            </p>
          </div>
          <div>
            <dt className="text-[10px] text-[#4b7a5e] uppercase tracking-wider font-semibold flex items-center gap-1">
              <Phone className="w-3 h-3" /> Phone
            </dt>
            <dd className="font-medium text-[#0c1f13]">{user.phone}</dd>
          </div>
          <div>
            <dt className="text-[10px] text-[#4b7a5e] uppercase tracking-wider font-semibold flex items-center gap-1">
              <ShieldCheck className="w-3 h-3" /> School ID Number
            </dt>
            <dd className="font-mono-data font-semibold text-[#0c1f13]">{user.schoolIdNumber}</dd>
          </div>
          <div>
            <dt className="text-[10px] text-[#4b7a5e] uppercase tracking-wider font-semibold flex items-center gap-1">
              <GraduationCap className="w-3 h-3" /> Course / Dept
            </dt>
            <dd className="font-medium text-[#0c1f13]">{user.courseOrDept}</dd>
          </div>
          <div>
            <dt className="text-[10px] text-[#4b7a5e] uppercase tracking-wider font-semibold flex items-center gap-1">
              <Calendar className="w-3 h-3" /> Registered
            </dt>
            <dd className="font-medium text-[#0c1f13]">
              {user.createdAt.toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })}
            </dd>
          </div>
          <div>
            <dt className="text-[10px] text-[#4b7a5e] uppercase tracking-wider font-semibold flex items-center gap-1">
              <Wallet className="w-3 h-3" /> Wallet Balance
            </dt>
            <dd className="font-mono-data font-semibold text-[#0c1f13]">
              {user.wallet ? peso(user.wallet.balanceCentavos) : 'No wallet'}
            </dd>
          </div>
        </dl>

        {user.bio && (
          <div className="mt-5 pt-5 border-t border-[#bbf7d0]/60">
            <p className="text-[10px] text-[#4b7a5e] uppercase tracking-wider font-semibold mb-1">Bio</p>
            <p className="text-sm text-[#0c1f13] whitespace-pre-line">{user.bio}</p>
          </div>
        )}

        {user.status === 'REJECTED' && (
          <p className="mt-5 text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3">
            Rejected: {user.rejectionReason || 'No reason provided'}
          </p>
        )}
        {user.restrictedUntil && (
          <p className="mt-5 text-sm text-orange-800 bg-orange-50 border border-orange-200 rounded-xl p-3">
            Restricted until {user.restrictedUntil.toLocaleDateString('en-PH')}
          </p>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* ID photo */}
        <section className="bg-white rounded-2xl border border-[#bbf7d0] shadow-sm p-6 space-y-3">
          <h2 className="font-display text-lg font-bold text-[#0c1f13]">School ID Photo</h2>
          {user.idPhotoKey ? (
            <>
              <div className="aspect-square rounded-xl overflow-hidden bg-gray-100 border border-[#bbf7d0]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/id-photo/${user.id}`}
                  alt={`${user.fullName}'s School ID`}
                  className="w-full h-full object-cover"
                />
              </div>
              <a
                href={`/api/id-photo/${user.id}`}
                download
                className="w-full px-3 py-2 rounded-lg bg-[#f0fdf4] text-[#16a34a] text-xs font-semibold hover:bg-[#dcfce7] transition-colors flex items-center justify-center gap-1"
              >
                <Download className="w-3.5 h-3.5" />
                Download
              </a>
            </>
          ) : (
            <div className="aspect-square rounded-xl border-2 border-dashed border-[#bbf7d0] flex items-center justify-center bg-gray-50">
              <div className="text-center space-y-1">
                <ImageIcon className="w-8 h-8 text-[#bbf7d0] mx-auto" />
                <p className="text-xs text-[#4b7a5e]">No ID photo uploaded</p>
              </div>
            </div>
          )}
        </section>

        {/* Activity */}
        <section className="bg-white rounded-2xl border border-[#bbf7d0] shadow-sm p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-[#0c1f13]">Activity</h2>
          <ul className="space-y-3 text-sm">
            <li className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-[#4b7a5e]">
                <Package className="w-4 h-4" /> Listings
              </span>
              <span className="font-mono-data font-semibold text-[#0c1f13]">{user._count.listings}</span>
            </li>
            <li className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-[#4b7a5e]">
                <ShoppingBag className="w-4 h-4" /> Orders (buyer / seller)
              </span>
              <span className="font-mono-data font-semibold text-[#0c1f13]">
                {user._count.ordersAsBuyer} / {user._count.ordersAsSeller}
              </span>
            </li>
            <li className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-[#4b7a5e]">
                <Star className="w-4 h-4" /> Reviews received
              </span>
              <span className="font-mono-data font-semibold text-[#0c1f13]">{user._count.reviewsReceived}</span>
            </li>
            <li className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-[#4b7a5e]">
                <MessageSquare className="w-4 h-4" /> Need threads
              </span>
              <span className="font-mono-data font-semibold text-[#0c1f13]">{user._count.needThreads}</span>
            </li>
          </ul>
        </section>

        {/* Actions */}
        <section className="bg-white rounded-2xl border border-[#bbf7d0] shadow-sm p-6 space-y-3">
          <h2 className="font-display text-lg font-bold text-[#0c1f13]">Actions</h2>
          {user.status === 'PENDING' ? (
            <VerificationActions userId={user.id} fullName={user.fullName} />
          ) : (
            <p className="text-sm text-[#4b7a5e]">
              This account is already {user.status.toLowerCase()}, so there is nothing left to verify.
            </p>
          )}
          <Link
            href="/admin/users"
            className="w-full px-4 py-2.5 rounded-xl border border-[#bbf7d0] text-[#4b7a5e] font-semibold text-sm hover:border-[#16a34a] hover:text-[#16a34a] transition-colors flex items-center justify-center gap-2"
          >
            All users
          </Link>
        </section>
      </div>
    </div>
  );
}

// Render on request: this page reads live data from the database.
export const dynamic = 'force-dynamic';
