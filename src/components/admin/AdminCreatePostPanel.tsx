'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ImagePlus,
  Loader2,
  MapPin,
  Megaphone,
  PlusCircle,
  Rocket,
  ShoppingBag,
  Store,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';

type PostKind =
  | 'PRODUCT_LAUNCH'
  | 'CAMPUS_PROMO'
  | 'BUSINESS_PROMOTION';

const POST_KINDS: Array<{
  value: PostKind;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    value: 'PRODUCT_LAUNCH',
    label: 'Product Launch',
    description: 'Announce a new product, service, or stall opening.',
    icon: Rocket,
  },
  {
    value: 'CAMPUS_PROMO',
    label: 'Campus Promotion',
    description: 'Share a campus-wide promo, bazaar, or activity.',
    icon: Megaphone,
  },
  {
    value: 'BUSINESS_PROMOTION',
    label: 'Business Promotion',
    description: 'Publish a poster, video, or announcement for a business.',
    icon: Store,
  },
];

const PROMO_CONTENT_TYPES = [
  { value: 'POSTER', label: 'Poster' },
  { value: 'VIDEO', label: 'Video' },
  { value: 'ANNOUNCEMENT', label: 'Announcement' },
  { value: 'PRODUCT', label: 'Product' },
];

interface SafeSpotOption {
  id: string;
  name: string;
}

interface BusinessOption {
  id: string;
  name: string;
}

const inputClass =
  'w-full px-4 py-2.5 rounded-xl border border-[#bbf7d0] bg-white text-sm text-[#0c1f13] focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]';

function toLocalInputValue(date: Date) {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

// Events only appear on the public calendar once they have started, so give
// them a future start by default. Business promotions go live immediately.
function defaultEventStart() {
  return toLocalInputValue(new Date(Date.now() + 60 * 60 * 1000));
}

function defaultEventEnd() {
  return toLocalInputValue(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000 + 60 * 60 * 1000));
}

function defaultPromotionStart() {
  return toLocalInputValue(new Date());
}

function defaultPromotionEnd() {
  return toLocalInputValue(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000));
}

export default function AdminCreatePostPanel() {
  const router = useRouter();
  const [open, setOpen] = useState(true);
  const [kind, setKind] = useState<PostKind>('PRODUCT_LAUNCH');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [startsAt, setStartsAt] = useState(defaultEventStart);
  const [endsAt, setEndsAt] = useState(defaultEventEnd);
  const [datesFollowKind, setDatesFollowKind] = useState(true);
  const [locationTag, setLocationTag] = useState('');
  const [spotId, setSpotId] = useState('');
  const [businessId, setBusinessId] = useState('');
  const [banner, setBanner] = useState<File | null>(null);
  const [promoType, setPromoType] = useState('POSTER');
  const [promoMedia, setPromoMedia] = useState<File | null>(null);
  const [safeSpots, setSafeSpots] = useState<SafeSpotOption[]>([]);
  const [businesses, setBusinesses] = useState<BusinessOption[]>([]);
  const [listsLoaded, setListsLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const isBusinessPromotion = kind === 'BUSINESS_PROMOTION';

  useEffect(() => {
    if (!open || listsLoaded) return;

    let cancelled = false;
    const loadLists = async () => {
      try {
        const [spotsRes, businessesRes] = await Promise.all([
          fetch('/api/safe-spots'),
          fetch('/api/businesses?limit=100'),
        ]);
        const spotsJson = await spotsRes.json().catch(() => ({}));
        const businessesJson = await businessesRes.json().catch(() => ({}));

        if (cancelled) return;
        setSafeSpots(Array.isArray(spotsJson.spots) ? spotsJson.spots : []);
        setBusinesses(
          Array.isArray(businessesJson.businesses)
            ? businessesJson.businesses.map((business: any) => ({
                id: business.id,
                name: business.name,
              }))
            : []
        );
        setListsLoaded(true);
      } catch {
        if (!cancelled) setListsLoaded(true);
      }
    };

    void loadLists();
    return () => {
      cancelled = true;
    };
  }, [open, listsLoaded]);

  const resetFields = () => {
    setTitle('');
    setDescription('');
    setLocationTag('');
    setSpotId('');
    setBusinessId('');
    setBanner(null);
    setPromoMedia(null);
    setDatesFollowKind(true);
    if (isBusinessPromotion) {
      setStartsAt(defaultPromotionStart());
      setEndsAt(defaultPromotionEnd());
    } else {
      setStartsAt(defaultEventStart());
      setEndsAt(defaultEventEnd());
    }
  };

  const selectKind = (nextKind: PostKind) => {
    setKind(nextKind);
    setError('');
    setSuccess('');
    setBanner(null);
    setPromoMedia(null);

    if (datesFollowKind) {
      if (nextKind === 'BUSINESS_PROMOTION') {
        setStartsAt(defaultPromotionStart());
        setEndsAt(defaultPromotionEnd());
      } else {
        setStartsAt(defaultEventStart());
        setEndsAt(defaultEventEnd());
      }
    }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setSuccess('');

    if (!title.trim()) {
      setError('Please enter a post title.');
      return;
    }
    if (!startsAt || !endsAt) {
      setError('Please choose the start and end date/time.');
      return;
    }
    if (new Date(startsAt) >= new Date(endsAt)) {
      setError('The end date/time must be after the start date/time.');
      return;
    }
    if (!isBusinessPromotion && description.trim().length < 10) {
      setError('The description must be at least 10 characters.');
      return;
    }
    if (!isBusinessPromotion && !locationTag.trim()) {
      setError('Please enter the event location.');
      return;
    }

    setBusy(true);

    try {
      const formData = new FormData();
      formData.append('title', title.trim());

      let endpoint = '/api/events';

      if (isBusinessPromotion) {
        endpoint = '/api/promotions';
        formData.append('type', promoType);
        formData.append('startsAt', new Date(startsAt).toISOString());
        formData.append('endsAt', new Date(endsAt).toISOString());
        if (businessId) {
          formData.append('targetType', 'BUSINESS');
          formData.append('targetId', businessId);
        }
        if (promoMedia) formData.append('media', promoMedia);
      } else {
        formData.append('description', description.trim());
        formData.append('type', kind);
        formData.append('startsAt', startsAt);
        formData.append('endsAt', endsAt);
        formData.append('locationTag', locationTag.trim());
        if (spotId) formData.append('spotId', spotId);
        if (businessId) formData.append('businessId', businessId);
        if (banner) formData.append('banner', banner);
      }

      const response = await fetch(endpoint, { method: 'POST', body: formData });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || 'Failed to create post');
      }

      setSuccess(
        isBusinessPromotion
          ? 'Business promotion published. It is now visible on the Promotions page.'
          : 'Event post published. It is now visible on the Events page.'
      );
      resetFields();
      router.refresh();
    } catch (err: any) {
      setError(err?.message || 'Failed to create post');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="bg-white rounded-2xl border border-[#bbf7d0] overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="w-full p-5 flex items-center justify-between gap-3 text-left hover:bg-[#f0fdf4]/60 transition-colors"
      >
        <span className="flex items-center gap-2">
          <PlusCircle className="w-5 h-5 text-[#15803d]" />
          <span>
            <span className="block font-display text-lg font-bold text-[#0c1f13]">Create Post</span>
            <span className="block text-xs text-[#4b7a5e] mt-0.5">
              Publish product launches, campus promotions, and business promotions.
            </span>
          </span>
        </span>
        <ChevronDown
          className={cn(
            'w-5 h-5 text-[#4b7a5e] shrink-0 transition-transform',
            open && 'rotate-180'
          )}
        />
      </button>

      {open && (
        <form onSubmit={submit} className="border-t border-[#bbf7d0] p-5 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {POST_KINDS.map((option) => {
              const Icon = option.icon;
              const selected = kind === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => selectKind(option.value)}
                  className={cn(
                    'p-4 rounded-xl border-2 text-left transition-all',
                    selected
                      ? 'border-[#16a34a] bg-[#f0fdf4]'
                      : 'border-[#bbf7d0] hover:border-[#16a34a] hover:bg-[#f0fdf4]/60'
                  )}
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={cn(
                        'w-9 h-9 rounded-lg flex items-center justify-center shrink-0',
                        selected ? 'bg-[#16a34a] text-white' : 'bg-[#dcfce7] text-[#15803d]'
                      )}
                    >
                      <Icon className="w-5 h-5" />
                    </span>
                    <span>
                      <span className="block font-semibold text-sm text-[#0c1f13]">{option.label}</span>
                      <span className="block text-[11px] text-[#4b7a5e] mt-0.5 leading-snug">
                        {option.description}
                      </span>
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block sm:col-span-2">
              <span className="block text-xs font-semibold text-[#4b7a5e] mb-1">Post title</span>
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                required
                minLength={3}
                maxLength={100}
                placeholder={
                  isBusinessPromotion
                    ? 'e.g. Weekend promo at TAU Agribusiness'
                    : 'e.g. TAU Student Bazaar 2026'
                }
                className={inputClass}
                disabled={busy}
              />
            </label>

            {!isBusinessPromotion && (
              <label className="block sm:col-span-2">
                <span className="block text-xs font-semibold text-[#4b7a5e] mb-1">Description</span>
                <textarea
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  required
                  minLength={10}
                  maxLength={5000}
                  rows={4}
                  placeholder="What is happening, who should attend, and what should they expect?"
                  className={`${inputClass} resize-none`}
                  disabled={busy}
                />
                <span className="block text-[11px] text-[#4b7a5e] mt-1">Minimum 10 characters.</span>
              </label>
            )}

            <label className="block">
              <span className="block text-xs font-semibold text-[#4b7a5e] mb-1">Starts</span>
              <input
                type="datetime-local"
                value={startsAt}
                onChange={(event) => {
                  setStartsAt(event.target.value);
                  setDatesFollowKind(false);
                }}
                required
                className={inputClass}
                disabled={busy}
              />
            </label>

            <label className="block">
              <span className="block text-xs font-semibold text-[#4b7a5e] mb-1">Ends</span>
              <input
                type="datetime-local"
                value={endsAt}
                onChange={(event) => {
                  setEndsAt(event.target.value);
                  setDatesFollowKind(false);
                }}
                required
                className={inputClass}
                disabled={busy}
              />
            </label>

            {isBusinessPromotion ? (
              <>
                <label className="block">
                  <span className="block text-xs font-semibold text-[#4b7a5e] mb-1">Content type</span>
                  <select
                    value={promoType}
                    onChange={(event) => setPromoType(event.target.value)}
                    className={inputClass}
                    disabled={busy}
                  >
                    {PROMO_CONTENT_TYPES.map((type) => (
                      <option key={type.value} value={type.value}>
                        {type.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="block text-xs font-semibold text-[#4b7a5e] mb-1 flex items-center gap-1">
                    <Building2 className="w-3.5 h-3.5" /> Related business (optional)
                  </span>
                  <select
                    value={businessId}
                    onChange={(event) => setBusinessId(event.target.value)}
                    className={inputClass}
                    disabled={busy}
                  >
                    <option value="">— General promotion —</option>
                    {businesses.map((business) => (
                      <option key={business.id} value={business.id}>
                        {business.name}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            ) : (
              <>
                <label className="block">
                  <span className="block text-xs font-semibold text-[#4b7a5e] mb-1 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" /> Location
                  </span>
                  <input
                    value={locationTag}
                    onChange={(event) => setLocationTag(event.target.value)}
                    required
                    maxLength={200}
                    placeholder="e.g. Administration Building"
                    className={inputClass}
                    disabled={busy}
                  />
                </label>

                <label className="block">
                  <span className="block text-xs font-semibold text-[#4b7a5e] mb-1 flex items-center gap-1">
                    <Building2 className="w-3.5 h-3.5" /> Related business (optional)
                  </span>
                  <select
                    value={businessId}
                    onChange={(event) => setBusinessId(event.target.value)}
                    className={inputClass}
                    disabled={busy}
                  >
                    <option value="">— Not linked to a business —</option>
                    {businesses.map((business) => (
                      <option key={business.id} value={business.id}>
                        {business.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="block text-xs font-semibold text-[#4b7a5e] mb-1 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" /> Safe meetup spot (optional)
                  </span>
                  <select
                    value={spotId}
                    onChange={(event) => setSpotId(event.target.value)}
                    className={inputClass}
                    disabled={busy}
                  >
                    <option value="">— No verified spot —</option>
                    {safeSpots.map((spot) => (
                      <option key={spot.id} value={spot.id}>
                        {spot.name}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            )}
          </div>

          <label className="block">
            <span className="block text-xs font-semibold text-[#4b7a5e] mb-1 flex items-center gap-1">
              <ImagePlus className="w-3.5 h-3.5" />
              {isBusinessPromotion ? 'Poster or short video (optional)' : 'Event banner (optional)'}
            </span>
            <input
              type="file"
              accept={
                isBusinessPromotion
                  ? 'image/jpeg,image/png,image/webp,video/mp4,video/webm'
                  : 'image/jpeg,image/png,image/webp'
              }
              onChange={(event) => {
                const file = event.target.files?.[0] || null;
                if (isBusinessPromotion) setPromoMedia(file);
                else setBanner(file);
              }}
              key={`${kind}-media`}
              className="w-full text-xs text-[#4b7a5e] file:mr-3 file:px-3 file:py-2 file:rounded-lg file:border-0 file:bg-[#f0fdf4] file:text-[#15803d] file:font-semibold"
              disabled={busy}
            />
            {(banner || promoMedia) && (
              <span className="mt-1 flex items-center gap-1 text-[11px] text-[#15803d]">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {(banner || promoMedia)?.name}
              </span>
            )}
            {isBusinessPromotion && (
              <span className="block text-[11px] text-[#4b7a5e] mt-1">
                Leave empty to publish with the e-benTAU promotion placeholder.
              </span>
            )}
          </label>

          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-2" role="alert">
              <X className="w-4 h-4 mt-0.5 shrink-0" />
              {error}
            </div>
          )}
          {success && (
            <div className="p-3 rounded-lg bg-[#f0fdf4] border border-[#bbf7d0] text-[#15803d] text-sm flex items-start gap-2" role="status">
              <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
              <span>
                {success}{' '}
                <Link
                  href={isBusinessPromotion ? '/promotions' : '/events'}
                  className="font-semibold underline"
                >
                  View post
                </Link>
              </span>
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
            <p className="text-[11px] text-[#4b7a5e] max-w-md">
              Admin posts are published immediately. Student business promotions still require
              approval in the review queue below.
            </p>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#16a34a] text-white text-sm font-semibold hover:bg-[#15803d] disabled:opacity-50 shrink-0"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <CalendarDays className="w-4 h-4" />}
              {busy ? 'Publishing...' : 'Publish Post'}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
