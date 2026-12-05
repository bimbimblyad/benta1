import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ShieldCheck, GraduationCap, Star } from 'lucide-react';
import { formatPHP } from '@/lib/utils';
import TutorReviewActions from '@/components/admin/TutorReviewActions';

export const dynamic = 'force-dynamic';

const STATUS_STYLES: Record<string, string> = {
  APPROVED: 'bg-[#dcfce7] text-[#15803d]',
  PENDING: 'bg-amber-100 text-amber-800',
  REJECTED: 'bg-rose-100 text-rose-700',
};

export default async function AdminTutorsPage() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== 'ADMIN') {
    redirect('/home');
  }

  const tutors = await prisma.tutorProfile.findMany({
    include: {
      user: { select: { id: true, fullName: true, email: true, trustScore: true, courseOrDept: true } },
      _count: { select: { sessions: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });

  const materials = await prisma.material.findMany({
    where: { status: 'ACTIVE' },
    include: { owner: { select: { fullName: true } } },
    orderBy: { createdAt: 'desc' },
    take: 20,
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div>
        <Link href="/admin" className="text-sm text-[#4b7a5e] hover:text-[#16a34a] mb-2 inline-flex items-center gap-1">
          <ShieldCheck className="w-4 h-4" />
          Admin Dashboard
        </Link>
        <h1 className="font-display text-3xl font-black text-[#0c1f13]">Tutors &amp; Materials</h1>
        <p className="text-sm text-[#4b7a5e] mt-1">Tutor profiles and shared study materials</p>
      </div>

      <section className="bg-white rounded-2xl border border-[#bbf7d0] overflow-hidden">
        <div className="p-5 border-b border-[#bbf7d0]">
          <h2 className="font-display text-lg font-bold text-[#0c1f13]">Tutor profiles ({tutors.length})</h2>
        </div>

        {tutors.length === 0 ? (
          <p className="p-6 text-sm text-[#4b7a5e]">No tutor applications yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="text-left text-xs font-semibold text-[#4b7a5e] uppercase tracking-wider border-b border-[#bbf7d0]">
                  <th className="py-3 px-4">Tutor</th>
                  <th className="py-3 px-4">Subjects</th>
                  <th className="py-3 px-4">Rate</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Sessions</th>
                  <th className="py-3 px-4">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#bbf7d0]/60">
                {tutors.map((tutor) => {
                  const subjects = Array.isArray(tutor.subjects) ? (tutor.subjects as string[]) : [];
                  return (
                    <tr key={tutor.id} className="hover:bg-[#f0fdf4]">
                      <td className="py-3 px-4">
                        <Link href={`/admin/users/${tutor.user.id}`} className="font-medium text-[#0c1f13] hover:text-[#16a34a]">
                          {tutor.user.fullName}
                        </Link>
                        <span className="text-xs text-[#4b7a5e] block">{tutor.user.courseOrDept}</span>
                      </td>
                      <td className="py-3 px-4 text-xs text-[#4b7a5e]">{subjects.slice(0, 3).join(', ') || '—'}</td>
                      <td className="py-3 px-4">
                        {tutor.isFree ? (
                          <span className="text-xs font-bold text-[#15803d]">Free</span>
                        ) : (
                          <span className="font-mono-data font-semibold text-[#15803d]">{formatPHP(tutor.rateCentavos)}</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span className={`px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${STATUS_STYLES[tutor.status] ?? 'bg-gray-100 text-gray-700'}`}>
                          {tutor.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs text-[#4b7a5e]">
                        <span className="inline-flex items-center gap-1">
                          <Star className="w-3.5 h-3.5 text-amber-500" />
                          {tutor._count.sessions}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        {tutor.status === 'PENDING' ? (
                          <TutorReviewActions tutorId={tutor.id} />
                        ) : (
                          <span className="text-xs text-[#7ba58c]">Reviewed</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="bg-white rounded-2xl border border-[#bbf7d0] overflow-hidden">
        <div className="p-5 border-b border-[#bbf7d0]">
          <h2 className="font-display text-lg font-bold text-[#0c1f13]">Active materials ({materials.length})</h2>
        </div>
        {materials.length === 0 ? (
          <p className="p-6 text-sm text-[#4b7a5e]">No study materials uploaded yet.</p>
        ) : (
          <ul className="divide-y divide-[#bbf7d0]/60">
            {materials.map((material) => (
              <li key={material.id} className="p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="font-medium text-sm text-[#0c1f13]">{material.title}</p>
                  <p className="text-xs text-[#4b7a5e]">{material.subject} · by {material.owner.fullName}</p>
                </div>
                <a
                  href={material.watermarkedKey || material.fileKey}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg bg-[#f0fdf4] text-[#16a34a] text-xs font-semibold hover:bg-[#dcfce7]"
                >
                  Open
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
