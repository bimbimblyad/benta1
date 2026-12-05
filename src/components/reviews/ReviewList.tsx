'use client';

import React, { useEffect, useState } from 'react';
import { formatPHP } from '@/lib/utils';
import { Star, MessageSquare, Loader2, AlertCircle } from 'lucide-react';
import { ReviewCard } from './ReviewCard';
import { ReviewForm } from './ReviewForm';
import { TrustScoreBadge } from './TrustScoreBadge';
import { cn } from '@/lib/utils';

interface ReviewListProps {
  orderId: string;
  revieweeId: string;
  currentUserId: string;
  isBuyer: boolean;
  initialReviews?: any[];
  onReviewSubmitted?: () => void;
}

export function ReviewList({
  orderId,
  revieweeId,
  currentUserId,
  isBuyer,
  initialReviews = [],
  onReviewSubmitted,
}: ReviewListProps) {
  const [reviews, setReviews] = useState<any[]>(initialReviews || []);
  const [loading, setLoading] = useState(false);
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchReviews();
  }, [revieweeId]);

  const fetchReviews = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/reviews?revieweeId=${revieweeId}&limit=20`);
      if (res.ok) {
        const data = await res.json();
        if (data.reviews) {
          setReviews(data.reviews);
        }
      }
    } catch (e) {
      console.error('Failed to fetch reviews:', e);
    } finally {
      setLoading(false);
    }
  };

  const handleReviewSubmitted = async (review: any) => {
    setReviews(prev => [review, ...prev]);
    if (onReviewSubmitted) onReviewSubmitted();
  };

  if (loading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map(i => (
          <div key={i} className="bg-white rounded-2xl border border-[#bbf7d0] p-6 animate-pulse">
            <div className="flex gap-4">
              <div className="w-20 h-20 rounded-xl bg-gray-100" />
              <div className="flex-1 space-y-3">
                <div className="h-4 bg-gray-100 rounded w-3/4" />
                <div className="h-4 bg-gray-100 rounded w-1/2" />
                <div className="h-4 bg-gray-100 rounded w-1/4" />
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (reviews.length === 0 && !initialReviews.length) {
    return (
      <div className="text-center py-20 space-y-4">
        <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="w-12 h-12 text-[#bbf7d0] mx-auto mb-3">
          <path d="M21 15l-5-5L5 17"/>
          <path d="M21 9V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10"/>
        </svg>
        <p className="font-semibold text-[#0c1f13]">No reviews yet</p>
        <p className="text-sm text-[#4b7a5e] mt-1">Be the first to leave a review!</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Trust Score Summary */}
      <div className="bg-white rounded-2xl border border-[#bbf7d0] p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-lg font-bold text-[#0c1f13]">Seller Trust Score</h2>
          <div className="flex items-center gap-2">
            <span className="px-2 py-1 rounded-full bg-[#dcfce7] text-[#15803d] text-xs font-bold uppercase tracking-wider font-mono-data">
              Trust Score
            </span>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl bg-[#dcfce7] border border-[#bbf7d0] text-center">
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
        </div>
      </div>

      {/* Write Review Form (for buyers) */}
      {isBuyer && (
        <div className="bg-white rounded-2xl border border-[#bbf7d0] overflow-hidden">
          <div className="px-6 py-4 border-b border-[#bbf7d0] bg-[#f5faf6]">
            <h3 className="font-display text-lg font-bold text-[#0c1f13] flex items-center gap-2">
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5 text-[#16a34a]"><path d="M12 19l7-7 7 7"/><path d="M19 13h-7"/><path d="M5 5l14 14"/><path d="M21 9V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10"/></svg>
              Write a Review
            </h3>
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
                      className="px-4 py-2.5 rounded-lg bg-[#f0fdf4] border-2 border-[#bbf7d0] text-[#bbf7d0] font-bold text-lg hover:border-[#16a34a] hover:bg-[#f0fdf4] hover:text-[#16a34a] transition-colors"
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
                  className="w-full px-4 py-2.5 rounded-xl border border-[#bbf7d0] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]"
                  minLength={10}
                  maxLength={2000}
                ></textarea>
                <p className="text-xs text-[#4b7a5e] mt-1">Min 10 characters</p>
              </div>
              <button className="w-full py-3 px-4 rounded-xl bg-[#16a34a] text-white font-semibold text-sm hover:bg-[#15803d] transition-colors">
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

        {reviews.length === 0 ? (
          <div className="text-center py-12 text-[#4b7a5e]">
            <MessageSquare className="w-12 h-12 text-[#bbf7d0] mx-auto mb-3" />
            <p className="font-semibold text-[#0c1f13]">No reviews yet</p>
            <p className="text-sm text-[#4b7a5e] mt-1">Be the first to review!</p>
          </div>
        ) : (
          <div className="space-y-4">
            {reviews.map(review => (
              <ReviewCard
                key={review.id}
                review={review}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}