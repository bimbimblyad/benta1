'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';

/**
 * Mark Sold Out / Unhide controls for the listing owner and admins.
 * Uses PUT /api/listings/[id], which already enforces ownership.
 *
 * Sellers cannot publish a listing themselves, so "Unhide"/"Relist" sends the
 * item back to the admin review queue instead of straight to ACTIVE.
 */
export function OwnerListingActions({ listingId, status }: { listingId: string; status: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState<null | 'SOLD_OUT' | 'PENDING_REVIEW'>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const setStatus = async (nextStatus: 'SOLD_OUT' | 'PENDING_REVIEW') => {
    setBusy(nextStatus);
    setError(null);
    setNotice(null);

    try {
      const res = await fetch(`/api/listings/${listingId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not update the listing');
      if (nextStatus === 'PENDING_REVIEW') {
        setNotice('Sent for admin review. It will reappear in the marketplace once approved.');
      }
      router.refresh();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        {status === 'ACTIVE' && (
          <button
            type="button"
            onClick={() => setStatus('SOLD_OUT')}
            disabled={busy !== null}
            className="px-4 py-2 rounded-xl border border-amber-300 text-amber-700 text-sm font-semibold hover:bg-amber-50 transition-colors disabled:opacity-60 disabled:cursor-not-allowed flex items-center gap-2"
          >
            {busy === 'SOLD_OUT' && <Loader2 className="w-4 h-4 animate-spin" />}
            Mark Sold Out
          </button>
        )}

        {(status === 'HIDDEN' || status === 'SOLD_OUT') && (
          <button
            type="button"
            onClick={() => setStatus('PENDING_REVIEW')}
            disabled={busy !== null}
            className="px-4 py-2 rounded-xl border border-[#16a34a] text-[#16a34a] text-sm font-semibold hover:bg-[#f0fdf4] transition-colors disabled:opacity-60 disabled:cursor-not-allowed flex items-center gap-2"
          >
            {busy === 'PENDING_REVIEW' && <Loader2 className="w-4 h-4 animate-spin" />}
            {status === 'HIDDEN' ? 'Unhide' : 'Relist'} for review
          </button>
        )}
      </div>

      {notice && <p className="text-xs font-medium text-[#15803d]">{notice}</p>}
      {error && <span className="text-xs font-semibold text-rose-600">{error}</span>}
    </div>
  );
}
