'use client';

import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Star, Loader2, X, Upload, Image as ImageIcon, Video } from 'lucide-react';
import { cn } from '@/lib/utils';

const reviewSchema = z.object({
  rating: z.number().min(1, 'Please select a rating').max(5),
  text: z.string().min(10, 'Review must be at least 10 characters').max(2000, 'Review must be at most 2000 characters'),
  media: z.array(z.object({
    file: z.instanceof(File),
    kind: z.enum(['IMAGE', 'VIDEO']),
  })).max(5).optional(),
});

type ReviewFormData = z.infer<typeof reviewSchema>;

interface ReviewFormProps {
  orderId: string;
  onSubmit: (data: any) => Promise<void>;
  onCancel: () => void;
  isLoading?: boolean;
}

export function ReviewForm({ orderId, onSubmit, onCancel, isLoading = false }: ReviewFormProps) {
  const [hoverRating, setHoverRating] = useState(0);
  const [selectedRating, setSelectedRating] = useState(0);
  const [mediaPreviews, setMediaPreviews] = useState<(File | string)[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
    reset,
  } = useForm<{ rating: number; text: string }>({
    resolver: zodResolver(reviewSchema),
    defaultValues: { rating: 0, text: '' },
  });

  const handleMediaFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const validFiles = files.filter(f => f.type.startsWith('image/') || f.type.startsWith('video/'));

    if (validFiles.length === 0) {
      setError('Only images and videos allowed');
      return;
    }

    // Check limits
    const currentImages = mediaPreviews.filter(m => typeof m === 'string' || (m instanceof File && m.type.startsWith('image/'))).length;
    const currentVideos = mediaPreviews.filter(m => m instanceof File && m.type.startsWith('video/')).length;
    const newImages = validFiles.filter(f => f.type.startsWith('image/')).length;
    const newVideos = validFiles.filter(f => f.type.startsWith('video/')).length;

    if (currentImages + newImages > 4) {
      setError('Maximum 4 images allowed');
      return;
    }
    if (currentVideos + newVideos > 1) {
      setError('Maximum 1 video allowed');
      return;
    }

    validFiles.forEach(file => {
      if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = e => {
          setMediaPreviews(prev => [...prev, e.target?.result as string]);
        };
        reader.readAsDataURL(file);
      } else {
        setMediaPreviews(prev => [...prev, file]);
      }
    });
    setError(null);
  };

  const removeMediaPreview = (index: number) => {
    setMediaPreviews(prev => prev.filter((_, i) => i !== index));
  };

  const onFormSubmit = async (data: any) => {
    const { media, ...reviewData } = data;
    // The actual submission is handled by parent
    return { ...reviewData };
  };

  return (
    <form onSubmit={handleSubmit(onFormSubmit)} className="space-y-6" noValidate>
      {/* Rating */}
      <div>
        <label className="block text-sm font-medium text-[#0c1f13] mb-3 flex items-center gap-2">
          <span className="font-medium text-[#0c1f13]">Your Rating</span>
          <span className="text-xs text-[#4b7a5e]">Required</span>
        </label>
        <div className="flex items-center gap-3">
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              type="button"
              onClick={() => setSelectedRating(star)}
              onMouseEnter={() => setHoverRating(star)}
              onMouseLeave={() => setHoverRating(0)}
              className="p-1 rounded-lg transition-colors hover:bg-[#f0fdf4] focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30"
              aria-label={`Rate ${star} out of 5 stars`}
            >
              <span
                className={`text-3xl transition-colors ${
                  star <= (selectedRating || hoverRating) ? 'text-amber-500' : 'text-[#bbf7d0]'
                }`}
                aria-hidden="true"
              >
                ★
              </span>
              <span className="sr-only">{star} out of 5 stars</span>
            </button>
          ))}
        </div>
      </div>

      {/* Review Text */}
      <div>
        <label htmlFor="text" className="block text-sm font-medium text-[#0c1f13] mb-1.5">
          Your Review <span className="text-rose-500">*</span>
        </label>
        <textarea
          {...register('text')}
          rows={4}
          placeholder="Describe your experience... (min 10 characters)"
          className={cn(
            'w-full px-4 py-2.5 rounded-xl border bg-white text-sm transition-colors resize-none',
            'focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]',
            errors.text ? 'border-rose-300' : 'border-[#bbf7d0]'
          )}
          disabled={isSubmitting}
        />
        {errors.text && (
          <p className="mt-1.5 text-xs text-rose-600" role="alert">{errors.text.message}</p>
        )}
        <p className="mt-1 text-[11px] text-[#4b7a5e]">Minimum 10 characters. Be detailed to help others.</p>
      </div>

      {/* Media Upload */}
      <div className="pt-4 border-t border-[#bbf7d0]/60">
        <label className="block text-sm font-medium text-[#0c1f13] mb-2 flex items-center gap-1">
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
            <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
            <circle cx="8.5" cy="8.5" r="1.5"/>
            <path d="M21 15l-5-5L5 17"/>
          </svg>
          Photos & Video (Optional)
        </label>
        <p className="text-xs text-[#4b7a5e] mb-3">Up to 4 images (JPG, PNG, WebP) + 1 video (MP4, WebM, max 30s/25MB)</p>

        <div
          className={cn(
            'border-2 border-dashed rounded-xl p-6 transition-colors relative',
            isSubmitting ? 'opacity-50' : ''
          )}
          onDragOver={e => { e.preventDefault(); e.currentTarget.classList.add('border-[#16a34a]', 'bg-[#f0fdf4]'); }}
          onDragLeave={e => { e.currentTarget.classList.remove('border-[#16a34a]', 'bg-[#f0fdf4]'); }}
          onDrop={e => {
            e.preventDefault();
            e.currentTarget.classList.remove('border-[#16a34a]', 'bg-[#f0fdf4]');
            const files = Array.from(e.dataTransfer.files);
            handleMediaFiles({ target: { files: e.dataTransfer.files } } as any);
          }}
        >
          <input
            type="file"
            accept="image/*,video/*"
            multiple
            onChange={handleMediaFiles}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            disabled={isSubmitting}
          />

          {mediaPreviews.length > 0 ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {mediaPreviews.map((media, index) => (
                  <div key={index} className="relative aspect-square rounded-lg overflow-hidden bg-gray-100">
                    {typeof media === 'string' ? (
                      <img src={media} alt={`Preview ${index + 1}`} className="w-full h-full object-cover" />
                    ) : media.type.startsWith('video/') ? (
                      <video src={URL.createObjectURL(media)} className="w-full h-full object-cover" muted />
                    ) : (
                      <img src={URL.createObjectURL(media)} alt={`Preview ${index + 1}`} className="w-full h-full object-cover" />
                    )}
                    <button
                      type="button"
                      onClick={() => removeMediaPreview(index)}
                      className="absolute top-1 right-1 p-1 rounded-full bg-rose-500 text-white hover:bg-rose-600 transition-colors"
                      aria-label="Remove media"
                    >
                      <X className="w-4 h-4" />
                    </button>
                    <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-black/50 text-white">
                      {index + 1}
                    </span>
                  </div>
                ))}
              </div>
              {mediaPreviews.length < 6 && (
                <label className="relative aspect-square rounded-lg border-2 border-dashed border-[#bbf7d0] flex items-center justify-center cursor-pointer hover:border-[#16a34a] hover:bg-[#f0fdf4] transition-colors">
                  <input
                    type="file"
                    accept="image/*,video/*"
                    multiple
                    onChange={handleMediaFiles}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    disabled={isSubmitting}
                  />
                  <Upload className="w-8 h-8 text-[#bbf7d0]" />
                </label>
              )}
            </div>
          ) : (
            <div className="text-center space-y-2">
              <Upload className="w-10 h-10 text-[#bbf7d0] mx-auto" />
              <p className="text-sm text-[#4b7a5e]">Drag & drop or click to upload</p>
              <p className="text-[11px] text-[#4b7a5e]">Up to 4 images + 1 video (max 30s/25MB)</p>
            </div>
          )}
        </div>
        {error && <p className="mt-2 text-sm text-rose-600" role="alert">{error}</p>}
      </div>

      {/* Submit */}
      <div className="pt-4 border-t border-[#bbf7d0]/60 flex gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 px-5 py-3 rounded-xl border border-[#bbf7d0] text-center text-sm font-semibold text-[#4b7a5e] hover:border-[#16a34a] hover:text-[#16a34a] transition-colors"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isSubmitting || !selectedRating}
          className={cn(
            'flex-1 px-5 py-3 rounded-xl font-semibold text-sm transition-all shadow-sm flex items-center justify-center gap-2',
            'focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:ring-offset-2',
            isSubmitting
              ? 'bg-[#16a34a]/70 text-white cursor-not-allowed'
              : 'bg-[#16a34a] text-white hover:bg-[#15803d]'
          )}
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              Submitting...
            </>
          ) : (
            'Submit Review'
          )}
        </button>
      </div>
    </form>
  );
}