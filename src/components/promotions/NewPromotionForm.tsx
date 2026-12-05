'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Megaphone, Upload } from 'lucide-react';

const TYPES = [
  { value: 'PRODUCT', label: 'Product' },
  { value: 'POSTER', label: 'Poster' },
  { value: 'VIDEO', label: 'Video' },
  { value: 'ANNOUNCEMENT', label: 'Announcement' },
];

export default function NewPromotionForm({ embedded = false }: { embedded?: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(embedded);
  const [title, setTitle] = useState('');
  const [type, setType] = useState('PRODUCT');
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const [media, setMedia] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    if (!media) {
      setError('Please choose a poster or video.');
      return;
    }
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('title', title);
      fd.append('type', type);
      fd.append('startsAt', new Date(startsAt).toISOString());
      fd.append('endsAt', new Date(endsAt).toISOString());
      fd.append('media', media);

      const res = await fetch('/api/promotions', { method: 'POST', body: fd });
      const data = await res
        .json()
        .catch(() => ({}) as { error?: string; promotion?: { status?: string } });
      if (!res.ok) throw new Error(data.error || 'Failed to submit promotion');
      setMessage(
        data.promotion?.status === 'ACTIVE'
          ? 'Published! Your business promotion is now live.'
          : 'Submitted! An admin will review it before it appears publicly.'
      );
      setTitle('');
      setMedia(null);
      setSubmitted(true);
      router.refresh();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={embedded ? '' : 'bg-white rounded-2xl border border-[#bbf7d0] overflow-hidden'}>
      {!embedded && (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="w-full p-5 flex items-center justify-between gap-3 text-left"
        >
          <span className="flex items-center gap-2">
            <Megaphone className="w-5 h-5 text-[#16a34a]" />
            <span>
              <span className="block font-display text-base font-bold text-[#0c1f13]">
                Promote your business or stall
              </span>
              <span className="block text-xs text-[#4b7a5e] mt-0.5">
                Submissions are reviewed by an admin before going live.
              </span>
            </span>
          </span>
          <span className="text-sm font-semibold text-[#15803d] shrink-0">{open ? 'Close' : 'Create'}</span>
        </button>
      )}

      {open && (
        submitted ? (
          <div className={embedded ? 'py-6 text-center space-y-2' : 'border-t border-[#bbf7d0] p-6 text-center space-y-2'}>
            <h3 className="font-display text-xl font-black text-[#0c1f13]">Submitted!</h3>
            <p className="text-sm text-[#4b7a5e]">{message || 'An admin will review it before it appears publicly.'}</p>
          </div>
        ) : (
          <form onSubmit={submit} className={embedded ? 'space-y-4' : 'border-t border-[#bbf7d0] p-5 space-y-4'}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block">
                <span className="block text-xs font-semibold text-[#4b7a5e] mb-1">Promotion title</span>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  minLength={3}
                  maxLength={100}
                  placeholder="e.g. Weekend bazaar at the stall"
                  className="w-full px-3 py-2 rounded-xl border border-[#bbf7d0] text-sm"
                />
              </label>

              <label className="block">
                <span className="block text-xs font-semibold text-[#4b7a5e] mb-1">Content type</span>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#bbf7d0] text-sm"
                >
                  {TYPES.map((t) => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="block text-xs font-semibold text-[#4b7a5e] mb-1">Starts</span>
                <input
                  type="datetime-local"
                  value={startsAt}
                  onChange={(e) => setStartsAt(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-xl border border-[#bbf7d0] text-sm"
                />
              </label>

              <label className="block">
                <span className="block text-xs font-semibold text-[#4b7a5e] mb-1">Ends</span>
                <input
                  type="datetime-local"
                  value={endsAt}
                  onChange={(e) => setEndsAt(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-xl border border-[#bbf7d0] text-sm"
                />
              </label>
            </div>

            <label className="block">
              <span className="block text-xs font-semibold text-[#4b7a5e] mb-1 flex items-center gap-1">
                <Upload className="w-3.5 h-3.5" /> Poster or short video
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
                onChange={(e) => setMedia(e.target.files?.[0] || null)}
                className="w-full text-xs text-[#4b7a5e] file:mr-3 file:px-3 file:py-2 file:rounded-lg file:border-0 file:bg-[#f0fdf4] file:text-[#15803d] file:font-semibold"
              />
            </label>

            {error && <p className="text-xs text-rose-600" role="alert">{error}</p>}

            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#16a34a] text-white text-sm font-semibold hover:bg-[#15803d] disabled:opacity-50"
            >
              {busy && <Loader2 className="w-4 h-4 animate-spin" />}
              Submit for approval
            </button>
          </form>
        )
      )}
    </section>
  );
}
