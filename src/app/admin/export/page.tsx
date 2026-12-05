import { auth } from '@/auth';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import ExportCenter from '@/components/admin/ExportCenter';
import { EXPORT_DEFINITIONS } from '@/lib/admin-export';
import { TAU_PROGRAMS } from '@/lib/programs';
import { ShieldCheck } from 'lucide-react';

export const dynamic = 'force-dynamic';

async function getAdminSession() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== 'ADMIN') {
    redirect('/home');
  }
  return session;
}

export default async function AdminExportPage() {
  await getAdminSession();

  const exportTypes = EXPORT_DEFINITIONS.map(({ id, label, description, fields }) => ({
    id,
    label,
    description,
    fields,
  }));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link
            href="/admin"
            className="text-sm text-[#4b7a5e] hover:text-[#16a34a] mb-2 inline-flex items-center gap-1"
          >
            <ShieldCheck className="w-4 h-4" />
            Admin Dashboard
          </Link>
          <h1 className="font-display text-3xl font-black text-[#0c1f13]">Data Export</h1>
          <p className="text-sm text-[#4b7a5e] mt-1">
            Export one section, course, or person at a time — for example BSIT sellers only —
            instead of the whole database.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="px-3 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider font-mono-data bg-gray-100 text-gray-700">
            Filtered CSV Export
          </span>
        </div>
      </div>

      <ExportCenter
        exportTypes={exportTypes}
        courseOptions={TAU_PROGRAMS}
      />
    </div>
  );
}
