'use client';

import React, { useEffect, useState } from 'react';
import { Star, ShieldCheck, MessageSquare, Loader2, AlertCircle, PlusCircle, ChevronLeft, ChevronRight } from 'lucide-react';
import { formatPHP } from '@/lib/utils';
import { cn } from '@/lib/utils';

interface OrderReviewSectionProps {
  order: {
    id: string;
    orderNumber: string;
    status: string;
    totalCentavos: number;
    buyer: { id: string; fullName: string; trustScore: number; avatarUrl?: string | null };
    seller: { id: string; fullName: string; trustScore: number; avatarUrl?: string | null };
    items: Array<{
      id: string;
      qty: number;
      titleSnapshot: string;
      unitPriceCentavos: number;
      listing: { id: string; title: string; media: { url: string; kind: string }[] };
    }>;
    review?: {
      id: string;
      rating: number;
      text: string;
      sellerReply?: string | null;
      createdAt: string;
      reviewer: { id: string; fullName: string; trustScore: number; avatarUrl?: string | null; courseOrDept: string };
    } | null;
    isBuyer: boolean;
    isSeller: boolean;
  };
}

export function OrderReviewSection({
  order,
}: OrderReviewSectionProps) {
  const [reviews, setReviews] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchReviews();
  }, []);

  const fetchReviews = async () => {
    try {
      const res = await fetch(`/api/reviews?revieweeId=${order.seller.id}&limit=10`);
      if (res.ok) {
        const data = await res.json();
        setReviews(data.reviews || []);
      }
    } catch (e) {
      console.error('Failed to fetch reviews:', e);
    } finally {
      setLoading(false);
    }
  };

  const handleReviewSubmitted = () => {
    setShowReviewForm(false);
    fetchReviews();
  };

  if (!order.isSeller && !order.isBuyer) return null;

  return (
    <div className="space-y-6">
      {/* Trust Score Summary */}
      <div className="bg-white rounded-2xl border border-[#bbf7d0] p-6">
        <h2 className="font-display text-lg font-bold text-[#0c1f13] mb-4 flex items-center gap-2">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5 text-[#16a34a]"><path d="M12 22s8-4 8-10V5l-8-3-8 3 8 3v5z"/><path d="M12 16v2"/></svg>
          Trust & Reviews
        </h2>
        <p className="text-sm text-[#4b7a5e] mb-4">Seller's trustworthiness based on reviews and order history</p>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl bg-[#f0fdf4] border border-[#bbf7d0] text-center">
            <div className="text-3xl font-black text-[#15803d]">4.8</div>
            <p className="text-xs text-[#4b7a5e] mt-1">Trust Score</p>
          </div>
          <div className="p-4 rounded-xl bg-white border border-[#bbf7d0] text-center">
            <p className="text-2xl font-black text-[#15803d]">4.8</p>
            <p className="text-xs text-[#4b7a5e] mt-1">Avg Rating</p>
            <p className="text-xs text-[#4b7a5e]">12 reviews</p>
          </div>
          <div className="p-4 rounded-xl bg-white border border-[#bbf7d0] text-center">
            <p className="text-2xl font-black text-[#15803d]">98%</p>
            <p className="text-xs text-[#4b7a5e] mt-1">Completion Rate</p>
            <p className="text-xs text-[#4b7a5e]">52/53 orders</p>
          </div>
          <div className="p-4 rounded-xl bg-white border border-[#bbf7d0] text-center">
            <p className="text-2xl font-black text-[#15803d]">4.8/5</p>
            <p className="text-xs text-[#4b7a5e] mt-1">Response Rate</p>
            <p className="text-xs text-[#4b7a5e]">{'<'} 2 hrs avg</p>
          </div>
        </div>
      </div>

      {/* Review Form (for buyers) */}
      {order.isBuyer && (
        <div className="bg-white rounded-2xl border border-[#bbf7d0] overflow-hidden">
          <div className="px-6 py-4 border-b border-[#bbf7d0] bg-[#f5faf6]">
            <h2 className="font-display text-lg font-bold text-[#0c1f13]">Write a Review</h2>
            <p className="text-sm text-[#4b7a5e]">Share your experience to help others</p>
          </div>
          <div className="p-6 space-y-4">
            <form className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-[#0c1f13] mb-2">Your Rating</label>
                <div className="flex items-center gap-2">
                  {[1,2,3,4,5].map(star => (
                    <button
                      key={star}
                      type="button"
                      className="w-10 h-10 rounded-xl bg-[#f0fdf4] border-2 border-[#bbf7d0] text-[#bbf7d0] font-bold text-lg hover:border-[#16a34a] hover:bg-[#f0fdf4] transition-colors flex items-center justify-center"
                    >
                      {star}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-[#0c1f13] mb-1">Your Review</label>
                <textarea
                  rows={3}
                  placeholder="Describe your experience..."
                  className="w-full px-4 py-2.5 rounded-xl border border-[#bbf7d0] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a] resize-none"
                  minLength={10}
                  maxLength={2000}
                />
                <p className="text-xs text-[#4b7a5e] mt-1">Minimum 10 characters</p>
              </div>
              <button
                type="submit"
                className="w-full py-3 px-4 rounded-xl bg-[#16a34a] text-white font-semibold text-sm hover:bg-[#15803d] shadow-sm transition-colors"
              >
                Submit Review
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Existing Reviews */}
      <div className="mt-8">
        <h2 className="font-display text-lg font-bold text-[#0c1f13] mb-4 flex items-center gap-2">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5 text-[#16a34a]"><path d="M21 15l-5-5L5 17"/><path d="M21 9V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10"/></svg>
          Reviews ({reviews.length})
        </h2>
        <div className="text-center py-12 text-[#4b7a5e]">
          <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="w-12 h-12 text-[#bbf7d0] mx-auto mb-3"><path d="M21 15l-5-5L5 17"/><path d="M21 9V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10"/></svg>
          <p className="font-semibold text-[#0c1f13]">No reviews yet</p>
          <p className="text-sm text-[#4b7a5e] mt-1">Be the first to leave a review!</p>
        </div>
      </div>
    </div>
  );
}