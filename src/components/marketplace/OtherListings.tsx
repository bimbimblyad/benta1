'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { formatPHP } from '@/lib/utils';
import { Star, ShoppingBag } from 'lucide-react';
import { ListingThumbnail } from '@/components/marketplace/ListingThumbnail';

interface Listing {
  id: string;
  title: string;
  priceCentavos: number;
  condition: string;
  status: string;
  media: { url: string; kind: string }[];
  seller: { trustScore: number };
  category: { name: string };
}

export function OtherListings({ sellerId, excludeId }: { sellerId: string; excludeId: string }) {
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchListings = async () => {
      try {
        const res = await fetch(`/api/listings?sellerId=${sellerId}&excludeId=${excludeId}&limit=4&status=ACTIVE`);
        const data = await res.json();
        if (data.listings) {
          setListings(data.listings);
        }
      } catch (e) {
        console.error('Failed to fetch other listings:', e);
      } finally {
        setLoading(false);
      }
    };

    fetchListings();
  }, [sellerId, excludeId]);

  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {[1, 2, 3, 4].map(i => (
          <div key={i} className="rounded-2xl bg-white border border-[#bbf7d0] overflow-hidden animate-pulse">
            <div className="aspect-square bg-gray-100" />
            <div className="p-4 space-y-2">
              <div className="h-4 bg-gray-100 rounded w-3/4" />
              <div className="h-6 bg-gray-100 rounded w-1/2" />
              <div className="h-4 bg-gray-100 rounded w-1/4" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (listings.length === 0) {
    return (
      <div className="text-center py-12 text-[#4b7a5e]">
        No other active listings from this seller.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
      {listings.map(listing => (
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
            <span className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded bg-[#052e16]/80 text-white font-mono-data text-[10px] font-semibold">
              {listing.condition.replace('_', ' ')}
            </span>
          </div>

          <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
            <div>
              <h3 className="font-semibold text-sm text-[#0c1f13] line-clamp-2 leading-snug group-hover:text-[#16a34a] transition-colors">
                {listing.title}
              </h3>
              <p className="font-mono-data text-base font-black text-[#15803d] mt-1">
                {formatPHP(listing.priceCentavos)}
              </p>
            </div>

            <div className="pt-2 border-t border-[#bbf7d0]/60 flex items-center justify-between text-xs text-[#4b7a5e]">
              <span className="font-medium text-[#0c1f13]">Seller</span>
              <div className="flex items-center gap-1 font-mono-data text-xs font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded">
                <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                {listing.seller.trustScore.toFixed(1)}
              </div>
            </div>
          </div>
        </Link>
      ))}
    </div>
  );
}