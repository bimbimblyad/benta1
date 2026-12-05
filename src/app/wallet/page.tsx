import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { formatPHP } from '@/lib/utils';
import { Wallet as WalletIcon, ArrowLeft, ArrowDownLeft, ArrowUpRight, TrendingUp, Banknote } from 'lucide-react';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'My Wallet — e-benTAU' };

const TYPE_STYLES: Record<string, { label: string; className: string }> = {
  SALE: { label: 'Sale', className: 'bg-[#dcfce7] text-[#15803d]' },
  PLATFORM_FEE: { label: 'Platform fee', className: 'bg-gray-100 text-gray-700' },
  REFUND: { label: 'Refund', className: 'bg-rose-100 text-rose-700' },
  PAYOUT: { label: 'Payout', className: 'bg-blue-100 text-blue-700' },
  ADJUSTMENT: { label: 'Adjustment', className: 'bg-amber-100 text-amber-700' },
};

export default async function WalletPage() {
  const session = await auth();
  if (!session?.user) {
    redirect('/login?callbackUrl=/wallet');
  }

  const userId = (session.user as any).id;

  const wallet = await prisma.wallet.findUnique({
    where: { userId },
    include: {
      ledgerEntries: {
        orderBy: { createdAt: 'desc' },
        take: 50,
        include: {
          order: {
            select: {
              id: true,
              items: {
                take: 1,
                select: { titleSnapshot: true },
              },
            },
          },
        },
      },
    },
  });

  const [salesAgg, payoutAgg] = await Promise.all([
    prisma.ledgerEntry.aggregate({
      where: { wallet: { userId }, type: 'SALE' },
      _sum: { amountCentavos: true },
    }),
    prisma.ledgerEntry.aggregate({
      where: { wallet: { userId }, type: 'PAYOUT' },
      _sum: { amountCentavos: true },
    }),
  ]);

  const entries = wallet?.ledgerEntries ?? [];
  const balanceCentavos = wallet?.balanceCentavos ?? 0;
  const totalSalesCentavos = salesAgg._sum.amountCentavos ?? 0;
  const totalPayoutsCentavos = Math.abs(payoutAgg._sum.amountCentavos ?? 0);

  return (
    <div className="min-h-screen bg-[#f5faf6] px-4 py-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <Link href="/home" className="inline-flex items-center gap-1 text-sm text-[#4b7a5e] hover:text-[#16a34a]">
          <ArrowLeft className="w-4 h-4" />
          Back to home
        </Link>

        <header>
          <h1 className="font-display text-3xl font-black text-[#0c1f13]">My Wallet</h1>
          <p className="text-sm text-[#4b7a5e] mt-1">
            See your available balance, payouts, and marketplace transaction history.
          </p>
        </header>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl border border-[#bbf7d0] shadow-sm p-5">
            <div className="flex items-center gap-2 text-[#4b7a5e] mb-2">
              <div className="w-9 h-9 rounded-xl bg-[#dcfce7] text-[#15803d] flex items-center justify-center">
                <WalletIcon className="w-4 h-4" />
              </div>
              <span className="text-xs font-semibold uppercase tracking-wider">Available balance</span>
            </div>
            <p className="font-display text-3xl font-black text-[#0c1f13]">{formatPHP(balanceCentavos)}</p>
            <p className="text-xs text-[#4b7a5e] mt-1">Money released to your e-benTAU wallet</p>
          </div>

          <div className="bg-white rounded-2xl border border-[#bbf7d0] shadow-sm p-5">
            <div className="flex items-center gap-2 text-[#4b7a5e] mb-2">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <TrendingUp className="w-4 h-4" />
              </div>
              <span className="text-xs font-semibold uppercase tracking-wider">Total sales earned</span>
            </div>
            <p className="font-display text-2xl font-black text-[#0c1f13]">{formatPHP(totalSalesCentavos)}</p>
            <p className="text-xs text-[#4b7a5e] mt-1">From completed marketplace sales</p>
          </div>

          <div className="bg-white rounded-2xl border border-[#bbf7d0] shadow-sm p-5">
            <div className="flex items-center gap-2 text-[#4b7a5e] mb-2">
              <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
                <Banknote className="w-4 h-4" />
              </div>
              <span className="text-xs font-semibold uppercase tracking-wider">Total payouts</span>
            </div>
            <p className="font-display text-2xl font-black text-[#0c1f13]">{formatPHP(totalPayoutsCentavos)}</p>
            <p className="text-xs text-[#4b7a5e] mt-1">Payouts/withdrawals recorded</p>
          </div>
        </div>

        <section className="bg-white rounded-2xl border border-[#bbf7d0] shadow-sm overflow-hidden">
          <div className="p-5 border-b border-[#bbf7d0] flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-bold text-[#0c1f13]">Payout & transaction history</h2>
              <p className="text-xs text-[#4b7a5e] mt-0.5">Sales, payouts, refunds, and adjustments</p>
            </div>
            <span className="text-xs text-[#4b7a5e]">Last 50 entries</span>
          </div>

          {entries.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <WalletIcon className="w-12 h-12 text-[#bbf7d0] mx-auto" />
              <h3 className="font-display text-base font-bold text-[#0c1f13]">No wallet activity yet</h3>
              <p className="text-sm text-[#4b7a5e] max-w-md mx-auto">
                When you complete a sale, your earnings will appear here. Payout records will also show here once processed.
              </p>
              <Link
                href="/dashboard/seller"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#16a34a] text-white text-sm font-semibold hover:bg-[#15803d] transition-colors"
              >
                Go to seller dashboard
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-[#bbf7d0]/60">
              {entries.map((entry) => {
                const style = TYPE_STYLES[entry.type] ?? {
                  label: entry.type,
                  className: 'bg-gray-100 text-gray-700',
                };
                const incoming = entry.amountCentavos >= 0;

                return (
                  <li key={entry.id} className="p-4 flex items-center gap-3">
                    <div className={`w-9 h-9 rounded-full flex items-center justify-center ${incoming ? 'bg-[#dcfce7] text-[#15803d]' : 'bg-rose-50 text-rose-600'}`}>
                      {incoming ? <ArrowDownLeft className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${style.className}`}>
                          {style.label}
                        </span>
                        <span className="text-xs text-[#4b7a5e]">
                          {new Date(entry.createdAt).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })}
                        </span>
                      </div>
                      <p className="text-sm text-[#0c1f13] mt-1 truncate">
                        {entry.order ? (
                          <Link
                            href={`/orders/${entry.order.id}`}
                            className="hover:text-[#16a34a] hover:underline"
                          >
                            {entry.order.items[0]?.titleSnapshot || entry.description || 'Marketplace order'}
                          </Link>
                        ) : (
                          entry.description || 'Wallet adjustment'
                        )}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className={`font-mono-data text-sm font-bold ${incoming ? 'text-[#15803d]' : 'text-rose-600'}`}>
                        {incoming ? '+' : '-'}{formatPHP(Math.abs(entry.amountCentavos))}
                      </p>
                      <p className="text-[10px] text-[#4b7a5e]">Balance {formatPHP(entry.balanceAfter)}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
