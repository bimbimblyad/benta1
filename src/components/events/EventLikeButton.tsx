'use client';

import { useState } from 'react';
import { Heart, Loader2 } from 'lucide-react';

export default function EventLikeButton({
  eventId,
  initialLiked,
  initialCount,
  onChange,
}: {
  eventId: string;
  initialLiked: boolean;
  initialCount: number;
  onChange?: (liked: boolean, count: number) => void;
}) {
  const [liked, setLiked] = useState(initialLiked);
  const [count, setCount] = useState(Math.max(0, initialCount));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const update = (nextLiked: boolean, nextCount: number) => {
    const safeCount = Math.max(0, nextCount);
    setLiked(nextLiked);
    setCount(safeCount);
    onChange?.(nextLiked, safeCount);
  };

  const toggle = async () => {
    if (loading) return;
    setLoading(true);
    setError('');
    const previous = { liked, count };

    // Optimistic update so the button feels instant.
    update(!liked, count + (liked ? -1 : 1));

    try {
      const res = await fetch(`/api/events/${eventId}/like`, { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not update like.');
      update(Boolean(data.liked), Number(data.count) || 0);
    } catch (err: any) {
      update(previous.liked, previous.count);
      setError(err.message || 'Could not update like.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={toggle}
        disabled={loading}
        aria-pressed={liked}
        className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors disabled:opacity-60 ${
          liked
            ? 'bg-rose-50 text-rose-600 border border-rose-200 hover:bg-rose-100'
            : 'bg-[#16a34a] text-white hover:bg-[#15803d]'
        }`}
      >
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Heart className={`h-4 w-4 ${liked ? 'fill-rose-500 text-rose-500' : ''}`} />
        )}
        {liked ? 'Liked' : 'Like'}
        <span className="font-mono-data">{count}</span>
      </button>
      {error && (
        <span className="text-[11px] font-semibold text-rose-600" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}
