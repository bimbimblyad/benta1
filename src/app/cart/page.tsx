'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { formatPHP } from '@/lib/utils';
import { ListingThumbnail } from '@/components/marketplace/ListingThumbnail';
import {
  ShoppingBag,
  Trash2,
  Plus,
  Minus,
  ArrowLeft,
  ChevronRight,
  Package2,
  Clock,
  ShieldCheck,
  MapPin,
  DollarSign,
  Loader2,
  Star,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface CartItem {
  id: string;
  qty: number;
  listing: {
    id: string;
    title: string;
    priceCentavos: number;
    condition: string;
    type: string;
    stock: number;
    slots: number;
    status: string;
    seller: { id: string; fullName: string; courseOrDept: string; trustScore: number };
    category: { name: string };
    media: { url: string; kind: string }[];
  };
}

export default function CartPage() {
  const router = useRouter();
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState<Set<string>>(new Set());
  const [subtotalCentavos, setSubtotalCentavos] = useState(0);

  useEffect(() => {
    fetchCart();
  }, []);

  const fetchCart = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/cart');
      if (res.ok) {
        const data = await res.json();
        setCartItems(data.cartItems || []);
        setSubtotalCentavos(data.subtotalCentavos || 0);
      }
    } catch (e) {
      console.error('Failed to fetch cart:', e);
    } finally {
      setLoading(false);
    }
  };

  const updateQty = async (listingId: string, newQty: number) => {
    setUpdating(prev => new Set(prev).add(listingId));
    try {
      const res = await fetch('/api/cart', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ listingId, qty: newQty }),
      });
      if (res.ok) {
        fetchCart();
      } else {
        const err = await res.json();
        alert(err.error || 'Failed to update quantity');
      }
    } catch (e) {
      console.error('Update qty error:', e);
    } finally {
      setUpdating(prev => { const next = new Set(prev); next.delete(listingId); return next; });
    }
  };

  const removeItem = async (listingId: string) => {
    if (!confirm('Remove this item from cart?')) return;
    try {
      const res = await fetch(`/api/cart?listingId=${listingId}`, { method: 'DELETE' });
      if (res.ok) {
        fetchCart();
      }
    } catch (e) {
      console.error('Remove item error:', e);
    }
  };

  const proceedToCheckout = () => {
    if (cartItems.length === 0) return;
    router.push('/checkout');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f5faf6] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-[#16a34a]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f5faf6] px-4 py-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-6 flex items-center gap-4">
          <Link href="/marketplace" className="p-2 text-[#4b7a5e] hover:text-[#16a34a] rounded-lg hover:bg-[#f0fdf4] transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="font-display text-2xl font-black text-[#0c1f13]">Shopping Cart</h1>
            <p className="text-sm text-[#4b7a5e]">{cartItems.length} item{cartItems.length !== 1 ? 's' : ''}</p>
          </div>
        </div>

        {cartItems.length === 0 ? (
          /* Empty Cart */
          <div className="text-center py-20 space-y-4">
            <ShoppingBag className="w-16 h-16 text-[#bbf7d0] mx-auto" />
            <h2 className="font-display text-xl font-bold text-[#0c1f13]">Your cart is empty</h2>
            <p className="text-sm text-[#4b7a5e] max-w-md mx-auto">
              Looks like you haven't added anything yet. Start shopping to fill your cart!
            </p>
            <Link
              href="/marketplace"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#16a34a] text-white font-semibold text-sm hover:bg-[#15803d] shadow-sm transition-colors"
            >
              <ShoppingBag className="w-4 h-4" />
              Continue Shopping
            </Link>
          </div>
        ) : (
          <>
            {/* Cart Items */}
            <div className="bg-white rounded-2xl border border-[#bbf7d0] overflow-hidden">
              {cartItems.map((item) => (
                <div key={item.id} className="border-b border-[#bbf7d0]/60 last:border-0 p-4 sm:p-6">
                  <div className="flex flex-col sm:flex-row gap-4 sm:items-start">
                    {/* Image */}
                    <Link href={`/marketplace/${item.listing.id}`} className="flex-shrink-0">
                      <div className="relative w-24 h-24 rounded-xl overflow-hidden bg-gray-100">
                        <ListingThumbnail
                          media={item.listing.media}
                          title={item.listing.title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    </Link>

                    {/* Details */}
                    <div className="flex-1 min-w-0 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <Link href={`/marketplace/${item.listing.id}`} className="font-semibold text-base text-[#0c1f13] hover:text-[#16a34a] transition-colors line-clamp-1 block">
                          {item.listing.title}
                        </Link>
                        <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs text-[#4b7a5e]">
                          <span className="px-2 py-0.5 rounded-full bg-[#dcfce7] text-[#15803d] font-semibold">
                            {item.listing.category.name}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-[#f0fdf4] text-[#15803d] font-semibold">
                            {item.listing.condition.replace('_', ' ')}
                          </span>
                          <span className="flex items-center gap-1 font-mono-data font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded">
                            <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                            {(item.listing.seller.trustScore ?? 0).toFixed(1)}
                          </span>
                        </div>
                        <p className="text-sm text-[#4b7a5e] mt-1">
                          Sold by {item.listing.seller.fullName} · {item.listing.seller.courseOrDept}
                        </p>
                      </div>

                      {/* Price & Quantity */}
                      <div className="flex flex-col items-end gap-3 sm:flex-row sm:items-center sm:justify-end">
                        <div className="text-right">
                          <p className="font-mono-data text-lg font-black text-[#15803d]">
                            {formatPHP(item.listing.priceCentavos * item.qty)}
                          </p>
                          <p className="text-[11px] text-[#4b7a5e]">{formatPHP(item.listing.priceCentavos)} each</p>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => updateQty(item.listing.id, item.qty - 1)}
                            disabled={updating.has(item.listing.id) || item.qty <= 1}
                            className="p-2 rounded-lg border border-[#bbf7d0] text-[#4b7a5e] hover:border-[#16a34a] hover:text-[#16a34a] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            <Minus className="w-4 h-4" />
                          </button>
                          <span className="w-10 text-center font-semibold text-[#0c1f13]">{item.qty}</span>
                          <button
                            onClick={() => {
                              const maxQty = item.listing.type === 'PRODUCT' ? item.listing.stock : (item.listing.slots > 0 ? item.listing.slots : 999);
                              if (item.qty < maxQty) updateQty(item.listing.id, item.qty + 1);
                            }}
                            disabled={updating.has(item.listing.id)}
                            className="p-2 rounded-lg border border-[#bbf7d0] text-[#4b7a5e] hover:border-[#16a34a] hover:text-[#16a34a] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>

                        <button
                          onClick={() => removeItem(item.listing.id)}
                          className="p-2 rounded-lg text-rose-500 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                          aria-label="Remove item"
                        >
                          <Trash2 className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Order Summary */}
            <div className="mt-6 bg-white rounded-2xl border border-[#bbf7d0] p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-[#0c1f13]">Order Summary</h2>

              <div className="space-y-2 text-sm">
                <div className="flex justify-between text-[#4b7a5e]">
                  <span>Subtotal ({cartItems.length} item{cartItems.length !== 1 ? 's' : ''})</span>
                  <span className="font-semibold text-[#0c1f13]">{formatPHP(subtotalCentavos)}</span>
                </div>
                <div className="flex justify-between text-[#4b7a5e]">
                  <span>Platform Fee</span>
                  <span className="font-semibold text-[#0c1f13]">{formatPHP(0)}</span>
                </div>
                <div className="flex justify-between text-[#4b7a5e]">
                  <span>Estimated PayMongo Fee</span>
                  <span className="font-semibold text-[#0c1f13]">Varies by method</span>
                </div>
                <div className="border-t border-[#bbf7d0] pt-2 flex justify-between">
                  <span className="font-display font-bold text-[#0c1f13]">Total (estimated)</span>
                  <span className="font-display font-black text-xl text-[#15803d]">{formatPHP(subtotalCentavos)}</span>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#f0fdf4] border border-[#bbf7d0] space-y-2 text-xs text-[#15803d]">
                <div className="flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>Your payment is held securely until you confirm receipt at the meetup.</span>
                </div>
                <div className="flex items-start gap-2">
                  <MapPin className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>Meet at a verified Safe Spot. 6-digit handover code required.</span>
                </div>
                <div className="flex items-start gap-2">
                  <DollarSign className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>PayMongo supports GCash, Maya, GrabPay, Cards, QR Ph, Online Banking.</span>
                </div>
              </div>

              <button
                onClick={proceedToCheckout}
                className="w-full py-3.5 px-4 rounded-xl bg-[#16a34a] text-white font-semibold text-base hover:bg-[#15803d] shadow-sm transition-colors flex items-center justify-center gap-2"
              >
                <ChevronRight className="w-5 h-5" />
                Proceed to Checkout
              </button>

              <Link
                href="/marketplace"
                className="w-full py-3 px-4 rounded-xl border border-[#bbf7d0] text-center text-sm font-semibold text-[#4b7a5e] hover:border-[#16a34a] hover:text-[#16a34a] transition-colors block"
              >
                Continue Shopping
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}