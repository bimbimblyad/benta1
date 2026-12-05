'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import Link from 'next/link';
import { Loader2, ShieldCheck, Calendar, MapPin, X, ArrowLeft, Building2, Image as ImageIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

const EVENT_TYPES = [
  { value: 'PRODUCT_LAUNCH', label: 'Product Launch', desc: 'Launch event for a new product or service', icon: '🚀' },
  { value: 'CAMPUS_PROMO', label: 'Campus Promotion', desc: 'Promotional event for campus-wide awareness', icon: '📢' },
];

const createEventSchema = z.object({
  title: z.string().min(3, 'Title must be at least 3 characters').max(100),
  description: z.string().min(10, 'Description must be at least 10 characters').max(5000),
  type: z.enum(['PRODUCT_LAUNCH', 'CAMPUS_PROMO']),
  startsAt: z.string().min(1, 'Start date/time is required'),
  endsAt: z.string().min(1, 'End date/time is required'),
  locationTag: z.string().min(1, 'Location is required').max(200),
  spotId: z.string().optional(),
  businessId: z.string().optional(),
}).refine((data) => new Date(data.startsAt) < new Date(data.endsAt), {
  message: 'End time must be after start time',
  path: ['endsAt'],
});

type EventForm = z.infer<typeof createEventSchema>;

interface SafeSpot {
  id: string;
  name: string;
  note: string;
  hours: string | null;
}

interface Business {
  id: string;
  name: string;
  slug: string;
}

export function NewEventForm() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [safeSpots, setSafeSpots] = useState<SafeSpot[]>([]);
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [bannerPreview, setBannerPreview] = useState<string | null>(null);
  const [bannerFile, setBannerFile] = useState<File | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<EventForm>({
    resolver: zodResolver(createEventSchema),
    defaultValues: {
      title: '',
      description: '',
      type: 'PRODUCT_LAUNCH',
      startsAt: '',
      endsAt: '',
      locationTag: '',
      spotId: '',
      businessId: '',
    },
  });

  const selectedType = watch('type');

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [spotsRes, bizRes] = await Promise.all([
          fetch('/api/safe-spots'),
          fetch('/api/user/businesses'),
        ]);
        const spots = await spotsRes.json();
        const biz = await bizRes.json();
        setSafeSpots(spots.spots || []);
        setBusinesses(biz.businesses || []);
      } catch (e) {
        console.error('Failed to fetch form data:', e);
      }
    };
    fetchData();
  }, []);

  const handleBannerChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Only images allowed for banner');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Banner must be less than 5MB');
      return;
    }
    setBannerFile(file);
    const reader = new FileReader();
    reader.onload = (ev) => setBannerPreview(ev.target?.result as string);
    reader.readAsDataURL(file);
    setError(null);
  };

  const removeBanner = () => {
    setBannerPreview(null);
    setBannerFile(null);
  };

  const onSubmit = async (data: EventForm) => {
    setIsLoading(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append('title', data.title);
      formData.append('description', data.description);
      formData.append('type', data.type);
      formData.append('startsAt', data.startsAt);
      formData.append('endsAt', data.endsAt);
      formData.append('locationTag', data.locationTag);
      if (data.spotId) formData.append('spotId', data.spotId);
      if (data.businessId) formData.append('businessId', data.businessId);
      if (bannerFile) formData.append('banner', bannerFile);

      const res = await fetch('/api/events', {
        method: 'POST',
        body: formData,
      });

      const result = await res.json();

      if (!res.ok) throw new Error(result.error || 'Failed to create event');

      router.push(`/events/${result.event.id}`);
      router.refresh();
    } catch (e: any) {
      setError(e.message || 'Failed to create event');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f5faf6] px-4 py-8">
      <div className="max-w-2xl mx-auto">
        <div className="mb-6 flex items-center gap-4">
          <Link href="/events" className="p-2 text-[#4b7a5e] hover:text-[#16a34a] rounded-lg hover:bg-[#f0fdf4] transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="font-display text-2xl font-black text-[#0c1f13]">Create Event</h1>
            <p className="text-sm text-[#4b7a5e]">Organize a campus event or promotion</p>
          </div>
        </div>

        {error && (
          <div className="mb-6 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-2" role="alert">
            <span className="flex-shrink-0">⚠</span>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
          <div className="bg-white rounded-2xl border border-[#bbf7d0] p-6">
            <h2 className="font-display text-lg font-bold text-[#0c1f13] mb-4 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#16a34a]" />
              Event Type
            </h2>
            <div className="grid grid-cols-2 gap-3">
              {EVENT_TYPES.map((type) => (
                <button
                  key={type.value}
                  type="button"
                  onClick={() => setValue('type', type.value as any)}
                  className={cn(
                    'p-4 rounded-xl border-2 text-left transition-all',
                    selectedType === type.value
                      ? 'border-[#16a34a] bg-[#f0fdf4]'
                      : 'border-[#bbf7d0] hover:border-[#16a34a] hover:bg-[#f0fdf4]'
                  )}
                >
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">{type.icon}</span>
                    <div>
                      <p className="font-semibold text-sm text-[#0c1f13]">{type.label}</p>
                      <p className="text-[11px] text-[#4b7a5e] mt-0.5">{type.desc}</p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#bbf7d0] p-6 space-y-5">
            <h2 className="font-display text-lg font-bold text-[#0c1f13] flex items-center gap-2">
              <ImageIcon className="w-5 h-5 text-[#16a34a]" />
              Basic Information
            </h2>

            <div>
              <label htmlFor="title" className="block text-sm font-medium text-[#0c1f13] mb-1.5">
                Event Title <span className="text-rose-500">*</span>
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
                placeholder="e.g., TAU Student Bazaar 2026"
                disabled={isLoading}
              />
              {errors.title && <p className="mt-1.5 text-xs text-rose-600" role="alert">{errors.title.message}</p>}
            </div>

            <div>
              <label htmlFor="description" className="block text-sm font-medium text-[#0c1f13] mb-1.5">
                Description <span className="text-rose-500">*</span>
              </label>
              <textarea
                {...register('description')}
                id="description"
                rows={4}
                className={cn(
                  'w-full px-4 py-2.5 rounded-xl border bg-white text-sm transition-colors resize-none',
                  'focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]',
                  errors.description ? 'border-rose-300' : 'border-[#bbf7d0]'
                )}
                placeholder="Describe your event: what's happening, who should attend, what to expect..."
                disabled={isLoading}
              />
              {errors.description && <p className="mt-1.5 text-xs text-rose-600" role="alert">{errors.description.message}</p>}
              <p className="mt-1 text-[11px] text-[#4b7a5e]">Minimum 10 characters. Be detailed to attract attendees.</p>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#bbf7d0] p-6 space-y-5">
            <h2 className="font-display text-lg font-bold text-[#0c1f13] flex items-center gap-2">
              <Calendar className="w-5 h-5 text-[#16a34a]" />
              Date, Time & Location
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="startsAt" className="block text-sm font-medium text-[#0c1f13] mb-1.5">
                  Start Date & Time <span className="text-rose-500">*</span>
                </label>
                <input
                  {...register('startsAt')}
                  type="datetime-local"
                  id="startsAt"
                  min={new Date().toISOString().slice(0, 16)}
                  className={cn(
                    'w-full px-4 py-2.5 rounded-xl border bg-white text-sm transition-colors',
                    'focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]',
                    errors.startsAt ? 'border-rose-300' : 'border-[#bbf7d0]'
                  )}
                  disabled={isLoading}
                />
                {errors.startsAt && <p className="mt-1.5 text-xs text-rose-600" role="alert">{errors.startsAt.message}</p>}
              </div>

              <div>
                <label htmlFor="endsAt" className="block text-sm font-medium text-[#0c1f13] mb-1.5">
                  End Date & Time <span className="text-rose-500">*</span>
                </label>
                <input
                  {...register('endsAt')}
                  type="datetime-local"
                  id="endsAt"
                  min={new Date().toISOString().slice(0, 16)}
                  className={cn(
                    'w-full px-4 py-2.5 rounded-xl border bg-white text-sm transition-colors',
                    'focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]',
                    errors.endsAt ? 'border-rose-300' : 'border-[#bbf7d0]'
                  )}
                  disabled={isLoading}
                />
                {errors.endsAt && <p className="mt-1.5 text-xs text-rose-600" role="alert">{errors.endsAt.message}</p>}
              </div>
            </div>

            <div>
              <label htmlFor="locationTag" className="block text-sm font-medium text-[#0c1f13] mb-1.5 flex items-center gap-1">
                <MapPin className="w-4 h-4" />
                Location Name <span className="text-rose-500">*</span>
              </label>
              <input
                {...register('locationTag')}
                type="text"
                id="locationTag"
                className={cn(
                  'w-full px-4 py-2.5 rounded-xl border bg-white text-sm transition-colors',
                  'focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]',
                  errors.locationTag ? 'border-rose-300' : 'border-[#bbf7d0]'
                )}
                placeholder="e.g., Administration Building, Main Gate Guard Post, etc."
                disabled={isLoading}
              />
              {errors.locationTag && <p className="mt-1.5 text-xs text-rose-600" role="alert">{errors.locationTag.message}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-[#0c1f13] mb-1.5 flex items-center gap-1">
                <ShieldCheck className="w-4 h-4" />
                Safe Meetup Spot (Optional)
              </label>
              <p className="text-xs text-[#4b7a5e] mb-3">Select a verified campus safe spot for meetups during the event</p>
              <div className="flex flex-wrap gap-2">
                {safeSpots.map((spot) => (
                  <label
                    key={spot.id}
                    className={cn(
                      'px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer',
                      watch('spotId') === spot.id
                        ? 'bg-[#16a34a] text-white border-[#16a34a]'
                        : 'bg-white text-[#4b7a5e] border-[#bbf7d0] hover:border-[#16a34a]'
                    )}
                  >
                    <input
                      type="checkbox"
                      value={spot.id}
                      checked={watch('spotId') === spot.id}
                      onChange={(e) => setValue('spotId', e.target.checked ? spot.id : '')}
                      className="sr-only"
                      disabled={isLoading}
                    />
                    {spot.name}
                  </label>
                ))}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#bbf7d0] p-6 space-y-5">
            <h2 className="font-display text-lg font-bold text-[#0c1f13] flex items-center gap-2">
              <Building2 className="w-5 h-5 text-[#16a34a]" />
              Organizer & Banner
            </h2>

            {businesses.length > 0 && (
              <div>
                <label htmlFor="businessId" className="block text-sm font-medium text-[#0c1f13] mb-1.5 flex items-center gap-1">
                  <Building2 className="w-4 h-4" />
                  Student Business (Optional)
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
                  <option value="">— Not linked to a business —</option>
                  {businesses.map((biz) => (
                    <option key={biz.id} value={biz.id}>{biz.name}</option>
                  ))}
                </select>
                <p className="mt-1 text-[11px] text-[#4b7a5e]">If selected, the event will appear under that business profile.</p>
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-[#0c1f13] mb-2 flex items-center gap-1">
                <ImageIcon className="w-4 h-4" />
                Event Banner (Optional)
              </label>
              <p className="text-xs text-[#4b7a5e] mb-3">Recommended 16:9 ratio, max 5MB (JPG, PNG, WebP)</p>

              <div
                className={cn(
                  'relative aspect-video border-2 border-dashed rounded-xl p-6 transition-colors',
                  bannerPreview ? 'border-transparent' : 'border-[#bbf7d0] hover:border-[#16a34a]'
                )}
                onDragOver={(e) => { e.preventDefault(); e.currentTarget.classList.add('border-[#16a34a]', 'bg-[#f0fdf4]'); }}
                onDragLeave={(e) => { e.currentTarget.classList.remove('border-[#16a34a]', 'bg-[#f0fdf4]'); }}
                onDrop={(e) => {
                  e.preventDefault();
                  e.currentTarget.classList.remove('border-[#16a34a]', 'bg-[#f0fdf4]');
                  handleBannerChange({ target: { files: e.dataTransfer.files } } as any);
                }}
              >
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleBannerChange}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  disabled={isLoading}
                />

                {bannerPreview ? (
                  <>
                    <img src={bannerPreview} alt="Banner preview" className="w-full h-full object-cover rounded-lg" />
                    <button type="button" onClick={removeBanner} className="absolute top-2 right-2 p-1 rounded-full bg-rose-500 text-white hover:bg-rose-600 transition-colors">
                      <X className="w-4 h-4" />
                    </button>
                  </>
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center space-y-2">
                    <ImageIcon className="w-10 h-10 text-[#bbf7d0]" />
                    <p className="text-sm text-[#4b7a5e]">Click or drag & drop to upload</p>
                    <p className="text-[11px] text-[#4b7a5e]">16:9 ratio recommended</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-[#bbf7d0]/60 flex gap-3">
            <Link
              href="/events"
              className="flex-1 px-5 py-3 rounded-xl border border-[#bbf7d0] text-center text-sm font-semibold text-[#4b7a5e] hover:border-[#16a34a] hover:text-[#16a34a] transition-colors"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={isLoading}
              className={cn(
                'flex-1 px-5 py-3 rounded-xl font-semibold text-sm transition-all shadow-sm',
                'focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:ring-offset-2',
                isLoading
                  ? 'bg-[#16a34a]/70 text-white cursor-not-allowed'
                  : 'bg-[#16a34a] text-white hover:bg-[#15803d]'
              )}
            >
              {isLoading ? (
                <span className="flex items-center justify-center gap-2">
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Creating Event...
                </span>
              ) : (
                'Create Event'
              )}
            </button>
          </div>
        </form>

        <div className="p-3 rounded-lg bg-[#f0fdf4] border border-[#bbf7d0] text-xs text-[#15803d] mt-6">
          <p className="font-semibold mb-1">Event Guidelines:</p>
          <ul className="list-disc list-inside space-y-1">
            <li>Admin posts publish immediately; member submissions appear after admin approval</li>
            <li>Use a verified Safe Spot for any meetups/transactions</li>
            <li>No academic work, exam answers, or assignment completion events</li>
            <li>Students can view and like published events</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
