import prisma from '@/lib/prisma';
import { formatPHP } from '@/lib/utils';
import { sanitizeSearchQuery } from '@/lib/profanity';
import Link from 'next/link';
import { Filter, ShoppingBag, Star, ArrowRight, ChevronDown, SlidersHorizontal, Heart, Tag, DollarSign, Package2, ChevronLeft, ChevronRight } from 'lucide-react';
import FilterSelect from '@/components/ui/FilterSelect';
import PriceFilterInput from '@/components/ui/PriceFilterInput';
import HeartButton from '@/components/ui/HeartButton';
import { ListingThumbnail } from '@/components/marketplace/ListingThumbnail';

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest First' },
  { value: 'price_asc', label: 'Price: Low to High' },
  { value: 'price_desc', label: 'Price: High to Low' },
  { value: 'popular', label: 'Most Popular' },
  { value: 'ending_soon', label: 'Ending Soon' },
];

const CONDITIONS = [
  { value: 'NEW', label: 'New' },
  { value: 'USED_GOOD', label: 'Used – Good' },
  { value: 'USED_FAIR', label: 'Used – Fair' },
  { value: 'UPCYCLED', label: 'Upcycled' },
  { value: 'DIGITAL', label: 'Digital' },
];

export default async function MarketplacePage({
  searchParams,
}: {
  searchParams: Promise<{
    category?: string;
    q?: string;
    tab?: string;
    sort?: string;
    condition?: string;
    minPrice?: string;
    maxPrice?: string;
    page?: string;
  }>;
}) {
  const params = await searchParams;
  const activeCategory = params.category || 'All';
  const searchQuery = sanitizeSearchQuery(params.q || '');
  const activeSort = params.sort || 'newest';
  const activeCondition = params.condition || 'All';
  const minPrice = params.minPrice ? parseInt(params.minPrice) * 100 : null; // convert to centavos
  const maxPrice = params.maxPrice ? parseInt(params.maxPrice) * 100 : null;
  const page = parseInt(params.page || '1');
  const limit = 20;

  // Fetch categories from DB
  const dbCategories = await prisma.category.findMany({
    where: { type: 'MARKETPLACE' },
    orderBy: { name: 'asc' },
    select: { id: true, name: true, slug: true },
  });

  const CATEGORIES = ['All', ...dbCategories.map(c => c.name)];

  // Build where clause
  const where: any = { status: 'ACTIVE', type: 'PRODUCT' };

  if (activeCategory !== 'All') {
    where.category = { name: activeCategory };
  }

  if (searchQuery) {
    where.OR = [
      { title: { contains: searchQuery, mode: 'insensitive' } },
      { description: { contains: searchQuery, mode: 'insensitive' } },
    ];
  }

  if (activeCondition !== 'All') {
    where.condition = activeCondition;
  }

  if (minPrice !== null || maxPrice !== null) {
    where.priceCentavos = {};
    if (minPrice !== null) where.priceCentavos.gte = minPrice;
    if (maxPrice !== null) where.priceCentavos.lte = maxPrice;
  }

  // Determine sort order
  let orderBy: any = { createdAt: 'desc' };
  switch (activeSort) {
    case 'price_asc':
      orderBy = { priceCentavos: 'asc' };
      break;
    case 'price_desc':
      orderBy = { priceCentavos: 'desc' };
      break;
    case 'popular':
      orderBy = { views: 'desc' };
      break;
    case 'ending_soon':
      orderBy = { createdAt: 'asc' }; // Oldest first (ending soon)
      break;
    default:
      orderBy = { createdAt: 'desc' };
  }

  // Fetch listings with pagination
  const [listings, total] = await Promise.all([
    prisma.listing.findMany({
      where,
      include: {
        seller: { select: { id: true, fullName: true, courseOrDept: true, trustScore: true, avatarUrl: true } },
        category: { select: { id: true, name: true, slug: true } },
        business: { select: { id: true, name: true, slug: true } },
        media: { select: { url: true, kind: true }, orderBy: { order: 'asc' }, take: 1 },
        _count: { select: { favorites: true } },
      },
      orderBy,
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.listing.count({ where }),
  ]);

  const totalPages = Math.ceil(total / limit);
  const hasNextPage = page < totalPages;
  const hasPrevPage = page > 1;

  // Helper to build query string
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
    return qs ? `?${qs}` : '/marketplace';
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <span className="font-mono-data text-xs uppercase tracking-wider text-[#15803d] font-bold">
            Campus Marketplace
          </span>
          <h1 className="font-display text-3xl font-black text-[#0c1f13]">
            Browse Listings
            <span className="font-normal text-xl text-[#4b7a5e] ml-2">({total} results)</span>
          </h1>
        </div>
        <Link
          href="/sell/new"
          className="px-5 py-2.5 rounded-xl bg-[#15803d] text-white font-semibold text-sm hover:bg-[#14532d] shadow-sm transition-colors flex items-center gap-2"
        >
          <ShoppingBag className="w-4 h-4" />
          Post a Listing
        </Link>
      </div>



      {/* Filters Row */}
      <div className="bg-white rounded-2xl border border-[#bbf7d0] p-4 sm:p-6 space-y-4">
        {/* Search + Sort */}
        <div className="flex flex-col sm:flex-row gap-4">
          <form className="flex-1 relative" action="/marketplace" method="GET">
            <input type="hidden" name="category" value={activeCategory !== 'All' ? activeCategory : undefined} />
            <input type="hidden" name="sort" value={activeSort} />
            <input type="hidden" name="condition" value={activeCondition !== 'All' ? activeCondition : undefined} />
            <input type="hidden" name="minPrice" value={minPrice ? minPrice / 100 : undefined} />
            <input type="hidden" name="maxPrice" value={maxPrice ? maxPrice / 100 : undefined} />
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-semibold text-[#4b7a5e]">
              Search
            </span>
            <input
              type="text"
              name="q"
              defaultValue={searchQuery}
              placeholder="Search listings, sellers..."
              className="w-full pl-20 pr-4 py-3 rounded-full border border-[#bbf7d0] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]"
            />
          </form>

          {/* Sort Dropdown */}
          <div className="relative">
<FilterSelect param="sort" resetPage={false}
              defaultValue={activeSort}
              label="Sort listings"
              className="appearance-none w-full sm:w-48 px-4 py-2.5 rounded-xl border border-[#bbf7d0] bg-white text-sm pr-10 focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]"
            >
              {SORT_OPTIONS.map(opt => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </FilterSelect>
            <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#4b7a5e] pointer-events-none" />
          </div>
        </div>

        {/* Advanced Filters */}
        <div className="grid grid-cols-1 gap-3 pt-2 border-t border-[#bbf7d0]/60 sm:flex sm:flex-wrap sm:items-center sm:gap-4">
          {/* Category Chips — scrollable on small screens */}
          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1 -mx-1 px-1 sm:mx-0 sm:px-0 sm:flex-1 sm:flex-wrap sm:overflow-visible">
            {CATEGORIES.map((cat) => (
              <Link
                key={cat}
                href={buildQuery({ category: cat === 'All' ? undefined : cat, page: undefined })}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-colors shrink-0 ${
                  activeCategory === cat
                    ? 'bg-[#15803d] text-white border-[#15803d]'
                    : 'bg-white text-[#4b7a5e] border-[#bbf7d0] hover:border-[#16a34a] hover:text-[#16a34a]'
                }`}
              >
                {cat}
              </Link>
            ))}
          </div>

          {/* Condition Filter */}
          <div className="relative w-full sm:w-auto">
            <FilterSelect
              param="condition"
              defaultValue={activeCondition}
              label="Filter by condition"
              className="appearance-none w-full sm:w-44 px-3 py-2 pr-9 rounded-xl border border-[#bbf7d0] bg-white text-sm text-[#4b7a5e] focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]"
            >
              <option value="All">All Conditions</option>
              {CONDITIONS.map(c => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </FilterSelect>
            <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#4b7a5e] pointer-events-none" />
          </div>

          {/* Price Range */}
          <div className="flex items-center gap-2">
            <PriceFilterInput
              param="minPrice"
              placeholder="Min ₱"
              defaultValue={minPrice ? minPrice / 100 : ''}
              className="w-24 px-3 py-2 rounded-xl border border-[#bbf7d0] bg-white text-sm text-[#4b7a5e] focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]"
              />
            <span className="text-[#4b7a5e]">–</span>
            <PriceFilterInput
              param="maxPrice"
              placeholder="Max ₱"
              defaultValue={maxPrice ? maxPrice / 100 : ''}
              className="w-24 px-3 py-2 rounded-xl border border-[#bbf7d0] bg-white text-sm text-[#4b7a5e] focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]"
              />
          </div>

          {/* Clear Filters */}
          {(activeCategory !== 'All' || activeCondition !== 'All' || minPrice || maxPrice || searchQuery) && (
            <Link
              href={buildQuery({ category: undefined, condition: undefined, minPrice: undefined, maxPrice: undefined, q: undefined, page: undefined })}
              className="px-3 py-2 rounded-xl text-xs font-semibold text-[#4b7a5e] hover:text-[#16a34a] hover:underline"
            >
              Clear all filters
            </Link>
          )}
        </div>
      </div>

      {/* Results Header */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-[#4b7a5e]">
          Showing {Math.min((page - 1) * limit + 1, total)}–{Math.min(page * limit, total)} of {total} listings
        </p>
        <div className="flex items-center gap-2">
          <span className="text-xs text-[#4b7a5e]">View:</span>
<FilterSelect param="limit"
            defaultValue={String(limit)}
            label="Listings per page"
            className="px-3 py-1.5 rounded-lg border border-[#bbf7d0] bg-white text-sm text-[#4b7a5e] focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]"
          >
            <option value="12">12 per page</option>
            <option value="20">20 per page</option>
            <option value="40">40 per page</option>
          </FilterSelect>
        </div>
      </div>

      {/* Listings Grid */}
      {listings.length === 0 ? (
        <div className="text-center py-20 space-y-3">
          <ShoppingBag className="w-12 h-12 text-[#bbf7d0] mx-auto" />
          <h2 className="font-display text-xl font-bold text-[#0c1f13]">No listings found</h2>
          <p className="text-sm text-[#4b7a5e]">
            {searchQuery || activeCategory !== 'All' || activeCondition !== 'All'
              ? 'Try adjusting your filters or search terms.'
              : 'Be the first to post a listing!'}
          </p>
          <Link
            href="/sell/new"
            className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#15803d] text-white text-sm font-semibold hover:bg-[#14532d] transition-colors"
          >
            Post a Listing <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {listings.map((listing) => (
              <Link
                key={listing.id}
                href={`/marketplace/${listing.id}`}
                className="group rounded-2xl bg-white border border-[#bbf7d0] overflow-hidden hover:shadow-lg hover:border-[#16a34a] transition-all flex flex-col"
              >
                <div className="relative aspect-square w-full overflow-hidden bg-gray-100">
                  <ListingThumbnail
                    media={listing.media}
                    title={listing.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-white/90 backdrop-blur-sm text-[11px] font-semibold text-[#15803d] shadow-sm">
                    {listing.category.name}
                  </span>
                  <HeartButton listingId={listing.id} active={listing._count.favorites > 0} />
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                  <div>
                    <h2 className="font-semibold text-sm text-[#0c1f13] line-clamp-2 leading-snug group-hover:text-[#16a34a] transition-colors">
                      {listing.title}
                    </h2>
                    <p className="font-mono-data text-base font-black text-[#15803d] mt-1">
                      {formatPHP(listing.priceCentavos)}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-[#bbf7d0]/60 flex items-center justify-between text-xs text-[#4b7a5e]">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-[#0c1f13]">{listing.seller.fullName}</span>
                      {listing.business && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[10px] font-bold">
                          {listing.business.name}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1 font-mono-data text-xs font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded">
                      <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                      {(listing.seller.trustScore ?? 0).toFixed(1)}
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <nav className="flex items-center justify-center gap-2 mt-8" aria-label="Pagination">
              <Link
                href={hasPrevPage ? buildQuery({ page: page - 1 }) : '#'}
                className={`px-4 py-2 rounded-xl border font-semibold text-sm transition-colors ${
                  hasPrevPage
                    ? 'border-[#bbf7d0] text-[#4b7a5e] hover:border-[#16a34a] hover:text-[#16a34a]'
                    : 'border-[#bbf7d0]/50 text-[#bbf7d0] cursor-not-allowed'
                }`}
                aria-label="Previous page"
                aria-disabled={!hasPrevPage}
              >
                <ChevronLeft className="w-4 h-4" />
              </Link>

              <div className="flex items-center gap-1">
                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                  let pageNum: number;
                  if (totalPages <= 5) {
                    pageNum = i + 1;
                  } else if (page <= 3) {
                    pageNum = i + 1;
                  } else if (page >= totalPages - 2) {
                    pageNum = totalPages - 4 + i;
                  } else {
                    pageNum = page - 2 + i;
                  }
                  return (
                    <Link
                      key={pageNum}
                      href={buildQuery({ page: pageNum })}
                      className={`w-10 h-10 rounded-xl font-semibold text-sm transition-colors flex items-center justify-center ${
                        page === pageNum
                          ? 'bg-[#15803d] text-white'
                          : 'border border-[#bbf7d0] text-[#4b7a5e] hover:border-[#16a34a] hover:text-[#16a34a]'
                      }`}
                    >
                      {pageNum}
                    </Link>
                  );
                })}
              </div>

              <Link
                href={hasNextPage ? buildQuery({ page: page + 1 }) : '#'}
                className={`px-4 py-2 rounded-xl border font-semibold text-sm transition-colors ${
                  hasNextPage
                    ? 'border-[#bbf7d0] text-[#4b7a5e] hover:border-[#16a34a] hover:text-[#16a34a]'
                    : 'border-[#bbf7d0]/50 text-[#bbf7d0] cursor-not-allowed'
                }`}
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
