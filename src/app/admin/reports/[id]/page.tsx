import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { ShieldCheck, ArrowLeft, Flag, User, Clock, CheckCircle2, XCircle } from 'lucide-react';
import { ReportActions } from '@/components/admin/ReportActions';

export const dynamic = 'force-dynamic';

const STATUS_STYLES: Record<string, string> = {
  OPEN: 'bg-amber-100 text-amber-800',
  REVIEWING: 'bg-blue-100 text-blue-800',
  UPHELD: 'bg-rose-100 text-rose-800',
  DISMISSED: 'bg-gray-100 text-gray-700',
};

/** Resolve a report target to a link + label, when the target type is linkable. */
async function resolveTarget(targetType: string, targetId: string) {
  switch (targetType) {
    case 'USER': {
      const user = await prisma.user.findUnique({ where: { id: targetId }, select: { fullName: true } });
      return { label: user?.fullName ?? targetId, href: `/admin/users/${targetId}` };
    }
    case 'LISTING': {
      const listing = await prisma.listing.findUnique({ where: { id: targetId }, select: { title: true } });
      return { label: listing?.title ?? targetId, href: `/marketplace/${targetId}` };
    }
    case 'BUSINESS': {
      const business = await prisma.business.findUnique({ where: { id: targetId }, select: { name: true, slug: true } });
      return { label: business?.name ?? targetId, href: business ? `/businesses/${business.slug}` : undefined };
    }
    case 'THREAD': {
      const thread = await prisma.needThread.findUnique({ where: { id: targetId }, select: { title: true } });
      return { label: thread?.title ?? targetId, href: `/needs/${targetId}` };
    }
    case 'EVENT': {
      const event = await prisma.event.findUnique({ where: { id: targetId }, select: { title: true } });
      return { label: event?.title ?? targetId, href: `/events/${targetId}` };
    }
    case 'TUTOR': {
      const tutor = await prisma.tutorProfile.findUnique({ where: { id: targetId }, select: { user: { select: { fullName: true } } } });
      return { label: tutor?.user.fullName ?? targetId, href: `/tutoring/${targetId}` };
    }
    default:
      return { label: targetId, href: undefined };
  }
}

export default async function AdminReportDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== 'ADMIN') {
    redirect('/home');
  }

  const { id } = await params;
  const report = await prisma.report.findUnique({
    where: { id },
    include: {
      reporter: { select: { id: true, fullName: true, email: true, trustScore: true } },
      sanctions: { orderBy: { createdAt: 'desc' } },
    },
  });

  if (!report) notFound();

  const target = await resolveTarget(report.targetType, report.targetId);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <Link href="/admin/reports" className="inline-flex items-center gap-1 text-sm text-[#4b7a5e] hover:text-[#16a34a]">
        <ArrowLeft className="w-4 h-4" />
        Back to reports
      </Link>

      <header className="flex items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-black text-[#0c1f13]">{report.reason}</h1>
          <p className="text-sm text-[#4b7a5e] mt-1">
            Report opened {new Date(report.createdAt).toLocaleString('en-PH')}
          </p>
        </div>
        <span className={`px-3 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider ${STATUS_STYLES[report.status] ?? 'bg-gray-100 text-gray-700'}`}>
          {report.status}
        </span>
      </header>

      <section className="bg-white rounded-2xl border border-[#bbf7d0] p-6 space-y-4">
        <h2 className="font-display text-lg font-bold text-[#0c1f13] flex items-center gap-2">
          <Flag className="w-5 h-5 text-[#16a34a]" />
          Report details
        </h2>
        <p className="text-sm text-[#4b7a5e] whitespace-pre-wrap">{report.description}</p>

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm pt-2">
          <div>
            <dt className="text-xs font-semibold text-[#4b7a5e] uppercase tracking-wider">Target</dt>
            <dd className="mt-1">
              <span className="px-2 py-0.5 rounded-full bg-gray-100 text-gray-700 text-[10px] font-bold uppercase tracking-wider mr-2">
                {report.targetType}
              </span>
              {target.href ? (
                <Link href={target.href} className="text-[#16a34a] font-semibold hover:underline">{target.label}</Link>
              ) : (
                <span className="text-[#0c1f13]">{target.label}</span>
              )}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-[#4b7a5e] uppercase tracking-wider">Reporter</dt>
            <dd className="mt-1">
              <Link href={`/admin/users/${report.reporter.id}`} className="text-[#0c1f13] font-medium hover:text-[#16a34a]">
                {report.reporter.fullName}
              </Link>
              <span className="text-xs text-[#4b7a5e] block">{report.reporter.email} · Trust {report.reporter.trustScore.toFixed(1)}</span>
            </dd>
          </div>
        </dl>
      </section>

      <section className="bg-white rounded-2xl border border-[#bbf7d0] p-6 space-y-4">
        <h2 className="font-display text-lg font-bold text-[#0c1f13]">Moderation decision</h2>
        <ReportActions
          reportId={report.id}
          status={report.status}
          resolutionNotes={report.resolutionNotes ?? ''}
        />
      </section>

      {report.sanctions.length > 0 && (
        <section className="bg-white rounded-2xl border border-[#bbf7d0] p-6">
          <h2 className="font-display text-lg font-bold text-[#0c1f13] mb-3">Sanctions issued</h2>
          <ul className="space-y-2 text-sm">
            {report.sanctions.map((s) => (
              <li key={s.id} className="flex items-center justify-between p-3 rounded-xl bg-[#f5faf6] border border-[#bbf7d0]">
                <span className="font-medium text-[#0c1f13]">{s.type}</span>
                <span className="text-xs text-[#4b7a5e]">{new Date(s.createdAt).toLocaleDateString('en-PH')}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
