import prisma from '@/lib/prisma';
import Link from 'next/link';
import { Star, Sparkles, Image as ImageIcon, Video, FileText, ChevronLeft, ChevronRight, User, Building2, ArrowLeft } from 'lucide-react';

const PROMO_TYPES = {
  PRODUCT: { label: 'Product', icon: Star, color: 'bg-blue-100 text-blue-700', activeColor: '#2563eb' },
  POSTER: { label: 'Poster', icon: ImageIcon, color: 'bg-purple-100 text-purple-700', activeColor: '#9333ea' },
  VIDEO: { label: 'Video', icon: Video, color: 'bg-emerald-100 text-emerald-700', activeColor: '#059669' },
  ANNOUNCEMENT: { label: 'Announcement', icon: FileText, color: 'bg-amber-100 text-amber-700', activeColor: '#d97706' },
};

export default async function PromotionsPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string; page?: string }>;
}) {
  const params = await searchParams;
  const activeType = params.type || 'All';
  const page = parseInt(params.page || '1');
  const limit = 12;

  const where: any = {
    status: 'ACTIVE',
    startsAt: { lte: new Date() },
    endsAt: { gte: new Date() },
  };

  if (activeType !== 'All') {
    where.type = activeType;
  }

  const [promotions, total] = await Promise.all([
    prisma.promotion.findMany({
      where,
      include: {
        owner: { select: { fullName: true, courseOrDept: true, trustScore: true, avatarUrl: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.promotion.count({ where }),
  ]);

  const targetBusinessIds = Array.from(
    new Set(
      promotions
        .filter((promo) => promo.targetType === 'BUSINESS' && promo.targetId)
        .map((promo) => promo.targetId as string)
    )
  );
  const targetBusinesses = targetBusinessIds.length
    ? await prisma.business.findMany({
        where: { id: { in: targetBusinessIds } },
        select: { id: true, name: true, trustScore: true },
      })
    : [];
  const targetBusinessInfo = new Map(
    targetBusinesses.map((business) => [business.id, business])
  );

  const totalPages = Math.ceil(total / limit);
  const hasNextPage = page < totalPages;
  const hasPrevPage = page > 1;

  const buildQuery = (overrides: Record<string, string | number | undefined>) => {
    const queryParams = new URLSearchParams();
    Object.entries({ ...params, ...overrides }).forEach(([key, value]) => {
      if (value !== undefined && value !== '' && value !== 'All') {
        queryParams.set(key, String(value));
      } else {
        queryParams.delete(key);
      }
    });
    const qs = queryParams.toString();
    return qs ? `/promotions?${qs}` : '/promotions';
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <Link
        href="/events"
        className="inline-flex items-center gap-1 text-sm text-[#4b7a5e] hover:text-[#16a34a] transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Events &amp; Promotions
      </Link>

      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <span className="font-mono-data text-xs uppercase tracking-wider text-[#15803d] font-bold">
            Events &amp; Promotions · Student Business Promotion
          </span>
          <h1 className="font-display text-3xl font-black text-[#0c1f13]">Promoted Content</h1>
          <p className="text-sm text-[#4b7a5e] mt-1">Approved student business promotions — posters, videos, and announcements from the TAU community</p>
        </div>
      </div>

      {/* Type Filter */}
      <div className="flex flex-wrap gap-2">
        <Link
          href={buildQuery({ type: undefined, page: undefined })}
          style={activeType === 'All' ? { backgroundColor: '#16a34a', borderColor: '#16a34a', color: '#ffffff' } : undefined}
          className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border ${
            activeType === 'All'
              ? 'text-white'
              : 'bg-white text-[#4b7a5e] border-[#bbf7d0] hover:border-[#16a34a] hover:text-[#16a34a]'
          }`}
        >
          All
        </Link>
        {Object.entries(PROMO_TYPES).map(([key, config]) => (
          <Link
            key={key}
            href={buildQuery({ type: key, page: undefined })}
            style={
              activeType === key
                ? { backgroundColor: config.activeColor, borderColor: config.activeColor, color: '#ffffff' }
                : undefined
            }
            className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border flex items-center gap-1.5 ${
              activeType === key
                ? 'text-white'
                : 'bg-white text-[#4b7a5e] border-[#bbf7d0] hover:border-[#16a34a] hover:text-[#16a34a]'
            }`}
          >
            <config.icon className="w-3.5 h-3.5" />
            {config.label}
          </Link>
        ))}
      </div>

      {/* Promotions Grid */}
      {promotions.length === 0 ? (
        <div className="text-center py-20 space-y-3">
          <Sparkles className="w-16 h-16 text-[#bbf7d0] mx-auto" />
          <h3 className="font-display text-xl font-bold text-[#0c1f13]">No active promotions</h3>
          <p className="text-sm text-[#4b7a5e] max-w-md mx-auto">
            {activeType !== 'All' ? 'No promotions in this category.' : 'Promotions will appear here when students promote their products.'}
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {promotions.map((promo) => {
              const config = PROMO_TYPES[promo.type as keyof typeof PROMO_TYPES] || { label: promo.type, icon: Star, color: 'bg-gray-100 text-gray-700' };
              const Icon = config.icon;
              return (
                <Link key={promo.id} href={promo.mediaKey} target="_blank" rel="noopener noreferrer" className="block">
                  <div className="group rounded-2xl bg-white border border-[#bbf7d0] overflow-hidden hover:shadow-lg hover:border-[#16a34a] transition-all">
                    {/* Media */}
                    <div className="relative aspect-video w-full overflow-hidden bg-gray-100">
                      {promo.mediaKey && (
                        <img
                          src={promo.mediaKey}
                          alt={promo.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      )}
                      <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-white/90 backdrop-blur-sm text-[11px] font-semibold text-[#15803d] shadow-sm flex items-center gap-1">
                        <Icon className="w-3.5 h-3.5" />
                        {config.label}
                      </span>
                      <span className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded bg-[#052e16]/80 text-white font-mono-data text-[10px] font-semibold">
                        {new Date(promo.endsAt).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })}
                      </span>
                    </div>

                    <div className="p-4 space-y-2">
                      <h3 className="font-semibold text-sm text-[#0c1f13] line-clamp-1 group-hover:text-[#16a34a] transition-colors">
                        {promo.title}
                      </h3>
                      <div className="flex items-center gap-2 text-xs text-[#4b7a5e]">
                        {promo.targetType === 'BUSINESS' &&
                        promo.targetId &&
                        targetBusinessInfo.get(promo.targetId) ? (
                          <span className="flex items-center gap-1">
                            <Building2 className="w-3.5 h-3.5" />
                            {targetBusinessInfo.get(promo.targetId)!.name}
                          </span>
                        ) : (
                          <span className="flex items-center gap-1">
                            <User className="w-3.5 h-3.5" />
                            {promo.owner.fullName}
                          </span>
                        )}
                        <span className="flex items-center gap-1 font-mono-data font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded">
                          <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                          {(
                            (promo.targetType === 'BUSINESS' && promo.targetId
                              ? targetBusinessInfo.get(promo.targetId)?.trustScore
                              : undefined) ??
                            promo.owner.trustScore ??
                            0
                          ).toFixed(1)}
                        </span>
                      </div>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <nav className="flex items-center justify-center gap-2 mt-8" aria-label="Pagination">
              <Link
                href={hasPrevPage ? buildQuery({ page: page - 1 }) : '#'}
                className={`px-4 py-2 rounded-xl border font-semibold text-sm transition-colors ${hasPrevPage ? 'border-[#bbf7d0] text-[#4b7a5e] hover:border-[#16a34a] hover:text-[#16a34a]' : 'border-[#bbf7d0]/50 text-[#bbf7d0] cursor-not-allowed'}`}
                aria-label="Previous page"
                aria-disabled={!hasPrevPage}
              >
                <ChevronLeft className="w-4 h-4" />
              </Link>

              <div className="flex items-center gap-1">
                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                  let pageNum: number;
                  if (totalPages <= 5) pageNum = i + 1;
                  else if (page <= 3) pageNum = i + 1;
                  else if (page >= totalPages - 2) pageNum = totalPages - 4 + i;
                  else pageNum = page - 2 + i;
                  return (
                    <Link
                      key={pageNum}
                      href={buildQuery({ page: pageNum })}
                      className={`w-10 h-10 rounded-xl font-semibold text-sm transition-colors flex items-center justify-center ${page === pageNum ? 'bg-[#16a34a] text-white' : 'border border-[#bbf7d0] text-[#4b7a5e] hover:border-[#16a34a] hover:text-[#16a34a]'}`}
                    >
                      {pageNum}
                    </Link>
                  );
                })}
              </div>

              <Link
                href={hasNextPage ? buildQuery({ page: page + 1 }) : '#'}
                className={`px-4 py-2 rounded-xl border font-semibold text-sm transition-colors ${hasNextPage ? 'border-[#bbf7d0] text-[#4b7a5e] hover:border-[#16a34a] hover:text-[#16a34a]' : 'border-[#bbf7d0]/50 text-[#bbf7d0] cursor-not-allowed'}`}
                aria-label="Next page"
                aria-disabled={!hasNextPage}
              >
                <ChevronRight className="w-4 h-4" />
              </Link>
            </nav>
          )}
        </>
      )}
    </div>
  );
}

// Render on request: this page reads live data from the database.
export const dynamic = 'force-dynamic';
