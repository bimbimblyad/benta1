'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Loader2, XCircle } from 'lucide-react';

export default function EventReviewActions({ eventId, eventTitle }: { eventId: string; eventTitle: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState<'approve' | 'reject' | null>(null);
  const [message, setMessage] = useState('');

  const review = async (action: 'approve' | 'reject') => {
    if (action === 'reject' && !window.confirm(`Reject "${eventTitle}"?`)) return;
    setBusy(action);
    setMessage('');
    try {
      const res = await fetch(`/api/admin/events/${eventId}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const data = await res.json().catch(() => ({}) as { error?: string });
      if (!res.ok) throw new Error(data.error || 'Failed to review event');
      setMessage(action === 'approve' ? 'Event approved and published.' : 'Event rejected.');
      router.refresh();
    } catch (err: any) {
      setMessage(err.message || 'Failed to review event');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex flex-col items-start gap-1">
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => void review('approve')}
          disabled={busy !== null}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#16a34a] text-white text-xs font-semibold hover:bg-[#15803d] disabled:opacity-50"
        >
          {busy === 'approve' ? <Loader2 className="w-3 h-3 animate-spin" /> : <CheckCircle2 className="w-3 h-3" />}
          Approve &amp; publish
        </button>
        <button
          type="button"
          onClick={() => void review('reject')}
          disabled={busy !== null}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-rose-300 text-rose-600 text-xs font-semibold hover:bg-rose-50 disabled:opacity-50"
        >
          <XCircle className="w-3 h-3" />
          Reject
        </button>
      </div>
      {message && <span className="text-[10px] text-[#4b7a5e]">{message}</span>}
    </div>
  );
}
