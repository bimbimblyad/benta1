import prisma from '@/lib/prisma';
import Link from 'next/link';
import { Store, Search, Users, Star, ArrowRight } from 'lucide-react';

export default async function BusinessesPage() {
  const businesses = await prisma.business.findMany({
    include: {
      owner: { select: { id: true, fullName: true, courseOrDept: true, trustScore: true } },
      _count: { select: { listings: true, supporters: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 20,
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <span className="font-mono-data text-xs uppercase tracking-wider text-[#15803d] font-bold">
            Student Business Hub
          </span>
          <h1 className="font-display text-3xl font-black text-[#0c1f13]">Campus Businesses</h1>
          <p className="text-sm text-[#4b7a5e] mt-1">Support student entrepreneurs — browse their products, services, and events.</p>
        </div>
        <Link
          href="/businesses/new"
          className="px-5 py-2.5 rounded-xl bg-[#16a34a] text-white font-semibold text-sm hover:bg-[#15803d] shadow-sm transition-colors flex items-center gap-2"
        >
          <Store className="w-4 h-4" />
          Create Business Profile
        </Link>
      </div>

      {businesses.length === 0 ? (
        <div className="text-center py-20 space-y-3">
          <Store className="w-16 h-16 text-[#bbf7d0] mx-auto" />
          <h3 className="font-display text-xl font-bold text-[#0c1f13]">No student businesses yet</h3>
          <p className="text-sm text-[#4b7a5e]">Be the first to create a business profile for your student venture!</p>
          <Link
            href="/businesses/new"
            className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#16a34a] text-white text-sm font-semibold hover:bg-[#15803d] transition-colors"
          >
            Create Business Profile <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {businesses.map((business) => (
            <Link key={business.id} href={`/businesses/${business.slug}`} className="block">
              <div className="p-5 rounded-2xl bg-white border border-[#bbf7d0] hover:border-[#16a34a] hover:shadow-md transition-all space-y-4">
                <div className="flex items-start gap-4">
                  <div className="w-14 h-14 rounded-xl bg-[#16a34a] text-white font-bold text-lg flex items-center justify-center font-mono-data flex-shrink-0">
                    {business.logo ? (
                      <img src={business.logo} alt="" className="w-full h-full object-cover rounded-xl" />
                    ) : (
                      business.name.split(' ').map(n => n[0]).join('').slice(0, 2)
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-base text-[#0c1f13] truncate">{business.name}</h3>
                    <p className="text-sm text-[#4b7a5e] truncate">{business.description || 'No description yet'}</p>
                  </div>
                </div>

                <div className="flex items-center gap-4 pt-2 border-t border-[#bbf7d0]/60 text-xs text-[#4b7a5e]">
                  <span className="flex items-center gap-1">
                    <Store className="w-3.5 h-3.5" />
                    {business._count.listings} listings
                  </span>
                  <span className="flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" />
                    {business._count.supporters} supporters
                  </span>
                  <span className="ml-auto flex items-center gap-1 font-mono-data text-xs font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded">
                    <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                    {(business.trustScore ?? 0).toFixed(1)}
                  </span>
                </div>

                <div className="flex items-center justify-between pt-2">
                  <Link
                    href={`/profile/${business.owner.id}`}
                    className="text-xs font-medium text-[#16a34a] hover:underline flex items-center gap-1"
                  >
                    <Users className="w-3.5 h-3.5" />
                    Owner: {business.owner.fullName}
                  </Link>
                  <span className="px-2 py-1 rounded-lg bg-[#f0fdf4] text-[#16a34a] text-xs font-semibold">
                    View Business
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

// Render on request: this page reads live data from the database.
export const dynamic = 'force-dynamic';
