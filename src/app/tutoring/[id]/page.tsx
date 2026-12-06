import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { formatPHP } from '@/lib/utils';
import { SafeAvatarImage } from '@/components/profile/SafeProfileImage';
import {
  GraduationCap,
  Clock,
  Star,
  ShieldCheck,
  Calendar,
  MapPin,
  BookOpen,
  MessageSquare,
  ChevronRight,
  CheckCircle2,
  AlertCircle,
  ChevronLeft,
  ArrowLeft,
  User,
} from 'lucide-react';

async function getTutor(id: string) {
  return prisma.tutorProfile.findUnique({
    where: { id },
    include: {
      user: {
        select: {
          id: true,
          fullName: true,
          courseOrDept: true,
          trustScore: true,
          avatarUrl: true,
          bio: true,
          createdAt: true,
        },
      },
      availability: { orderBy: { weekday: 'asc' } },
      sessions: {
        where: { status: { in: ['REQUESTED', 'CONFIRMED'] } },
        select: { startsAt: true, endsAt: true, mode: true, status: true },
        take: 10,
      },
    },
  });
}

async function getSession() {
  const session = await auth();
  return session;
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const SUBJECT_COLORS = [
  'bg-[#dcfce7] text-[#15803d]',
  'bg-blue-100 text-blue-700',
  'bg-purple-100 text-purple-700',
  'bg-amber-100 text-amber-700',
  'bg-pink-100 text-pink-700',
  'bg-teal-100 text-teal-700',
  'bg-indigo-100 text-indigo-700',
  'bg-rose-100 text-rose-700',
];

export default async function TutorDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await getSession();
  const tutor = await getTutor(id);

  if (!tutor || tutor.status !== 'APPROVED') {
    notFound();
  }

  const isOwnProfile = session?.user && (session.user as any).id === tutor.userId;
  const subjects = (tutor.subjects as string[]) || [];
  const userId = session?.user ? (session.user as any).id : null;

  return (
    <div className="min-h-screen bg-[#f5faf6] px-4 py-8">
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex items-center gap-4">
          <Link href="/tutoring" className="p-2 text-[#4b7a5e] hover:text-[#16a34a] rounded-lg hover:bg-[#f0fdf4] transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </Link>
        </div>

        {/* Tutor Hero */}
        <div className="bg-white rounded-3xl border border-[#bbf7d0] overflow-hidden">
          <div className="p-6 md:p-8">
            <div className="flex flex-col md:flex-row md:items-center gap-6">
              <div className="relative flex-shrink-0">
                <div className="w-24 h-24 rounded-2xl bg-[#16a34a] text-white font-bold text-3xl flex items-center justify-center font-mono-data">
                  <SafeAvatarImage
                    src={tutor.user.avatarUrl}
                    userId={tutor.user.id}
                    className="w-full h-full object-cover rounded-2xl"
                    fallback={tutor.user.fullName.split(' ').map(n => n[0]).join('').slice(0, 2)}
                  />
                </div>
                <div className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-[#16a34a] text-white flex items-center justify-center border-4 border-white">
                  <ShieldCheck className="w-5 h-5" />
                </div>
              </div>

              <div className="flex-1 text-center md:text-left">
                <div className="flex flex-col md:flex-row md:items-center gap-3 mb-4">
                  <Link
                    href={`/profile/${tutor.user.id}`}
                    className="font-display text-3xl font-black text-[#0c1f13] hover:text-[#16a34a] transition-colors"
                  >
                    {tutor.user.fullName}
                  </Link>
                  <span className="px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider font-mono-data bg-[#dcfce7] text-[#15803d]">
                    Verified Tutor
                  </span>
                  <Link
                    href={`/messages?userId=${tutor.user.id}`}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#bbf7d0] text-[#16a34a] text-xs font-semibold hover:bg-[#f0fdf4] hover:border-[#16a34a] transition-colors"
                  >
                    <MessageSquare className="w-4 h-4" />
                    Message tutor
                  </Link>
                </div>

                <p className="text-sm text-[#4b7a5e] mb-3">{tutor.user.courseOrDept}</p>

                <div className="flex flex-col md:flex-row items-center md:justify-center gap-4 text-xs">
                  <span className="flex items-center gap-1 font-mono-data text-xs font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded">
                    <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                    Trust Score: {tutor.user.trustScore.toFixed(1)}
                  </span>
                  <span className="flex items-center gap-1 text-[#4b7a5e]">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#16a34a]" />
                    Verified
                  </span>
                  <span className="flex items-center gap-1 text-[#4b7a5e]">
                    <User className="w-3.5 h-3.5" />
                    Member since {new Date(tutor.user.createdAt).toLocaleDateString('en-PH', { month: 'short', year: 'numeric' })}
                  </span>
                </div>
              </div>
            </div>

            {/* Rate & Bio */}
            <div className="mt-6 pt-6 border-t border-[#bbf7d0]/60 grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="text-center md:text-left">
                <p className="text-xs text-[#4b7a5e] uppercase tracking-wider font-semibold">Rate</p>
                <p className="font-display font-black text-3xl text-[#15803d] mt-1">
                  {tutor.isFree ? 'Free' : `₱${(tutor.rateCentavos / 100).toLocaleString()}/hr`}
                </p>
              </div>
              <div className="text-center md:text-left">
                <p className="text-xs text-[#4b7a5e] uppercase tracking-wider font-semibold">Subjects</p>
                <p className="font-semibold text-lg text-[#0c1f13] mt-1">{subjects.length}</p>
              </div>
              <div className="text-center md:text-left">
                <p className="text-xs text-[#4b7a5e] uppercase tracking-wider font-semibold">Availability</p>
                <p className="font-semibold text-lg text-[#0c1f13] mt-1">{tutor.availability.length} time slots</p>
              </div>
            </div>

            {tutor.bio && (
              <div className="mt-6 pt-6 border-t border-[#bbf7d0]/60">
                <p className="text-xs text-[#4b7a5e] uppercase tracking-wider font-semibold mb-2">About</p>
                <p className="text-[#4b7a5e] whitespace-pre-wrap">{tutor.bio}</p>
              </div>
            )}

            {/* Subjects */}
            {subjects.length > 0 && (
              <div className="mt-6 pt-6 border-t border-[#bbf7d0]/60">
                <p className="text-xs text-[#4b7a5e] uppercase tracking-wider font-semibold mb-3 flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[#16a34a]" />
                  Subjects Offered
                </p>
                <div className="flex flex-wrap gap-2">
                  {subjects.map((subject, index) => (
                    <span
                      key={subject}
                      className={`px-3 py-1.5 rounded-full text-sm font-semibold ${SUBJECT_COLORS[index % SUBJECT_COLORS.length]}`}
                    >
                      {subject}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Academic Integrity Notice */}
            <div className="mt-6 p-4 rounded-xl bg-amber-50 border border-amber-200">
              <p className="text-xs text-amber-800 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <strong className="block font-semibold mb-1">Academic Integrity Policy:</strong>
                This tutor provides concept explanations, review sessions, and study support only.
                Doing assignments, answering exams, or creating academic submissions for others is strictly prohibited.
              </p>
            </div>

            {/* Book Session Button */}
            <div className="mt-6">
              {isOwnProfile ? (
                <Link
                  href="/tutoring/schedule"
                  className="w-full px-5 py-3 rounded-xl bg-[#16a34a] text-white font-semibold text-base hover:bg-[#15803d] shadow-sm transition-colors block text-center"
                >
                  Manage Your Schedule
                </Link>
              ) : userId ? (
                <Link
                  href={`/tutoring/schedule?tutorId=${id}`}
                  className="w-full px-5 py-3 rounded-xl bg-[#16a34a] text-white font-semibold text-base hover:bg-[#15803d] shadow-sm transition-colors block text-center flex items-center justify-center gap-2"
                >
                  <Calendar className="w-5 h-5" />
                  Book a Session
                </Link>
              ) : (
                <Link
                  href="/login"
                  className="w-full px-5 py-3 rounded-xl bg-[#16a34a] text-white font-semibold text-base hover:bg-[#15803d] shadow-sm transition-colors block text-center"
                >
                  Sign In to Book
                </Link>
              )}
            </div>
          </div>
        </div>

        {/* Availability Schedule */}
        <div className="bg-white rounded-2xl border border-[#bbf7d0] p-6">
          <h2 className="font-display text-xl font-bold text-[#0c1f13] mb-4 flex items-center gap-2">
            <Calendar className="w-5 h-5 text-[#16a34a]" />
            Weekly Availability
          </h2>

          {tutor.availability.length === 0 ? (
            <div className="text-center py-8 text-[#4b7a5e]">
              <Calendar className="w-12 h-12 text-[#bbf7d0] mx-auto mb-3" />
              <p>No availability slots set yet.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {WEEKDAYS.map((day, dayIndex) => {
                const slots = tutor.availability.filter(a => a.weekday === dayIndex);
                if (slots.length === 0) return null;

                return (
                  <div key={day} className="p-4 rounded-xl bg-[#f5faf6] border border-[#bbf7d0]/60">
                    <div className="flex items-center justify-between mb-3">
                      <span className="font-semibold text-sm text-[#0c1f13] capitalize">{day}</span>
                      <span className="px-2 py-0.5 rounded-full bg-[#dcfce7] text-[#15803d] text-xs font-bold uppercase tracking-wider">
                        {slots.length} slot{slots.length !== 1 ? 's' : ''}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {slots.map((slot) => (
                        <span key={`${slot.startTime}-${slot.endTime}`} className="px-3 py-1.5 rounded-lg bg-white border border-[#bbf7d0] text-sm font-medium text-[#0c1f13]">
                          {slot.startTime} – {slot.endTime}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Upcoming Sessions (for tutor) */}
        {isOwnProfile && tutor.sessions.length > 0 && (
          <div className="bg-white rounded-2xl border border-[#bbf7d0] p-6">
            <h2 className="font-display text-xl font-bold text-[#0c1f13] mb-4 flex items-center gap-2">
              <Clock className="w-5 h-5 text-[#16a34a]" />
              Your Upcoming Sessions
            </h2>
            <div className="space-y-3">
              {tutor.sessions.map((session) => (
                <div key={session.startsAt.toISOString()} className="p-4 rounded-xl border border-[#bbf7d0] flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="p-2 rounded-lg bg-[#dcfce7]">
                      <Calendar className="w-5 h-5 text-[#16a34a]" />
                    </div>
                    <div>
                      <p className="font-semibold text-sm text-[#0c1f13]">
                        {new Date(session.startsAt).toLocaleDateString('en-PH', {
                          weekday: 'short',
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                        {' '}–{' '}
                        {new Date(session.endsAt).toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit' })}
                      </p>
                      <p className="text-xs text-[#4b7a5e] capitalize">{session.mode.replace('_', ' ')}</p>
                    </div>
                  </div>
                  <span className={`px-2 py-1 rounded-full text-xs font-bold uppercase tracking-wider font-mono-data ${session.status === 'CONFIRMED' ? 'bg-[#dcfce7] text-[#15803d]' : 'bg-amber-100 text-amber-800'}`}>
                    {session.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// Render on request: this page reads live data from the database.
export const dynamic = 'force-dynamic';
