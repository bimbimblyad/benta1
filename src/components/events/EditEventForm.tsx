'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Loader2, Save, AlertCircle } from 'lucide-react';

interface EditableEvent {
  id: string;
  title: string;
  description: string;
  type: string;
  startsAt: string;
  endsAt: string;
  locationTag: string;
  spotId: string | null;
}

interface SafeSpot {
  id: string;
  name: string;
}

const EVENT_TYPES = [
  { value: 'PRODUCT_LAUNCH', label: 'Product Launch' },
  { value: 'CAMPUS_PROMO', label: 'Campus Promotion' },
];

const inputClass =
  'w-full px-4 py-2.5 rounded-xl border border-[#bbf7d0] bg-white text-sm text-[#0c1f13] focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]';

export function EditEventForm({ event, safeSpots }: { event: EditableEvent; safeSpots: SafeSpot[] }) {
  const router = useRouter();
  const [form, setForm] = useState({
    title: event.title,
    description: event.description,
    type: event.type,
    startsAt: event.startsAt.slice(0, 16),
    endsAt: event.endsAt.slice(0, 16),
    locationTag: event.locationTag,
    spotId: event.spotId ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const update = (field: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    try {
      const res = await fetch(`/api/events/${event.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: form.title,
          description: form.description,
          type: form.type,
          startsAt: new Date(form.startsAt).toISOString(),
          endsAt: new Date(form.endsAt).toISOString(),
          locationTag: form.locationTag,
          spotId: form.spotId || null,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update event');

      router.push(`/events/${event.id}`);
      router.refresh();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f5faf6] px-4 py-8">
      <div className="max-w-2xl mx-auto">
        <div className="mb-6 flex items-center gap-4">
          <Link href={`/events/${event.id}`} className="p-2 text-[#4b7a5e] hover:text-[#16a34a] rounded-lg hover:bg-[#f0fdf4] transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="font-display text-2xl font-black text-[#0c1f13]">Edit Event</h1>
            <p className="text-sm text-[#4b7a5e]">Update the details of your event</p>
          </div>
        </div>

        {error && (
          <div className="mb-6 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-2" role="alert">
            <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
            {error}
          </div>
        )}

        <form onSubmit={submit} className="space-y-5 bg-white rounded-2xl border border-[#bbf7d0] p-6">
          <label className="block">
            <span className="block text-sm font-medium text-[#0c1f13] mb-1.5">Event title</span>
            <input value={form.title} onChange={update('title')} required minLength={3} maxLength={100} className={inputClass} />
          </label>

          <label className="block">
            <span className="block text-sm font-medium text-[#0c1f13] mb-1.5">Description</span>
            <textarea value={form.description} onChange={update('description')} required minLength={10} maxLength={5000} rows={5} className={`${inputClass} resize-none`} />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="block text-sm font-medium text-[#0c1f13] mb-1.5">Event type</span>
              <select value={form.type} onChange={update('type')} className={inputClass}>
                {EVENT_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="block text-sm font-medium text-[#0c1f13] mb-1.5">Safe spot (optional)</span>
              <select value={form.spotId} onChange={update('spotId')} className={inputClass}>
                <option value="">No verified spot</option>
                {safeSpots.map((spot) => (
                  <option key={spot.id} value={spot.id}>{spot.name}</option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="block text-sm font-medium text-[#0c1f13] mb-1.5">Starts at</span>
              <input type="datetime-local" value={form.startsAt} onChange={update('startsAt')} required className={inputClass} />
            </label>

            <label className="block">
              <span className="block text-sm font-medium text-[#0c1f13] mb-1.5">Ends at</span>
              <input type="datetime-local" value={form.endsAt} onChange={update('endsAt')} required className={inputClass} />
            </label>
          </div>

          <label className="block">
            <span className="block text-sm font-medium text-[#0c1f13] mb-1.5">Location</span>
            <input value={form.locationTag} onChange={update('locationTag')} required maxLength={200} className={inputClass} />
          </label>

          <div className="flex items-center justify-end gap-3 pt-2">
            <Link href={`/events/${event.id}`} className="px-4 py-2 rounded-xl border border-[#bbf7d0] text-sm font-semibold text-[#4b7a5e] hover:border-[#16a34a] hover:text-[#16a34a] transition-colors">
              Cancel
            </Link>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#16a34a] text-white text-sm font-semibold hover:bg-[#15803d] transition-colors disabled:opacity-60"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Save changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
