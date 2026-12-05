'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { formatPHP } from '@/lib/utils';
import {
  Star,
  Loader2,
  ShieldCheck,
  Image as ImageIcon,
  X,
  ArrowLeft,
  ChevronRight,
  Clock,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { ListingThumbnail } from '@/components/marketplace/ListingThumbnail';

const reviewSchema = z.object({
  rating: z.number().min(1, 'Please select a rating').max(5),
  text: z.string().min(10, 'Review must be at least 10 characters').max(2000),
  media: z.array(z.instanceof(File)).max(3, 'Maximum 3 photos').optional(),
});

type ReviewForm = z.infer<typeof reviewSchema>;

interface Order {
  id: string;
  orderNumber: string;
  status: string;
  totalCentavos: number;
  buyer: { id: string; fullName: string };
  seller: { id: string; fullName: string; courseOrDept: string; trustScore: number; avatarUrl: string | null };
  items: Array<{ id: string; titleSnapshot: string; unitPriceCentavos: number; qty: number; listing: { id: string; media: { url: string }[] } }>;
  review: { id: string; rating: number; text: string; mediaUrls: string[] | null; sellerReply: string | null } | null;
}

export default function OrderReviewPage() {
  const params = useParams();
  const router = useRouter();
  const orderId = params.id as string;

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mediaPreviews, setMediaPreviews] = useState<string[]>([]);
  const [mediaFiles, setMediaFiles] = useState<File[]>([]);
  const [result, setResult] = useState<any | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<ReviewForm>({
    resolver: zodResolver(reviewSchema),
    defaultValues: {
      rating: 0,
      text: '',
      media: [],
    },
  });

  const rating = watch('rating');

  useEffect(() => {
    fetchOrder();
  }, [orderId]);

  const fetchOrder = async () => {
    try {
      const res = await fetch(`/api/orders/${orderId}`);
      if (res.ok) {
        const data = await res.json();
        setOrder(data.order);
      } else if (res.status === 404) {
        setError('Order not found');
      } else {
        const err = await res.json();
        setError(err.error || 'Failed to load order');
      }
    } catch (e) {
      console.error('Order fetch error:', e);
      setError('Failed to load order');
    } finally {
      setLoading(false);
    }
  };

  const handleMediaFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).filter(f => f.type.startsWith('image/'));

    if (files.length === 0) return;

    const nextFiles = [...mediaFiles, ...files].slice(0, 3);
    setMediaFiles(nextFiles);
    setMediaPreviews(nextFiles.map(file => URL.createObjectURL(file)));
    e.target.value = '';
  };

  const removeMediaPreview = (index: number) => {
    const nextFiles = mediaFiles.filter((_, i) => i !== index);
    setMediaFiles(nextFiles);
    setMediaPreviews(nextFiles.map(file => URL.createObjectURL(file)));
  };

  const onSubmit = async (data: ReviewForm) => {
    if (!order) return;
    setSubmitting(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append('orderId', order.id);
      formData.append('rating', String(data.rating));
      formData.append('text', data.text);
      mediaFiles.forEach(file => formData.append('media', file));

      const res = await fetch(`/api/reviews`, {
        method: 'POST',
        body: formData,
      });

      const payload = await res.json();
      if (res.ok) {
        setResult(payload);
        router.refresh();
      } else {
        setError(payload.error || 'Failed to submit review');
      }
    } catch (e) {
      console.error('Review submit error:', e);
      setError('Failed to submit review');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f5faf6] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-[#16a34a]" />
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="min-h-screen bg-[#f5faf6] flex items-center justify-center px-4">
        <div className="text-center space-y-4 max-w-md">
          <ShieldCheck className="w-16 h-16 text-rose-500 mx-auto" />
          <h1 className="font-display text-xl font-bold text-[#0c1f13]">{error || 'Order not found'}</h1>
          <Link
            href="/orders"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#16a34a] text-white font-semibold text-sm hover:bg-[#15803d] shadow-sm transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Orders
          </Link>
        </div>
      </div>
    );
  }

  if (order.review && !result?.review) {
    return (
      <div className="min-h-screen bg-[#f5faf6] flex items-center justify-center px-4">
        <div className="text-center space-y-4 max-w-md">
          <Star className="w-16 h-16 fill-amber-400 text-amber-400 mx-auto" />
          <h1 className="font-display text-xl font-bold text-[#0c1f13]">You already reviewed this order</h1>
          <p className="text-sm text-[#4b7a5e]">
            You rated this order {order.review.rating}/5. Each order can be reviewed once.
          </p>
          <Link
            href={`/orders/${order.id}`}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#16a34a] text-white font-semibold text-sm hover:bg-[#15803d] shadow-sm transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Order
          </Link>
        </div>
      </div>
    );
  }

  if (!['DELIVERED', 'COMPLETED'].includes(order.status)) {
    return (
      <div className="min-h-screen bg-[#f5faf6] flex items-center justify-center px-4">
        <div className="text-center space-y-4 max-w-md">
          <Clock className="w-16 h-16 text-amber-500 mx-auto" />
          <h1 className="font-display text-xl font-bold text-[#0c1f13]">Review opens after handover</h1>
          <p className="text-sm text-[#4b7a5e]">
            You can rate this order once the meetup handover is confirmed.
          </p>
          <Link
            href={`/orders/${order.id}`}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#16a34a] text-white font-semibold text-sm hover:bg-[#15803d] shadow-sm transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Order
          </Link>
        </div>
      </div>
    );
  }

  if (result?.review) {
    const prev = result.trust?.previous?.trustScore;
    const curr = result.trust?.current?.trustScore;
    const delta = result.trust?.delta ?? (typeof prev === 'number' && typeof curr === 'number' ? Math.round((curr - prev) * 10) / 10 : null);
    const breakdown = result.trust?.current?.breakdown;
    const inputs = result.trust?.current?.inputs;
    return (
      <div className="min-h-screen bg-[#f5faf6] px-4 py-8">
        <div className="max-w-2xl mx-auto space-y-6">
          <div className="bg-white rounded-2xl border border-[#bbf7d0] p-6 sm:p-8 space-y-6">
            <div className="text-center space-y-3">
              <div className="w-16 h-16 rounded-full bg-[#dcfce7] mx-auto flex items-center justify-center">
                <Star className="w-8 h-8 fill-[#16a34a] text-[#16a34a]" />
              </div>
              <h1 className="font-display text-2xl font-black text-[#0c1f13]">Thank you for your feedback!</h1>
              <p className="text-sm text-[#4b7a5e]">
                Your {result.review.rating}-star review for {order.seller.fullName} has been submitted.
              </p>
            </div>

            {typeof curr === 'number' && (
              <div className="p-5 rounded-2xl bg-[#f0fdf4] border border-[#bbf7d0] space-y-3">
                <h2 className="font-display text-lg font-bold text-[#0c1f13]">How this affected trust score</h2>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="px-3 py-1.5 rounded-full bg-white border border-[#bbf7d0] text-sm font-semibold text-[#0c1f13]">
                    Before: {typeof prev === 'number' ? prev.toFixed(1) : '—'}
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#4b7a5e]" />
                  <span className="px-3 py-1.5 rounded-full bg-[#15803d] text-white text-sm font-semibold">
                    After: {curr.toFixed(1)}
                  </span>
                  {typeof delta === 'number' && (
                    <span className={cn('px-3 py-1.5 rounded-full text-sm font-semibold', delta > 0 ? 'bg-emerald-100 text-emerald-800' : delta < 0 ? 'bg-rose-100 text-rose-700' : 'bg-gray-100 text-gray-700')}>
                      {delta > 0 ? '+' : ''}{delta.toFixed(1)} change
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#4b7a5e]">
                  Trust score is recalculated from ratings (35%), seller completion (20%), response (15%, placeholder), disputes (15%), activity volume (10%), and account age (5%). New reviews change the rating component using a Bayesian average, so a single review has a limited effect when there are few reviews.
                </p>
                {breakdown && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                    <div className="p-2.5 rounded-lg bg-white border border-[#bbf7d0]"><span className="block text-[#4b7a5e]">Ratings</span><span className="font-semibold text-[#0c1f13]">{breakdown.ratingScore?.toFixed?.(2) ?? breakdown.ratingScore}/5</span></div>
                    <div className="p-2.5 rounded-lg bg-white border border-[#bbf7d0]"><span className="block text-[#4b7a5e]">Completion</span><span className="font-semibold text-[#0c1f13]">{breakdown.completionScore?.toFixed?.(2) ?? breakdown.completionScore}/5</span></div>
                    <div className="p-2.5 rounded-lg bg-white border border-[#bbf7d0]"><span className="block text-[#4b7a5e]">Response</span><span className="font-semibold text-[#0c1f13]">{breakdown.responseScore?.toFixed?.(2) ?? breakdown.responseScore}/5</span></div>
                    <div className="p-2.5 rounded-lg bg-white border border-[#bbf7d0]"><span className="block text-[#4b7a5e]">Disputes</span><span className="font-semibold text-[#0c1f13]">{breakdown.disputeScore?.toFixed?.(2) ?? breakdown.disputeScore}/5</span></div>
                    <div className="p-2.5 rounded-lg bg-white border border-[#bbf7d0]"><span className="block text-[#4b7a5e]">Volume</span><span className="font-semibold text-[#0c1f13]">{breakdown.volumeScore?.toFixed?.(2) ?? breakdown.volumeScore}/5</span></div>
                    <div className="p-2.5 rounded-lg bg-white border border-[#bbf7d0]"><span className="block text-[#4b7a5e]">Tenure</span><span className="font-semibold text-[#0c1f13]">{breakdown.tenureScore?.toFixed?.(2) ?? breakdown.tenureScore}/5</span></div>
                  </div>
                )}
                {inputs && (
                  <p className="text-[11px] text-[#4b7a5e]">
                    Based on {inputs.reviewCount} review(s), avg {Number(inputs.avgRating || 0).toFixed(2)}★, {inputs.completedOrdersAsSeller}/{inputs.totalOrdersAsSeller} completed seller orders.
                  </p>
                )}
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3">
              <Link href={`/orders/${orderId}`} className="flex-1 px-5 py-3 rounded-xl bg-[#16a34a] text-white text-center font-semibold text-sm hover:bg-[#15803d] transition-colors">
                Back to Order
              </Link>
              <Link href="/orders" className="flex-1 px-5 py-3 rounded-xl border border-[#bbf7d0] text-center font-semibold text-sm text-[#4b7a5e] hover:border-[#16a34a] hover:text-[#16a34a] transition-colors">
                View All Orders
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (order.review) {
    return (
      <div className="min-h-screen bg-[#f5faf6] flex items-center justify-center px-4">
        <div className="text-center space-y-4 max-w-md">
          <div className="w-16 h-16 rounded-full bg-[#dcfce7] mx-auto flex items-center justify-center">
            <Star className="w-8 h-8 fill-[#16a34a] text-[#16a34a]" />
          </div>
          <h1 className="font-display text-xl font-bold text-[#0c1f13]">Review Already Submitted</h1>
          <p className="text-sm text-[#4b7a5e]">You've already reviewed this order. Thank you!</p>
          <Link
            href={`/orders/${orderId}`}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#16a34a] text-white font-semibold text-sm hover:bg-[#15803d] shadow-sm transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            View Order
          </Link>
        </div>
      </div>
    );
  }

  const primaryItem = order.items[0];

  return (
    <div className="min-h-screen bg-[#f5faf6] px-4 py-8">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="mb-6 flex items-center gap-4">
          <Link href={`/orders/${orderId}`} className="p-2 text-[#4b7a5e] hover:text-[#16a34a] rounded-lg hover:bg-[#f0fdf4] transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="font-display text-2xl font-black text-[#0c1f13]">Leave a Review</h1>
            <p className="text-sm text-[#4b7a5e]">Order {order.orderNumber} · {formatPHP(order.totalCentavos)}</p>
          </div>
        </div>

        {/* Seller Card */}
        <div className="mb-6 p-4 rounded-xl bg-white border border-[#bbf7d0]">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-full bg-[#16a34a] text-white font-bold text-lg flex items-center justify-center font-mono-data">
              {order.seller.fullName.split(' ').map(n => n[0]).join('').slice(0, 2)}
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="font-semibold text-base text-[#0c1f13]">Reviewing: {order.seller.fullName}</h2>
              <p className="text-sm text-[#4b7a5e]">{order.seller.courseOrDept}</p>
              <div className="flex items-center gap-2 mt-2">
                <span className="flex items-center gap-1 font-mono-data text-xs font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded">
                  <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                  Current trust score: {order.seller.trustScore.toFixed(1)}
                </span>
                <span className="flex items-center gap-1 text-[10px] text-[#4b7a5e]">
                  <ShieldCheck className="w-3 h-3 text-[#16a34a]" />
                  Verified
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* How ratings work */}
        <div className="mb-6 p-4 rounded-xl bg-[#f0fdf4] border border-[#bbf7d0] space-y-2">
          <h3 className="font-semibold text-sm text-[#0c1f13] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#15803d]" />
            How your rating works
          </h3>
          <p className="text-xs text-[#4b7a5e]">
            You give a <strong>1–5 star</strong> rating and feedback about this meetup/order. When you submit, the system recalculates the seller&apos;s trust score (0–5) using a weighted formula: ratings (35%), completed seller orders (20%), response rate (15%, placeholder), disputes (15%), activity volume (10%), and account age (5%). Ratings use a Bayesian average so one review won&apos;t swing the score too extremely. After submitting, you&apos;ll see the before/after trust score and breakdown.
          </p>
        </div>

        {/* Item Preview */}
        <div className="mb-6 p-4 rounded-xl bg-white border border-[#bbf7d0]">
          <h3 className="font-semibold text-sm text-[#0c1f13] mb-3">Order Items</h3>
          <div className="flex gap-3 overflow-x-auto pb-2">
            {order.items.map(item => {
              const listing = item.listing as any;
              return (
                <div key={item.id} className="flex-shrink-0">
                  <div className="w-20 h-20 rounded-xl overflow-hidden bg-gray-100">
                    <ListingThumbnail
                      media={listing?.media}
                      title={item.titleSnapshot}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <p className="text-xs text-[#4b7a5e] text-center mt-1 line-clamp-1 w-20">{item.titleSnapshot}</p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Review Form */}
        <div className="bg-white rounded-2xl border border-[#bbf7d0] p-6 space-y-6">
          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-2" role="alert">
              <span className="flex-shrink-0">⚠</span>
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
            {/* Rating */}
            <div>
              <label className="block text-sm font-medium text-[#0c1f13] mb-2">
                Your Rating <span className="text-rose-500">*</span>
              </label>
              <div className="flex items-center gap-2" role="radiogroup" aria-label="Rating">
                {[1, 2, 3, 4, 5].map(star => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setValue('rating', star)}
                    className={cn(
                      'p-3 rounded-xl border-2 transition-all flex flex-col items-center gap-1',
                      rating === star
                        ? 'border-[#16a34a] bg-[#f0fdf4]'
                        : 'border-[#bbf7d0] hover:border-[#16a34a] hover:bg-[#f0fdf4]'
                    )}
                    aria-label={`${star} star${star > 1 ? 's' : ''}`}
                    aria-pressed={rating === star}
                  >
                    <Star
                      className={cn(
                        'w-6 h-6',
                        rating >= star ? 'fill-[#16a34a] text-[#16a34a]' : 'text-[#bbf7d0]'
                      )}
                    />
                    <span className="text-[10px] font-semibold text-[#4b7a5e]">
                      {star === 1 ? 'Poor' : star === 2 ? 'Fair' : star === 3 ? 'Good' : star === 4 ? 'Great' : 'Perfect'}
                    </span>
                  </button>
                ))}
              </div>
              {errors.rating && (
                <p className="mt-1.5 text-xs text-rose-600" role="alert">{errors.rating.message}</p>
              )}
            </div>

            {/* Review Text */}
            <div>
              <label htmlFor="text" className="block text-sm font-medium text-[#0c1f13] mb-1.5">
                Your Review <span className="text-rose-500">*</span>
              </label>
              <textarea
                {...register('text')}
                id="text"
                rows={4}
                className={cn(
                  'w-full px-4 py-2.5 rounded-xl border bg-white text-sm transition-colors resize-none',
                  'focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]',
                  errors.text ? 'border-rose-300' : 'border-[#bbf7d0]'
                )}
                placeholder="Describe your experience: item condition, seller communication, meetup experience, etc."
                disabled={submitting}
              />
              {errors.text && (
                <p className="mt-1.5 text-xs text-rose-600" role="alert">{errors.text.message}</p>
              )}
              <p className="mt-1 text-[11px] text-[#4b7a5e]">Minimum 10 characters. Be helpful for future buyers.</p>
            </div>

            {/* Media Upload */}
            <div>
              <label className="block text-sm font-medium text-[#0c1f13] mb-2 flex items-center gap-1">
                <ImageIcon className="w-4 h-4" />
                Photos (Optional)
              </label>
              <p className="text-xs text-[#4b7a5e] mb-3">Up to 3 photos of the item received (JPG, PNG, WebP, max 5MB each)</p>

              <div
                className={cn(
                  'border-2 border-dashed rounded-xl p-6 transition-colors relative',
                  submitting ? 'opacity-50' : ''
                )}
                onDragOver={e => { e.preventDefault(); e.currentTarget.classList.add('border-[#16a34a]', 'bg-[#f0fdf4]'); }}
                onDragLeave={e => { e.currentTarget.classList.remove('border-[#16a34a]', 'bg-[#f0fdf4]'); }}
                onDrop={e => {
                  e.preventDefault();
                  e.currentTarget.classList.remove('border-[#16a34a]', 'bg-[#f0fdf4]');
                  handleMediaFiles({ target: { files: e.dataTransfer.files } } as any);
                }}
              >
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleMediaFiles}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  disabled={submitting}
                />

                {mediaPreviews.length > 0 ? (
                  <div className="space-y-4">
                    <div className="grid grid-cols-3 gap-3">
                      {mediaPreviews.map((media, index) => (
                        <div key={index} className="relative aspect-square rounded-lg overflow-hidden bg-gray-100">
                          <img src={media} alt={`Review photo ${index + 1}`} className="w-full h-full object-cover" />
                          <button
                            type="button"
                            onClick={() => removeMediaPreview(index)}
                            className="absolute top-1 right-1 p-1 rounded-full bg-rose-500 text-white hover:bg-rose-600 transition-colors"
                            aria-label="Remove photo"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                    {mediaPreviews.length < 3 && (
                      <label className="relative aspect-square rounded-lg border-2 border-dashed border-[#bbf7d0] flex items-center justify-center cursor-pointer hover:border-[#16a34a] hover:bg-[#f0fdf4] transition-colors">
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          onChange={handleMediaFiles}
                          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                          disabled={submitting}
                        />
                        <span className="text-2xl text-[#bbf7d0]">+</span>
                      </label>
                    )}
                  </div>
                ) : (
                  <div className="text-center space-y-2">
                    <ImageIcon className="w-10 h-10 text-[#bbf7d0] mx-auto" />
                    <p className="text-sm text-[#4b7a5e]">Drag & drop or click to upload</p>
                    <p className="text-[11px] text-[#4b7a5e]">Up to 3 photos (JPG, PNG, WebP, max 5MB each)</p>
                  </div>
                )}
              </div>
            </div>

            {/* Submit */}
            <div className="pt-4 border-t border-[#bbf7d0]/60 flex gap-3">
              <Link
                href={`/orders/${orderId}`}
                className="flex-1 px-5 py-3 rounded-xl border border-[#bbf7d0] text-center text-sm font-semibold text-[#4b7a5e] hover:border-[#16a34a] hover:text-[#16a34a] transition-colors"
              >
                Cancel
              </Link>
              <button
                type="submit"
                disabled={submitting || rating === 0}
                className={cn(
                  'flex-1 px-5 py-3 rounded-xl font-semibold text-sm transition-all shadow-sm',
                  'focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:ring-offset-2',
                  submitting || rating === 0
                    ? 'bg-[#16a34a]/70 text-white cursor-not-allowed'
                    : 'bg-[#16a34a] text-white hover:bg-[#15803d]'
                )}
              >
                {submitting ? (
                  <span className="flex items-center justify-center gap-2">
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Submitting...
                  </span>
                ) : (
                  'Submit Review'
                )}
              </button>
            </div>
          </form>

          {/* Guidelines */}
          <div className="p-3 rounded-lg bg-[#f0fdf4] border border-[#bbf7d0] text-xs text-[#15803d]">
            <p className="font-semibold mb-1">Review Guidelines:</p>
            <ul className="list-disc list-inside space-y-1">
              <li>Be honest and specific about your experience</li>
              <li>Focus on the item/service quality and seller communication</li>
              <li>Mention if the meetup was safe and smooth</li>
              <li>Photos help future buyers make informed decisions</li>
              <li>Reviews cannot be edited after submission</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}