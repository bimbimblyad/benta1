'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { formatPHP } from '@/lib/utils';
import { ShoppingBag, Heart, Star, MapPin, Trash2, Loader2, X, ChevronLeft } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ListingThumbnail } from '@/components/marketplace/ListingThumbnail';

interface FavoriteListing {
  id: string;
  createdAt: string;
  listing: {
    id: string;
    title: string;
    priceCentavos: number;
    condition: string;
    type: string;
    status: string;
    stock: number;
    seller: { id: string; fullName: string; courseOrDept: string; trustScore: number; avatarUrl: string | null };
    category: { name: string };
    media: { url: string; kind: string }[];
  };
}

export default function FavoritesPage() {
  const [favorites, setFavorites] = useState<FavoriteListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [removing, setRemoving] = useState<Set<string>>(new Set());

  useEffect(() => {
    fetchFavorites();
  }, []);

  const fetchFavorites = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/favorites');
      if (res.ok) {
        const data = await res.json();
        setFavorites(data.favorites || []);
      }
    } catch (e) {
      console.error('Failed to fetch favorites:', e);
    } finally {
      setLoading(false);
    }
  };

  const removeFavorite = async (listingId: string) => {
    setRemoving(prev => new Set(prev).add(listingId));
    try {
      const res = await fetch(`/api/favorites?listingId=${listingId}`, { method: 'DELETE' });
      if (res.ok) {
        setFavorites(prev => prev.filter(f => f.listing.id !== listingId));
      }
    } catch (e) {
      console.error('Remove favorite error:', e);
    } finally {
      setRemoving(prev => { const next = new Set(prev); next.delete(listingId); return next; });
    }
  };

  return (
    <div className="min-h-screen bg-[#f5faf6] px-4 py-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-6 flex items-center gap-4">
          <Link href="/" className="p-2 text-[#4b7a5e] hover:text-[#15803d] rounded-lg hover:bg-[#f0fdf4] transition-colors" aria-label="Back to home">
            <ChevronLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="font-display text-2xl font-black text-[#0c1f13]">Wishlist</h1>
            <p className="text-sm text-[#4b7a5e]">
              {favorites.length} {favorites.length === 1 ? 'item' : 'items'} in your wishlist
            </p>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="bg-white rounded-2xl border border-[#bbf7d0] overflow-hidden animate-pulse">
                <div className="aspect-square bg-gray-100" />
                <div className="p-4 space-y-2">
                  <div className="h-4 bg-gray-100 rounded w-3/4" />
                  <div className="h-6 bg-gray-100 rounded w-1/2" />
                  <div className="h-4 bg-gray-100 rounded w-1/4" />
                </div>
              </div>
            ))}
          </div>
        ) : favorites.length === 0 ? (
          <div className="text-center py-20 space-y-4">
            <Heart className="w-16 h-16 text-[#bbf7d0] mx-auto" />
            <h2 className="font-display text-xl font-bold text-[#0c1f13]">Your wishlist is empty</h2>
            <p className="text-sm text-[#4b7a5e] max-w-md mx-auto">
              Add listings you like to your wishlist by clicking the heart icon. They&apos;ll appear here for easy access later.
            </p>
            <Link
              href="/marketplace"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#15803d] text-white font-semibold text-sm hover:bg-[#14532d] shadow-sm transition-colors"
            >
              <ShoppingBag className="w-4 h-4" />
              Browse Marketplace
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {favorites.map((fav) => (
              <div key={fav.listing.id} className="group bg-white rounded-2xl border border-[#bbf7d0] overflow-hidden hover:shadow-lg hover:border-[#16a34a] transition-all flex flex-col">
                <div className="relative aspect-square w-full overflow-hidden bg-gray-100">
                  <ListingThumbnail
                    media={fav.listing.media}
                    title={fav.listing.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-white/90 backdrop-blur-sm text-[11px] font-semibold text-[#15803d] shadow-sm">
                    {fav.listing.category.name}
                  </span>
                  <button
                    onClick={e => { e.preventDefault(); e.stopPropagation(); removeFavorite(fav.listing.id); }}
                    disabled={removing.has(fav.listing.id)}
                    className="absolute top-2.5 right-2.5 p-1.5 rounded-full bg-white/90 backdrop-blur-sm shadow-sm text-rose-500 hover:bg-rose-50 hover:text-rose-600 transition-colors disabled:opacity-50"
                    aria-label="Remove from wishlist"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                  <Link href={`/marketplace/${fav.listing.id}`} className="block">
                    <h3 className="font-semibold text-sm text-[#0c1f13] line-clamp-2 leading-snug group-hover:text-[#16a34a] transition-colors">
                      {fav.listing.title}
                    </h3>
                  </Link>
                  <p className="font-mono-data text-base font-black text-[#15803d]">
                    {formatPHP(fav.listing.priceCentavos)}
                  </p>

                  <div className="pt-2 border-t border-[#bbf7d0]/60 flex items-center justify-between text-xs text-[#4b7a5e]">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-[#0c1f13]">{fav.listing.seller.fullName}</span>
                      <span className="px-2 py-0.5 rounded-full bg-[#f0fdf4] text-[#15803d] text-[10px] font-semibold">
                        {fav.listing.condition.replace('_', ' ')}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 font-mono-data text-xs font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded">
                      <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                      {(fav.listing.seller.trustScore ?? 0).toFixed(1)}
                    </div>
                  </div>

                  <div className="flex gap-2 pt-2">
                    <Link
                      href={`/marketplace/${fav.listing.id}`}
                      className="flex-1 px-3 py-2 rounded-xl bg-[#15803d] text-white font-semibold text-sm hover:bg-[#14532d] shadow-sm transition-colors text-center"
                    >
                      View Listing
                    </Link>
                    {fav.listing.status === 'ACTIVE' && fav.listing.type === 'PRODUCT' && fav.listing.stock > 0 && (
                      <Link
                        href="/cart"
                        className="flex-1 px-3 py-2 rounded-xl border border-[#bbf7d0] text-center text-sm font-semibold text-[#4b7a5e] hover:border-[#16a34a] hover:text-[#16a34a] transition-colors"
                        onClick={e => { e.preventDefault(); /* Add to cart logic */ }}
                      >
                        Add to Cart
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}