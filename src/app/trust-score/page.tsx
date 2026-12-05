import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { calculateTrustScore } from '@/lib/trust/calculateTrustScore';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Trust Score — e-benTAU' };

export default async function TrustScorePage({
  searchParams,
}: {
  searchParams: Promise<{ user?: string }>;
}) {
  const { user: userParam } = await searchParams;
  const session = await auth();
  const callbackUrl = userParam
    ? `/trust-score?user=${encodeURIComponent(userParam)}`
    : '/trust-score';
  if (!session?.user) redirect(`/login?callbackUrl=${encodeURIComponent(callbackUrl)}`);

  const viewerId = (session.user as any).id;
  const target = userParam
    ? await prisma.user.findFirst({
        where: { OR: [{ username: userParam }, { id: userParam }] },
        select: { id: true, username: true, fullName: true, trustScore: true, status: true },
      })
    : await prisma.user.findUnique({
        where: { id: viewerId },
        select: { id: true, username: true, fullName: true, trustScore: true, status: true },
      });

  if (!target) notFound();

  const isOwnScore = target.id === viewerId;
  const [trust, reviewCount] = await Promise.all([
    calculateTrustScore(target.id),
    prisma.review.count({ where: { revieweeId: target.id } }),
  ]);

  return (
    <div className="min-h-screen bg-[#f5faf6] px-4 py-8 sm:py-12">
      <div className="max-w-3xl mx-auto space-y-6">
        <Link
          href={`/profile/${target.username || target.id}`}
          className="inline-flex items-center gap-1 text-sm text-[#4b7a5e] hover:text-[#16a34a] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to profile
        </Link>

        {/* Hero score */}
        <section className="slide-up relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#052e16] via-[#0f5132] to-[#14532d] text-white p-8 sm:p-10 shadow-xl shadow-emerald-950/20">
          <div
            className="absolute inset-0 opacity-15 pointer-events-none"
            style={{
              backgroundImage:
                'radial-gradient(circle at 80% 20%, #86efac 0%, transparent 50%), radial-gradient(circle at 20% 80%, #16a34a 0%, transparent 50%)',
            }}
          />
          <div className="relative flex flex-col sm:flex-row items-center gap-8">
            <div className="shrink-0 grid place-items-center w-32 h-32 rounded-full bg-white/10 border-4 border-white/25 backdrop-blur">
              <span className="font-display font-black text-5xl">{trust.trustScore.toFixed(1)}</span>
              <span className="text-xs text-emerald-100">out of 5</span>
            </div>
            <div className="text-center sm:text-left space-y-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold">
                <ShieldCheck className="w-4 h-4" />
                {target.status === 'VERIFIED' ? 'Verified TAU member' : target.status.toLowerCase()}
              </span>
              <h1 className="font-display text-2xl sm:text-3xl font-black">
                {isOwnScore ? 'Your trust score' : `${target.fullName}'s trust score`}
              </h1>
              <p className="text-sm text-emerald-100/90 max-w-md">
                Built only from real activity — verified identity, reviews, completed sales, replies,
                disputes, and account history. New accounts start at a baseline score of 1.
              </p>
              <p className="text-xs text-emerald-100/80">
                {reviewCount} review{reviewCount === 1 ? '' : 's'} · {trust.inputs.totalOrdersAsSeller} seller order
                {trust.inputs.totalOrdersAsSeller === 1 ? '' : 's'}
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
