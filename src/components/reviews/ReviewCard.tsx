'use client';

import React from 'react';
import Link from 'next/link';
import { Star, User, Clock, Flag, CheckCircle2, MessageSquare, ShieldCheck } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatPHP } from '@/lib/utils';

interface ReviewCardProps {
  review: {
    id: string;
    rating: number;
    text: string;
    mediaUrls?: string[];
    sellerReply?: string | null;
    createdAt: string;
    reviewer: {
      id: string;
      fullName: string;
      avatarUrl?: string | null;
      trustScore: number;
      courseOrDept: string;
    };
    reviewee: {
      id: string;
      fullName: string;
    };
    order: {
      id: string;
      orderNumber: string;
    };
  };
  isOwner?: boolean;
  onReply?: (reviewId: string, text: string) => Promise<void>;
  showReplyForm?: boolean;
  onToggleReplyForm?: () => void;
}

const STAR_FULL = '★';
const STAR_EMPTY = '☆';

export function ReviewCard({
  review,
  isOwner = false,
  onReply,
  showReplyForm,
  onToggleReplyForm,
}: ReviewCardProps) {
  const formatDate = (dateStr: string) => {
    return new Date(review.createdAt).toLocaleDateString('en-PH', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const renderStars = (rating: number, size = 16) => {
    return (
      <div className="flex items-center gap-0.5" style={{ fontSize: size }}>
        {[1, 2, 3, 4, 5].map((i) => (
          <span key={i} className={cn('text-amber-500', i <= review.rating ? 'fill-current' : 'text-[#bbf7d0]')}>
            {STAR_FULL}
          </span>
        ))}
      </div>
    );
  };

  return (
    <article className="bg-white rounded-2xl border border-[#bbf7d0] p-4 sm:p-6 space-y-4 animate-in fade-in-0">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <Link href={`/profile/${review.reviewer.id}`} className="flex items-center gap-3 flex-shrink-0">
          <div className="relative">
            <div className="w-10 h-10 rounded-full bg-[#16a34a] text-white font-bold text-sm flex items-center justify-center font-mono-data">
              {review.reviewer.fullName.split(' ').map(n => n[0]).join('').slice(0, 2)}
            </div>
          </div>
          <div>
            <Link href={`/profile/${review.reviewer.id}`} className="font-semibold text-sm text-[#0c1f13] hover:text-[#16a34a] transition-colors line-clamp-1 block">
              {review.reviewer.fullName}
            </Link>
            <p className="text-sm text-[#4b7a5e]">{review.reviewer.courseOrDept}</p>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="flex items-center gap-1 font-mono-data text-xs font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded">
                <span className="w-3 h-3 fill-amber-500 text-amber-500">★</span>
                {review.reviewer.trustScore.toFixed(1)}
              </span>
              <span className="text-xs text-[#4b7a5e]">{review.reviewer.courseOrDept}</span>
            </div>
          </div>
        </Link>

        <div className="flex items-center gap-2 ml-auto flex-shrink-0">
          <span className={cn('text-[10px] text-[#4b7a5e]', review.sellerReply && 'text-green-600')}>
            {new Date(review.createdAt).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })}
          </span>
          {review.sellerReply && (
            <span className="px-2 py-0.5 rounded-full bg-green-50 text-green-700 text-[10px] font-bold uppercase tracking-wider flex items-center gap-1">
              <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
              Replied
            </span>
          )}
        </div>
      </div>

      {/* Rating */}
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-0.5" style={{ fontSize: 20 }}>
          {[1, 2, 3, 4, 5].map((i) => (
            <span
              key={i}
              className={cn(
                'text-amber-500',
                i <= review.rating ? 'fill-current' : 'text-[#bbf7d0]'
              )}
            >
              ★
            </span>
          ))}
        </div>
        <span className="font-mono-data text-sm font-semibold text-[#15803d] ml-1">
          {review.rating.toFixed(1)}
        </span>
      </div>

      {/* Review Text */}
      <p className="text-sm text-[#0c1f13] whitespace-pre-wrap leading-relaxed">
        {review.text}
      </p>

      {/* Seller Reply */}
      {review.sellerReply && (
        <div className="pt-4 border-t border-[#bbf7d0]/60 bg-green-50 rounded-xl p-4 space-y-2">
          <div className="flex items-center gap-2">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4 text-green-600 shrink-0"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
            <span className="font-semibold text-sm text-green-700">Seller Reply</span>
          </div>
          <p className="text-sm text-green-800 whitespace-pre-wrap">
            {review.sellerReply}
          </p>
        </div>
      )}

      {/* Reply Form (for sellers) */}
      {!review.sellerReply && (
        <div className="pt-4 border-t border-[#bbf7d0]/60">
          <button
            onClick={() => {}}
            className="w-full px-4 py-2.5 rounded-xl bg-[#16a34a] text-white font-semibold text-sm hover:bg-[#15803d] shadow-sm transition-colors flex items-center justify-center gap-2"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4"><path d="M21 15l-5-5L5 17"/><path d="M21 9V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10"/></svg>
            <span>Reply to Review</span>
          </button>
        </div>
      )}
    </article>
  );
}