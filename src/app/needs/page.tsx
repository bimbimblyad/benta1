import prisma from '@/lib/prisma';
import Link from 'next/link';
import { sanitizeSearchQuery } from '@/lib/profanity';
import { MessageSquare, PlusCircle, ArrowRight, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { SafeAvatarImage } from '@/components/profile/SafeProfileImage';

const NEED_CATEGORIES = [
  'General', 'Electronics', 'Tutoring', 'Art & Crafts',
  'Transport', 'Academics', 'Commissions', 'Appliances', 'Services',
];

export default async function NeedsBoardPage({
  searchParams,
}: {
  searchParams: Promise<{
    category?: string;
    q?: string;
    page?: string;
  }>;
}) {
  const params = await searchParams;
  const activeCategory = params.category || 'All';
  const searchQuery = sanitizeSearchQuery(params.q || '');
  const page = parseInt(params.page || '1');
  const limit = 20;

  // Fetch categories
  const dbCategories = await prisma.category.findMany({
    where: { type: 'NEED' },
    orderBy: { name: 'asc' },
    select: { id: true, name: true },
  });

  const CATEGORIES = ['All', ...dbCategories.map(c => c.name)];

  // Closed threads are private to their author and never appear on the board.
  const where: any = { status: 'OPEN' };

  if (activeCategory !== 'All') {
    where.category = { name: activeCategory };
  }

  if (searchQuery) {
    where.OR = [
      { title: { contains: searchQuery, mode: 'insensitive' } },
      { body: { contains: searchQuery, mode: 'insensitive' } },
    ];
  }

  const [threads, total] = await Promise.all([
    prisma.needThread.findMany({
      where,
      include: {
        author: { select: { id: true, fullName: true, courseOrDept: true, trustScore: true, avatarUrl: true } },
        category: { select: { name: true } },
        comments: { select: { id: true, isProposal: true } },
        _count: { select: { comments: true } },
        media: { select: { url: true, kind: true }, orderBy: { order: 'asc' }, take: 1 },
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * 20,
      take: 20,
    }),
    prisma.needThread.count({ where }),
  ]);

  const totalPages = Math.ceil(total / limit);
  const hasNextPage = page < totalPages;
  const hasPrevPage = page > 1;

  const buildQuery = (overrides: Record<string, string | number | undefined>) => {
    const params = new URLSearchParams();
    Object.entries(overrides).forEach(([key, value]) => {
      if (value !== undefined && value !== '' && value !== 'All') {
        params.set(key, String(value));
      }
    });
    const qs = params.toString();
    return qs ? `/needs?${qs}` : '/needs';
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div className="min-w-0">
          <span className="font-mono-data text-[11px] sm:text-xs uppercase tracking-wider text-[#15803d] font-bold">
            Interactive Community Board
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-black text-[#0c1f13] leading-tight">
            TAU Needs Board
          </h1>
          <p className="text-sm text-[#4b7a5e] mt-1">
            Post what you need — sellers and creators reply with proposals.
          </p>
        </div>
        <Link
          href="/needs/new"
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#15803d] text-white font-semibold text-sm hover:bg-[#14532d] shadow-sm transition-colors shrink-0"
        >
          <PlusCircle className="w-4 h-4" />
          Post a Need
        </Link>
      </div>

      {/* Search + Filters */}
      <div className="bg-white rounded-2xl border border-[#bbf7d0] p-4 sm:p-6 space-y-4">
        {/* Search + Status */}
        <div className="flex flex-col sm:flex-row gap-4">
          <form className="flex-1 relative" action="/needs" method="GET" role="search">
            <input type="hidden" name="category" value={activeCategory !== 'All' ? activeCategory : undefined} />
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#4b7a5e]" aria-hidden="true" />
            <label htmlFor="needs-search" className="sr-only">
              Search needs
            </label>
            <input
              id="needs-search"
              type="text"
              name="q"
              defaultValue={searchQuery}
              placeholder="Search needs..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#bbf7d0] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]"
            />
          </form>

        </div>

        {/* Category Chips */}
        <div className="flex flex-wrap gap-2 pt-2 border-t border-[#bbf7d0]/60">
          {CATEGORIES.map((cat) => (
            <Link
              key={cat}
              href={buildQuery({ category: cat === 'All' ? undefined : cat, page: undefined })}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-colors ${
                activeCategory === cat
                  ? 'bg-[#15803d] text-white border-[#15803d]'
                  : 'bg-white text-[#4b7a5e] border-[#bbf7d0] hover:border-[#15803d] hover:text-[#15803d]'
              }`}
            >
              {cat}
            </Link>
          ))}
        </div>
      </div>

      {/* Threads */}
      {threads.length === 0 ? (
        <div className="text-center py-16 sm:py-20 space-y-3">
          <MessageSquare className="w-12 h-12 text-[#bbf7d0] mx-auto" aria-hidden="true" />
          <h2 className="font-display text-xl font-bold text-[#0c1f13]">No needs posted yet</h2>
          <p className="text-sm text-[#4b7a5e]">Be the first to request something from the campus community!</p>
          <Link
            href="/needs/new"
            className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#15803d] text-white text-sm font-semibold hover:bg-[#14532d] transition-colors"
          >
            Post a Need <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      ) : (
        <>
          <div className="space-y-4">
            {threads.map((thread) => (
              <Link
                key={thread.id}
                href={`/needs/${thread.id}`}
                className="block p-4 sm:p-5 rounded-2xl bg-white border border-[#bbf7d0] hover:border-[#15803d] hover:shadow-md transition-all"
              >
                <div className="flex items-start justify-between gap-3 sm:gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1.5">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${thread.status === 'OPEN' ? 'bg-[#dcfce7] text-[#15803d]' : thread.status === 'AWARDED' ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-700'}`}>
                        {thread.status}
                      </span>
                      <span className="text-[10px] text-[#4b7a5e]">{thread.category.name}</span>
                    </div>
                    <h2 className="font-semibold text-base text-[#0c1f13] line-clamp-1">{thread.title}</h2>
                    <p className="text-sm text-[#4b7a5e] line-clamp-2 mt-1">{thread.body}</p>
                  </div>
                  {thread.media.length > 0 && (
                    <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl overflow-hidden bg-gray-100 shrink-0">
                      <img src={thread.media[0].url} alt="" className="w-full h-full object-cover" />
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mt-3 pt-3 border-t border-[#bbf7d0]/60 text-xs text-[#4b7a5e]">
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <span className="w-6 h-6 rounded-full bg-gradient-to-br from-[#16a34a] to-[#14532d] text-white text-[9px] font-bold flex items-center justify-center font-mono-data shrink-0 overflow-hidden">
                      <SafeAvatarImage
                        src={thread.author.avatarUrl}
                        userId={thread.author.id}
                        className="w-full h-full object-cover"
                        fallback={<span>{thread.author.fullName.split(' ').map(n => n[0]).join('').slice(0, 2)}</span>}
                      />
                    </span>
                    <span className="font-medium text-[#0c1f13] truncate">{thread.author.fullName}</span>
                  </span>
                  <span className="text-[10px] hidden sm:inline">{thread.author.courseOrDept}</span>
                  <span className="flex items-center gap-1">
                    <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                    {thread._count.comments} {thread._count.comments === 1 ? 'reply' : 'replies'}
                  </span>
                  {thread.comments.some(c => c.isProposal) && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[10px] font-bold uppercase tracking-wider">
                      Has proposals
                    </span>
                  )}
                  {(thread.budgetMinCentavos != null || thread.budgetMaxCentavos != null) && (
                    <span className="flex items-center gap-1 font-mono-data font-semibold text-[#15803d] sm:ml-auto">
                      Budget:{' '}
                      {thread.budgetMinCentavos != null && thread.budgetMaxCentavos != null
                        ? thread.budgetMinCentavos === thread.budgetMaxCentavos
                          ? `₱${(thread.budgetMinCentavos / 100).toLocaleString()}`
                          : `₱${(thread.budgetMinCentavos / 100).toLocaleString()}–₱${(thread.budgetMaxCentavos / 100).toLocaleString()}`
                        : thread.budgetMinCentavos != null
                          ? `₱${(thread.budgetMinCentavos / 100).toLocaleString()}`
                          : `Up to ₱${(thread.budgetMaxCentavos! / 100).toLocaleString()}`}
                    </span>
                  )}
                </div>
              </Link>
            ))}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <nav className="flex items-center justify-center gap-2 mt-8" aria-label="Pagination">
              {hasPrevPage ? (
                <Link
                  href={buildQuery({ page: page - 1 })}
                  className="px-4 py-2 rounded-xl border border-[#bbf7d0] text-[#4b7a5e] font-semibold text-sm hover:border-[#15803d] hover:text-[#15803d] transition-colors"
                  aria-label="Previous page"
                >
                  <ChevronLeft className="w-4 h-4" />
                </Link>
              ) : (
                <span
                  className="px-4 py-2 rounded-xl border border-[#bbf7d0]/50 text-[#bbf7d0] font-semibold text-sm cursor-not-allowed"
                  aria-hidden="true"
                >
                  <ChevronLeft className="w-4 h-4" />
                </span>
              )}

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
                      className={`w-10 h-10 rounded-xl font-semibold text-sm transition-colors flex items-center justify-center ${
                        page === pageNum
                          ? 'bg-[#15803d] text-white'
                          : 'border border-[#bbf7d0] text-[#4b7a5e] hover:border-[#15803d] hover:text-[#15803d]'
                      }`}
                    >
                      {pageNum}
                    </Link>
                  );
                })}
              </div>

              {hasNextPage ? (
                <Link
                  href={buildQuery({ page: page + 1 })}
                  className="px-4 py-2 rounded-xl border border-[#bbf7d0] text-[#4b7a5e] font-semibold text-sm hover:border-[#15803d] hover:text-[#15803d] transition-colors"
                  aria-label="Next page"
                >
                  <ChevronRight className="w-4 h-4" />
                </Link>
              ) : (
                <span
                  className="px-4 py-2 rounded-xl border border-[#bbf7d0]/50 text-[#bbf7d0] font-semibold text-sm cursor-not-allowed"
                  aria-hidden="true"
                >
                  <ChevronRight className="w-4 h-4" />
                </span>
              )}
            </nav>
          )}
        </>
      )}
    </div>
  );
}

// Render on request: this page reads live data from the database.
export const dynamic = 'force-dynamic';
