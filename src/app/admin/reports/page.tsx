import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ShieldCheck, Flag, User, CheckCircle2, XCircle, Clock, Eye } from 'lucide-react';

export const dynamic = 'force-dynamic';

type ReportStatus = 'OPEN' | 'REVIEWING' | 'UPHELD' | 'DISMISSED';

const STATUSES: ReportStatus[] = ['OPEN', 'REVIEWING', 'UPHELD', 'DISMISSED'];

async function getAdminSession() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== 'ADMIN') {
    redirect('/home');
  }
  return session;
}

async function getReports(status: ReportStatus) {
  return prisma.report.findMany({
    where: { status },
    include: {
      reporter: { select: { id: true, fullName: true, email: true, trustScore: true } },
      sanctions: { select: { id: true, type: true, createdAt: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });
}

const STATUS_CONFIG: Record<ReportStatus, { label: string; color: string; icon: React.ReactNode; active: string }> = {
  OPEN: {
    label: 'Open',
    color: 'bg-amber-100 text-amber-800',
    icon: <Clock className="w-4 h-4" />,
    active: 'border-amber-500 text-amber-700',
  },
  REVIEWING: {
    label: 'Reviewing',
    color: 'bg-blue-100 text-blue-800',
    icon: <Eye className="w-4 h-4" />,
    active: 'border-blue-500 text-blue-700',
  },
  UPHELD: {
    label: 'Upheld',
    color: 'bg-rose-100 text-rose-800',
    icon: <CheckCircle2 className="w-4 h-4" />,
    active: 'border-rose-500 text-rose-700',
  },
  DISMISSED: {
    label: 'Dismissed',
    color: 'bg-gray-100 text-gray-700',
    icon: <XCircle className="w-4 h-4" />,
    active: 'border-gray-500 text-gray-700',
  },
};

const TARGET_TYPES: Record<string, { label: string; icon: React.ReactNode }> = {
  USER: { label: 'User', icon: <User className="w-4 h-4" /> },
  LISTING: { label: 'Listing', icon: <Flag className="w-4 h-4" /> },
  BUSINESS: { label: 'Business', icon: <Flag className="w-4 h-4" /> },
  THREAD: { label: 'Need Thread', icon: <Flag className="w-4 h-4" /> },
  COMMENT: { label: 'Comment', icon: <Flag className="w-4 h-4" /> },
  MESSAGE: { label: 'Message', icon: <Flag className="w-4 h-4" /> },
  TUTOR: { label: 'Tutor', icon: <Flag className="w-4 h-4" /> },
  EVENT: { label: 'Event', icon: <Flag className="w-4 h-4" /> },
  REVIEW: { label: 'Review', icon: <Flag className="w-4 h-4" /> },
};

export default async function AdminReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  await getAdminSession();
  const params = await searchParams;
  const requested = params.status as ReportStatus | undefined;
  const activeStatus: ReportStatus = STATUSES.includes(requested as ReportStatus)
    ? (requested as ReportStatus)
    : 'OPEN';

  const [openReports, reviewingReports, upheldReports, dismissedReports] = await Promise.all([
    getReports('OPEN'),
    getReports('REVIEWING'),
    getReports('UPHELD'),
    getReports('DISMISSED'),
  ]);

  const counts: Record<ReportStatus, number> = {
    OPEN: openReports.length,
    REVIEWING: reviewingReports.length,
    UPHELD: upheldReports.length,
    DISMISSED: dismissedReports.length,
  };
  const reportsByStatus: Record<ReportStatus, typeof openReports> = {
    OPEN: openReports,
    REVIEWING: reviewingReports,
    UPHELD: upheldReports,
    DISMISSED: dismissedReports,
  };
  const reports = reportsByStatus[activeStatus];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <Link href="/admin" className="text-sm text-[#4b7a5e] hover:text-[#16a34a] mb-2 inline-flex items-center gap-1">
            <ShieldCheck className="w-4 h-4" />
            Admin Dashboard
          </Link>
          <h1 className="font-display text-3xl font-black text-[#0c1f13]">Reports &amp; Moderation</h1>
          <p className="text-sm text-[#4b7a5e] mt-1">Review and resolve community reports</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {STATUSES.map((status) => (
            <Link
              key={status}
              href={`/admin/reports?status=${status}`}
              className={`px-3 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider font-mono-data transition-opacity hover:opacity-80 ${
                activeStatus === status
                  ? STATUS_CONFIG[status].color + ' ring-2 ring-offset-1 ring-current'
                  : STATUS_CONFIG[status].color
              }`}
            >
              {counts[status]} {STATUS_CONFIG[status].label}
            </Link>
          ))}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 border-b border-[#bbf7d0] mb-6" role="tablist" aria-label="Report status">
        {STATUSES.map((status) => {
          const active = activeStatus === status;
          return (
            <Link
              key={status}
              href={`/admin/reports?status=${status}`}
              role="tab"
              aria-selected={active}
              className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors ${
                active
                  ? STATUS_CONFIG[status].active
                  : 'border-transparent text-[#4b7a5e] hover:text-[#0c1f13]'
              }`}
            >
              {STATUS_CONFIG[status].label} ({counts[status]})
            </Link>
          );
        })}
      </div>

      {/* Reports Table */}
      {reports.length === 0 ? (
        <div className="text-center py-16">
          <CheckCircle2 className="w-12 h-12 text-[#bbf7d0] mx-auto mb-3" />
          <h3 className="font-display text-xl font-bold text-[#0c1f13]">
            No {STATUS_CONFIG[activeStatus].label.toLowerCase()} reports
          </h3>
          <p className="text-sm text-[#4b7a5e] mt-1">Try another status tab above.</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="text-left text-xs font-semibold text-[#4b7a5e] uppercase tracking-wider border-b border-[#bbf7d0]">
                <th className="pb-3 px-2">Report</th>
                <th className="pb-3 px-2">Target</th>
                <th className="pb-3 px-2">Reporter</th>
                <th className="pb-3 px-2">Reason</th>
                <th className="pb-3 px-2">Status</th>
                <th className="pb-3 px-2">Created</th>
                <th className="pb-3 px-2">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#bbf7d0]/60">
              {reports.map((report) => (
                <ReportRow key={report.id} report={report} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function ReportRow({ report }: { report: any }) {
  const config = STATUS_CONFIG[report.status as ReportStatus] || STATUS_CONFIG.OPEN;
  const targetConfig = TARGET_TYPES[report.targetType] || {
    label: report.targetType,
    icon: <Flag className="w-4 h-4" />,
  };

  return (
    <tr className="hover:bg-[#f0fdf4]">
      <td className="py-3 px-2">
        <div className="font-medium text-[#0c1f13] max-w-xs truncate">{report.reason}</div>
        <div className="text-xs text-[#4b7a5e] max-w-xs truncate mt-1">{(report.description || '').slice(0, 100)}...</div>
      </td>
      <td className="py-3 px-2">
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 rounded-full bg-gray-100 text-gray-700 text-[10px] font-bold uppercase tracking-wider font-mono-data">
            {targetConfig.label}
          </span>
          <span className="font-mono-data text-xs text-[#4b7a5e]">ID: {report.targetId.slice(0, 12)}...</span>
        </div>
      </td>
      <td className="py-3 px-2">
        <div className="font-medium text-[#0c1f13]">{report.reporter.fullName}</div>
        <div className="text-xs text-[#4b7a5e]">{report.reporter.email}</div>
        <div className="flex items-center gap-1 mt-1">
          <span className="px-1.5 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[10px] font-bold">
            Trust: {report.reporter.trustScore.toFixed(1)}
          </span>
        </div>
      </td>
      <td className="py-3 px-2">
        <span className="px-2 py-1 rounded-full bg-rose-50 text-rose-700 text-[10px] font-bold uppercase tracking-wider font-mono-data">
          {report.reason}
        </span>
      </td>
      <td className="py-3 px-2">
        <span className={`px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider font-mono-data ${config.color} flex items-center gap-1.5 w-fit`}>
          {config.icon}
          {config.label}
        </span>
      </td>
      <td className="py-3 px-2 text-xs text-[#4b7a5e]">
        {new Date(report.createdAt).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
      </td>
      <td className="py-3 px-2">
        <Link
          href={`/admin/reports/${report.id}`}
          className="px-3 py-1.5 rounded-lg bg-[#16a34a] text-white text-xs font-semibold hover:bg-[#15803d] transition-colors flex items-center gap-1 w-fit"
        >
          <Eye className="w-3.5 h-3.5" />
          Review
        </Link>
      </td>
    </tr>
  );
}
