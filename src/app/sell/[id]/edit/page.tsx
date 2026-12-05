'use client';

import React, { useState, useEffect } from 'react';
import { upload } from '@vercel/blob/client';
import { useParams, useRouter } from 'next/navigation';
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
  Trash,
  Save,
  AlertTriangle,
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
  priceCentavos: z.number().int().positive('Price must be positive'),
  stock: z.number().int().min(1).default(1),
  slots: z.number().int().min(0).default(0),
  turnaroundDays: z.number().int().min(1).default(1),
  meetupSpotIds: z.array(z.string()).optional(),
  businessId: z.string().optional(),
  status: z.enum(['DRAFT', 'PENDING_REVIEW', 'ACTIVE', 'REJECTED', 'SOLD_OUT', 'HIDDEN', 'REMOVED']).optional(),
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

interface ListingMedia {
  id: string;
  url: string;
  kind: string;
  order: number;
}

interface ListingData {
  id: string;
  type: 'PRODUCT' | 'SERVICE';
  title: string;
  description: string;
  categoryId: string;
  condition: string;
  priceCentavos: number;
  stock: number;
  slots: number;
  turnaroundDays: number;
  meetupSpotIds: string[];
  businessId: string | null;
  status: string;
  rejectionReason: string | null;
  media: ListingMedia[];
}

export default function EditListingPage() {
  const params = useParams();
  const router = useRouter();
  const listingId = params.id as string;

  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [listingStatus, setListingStatus] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState<string | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [safeSpots, setSafeSpots] = useState<SafeSpot[]>([]);
  const [businesses, setBusinesses] = useState<Business[]>([]);
  // New (unsaved) media: previews for display + the actual File objects for upload.
  const [mediaPreviews, setMediaPreviews] = useState<(string | File)[]>([]);
  const [newMediaFiles, setNewMediaFiles] = useState<{ file: File; kind: 'IMAGE' | 'VIDEO' }[]>([]);
  const [existingMedia, setExistingMedia] = useState<ListingMedia[]>([]);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [deletingMediaIds, setDeletingMediaIds] = useState<Set<string>>(new Set());

  const {
    register,
    control,
    handleSubmit,
    watch,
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
      priceCentavos: 0,
      stock: 1,
      slots: 0,
      turnaroundDays: 1,
      meetupSpotIds: [],
      businessId: '',
      status: 'DRAFT',
    },
  });

  const selectedType = watch('type') === 'SERVICE' ? 'SERVICE' : 'PRODUCT';
  const currentStatus = watch('status');

  // Fetch listing data and related data on mount
  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      try {
        const [listingRes, catsRes, spotsRes, bizRes] = await Promise.all([
          fetch(`/api/listings/${listingId}`),
          fetch('/api/categories'),
          fetch('/api/safe-spots'),
          fetch('/api/user/businesses'),
        ]);

        if (!listingRes.ok) {
          const err = await listingRes.json();
          throw new Error(err.error || 'Failed to load listing');
        }

        const listingResult = await listingRes.json();
        const listing = listingResult.listing as ListingData;

        setListingStatus(listing.status);
        setRejectionReason(listing.rejectionReason ?? null);

        // Populate form with existing data
        reset({
          type: listing.type as 'PRODUCT' | 'SERVICE',
          title: listing.title,
          description: listing.description,
          categoryId: listing.categoryId,
          condition: listing.condition as 'NEW' | 'USED_GOOD' | 'USED_FAIR' | 'UPCYCLED' | 'DIGITAL',
          priceCentavos: listing.priceCentavos,
          stock: listing.stock,
          slots: listing.slots,
          turnaroundDays: listing.turnaroundDays,
          meetupSpotIds: listing.meetupSpotIds || [],
          businessId: listing.businessId || '',
          status: listing.status as ListingForm['status'],
        });

        setExistingMedia(listing.media || []);

        // Fetch reference data
        const cats = await catsRes.json();
        const spots = await spotsRes.json();
        const biz = await bizRes.json();
        setCategories(cats.categories || []);
        setSafeSpots(spots.spots || []);
        setBusinesses(biz.businesses || []);
      } catch (e: any) {
        setError(e.message || 'Failed to load listing');
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, [listingId, reset]);

  // Reset form when type changes
  useEffect(() => {
    if (watch('type')) {
      setValue('condition', selectedType === 'SERVICE' ? 'DIGITAL' : 'USED_GOOD');
      setValue('stock', 1);
      setValue('slots', 0);
      setValue('turnaroundDays', 1);
      setValue('priceCentavos', 0);
    }
  }, [selectedType, setValue, watch]);

  const handleMediaFiles = (files: FileList) => {
    const validFiles = Array.from(files).filter(f => {
      const isImage = f.type.startsWith('image/');
      const isVideo = f.type.startsWith('video/');
      return isImage || isVideo;
    });

    if (validFiles.length === 0) {
      setError('Only images and videos allowed');
      return;
    }

    // Count current media (existing + newly selected).
    const currentImages = existingMedia.filter(m => m.kind === 'IMAGE').length + newMediaFiles.filter(m => m.kind === 'IMAGE').length;
    const currentVideos = existingMedia.filter(m => m.kind === 'VIDEO').length + newMediaFiles.filter(m => m.kind === 'VIDEO').length;
    const newImages = validFiles.filter(f => f.type.startsWith('image/')).length;
    const newVideos = validFiles.filter(f => f.type.startsWith('video/')).length;

    if (currentImages + newImages > 6) {
      setError('Maximum 6 images allowed');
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
          setNewMediaFiles(prev => [...prev, { file, kind: 'IMAGE' }]);
        };
        reader.readAsDataURL(file);
      } else {
        setMediaPreviews(prev => [...prev, file]);
        setNewMediaFiles(prev => [...prev, { file, kind: 'VIDEO' }]);
      }
    });
    setError(null);
  };

  const removeMediaPreview = (index: number) => {
    setMediaPreviews(prev => prev.filter((_, i) => i !== index));
    setNewMediaFiles(prev => prev.filter((_, i) => i !== index));
  };

  const deleteExistingMedia = async (mediaId: string) => {
    setDeletingMediaIds(prev => new Set(prev).add(mediaId));
    try {
      const res = await fetch(`/api/upload?id=${mediaId}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete');
      setExistingMedia(prev => prev.filter(m => m.id !== mediaId));
    } catch (e) {
      setError('Failed to delete media');
    } finally {
      setDeletingMediaIds(prev => {
        const next = new Set(prev);
        next.delete(mediaId);
        return next;
      });
    }
  };

  const formatPrice = (centavos: number) => {
    return new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', minimumFractionDigits: 0 }).format(centavos / 100);
  };

  const onSubmit = async (data: ListingForm) => {
    setIsSaving(true);
    setError(null);

    try {
      const { businessId, ...listingData } = data;

      // Update listing
      const listingRes = await fetch(`/api/listings/${listingId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...listingData,
          // "" comes from the "no business" option; send null so the API clears it
          // instead of rejecting it as an invalid cuid.
          businessId: businessId || null,
        }),
      });

      const listingResult = await listingRes.json();
      if (!listingRes.ok) throw new Error(listingResult.error || 'Failed to update listing');

      // Upload new media files in selection order.
      let orderIndex = existingMedia.length;
      for (let i = 0; i < newMediaFiles.length; i++) {
        const item = newMediaFiles[i];
        const thisOrder = orderIndex++;
        let uploaded = false;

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
              order: thisOrder,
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
          if (uploaded) throw directErr;
        }

        if (!uploaded) {
          const formData = new FormData();
          formData.append('file', item.file);
          formData.append('type', item.kind);
          formData.append('listingId', listingId);
          formData.append('order', String(thisOrder));

          const uploadRes = await fetch('/api/upload', { method: 'POST', body: formData });
          if (!uploadRes.ok) {
            const err = await uploadRes.json().catch(() => ({}));
            throw new Error(err.error || 'A media file failed to upload. Please try again.');
          }
        }
      }

      router.push(`/marketplace/${listingId}`);
      router.refresh();
    } catch (e: any) {
      setError(e.message || 'Failed to update listing');
    } finally {
      setIsSaving(false);
    }
  };

  const filteredCategories = categories.filter(c => c.type === (selectedType === 'SERVICE' ? 'SERVICE' : 'MARKETPLACE'));

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#f5faf6] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-[#16a34a]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f5faf6] px-4 py-8">
      <div className="max-w-3xl mx-auto">
        {/* Header */}
        <div className="mb-6 flex items-center gap-4">
          <Link href={`/marketplace/${listingId}`} className="p-2 text-[#4b7a5e] hover:text-[#16a34a] rounded-lg hover:bg-[#f0fdf4] transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="font-display text-2xl font-black text-[#0c1f13]">Edit Listing</h1>
            <p className="text-sm text-[#4b7a5e]">Changes to item details are reviewed by an admin before going live again</p>
          </div>
        </div>

        {listingStatus === 'REJECTED' && (
          <div className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-2" role="alert">
            <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">An admin asked for changes</p>
              <p className="text-xs mt-1">{rejectionReason || 'Update the details below, then save to resubmit for review.'}</p>
            </div>
          </div>
        )}

        {listingStatus === 'PENDING_REVIEW' && (
          <div className="mb-6 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm flex items-start gap-2">
            <Clock className="w-5 h-5 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Waiting for admin review</p>
              <p className="text-xs mt-1">This listing is not visible in the marketplace yet.</p>
            </div>
          </div>
        )}

        {error && (
          <div className="mb-6 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-2" role="alert">
            <span className="flex-shrink-0">⚠</span>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
          {/* Type Selector */}
          <div>
            <label className="block text-sm font-medium text-[#0c1f13] mb-2">Listing Type</label>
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
              disabled={isSaving}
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
              disabled={isSaving}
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
              disabled={isSaving}
            />
            {errors.description && (
              <p className="mt-1.5 text-xs text-rose-600" role="alert">{errors.description.message}</p>
            )}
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
            <label htmlFor="priceCentavos" className="block text-sm font-medium text-[#0c1f13] mb-1.5 flex items-center gap-1">
              <DollarSign className="w-4 h-4" />
              Price (PHP) <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#4b7a5e] font-mono-data">₱</span>
              <input
                {...register('priceCentavos', { valueAsNumber: true })}
                type="number"
                id="priceCentavos"
                min="1"
                step="100"
                className={cn(
                  'w-full pl-8 pr-4 py-2.5 rounded-xl border bg-white text-sm transition-colors',
                  'focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]',
                  errors.priceCentavos ? 'border-rose-300' : 'border-[#bbf7d0]'
                )}
                placeholder="0"
                disabled={isSaving}
              />
            </div>
            {errors.priceCentavos && (
              <p className="mt-1.5 text-xs text-rose-600" role="alert">{errors.priceCentavos.message}</p>
            )}
            <p className="mt-1 text-[11px] text-[#4b7a5e]">Current: {formatPrice(watch('priceCentavos') || 0)}</p>
          </div>

          {/* Product-specific fields */}
          {selectedType === 'PRODUCT' && (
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
                disabled={isSaving}
              />
              {errors.stock && (
                <p className="mt-1.5 text-xs text-rose-600" role="alert">{errors.stock.message}</p>
              )}
            </div>
          )}

          {/* Service-specific fields */}
          {selectedType === 'SERVICE' && (
            <>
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
                  disabled={isSaving}
                />
                {errors.slots && (
                  <p className="mt-1.5 text-xs text-rose-600" role="alert">{errors.slots.message}</p>
                )}
                <p className="mt-1 text-[11px] text-[#4b7a5e]">Number of concurrent orders you can accept. 0 = unlimited.</p>
              </div>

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
                  disabled={isSaving}
                />
                {errors.turnaroundDays && (
                  <p className="mt-1.5 text-xs text-rose-600" role="alert">{errors.turnaroundDays.message}</p>
                )}
              </div>
            </>
          )}

          {/* Meetup Spots */}
          <div>
            <label className="block text-sm font-medium text-[#0c1f13] mb-1.5 flex items-center gap-1">
              <MapPin className="w-4 h-4" />
              Preferred Meetup Spots
            </label>
            <p className="text-xs text-[#4b7a5e] mb-2">Select one or more safe spots where you prefer to meet buyers</p>
            <div className="flex flex-wrap gap-2">
              {safeSpots.map(spot => (
                <label key={spot.id} className={cn(
                  'px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer',
                  watch('meetupSpotIds')?.includes(spot.id)
                    ? 'bg-[#16a34a] text-white border-[#16a34a]'
                    : 'bg-white text-[#4b7a5e] border-[#bbf7d0] hover:border-[#16a34a]'
                )}>
                  <input
                    type="checkbox"
                    value={spot.id}
                    checked={watch('meetupSpotIds')?.includes(spot.id) || false}
                    onChange={e => {
                      const current = watch('meetupSpotIds') || [];
                      if (e.target.checked) {
                        setValue('meetupSpotIds', [...current, spot.id]);
                      } else {
                        setValue('meetupSpotIds', current.filter((id: string) => id !== spot.id));
                      }
                    }}
                    className="sr-only"
                    disabled={isSaving}
                  />
                  {spot.name}
                </label>
              ))}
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
                disabled={isSaving}
              >
                <option value="">— List as personal, not under a business —</option>
                {businesses.map(biz => (
                  <option key={biz.id} value={biz.id}>{biz.name}</option>
                ))}
              </select>
            </div>
          )}

          {/* Status */}
          <div>
            <label htmlFor="status" className="block text-sm font-medium text-[#0c1f13] mb-1.5 flex items-center gap-1">
              <ShieldCheck className="w-4 h-4" />
              Status
            </label>
            <select
              {...register('status')}
              id="status"
              className={cn(
                'w-full px-4 py-2.5 rounded-xl border bg-white text-sm transition-colors',
                'focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]',
                'border-[#bbf7d0]'
              )}
              disabled={isSaving}
            >
              <option value="DRAFT">Draft</option>
              <option value="PENDING_REVIEW">Submit for review</option>
              <option value="HIDDEN">Hidden (off marketplace)</option>
              <option value="SOLD_OUT">Sold Out</option>
              {currentStatus === 'ACTIVE' && <option value="ACTIVE">Active (live)</option>}
              {currentStatus === 'REJECTED' && <option value="REJECTED">Needs changes</option>}
              {currentStatus === 'REMOVED' && <option value="REMOVED">Removed</option>}
            </select>
            <p className="mt-1 text-[11px] text-[#4b7a5e]">
              Draft, Hidden, and Sold Out keep your listing off the marketplace. Saving any change to
              the item details sends it back to the admin review queue.
            </p>
          </div>

          {/* Existing Media */}
          {(existingMedia.length > 0 || mediaPreviews.length > 0) && (
            <div className="pt-4 border-t border-[#bbf7d0]/60">
              <label className="block text-sm font-medium text-[#0c1f13] mb-2 flex items-center gap-1">
                <ImageIcon className="w-4 h-4" />
                Current Media
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {existingMedia.map((media, index) => (
                  <div key={media.id} className="relative aspect-square rounded-lg overflow-hidden bg-gray-100">
                    {media.kind === 'VIDEO' ? (
                      <video src={media.url} className="w-full h-full object-cover" muted />
                    ) : (
                      <img src={media.url} alt={`Media ${index + 1}`} className="w-full h-full object-cover" />
                    )}
                    {deletingMediaIds.has(media.id) ? (
                      <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                        <Loader2 className="w-6 h-6 animate-spin text-white" />
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => deleteExistingMedia(media.id)}
                        className="absolute top-1 right-1 p-1 rounded-full bg-rose-500 text-white hover:bg-rose-600 transition-colors"
                        aria-label="Remove media"
                      >
                        <Trash className="w-4 h-4" />
                      </button>
                    )}
                    <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-black/50 text-white capitalize">
                      {media.kind.toLowerCase()}
                    </span>
                  </div>
                ))}
                {mediaPreviews.map((media, index) => (
                  <div key={`new-${index}`} className="relative aspect-square rounded-lg overflow-hidden bg-gray-100">
                    {typeof media === 'string' ? (
                      <img src={media} alt={`New preview ${index + 1}`} className="w-full h-full object-cover" />
                    ) : media.type.startsWith('video/') ? (
                      <video src={URL.createObjectURL(media)} className="w-full h-full object-cover" muted />
                    ) : (
                      <img src={URL.createObjectURL(media)} alt={`New preview ${index + 1}`} className="w-full h-full object-cover" />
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
                      {index + 1 + existingMedia.length}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Media Upload */}
          <div className="pt-4 border-t border-[#bbf7d0]/60">
            <label className="block text-sm font-medium text-[#0c1f13] mb-2 flex items-center gap-1">
              <Upload className="w-4 h-4" />
              Add More Photos & Video
            </label>
            <p className="text-xs text-[#4b7a5e] mb-3">
              {selectedType === 'PRODUCT'
                ? 'Upload 1–6 photos (JPG, PNG, WebP). Drag to reorder.'
                : 'Upload 1–6 photos + optional 1 video (MP4, WebM, max 30s/25MB).'}
            </p>

            <div
              className={cn(
                'border-2 border-dashed rounded-xl p-6 transition-colors relative',
                uploadingMedia ? 'opacity-50' : ''
              )}
              onDragOver={e => { e.preventDefault(); e.currentTarget.classList.add('border-[#16a34a]', 'bg-[#f0fdf4]'); }}
              onDragLeave={e => { e.currentTarget.classList.remove('border-[#16a34a]', 'bg-[#f0fdf4]'); }}
              onDrop={e => {
                e.preventDefault();
                e.currentTarget.classList.remove('border-[#16a34a]', 'bg-[#f0fdf4]');
                handleMediaFiles(e.dataTransfer.files);
              }}
            >
              <input
                type="file"
                accept="image/*,video/*"
                multiple
                onChange={e => handleMediaFiles(e.target.files!)}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                disabled={isSaving || uploadingMedia}
              />

              <div className="text-center space-y-2">
                <Upload className="w-10 h-10 text-[#bbf7d0] mx-auto" />
                <p className="text-sm text-[#4b7a5e]">Drag & drop or click to upload</p>
                <p className="text-[11px] text-[#4b7a5e]">
                  {selectedType === 'PRODUCT' ? 'Up to 6 images (JPG, PNG, WebP, max 5MB each)' : 'Up to 6 images + 1 video (MP4, WebM, max 30s/25MB)'}
                </p>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="pt-4 border-t border-[#bbf7d0]/60 flex gap-3">
            <Link
              href={`/marketplace/${listingId}`}
              className="flex-1 px-5 py-3 rounded-xl border border-[#bbf7d0] text-center text-sm font-semibold text-[#4b7a5e] hover:border-[#16a34a] hover:text-[#16a34a] transition-colors"
            >
              Cancel
            </Link>
            <button
              type="button"
              onClick={async () => {
                setIsSaving(true);
                try {
                  const res = await fetch(`/api/listings/${listingId}`, { method: 'DELETE' });
                  if (!res.ok) throw new Error('Failed to delete');
                  router.push('/dashboard/seller');
                  router.refresh();
                } catch (e) {
                  setError('Failed to delete listing');
                } finally {
                  setIsSaving(false);
                }
              }}
              className="px-5 py-3 rounded-xl border border-rose-300 text-rose-600 font-semibold text-sm hover:bg-rose-50 transition-colors"
            >
              <Trash2 className="w-4 h-4 mr-2 inline" />
              Delete
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className={cn(
                'flex-1 px-5 py-3 rounded-xl font-semibold text-sm transition-all shadow-sm',
                'focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:ring-offset-2',
                isSaving
                  ? 'bg-[#16a34a]/70 text-white cursor-not-allowed'
                  : 'bg-[#16a34a] text-white hover:bg-[#15803d]'
              )}
            >
              {isSaving ? (
                <span className="flex items-center justify-center gap-2">
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Saving...
                </span>
              ) : (
                <>
                  <Save className="w-4 h-4 mr-2 inline" />
                  Save Changes
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}