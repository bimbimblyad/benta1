import prisma from '@/lib/prisma';
import { auth } from '@/auth';
import Link from 'next/link';
import { GraduationCap, Clock, Star, MapPin, BookOpen, MessageSquare } from 'lucide-react';
import MyTutorProfile from '@/components/tutoring/MyTutorProfile';

const TABS = ['Find Tutors', 'Schedule', 'Become a Tutor'];

export default async function TutoringPage() {
  const session = await auth();
  const userId = session?.user ? (session.user as any).id : null;
  const myTutor = userId
    ? await prisma.tutorProfile.findUnique({ where: { userId }, select: { id: true } })
    : null;

  const tutors = await prisma.tutorProfile.findMany({
    where: { status: 'APPROVED' },
    include: {
      user: { select: { id: true, fullName: true, courseOrDept: true, trustScore: true, avatarUrl: true } },
      availability: true,
    },
    take: 20,
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <span className="font-mono-data text-xs uppercase tracking-wider text-[#15803d] font-bold">
            Peer Learning Network
          </span>
          <h1 className="font-display text-3xl font-black text-[#0c1f13]">Peer Tutoring</h1>
          <p className="text-sm text-[#4b7a5e] mt-1">
            Find verified tutors for concept explanations, review sessions, and study support.
          </p>
        </div>
        {!myTutor && (
          <Link
            href="/tutoring/apply"
            className="px-5 py-2.5 rounded-xl bg-[#16a34a] text-white font-semibold text-sm hover:bg-[#15803d] shadow-sm transition-colors flex items-center gap-2"
          >
            <GraduationCap className="w-4 h-4" />
            Become a Tutor
          </Link>
        )}
      </div>

      {userId && <MyTutorProfile />}

      {/* Academic Integrity Notice */}
      <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-3">
        <BookOpen className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
        <div className="text-xs text-amber-800">
          <strong className="font-semibold">Academic Integrity Policy:</strong> Tutoring is for concept explanations, review sessions, and study support only.
          Doing assignments, answering exams, or creating academic submissions for others is <strong>strictly prohibited</strong>.
        </div>
      </div>

      {tutors.length === 0 ? (
        <div className="text-center py-20 space-y-3">
          <GraduationCap className="w-12 h-12 text-[#bbf7d0] mx-auto" />
          <h3 className="font-display text-xl font-bold text-[#0c1f13]">No tutors available yet</h3>
          <p className="text-sm text-[#4b7a5e]">Run the seed script to populate demo tutors, or apply to become one!</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {tutors.map((tutor: typeof tutors[0]) => {
            const subjects = (tutor.subjects as string[]) || [];
            return (
              <div
                key={tutor.id}
                className="p-5 rounded-2xl bg-white border border-[#bbf7d0] hover:border-[#16a34a] hover:shadow-md transition-all space-y-4"
              >
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-[#16a34a] text-white font-bold flex items-center justify-center font-mono-data">
                    {tutor.user.fullName.split(' ').map((n: string) => n[0]).join('').slice(0, 2)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <Link
                        href={`/profile/${tutor.user.id}`}
                        className="font-semibold text-sm text-[#0c1f13] hover:text-[#16a34a] transition-colors truncate"
                      >
                        {tutor.user.fullName}
                      </Link>
                      <Link
                        href={`/messages?userId=${tutor.user.id}`}
                        title={`Message ${tutor.user.fullName}`}
                        aria-label={`Message ${tutor.user.fullName}`}
                        className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[#bbf7d0] text-[#16a34a] text-[10px] font-semibold hover:bg-[#f0fdf4] hover:border-[#16a34a] transition-colors"
                      >
                        <MessageSquare className="w-3 h-3" />
                        <span className="hidden sm:inline">Message</span>
                      </Link>
                    </div>
                    <p className="text-[11px] text-[#4b7a5e]">{tutor.user.courseOrDept}</p>
                  </div>
                  <div className="flex items-center gap-1 font-mono-data text-xs font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded">
                    <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                    {(tutor.user.trustScore ?? 0).toFixed(1)}
                  </div>
                </div>

                <div>
                  <p className="text-xs text-[#4b7a5e] line-clamp-2 min-h-[2.5rem]">
                    {tutor.bio}
                  </p>
                  <Link
                    href={`/tutoring/${tutor.id}`}
                    className="mt-1 inline-flex text-[11px] font-semibold text-[#15803d] hover:text-[#0c1f13] transition-colors"
                  >
                    See more →
                  </Link>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {subjects.map((subject: string) => (
                    <span key={subject} className="px-2 py-0.5 rounded-full bg-[#dcfce7] text-[#15803d] text-[10px] font-semibold">
                      {subject}
                    </span>
                  ))}
                </div>

                <div className="pt-3 border-t border-[#bbf7d0]/60 flex items-center justify-between">
                  <span className="font-mono-data text-sm font-black text-[#15803d]">
                    {tutor.isFree ? 'Free' : `₱${(tutor.rateCentavos / 100).toLocaleString()}/hr`}
                  </span>
                  <Link
                    href={`/tutoring/${tutor.id}`}
                    className="px-3 py-1.5 rounded-lg bg-[#f0fdf4] text-[#16a34a] text-xs font-semibold hover:bg-[#dcfce7] transition-colors"
                  >
                    Book Session
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// Render on request: this page reads live data from the database.
export const dynamic = 'force-dynamic';
