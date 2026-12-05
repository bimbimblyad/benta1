import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ShieldCheck, Tag } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function AdminSettingsPage() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== 'ADMIN') {
    redirect('/home');
  }

  const categories = await prisma.category.findMany({
    include: { _count: { select: { listings: true, needs: true } } },
    orderBy: [{ type: 'asc' }, { name: 'asc' }],
  });

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <Link href="/admin" className="text-sm text-[#4b7a5e] hover:text-[#16a34a] mb-2 inline-flex items-center gap-1">
          <ShieldCheck className="w-4 h-4" />
          Admin Dashboard
        </Link>
        <h1 className="font-display text-3xl font-black text-[#0c1f13]">Categories &amp; Fees</h1>
        <p className="text-sm text-[#4b7a5e] mt-1">
          Platform configuration is stored in the database; change values with a migration or seed update.
        </p>
      </div>

      <section className="bg-white rounded-2xl border border-[#bbf7d0] overflow-hidden">
        <div className="p-5 border-b border-[#bbf7d0] flex items-center gap-2">
          <Tag className="w-5 h-5 text-[#16a34a]" />
          <h2 className="font-display text-lg font-bold text-[#0c1f13]">Categories ({categories.length})</h2>
        </div>

        {categories.length === 0 ? (
          <p className="p-6 text-sm text-[#4b7a5e]">No categories configured.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="text-left text-xs font-semibold text-[#4b7a5e] uppercase tracking-wider border-b border-[#bbf7d0]">
                  <th className="py-3 px-4">Name</th>
                  <th className="py-3 px-4">Slug</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Listings</th>
                  <th className="py-3 px-4">Need threads</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#bbf7d0]/60">
                {categories.map((category) => (
                  <tr key={category.id} className="hover:bg-[#f0fdf4]">
                    <td className="py-3 px-4 font-medium text-[#0c1f13]">{category.name}</td>
                    <td className="py-3 px-4 font-mono-data text-xs text-[#4b7a5e]">{category.slug}</td>
                    <td className="py-3 px-4 text-xs text-[#4b7a5e]">{category.type}</td>
                    <td className="py-3 px-4 text-xs text-[#4b7a5e]">{category._count.listings}</td>
                    <td className="py-3 px-4 text-xs text-[#4b7a5e]">{category._count.needs}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
