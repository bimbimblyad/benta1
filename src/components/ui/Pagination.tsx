import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';

type PaginationProps = {
  page: number;
  totalPages: number;
  searchParams?: Record<string, string | string[] | undefined>;
};

function buildHref(page: number, searchParams: PaginationProps['searchParams']) {
  const query = new URLSearchParams();
  Object.entries(searchParams ?? {}).forEach(([key, value]) => {
    if (key === 'page' || value === undefined || value === '') return;
    query.set(key, Array.isArray(value) ? value[0] : value);
  });
  query.set('page', String(page));
  return `?${query.toString()}`;
}

export default function Pagination({ page, totalPages, searchParams }: PaginationProps) {
  if (totalPages <= 1) return null;

  const visiblePages = Array.from({ length: Math.min(5, totalPages) }, (_, index) => {
    if (totalPages <= 5) return index + 1;
    if (page <= 3) return index + 1;
    if (page >= totalPages - 2) return totalPages - 4 + index;
    return page - 2 + index;
  });

  const edgeClass = 'px-4 py-2 rounded-xl border flex items-center';
  const disabledClass = 'border-[#bbf7d0]/50 text-[#bbf7d0] cursor-not-allowed';
  const enabledClass =
    'border-[#bbf7d0] text-[#4b7a5e] hover:border-[#16a34a] hover:text-[#16a34a] transition-colors';

  return (
    <nav className="flex items-center justify-center gap-2 mt-8" aria-label="Pagination">
      {page === 1 ? (
        <span className={`${edgeClass} ${disabledClass}`} aria-disabled="true">
          <ChevronLeft className="w-4 h-4" />
        </span>
      ) : (
        <Link href={buildHref(page - 1, searchParams)} className={`${edgeClass} ${enabledClass}`}>
          <ChevronLeft className="w-4 h-4" />
        </Link>
      )}

      <div className="flex items-center gap-1">
        {visiblePages.map((pageNumber) => (
          <Link
            key={pageNumber}
            href={buildHref(pageNumber, searchParams)}
            className={`w-10 h-10 rounded-xl font-semibold text-sm transition-colors flex items-center justify-center ${
              page === pageNumber
                ? 'bg-[#16a34a] text-white'
                : 'border border-[#bbf7d0] text-[#4b7a5e] hover:border-[#16a34a] hover:text-[#16a34a]'
            }`}
          >
            {pageNumber}
          </Link>
        ))}
      </div>

      {page === totalPages ? (
        <span className={`${edgeClass} ${disabledClass}`} aria-disabled="true">
          <ChevronRight className="w-4 h-4" />
        </span>
      ) : (
        <Link href={buildHref(page + 1, searchParams)} className={`${edgeClass} ${enabledClass}`}>
          <ChevronRight className="w-4 h-4" />
        </Link>
      )}
    </nav>
  );
}
