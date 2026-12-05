'use client';

import React, { useState, useEffect, useRef } from 'react';
import { upload } from '@vercel/blob/client';
import { useRouter } from 'next/navigation';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import Link from 'next/link';
import {
  Upload,
  X,
  Image as ImageIcon,
  Video,
  ArrowLeft,
  Loader2,
  ShieldCheck,
  Tag,
  DollarSign,
  Package,
  Clock,
  MapPin,
  Building2,
  Plus,
  Trash2,
  Eye,
  EyeOff,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const CONDITIONS = [
  { value: 'NEW', label: 'New', desc: 'Brand new, unused, in original packaging' },
  { value: 'USED_GOOD', label: 'Used – Good', desc: 'Lightly used, fully functional, minor cosmetic wear' },
  { value: 'USED_FAIR', label: 'Used – Fair', desc: 'Visible wear, fully functional, may have scratches/dents' },
  { value: 'UPCYCLED', label: 'Upcycled', desc: 'Creative reuse, refurbished, or repurposed' },
  { value: 'DIGITAL', label: 'Digital', desc: 'Digital goods (study packs, templates, e-books)' },
];

const listingSchema = z.object({
  type: z.enum(['PRODUCT', 'SERVICE']),
  title: z.string().min(3, 'Title must be at least 3 characters').max(100),
  description: z.string().min(10, 'Description must be at least 10 characters').max(5000),
  categoryId: z.string().min(1, 'Category is required'),
  condition: z.enum(['NEW', 'USED_GOOD', 'USED_FAIR', 'UPCYCLED', 'DIGITAL']).default('USED_GOOD'),
  pricePesos: z.number().int().positive('Price must be at least ₱1'),
  stock: z.number().int().min(1).default(1),
  slots: z.number().int().min(0).default(0),
  turnaroundDays: z.number().int().min(1).default(1),
  meetupSpotIds: z.array(z.string()).optional(),
  businessId: z.string().optional(),
  media: z.array(z.object({
    file: z.instanceof(File),
    kind: z.enum(['IMAGE', 'VIDEO']),
  })).optional(),
});

type ListingForm = z.infer<typeof listingSchema>;

interface Category {
  id: string;
  name: string;
  slug: string;
  type: string;
}

interface SafeSpot {
  id: string;
  name: string;
  note: string;
}

interface Business {
  id: string;
  name: string;
  slug: string;
}

export default function NewListingPage() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [safeSpots, setSafeSpots] = useState<SafeSpot[]>([]);
  const [businesses, setBusinesses] = useState<Business[]>([]);
  // Parallel arrays kept in sync with the field array: preview URL + the actual File to upload.
  const [mediaPreviews, setMediaPreviews] = useState<string[]>([]);
  const [mediaFiles, setMediaFiles] = useState<{ file: File; kind: 'IMAGE' | 'VIDEO' }[]>([]);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const mediaUrlsRef = useRef<string[]>([]);
  const [submitted, setSubmitted] = useState<{ id: string; trustScore: number } | null>(null);

  const {
    register,
    control,
    handleSubmit,
    watch,
    getValues,
    setValue,
    formState: { errors },
    reset,
  } = useForm<ListingForm>({
    resolver: zodResolver(listingSchema),
    defaultValues: {
      type: 'PRODUCT',
      title: '',
      description: '',
      categoryId: '',
      condition: 'USED_GOOD',
      pricePesos: 0,
      stock: 1,
      slots: 0,
      turnaroundDays: 1,
      meetupSpotIds: [],
      businessId: '',
    },
  });

  const { fields: mediaFields, append: appendMedia, remove: removeMedia } = useFieldArray({ control, name: 'media' });
  const selectedType = (watch('type') as 'PRODUCT' | 'SERVICE') || 'PRODUCT';
  const selectedCategory = watch('categoryId');

  // Fetch categories, safe spots, businesses on mount
  useEffect(() => {
    const fetchData = async () => {
      try {
        const [catsRes, spotsRes, bizRes] = await Promise.all([
          fetch('/api/categories'),
          fetch('/api/safe-spots'),
          fetch('/api/user/businesses'),
        ]);
        const cats = await catsRes.json();
        const spots = await spotsRes.json();
        const biz = await bizRes.json();
        setCategories(cats.categories || []);
        setSafeSpots(spots.spots || []);
        setBusinesses(biz.businesses || []);
      } catch (e) {
        console.error('Failed to fetch form data:', e);
      }
    };
    fetchData();
  }, []);

  useEffect(() => () => {
    mediaUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
  }, []);

  // Reset type-specific fields when type changes
  useEffect(() => {
    setValue('condition', selectedType === 'SERVICE' ? 'DIGITAL' : 'USED_GOOD');
    setValue('categoryId', '');
    setValue('stock', 1);
    setValue('slots', 0);
    setValue('turnaroundDays', 1);
    setValue('media', []);
    mediaUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
    mediaUrlsRef.current = [];
    setMediaPreviews([]);
    setMediaFiles([]);
  }, [selectedType, setValue]);

  const handleMediaFiles = (files: FileList) => {
    const validFiles = Array.from(files).filter((f) => f.type.startsWith('image/') || f.type.startsWith('video/'));

    if (validFiles.length === 0) {
      setError('Only images and videos allowed');
      return;
    }

    // Check limits against the files we actually hold for upload.
    const currentImages = mediaFiles.filter((m) => m.kind === 'IMAGE').length;
    const currentVideos = mediaFiles.filter((m) => m.kind === 'VIDEO').length;
    const newImages = validFiles.filter((f) => f.type.startsWith('image/')).length;
    const newVideos = validFiles.filter((f) => f.type.startsWith('video/')).length;

    if (currentImages + newImages > 6) {
      setError('Maximum 6 images allowed');
      return;
    }
    if (currentVideos + newVideos > 1) {
      setError('Maximum 1 video allowed');
      return;
    }

    for (const file of validFiles) {
      const kind: 'IMAGE' | 'VIDEO' = file.type.startsWith('video/') ? 'VIDEO' : 'IMAGE';
      // Store a stable blob URL. New File/URL instances on re-render caused
      // previews to disappear and produced the extra container below the dropzone.
      const previewUrl = URL.createObjectURL(file);
      mediaUrlsRef.current.push(previewUrl);
      setMediaPreviews((prev) => [...prev, previewUrl]);
      setMediaFiles((prev) => [...prev, { file, kind }]);
      appendMedia({ file, kind });
    }
    setError(null);
  };

  const removeMediaPreview = (index: number) => {
    const url = mediaUrlsRef.current[index];
    if (url) URL.revokeObjectURL(url);
    mediaUrlsRef.current = mediaUrlsRef.current.filter((_, i) => i !== index);
    setMediaPreviews((prev) => prev.filter((_, i) => i !== index));
    setMediaFiles((prev) => prev.filter((_, i) => i !== index));
    removeMedia(index);
  };

  const formatPrice = (centavos: number) => {
    return new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', minimumFractionDigits: 0 }).format(centavos / 100);
  };

  const onSubmit = async (data: ListingForm) => {
    setIsLoading(true);
    setError(null);

    try {
      // Create listing first (without media field)
      const { media, businessId, pricePesos, ...listingData } = data;
      const listingRes = await fetch('/api/listings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...listingData,
          priceCentavos: Math.round(pricePesos * 100),
          // An empty string from the "no business" option is not a valid CUID.
          businessId: businessId || undefined,
        }),
      });

      const listingResult = await listingRes.json();
      if (!listingRes.ok) throw new Error(listingResult.error || 'Failed to create listing');

      const listingId = listingResult.listing.id;

      // Upload media files in the order the user selected them.
      for (let i = 0; i < mediaFiles.length; i++) {
        const item = mediaFiles[i];
        let uploaded = false;

        // Prefer direct-to-Blob upload (works on Vercel; avoids server body size limits).
        try {
          const blob = await upload(`listings/${item.kind === 'IMAGE' ? 'img' : 'vid'}-${Date.now()}-${i}-${item.file.name}`.replace(/[^a-zA-Z0-9._\\/-]/g, '_'), item.file, {
            access: 'public',
            handleUploadUrl: '/api/upload/blob',
            contentType: item.file.type || undefined,
          });
          const regRes = await fetch('/api/upload/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              listingId,
              type: item.kind,
              url: blob.url,
              order: i,
              contentType: item.file.type || undefined,
              size: item.file.size,
            }),
          });
          if (!regRes.ok) {
            const err = await regRes.json().catch(() => ({}));
            throw new Error(err.error || 'Failed to register uploaded media.');
          }
          uploaded = true;
        } catch (directErr) {
          // Fallback to server upload (local dev / no blob token).
          if (uploaded) throw directErr;
        }

        if (!uploaded) {
          const formData = new FormData();
          formData.append('file', item.file);
          formData.append('type', item.kind);
          formData.append('listingId', listingId);
          formData.append('order', String(i));

          const uploadRes = await fetch('/api/upload', { method: 'POST', body: formData });
          if (!uploadRes.ok) {
            const err = await uploadRes.json().catch(() => ({}));
            throw new Error(err.error || 'A media file failed to upload. Please try again.');
          }
        }
      }

      setSubmitted({
        id: listingId,
        trustScore: Number(listingResult.trustScore ?? 0),
      });
    } catch (e: any) {
      setError(e.message || 'Failed to create listing');
    } finally {
      setIsLoading(false);
    }
  };

  const filteredCategories = categories.filter(c => c.type === (selectedType === 'SERVICE' ? 'SERVICE' : 'MARKETPLACE'));

  return (
    <div className="min-h-screen bg-[#f5faf6] px-4 py-8">
      <div className="max-w-3xl mx-auto">
        {/* Header */}
        <div className="mb-6 flex items-center gap-4">
          <Link href="/marketplace" className="p-2 text-[#4b7a5e] hover:text-[#16a34a] rounded-lg hover:bg-[#f0fdf4] transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="font-display text-2xl font-black text-[#0c1f13]">Create New Listing</h1>
            <p className="text-sm text-[#4b7a5e]">Submit your item or service for admin review</p>
          </div>
        </div>

        {/* Progress Steps */}
        <div className="mb-6 flex items-center gap-2">
          <div className="flex-1 h-1.5 bg-[#16a34a] rounded-full" />
          <div className="w-8 h-8 rounded-full border-2 border-[#16a34a] bg-white flex items-center justify-center text-xs font-bold text-[#16a34a]">1</div>
          <div className="flex-1 h-1.5 bg-[#bbf7d0] rounded-full" />
          <div className="w-8 h-8 rounded-full border-2 border-[#bbf7d0] bg-white flex items-center justify-center text-xs font-bold text-[#bbf7d0]">2</div>
          <div className="flex-1 h-1.5 bg-[#bbf7d0] rounded-full" />
          <div className="w-8 h-8 rounded-full border-2 border-[#bbf7d0] bg-white flex items-center justify-center text-xs font-bold text-[#bbf7d0]">3</div>
        </div>
        <div className="flex justify-between text-xs text-[#4b7a5e] mb-8 px-2">
          <span className="font-semibold text-[#16a34a]">Details</span>
          <span>Photos & Video</span>
          <span>Admin Review</span>
        </div>

        {error && (
          <div className="mb-6 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-2" role="alert">
            <span className="flex-shrink-0">⚠</span>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
          {/* Type Selector */}
          <div>
            <label className="block text-sm font-medium text-[#0c1f13] mb-2">What are you listing?</label>
            <div className="grid grid-cols-2 gap-3">
              {['PRODUCT', 'SERVICE'].map(t => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setValue('type', t as 'PRODUCT' | 'SERVICE')}
                  className={cn(
                    'p-4 rounded-xl border-2 text-left transition-all',
                    selectedType === t
                      ? 'border-[#16a34a] bg-[#f0fdf4]'
                      : 'border-[#bbf7d0] hover:border-[#16a34a] hover:bg-[#f0fdf4]'
                  )}
                >
                  <div className="flex items-center gap-2">
                    {t === 'PRODUCT' ? <Package className="w-5 h-5" /> : <Clock className="w-5 h-5" />}
                    <span className="font-semibold text-sm text-[#0c1f13]">{t === 'PRODUCT' ? 'Physical Product' : 'Service / Commission'}</span>
                  </div>
                  <p className="text-[11px] text-[#4b7a5e] mt-1">
                    {t === 'PRODUCT' ? 'Books, electronics, clothes, etc.' : 'Design, tutoring, printing, etc.'}
                  </p>
                </button>
              ))}
            </div>
          </div>

          {/* Category */}
          <div>
            <label htmlFor="categoryId" className="block text-sm font-medium text-[#0c1f13] mb-1.5">
              Category <span className="text-rose-500">*</span>
            </label>
            <select
              {...register('categoryId')}
              id="categoryId"
              className={cn(
                'w-full px-4 py-2.5 rounded-xl border bg-white text-sm transition-colors',
                'focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]',
                errors.categoryId ? 'border-rose-300' : 'border-[#bbf7d0]'
              )}
              disabled={isLoading}
            >
              <option value="">Select a category</option>
              {filteredCategories.map(cat => (
                <option key={cat.id} value={cat.id}>{cat.name}</option>
              ))}
            </select>
            {errors.categoryId && (
              <p className="mt-1.5 text-xs text-rose-600" role="alert">{errors.categoryId.message}</p>
            )}
          </div>

          {/* Title */}
          <div>
            <label htmlFor="title" className="block text-sm font-medium text-[#0c1f13] mb-1.5">
              Title <span className="text-rose-500">*</span>
            </label>
            <input
              {...register('title')}
              type="text"
              id="title"
              className={cn(
                'w-full px-4 py-2.5 rounded-xl border bg-white text-sm transition-colors',
                'focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]',
                errors.title ? 'border-rose-300' : 'border-[#bbf7d0]'
              )}
              placeholder={selectedType === 'PRODUCT' ? 'e.g., Calculus Textbook 8th Edition' : 'e.g., Logo Design for Student Org'}
              disabled={isLoading}
            />
            {errors.title && (
              <p className="mt-1.5 text-xs text-rose-600" role="alert">{errors.title.message}</p>
            )}
          </div>

          {/* Description */}
          <div>
            <label htmlFor="description" className="block text-sm font-medium text-[#0c1f13] mb-1.5">
              Description <span className="text-rose-500">*</span>
            </label>
            <textarea
              {...register('description')}
              id="description"
              rows={5}
              className={cn(
                'w-full px-4 py-2.5 rounded-xl border bg-white text-sm transition-colors resize-none',
                'focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]',
                errors.description ? 'border-rose-300' : 'border-[#bbf7d0]'
              )}
              placeholder={selectedType === 'PRODUCT'
                ? 'Describe the item: condition, specs, what\'s included, reason for selling...'
                : 'Describe your service: what you offer, deliverables, timeline, revisions included...'}
              disabled={isLoading}
            />
            {errors.description && (
              <p className="mt-1.5 text-xs text-rose-600" role="alert">{errors.description.message}</p>
            )}
            <p className="mt-1 text-[11px] text-[#4b7a5e]">Minimum 10 characters. Be detailed to attract buyers.</p>
          </div>

          {/* Condition */}
          <div>
            <label className="block text-sm font-medium text-[#0c1f13] mb-2">
              Condition <span className="text-rose-500">*</span>
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {CONDITIONS.filter(c => selectedType === 'SERVICE' ? c.value === 'DIGITAL' : c.value !== 'DIGITAL').map(cond => (
                <button
                  key={cond.value}
                  type="button"
                  onClick={() => setValue('condition', cond.value as any)}
                  className={cn(
                    'p-3 rounded-xl border-2 text-left transition-all',
                    watch('condition') === cond.value
                      ? 'border-[#16a34a] bg-[#f0fdf4]'
                      : 'border-[#bbf7d0] hover:border-[#16a34a] hover:bg-[#f0fdf4]'
                  )}
                >
                  <p className="font-semibold text-sm text-[#0c1f13]">{cond.label}</p>
                  <p className="text-[10px] text-[#4b7a5e] mt-0.5">{cond.desc}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Price */}
          <div>
            <label htmlFor="pricePesos" className="block text-sm font-medium text-[#0c1f13] mb-1.5 flex items-center gap-1">
              <DollarSign className="w-4 h-4" />
              Price (PHP) <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#4b7a5e] font-mono-data">₱</span>
              <input
                type="text"
                id="pricePesos"
                inputMode="numeric"
                className={cn(
                  'w-full pl-8 pr-4 py-2.5 rounded-xl border bg-white text-sm transition-colors',
                  'focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]',
                  errors.pricePesos ? 'border-rose-300' : 'border-[#bbf7d0]'
                )}
                placeholder="0"
                disabled={isLoading}
                value={(() => { const v = watch('pricePesos'); return v == null || Number.isNaN(v) ? '' : Number(v).toLocaleString('en-PH'); })()}
                onChange={(e) => {
                  const raw = e.target.value.replace(/[^0-9]/g, '');
                  setValue('pricePesos', raw === '' ? (undefined as any) : Number(raw), { shouldValidate: true, shouldDirty: true });
                }}
              />
            </div>
            {errors.pricePesos && (
              <p className="mt-1.5 text-xs text-rose-600" role="alert">{errors.pricePesos.message}</p>
            )}
            <p className="mt-1 text-[11px] text-[#4b7a5e]">Enter the exact price in pesos (whole number). Current: {formatPrice((watch('pricePesos') || 0) * 100)}</p>
          </div>

          {/* Product-specific fields */}
          {selectedType === 'PRODUCT' && (
            <>
              {/* Stock */}
              <div>
                <label htmlFor="stock" className="block text-sm font-medium text-[#0c1f13] mb-1.5 flex items-center gap-1">
                  <Package className="w-4 h-4" />
                  Stock Quantity <span className="text-rose-500">*</span>
                </label>
                <input
                  {...register('stock', { valueAsNumber: true })}
                  type="number"
                  id="stock"
                  min="1"
                  max="999"
                  className={cn(
                    'w-full px-4 py-2.5 rounded-xl border bg-white text-sm transition-colors',
                    'focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]',
                    errors.stock ? 'border-rose-300' : 'border-[#bbf7d0]'
                  )}
                  disabled={isLoading}
                />
                {errors.stock && (
                  <p className="mt-1.5 text-xs text-rose-600" role="alert">{errors.stock.message}</p>
                )}
              </div>
            </>
          )}

          {/* Service-specific fields */}
          {selectedType === 'SERVICE' && (
            <>
              {/* Slots */}
              <div>
                <label htmlFor="slots" className="block text-sm font-medium text-[#0c1f13] mb-1.5 flex items-center gap-1">
                  <Package className="w-4 h-4" />
                  Open Slots <span className="text-rose-500">*</span>
                </label>
                <input
                  {...register('slots', { valueAsNumber: true })}
                  type="number"
                  id="slots"
                  min="0"
                  max="50"
                  className={cn(
                    'w-full px-4 py-2.5 rounded-xl border bg-white text-sm transition-colors',
                    'focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]',
                    errors.slots ? 'border-rose-300' : 'border-[#bbf7d0]'
                  )}
                  disabled={isLoading}
                />
                {errors.slots && (
                  <p className="mt-1.5 text-xs text-rose-600" role="alert">{errors.slots.message}</p>
                )}
                <p className="mt-1 text-[11px] text-[#4b7a5e]">Number of concurrent orders you can accept. 0 = unlimited.</p>
              </div>

              {/* Turnaround */}
              <div>
                <label htmlFor="turnaroundDays" className="block text-sm font-medium text-[#0c1f13] mb-1.5 flex items-center gap-1">
                  <Clock className="w-4 h-4" />
                  Turnaround (days) <span className="text-rose-500">*</span>
                </label>
                <input
                  {...register('turnaroundDays', { valueAsNumber: true })}
                  type="number"
                  id="turnaroundDays"
                  min="1"
                  max="30"
                  className={cn(
                    'w-full px-4 py-2.5 rounded-xl border bg-white text-sm transition-colors',
                    'focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]',
                    errors.turnaroundDays ? 'border-rose-300' : 'border-[#bbf7d0]'
                  )}
                  disabled={isLoading}
                />
                {errors.turnaroundDays && (
                  <p className="mt-1.5 text-xs text-rose-600" role="alert">{errors.turnaroundDays.message}</p>
                )}
              </div>
            </>
          )}

          {/* Meetup Spot */}
          <div>
            <label className="block text-sm font-medium text-[#0c1f13] mb-1.5 flex items-center gap-1">
              <MapPin className="w-4 h-4" />
              Preferred Meetup Spot
            </label>
            <p className="text-xs text-[#4b7a5e] mb-2">Select one safe spot where you prefer to meet buyers</p>
            <div className="flex flex-wrap gap-2">
              {safeSpots.map((spot) => {
                const selected = (watch('meetupSpotIds') || []).includes(spot.id);
                return (
                  <label
                    key={spot.id}
                    className={cn(
                      'px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer',
                      selected
                        ? 'bg-[#16a34a] text-white border-[#16a34a]'
                        : 'bg-white text-[#4b7a5e] border-[#bbf7d0] hover:border-[#16a34a]'
                    )}
                  >
                    <input
                      type="radio"
                      name="preferredMeetupSpot"
                      value={spot.id}
                      checked={selected}
                      onChange={() => {
                        setValue('meetupSpotIds', [spot.id], { shouldDirty: true, shouldValidate: true });
                      }}
                      className="sr-only"
                      disabled={isLoading}
                    />
                    {spot.name}
                  </label>
                );
              })}
            </div>
          </div>

          {/* Business (optional) */}
          {businesses.length > 0 && (
            <div>
              <label htmlFor="businessId" className="block text-sm font-medium text-[#0c1f13] mb-1.5 flex items-center gap-1">
                <Building2 className="w-4 h-4" />
                Student Business (optional)
              </label>
              <select
                {...register('businessId')}
                id="businessId"
                className={cn(
                  'w-full px-4 py-2.5 rounded-xl border bg-white text-sm transition-colors',
                  'focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]',
                  'border-[#bbf7d0]'
                )}
                disabled={isLoading}
              >
                <option value="">— List as personal, not under a business —</option>
                {businesses.map(biz => (
                  <option key={biz.id} value={biz.id}>{biz.name}</option>
                ))}
              </select>
            </div>
          )}

          {/* Media Upload */}
          <div className="pt-4 border-t border-[#bbf7d0]/60">
            <label className="block text-sm font-medium text-[#0c1f13] mb-2 flex items-center gap-1">
              <ImageIcon className="w-4 h-4" />
              Photos & Video <span className="text-rose-500">*</span>
            </label>
            <p className="text-xs text-[#4b7a5e] mb-3">
              {selectedType === 'PRODUCT'
                ? 'Upload 1–6 photos (JPG, PNG, WebP). Drag to reorder.'
                : 'Upload 1–6 photos + optional 1 video (MP4, WebM, max 30s/25MB).'}
            </p>

            <div
              className={cn(
                'border-2 border-dashed rounded-xl p-6 transition-colors relative',
                mediaPreviews.length === 0 && 'cursor-pointer hover:border-[#16a34a] hover:bg-[#f0fdf4]',
                uploadingMedia ? 'opacity-50' : 'border-[#bbf7d0]'
              )}
              onDragOver={(e) => { e.preventDefault(); e.currentTarget.classList.add('border-[#16a34a]', 'bg-[#f0fdf4]'); }}
              onDragLeave={(e) => { e.currentTarget.classList.remove('border-[#16a34a]', 'bg-[#f0fdf4]'); }}
              onDrop={(e) => {
                e.preventDefault();
                e.currentTarget.classList.remove('border-[#16a34a]', 'bg-[#f0fdf4]');
                handleMediaFiles(e.dataTransfer.files);
              }}
            >
              {mediaPreviews.length === 0 ? (
                <label className="block cursor-pointer">
                  <input
                    type="file"
                    accept="image/*,video/*"
                    multiple
                    onChange={(e) => { if (e.target.files) handleMediaFiles(e.target.files); e.currentTarget.value = ''; }}
                    className="sr-only"
                    disabled={isLoading || uploadingMedia}
                  />
                  <div className="text-center space-y-2">
                    <Upload className="w-10 h-10 text-[#bbf7d0] mx-auto" />
                    <p className="text-sm text-[#4b7a5e]">Drag & drop or click to upload</p>
                    <p className="text-[11px] text-[#4b7a5e]">
                      {selectedType === 'PRODUCT' ? 'Up to 6 images (JPG, PNG, WebP, max 5MB each)' : 'Up to 6 images + 1 video (MP4, WebM, max 30s/25MB)'}
                    </p>
                  </div>
                </label>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                  {mediaPreviews.map((media, index) => (
                    <div key={media} className="relative aspect-square rounded-lg overflow-hidden bg-gray-100">
                      {mediaFiles[index]?.kind === 'VIDEO' ? (
                        <video src={media} className="w-full h-full object-cover" muted />
                      ) : (
                        <img src={media} alt={`Preview ${index + 1}`} className="w-full h-full object-cover" />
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
                  {mediaPreviews.length < 6 && (
                    <label className="aspect-square rounded-lg border-2 border-dashed border-[#bbf7d0] flex items-center justify-center cursor-pointer hover:border-[#16a34a] hover:bg-[#f0fdf4] transition-colors">
                      <input
                        type="file"
                        accept="image/*,video/*"
                        multiple
                        onChange={(e) => { if (e.target.files) handleMediaFiles(e.target.files); e.currentTarget.value = ''; }}
                        className="sr-only"
                        disabled={isLoading || uploadingMedia}
                      />
                      <Plus className="w-8 h-8 text-[#bbf7d0]" />
                    </label>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Submit */}
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-amber-700 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-amber-900">An admin reviews every listing first</p>
              <p className="text-xs text-amber-800 mt-1">
                Your listing will not appear in the marketplace until an admin approves it. You can
                track the review status from your seller dashboard.
              </p>
            </div>
          </div>

          <div className="pt-4 border-t border-[#bbf7d0]/60 flex gap-3">
            <Link
              href="/marketplace"
              className="flex-1 px-5 py-3 rounded-xl border border-[#bbf7d0] text-center text-sm font-semibold text-[#4b7a5e] hover:border-[#16a34a] hover:text-[#16a34a] transition-colors"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={isLoading || mediaPreviews.length === 0}
              className={cn(
                'flex-1 px-5 py-3 rounded-xl font-semibold text-sm transition-all shadow-sm',
                'focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:ring-offset-2',
                (isLoading || mediaPreviews.length === 0)
                  ? 'bg-[#16a34a]/70 text-white cursor-not-allowed'
                  : 'bg-[#16a34a] text-white hover:bg-[#15803d]'
              )}
            >
              {isLoading ? (
                <span className="flex items-center justify-center gap-2">
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Submitting...
                </span>
              ) : mediaPreviews.length === 0 ? (
                'Add at least one photo to submit'
              ) : (
                'Submit for Review'
              )}
            </button>
          </div>
        </form>
      </div>

      {submitted && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-[#052e16]/50 backdrop-blur-sm" aria-hidden="true" />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Listing submitted"
            className="relative w-full max-w-md bg-white rounded-2xl border border-[#bbf7d0] shadow-2xl p-6 sm:p-8 text-center space-y-5"
          >
            <div className="mx-auto grid place-items-center w-14 h-14 rounded-full bg-[#dcfce7] text-[#15803d]">
              <ShieldCheck className="w-7 h-7" />
            </div>
            <div className="space-y-2">
              <h2 className="font-display text-xl font-black text-[#0c1f13]">Listing submitted for review</h2>
              <p className="text-sm text-[#4b7a5e]">
                Admins will review it before it appears in the marketplace. We&apos;ll notify you as soon as it&apos;s approved.
              </p>
            </div>
            <div className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#f0fdf4] border border-[#bbf7d0] text-sm">
              <Clock className="w-4 h-4 text-[#15803d]" />
              <span className="text-[#4b7a5e]">Your current trust score</span>
              <strong className="text-[#15803d]">{submitted.trustScore.toFixed(1)} / 5</strong>
            </div>
            <p className="text-[11px] text-[#7ba58c]">
              Your trust score is calculated from real activity — completed sales, reviews, replies and account history. It updates automatically.
            </p>
            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                onClick={() => router.push(`/marketplace/${submitted.id}`)}
                className="flex-1 px-4 py-2.5 rounded-xl border border-[#bbf7d0] text-sm font-semibold text-[#4b7a5e] hover:bg-[#f7fdf9] transition-colors"
              >
                View my listing
              </button>
              <button
                type="button"
                onClick={() => router.push('/dashboard/seller')}
                className="flex-1 px-4 py-2.5 rounded-xl bg-[#16a34a] text-white text-sm font-semibold hover:bg-[#15803d] transition-colors"
              >
                Seller dashboard
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}