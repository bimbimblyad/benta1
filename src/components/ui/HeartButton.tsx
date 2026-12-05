'use client';

import React, { useState } from 'react';
import { Heart } from 'lucide-react';

/**
 * Heart badge on marketplace cards. Toggles the saved list through
 * /api/favorites; anonymous visitors are sent to sign in.
 */
export default function HeartButton({
  listingId,
  active,
}: {
  listingId: string;
  active: boolean;
}) {
  const [favorited, setFavorited] = useState(active);
  const [busy, setBusy] = useState(false);

  const toggle = async (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();

    if (busy) return;
    setBusy(true);
    const next = !favorited;
    setFavorited(next); // optimistic

    try {
      const res = await fetch('/api/favorites', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ listingId }),
      });

      if (res.status === 401) {
        setFavorited(!next);
        window.location.href = `/login?callbackUrl=${encodeURIComponent('/marketplace')}`;
        return;
      }

      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed');
      setFavorited(!!data.favorited);
    } catch {
      setFavorited(!next);
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      className={`absolute top-2.5 right-2.5 p-1.5 rounded-full bg-white/90 backdrop-blur-sm shadow-sm transition-colors ${
        favorited ? 'text-rose-500' : 'text-[#4b7a5e] hover:text-rose-500'
      } ${busy ? 'opacity-70' : ''}`}
      aria-label={favorited ? 'Remove from wishlist' : 'Add to wishlist'}
      aria-pressed={favorited}
      onClick={toggle}
    >
      <Heart className={`w-5 h-5 ${favorited ? 'fill-current' : ''}`} />
    </button>
  );
}
