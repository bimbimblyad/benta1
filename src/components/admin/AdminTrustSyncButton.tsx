'use client';

import { useState } from 'react';
import { RefreshCw } from 'lucide-react';

/** Admin action: recompute and store a trust score for every account. */
export default function AdminTrustSyncButton() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState(false);

  const sync = async () => {
    setBusy(true);
    setMessage(null);
    setError(false);
    try {
      const res = await fetch('/api/admin/trust/sync', { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Sync failed');
      setMessage(`Updated ${data.count ?? 0} users`);
    } catch (err) {
      setError(true);
      setMessage(err instanceof Error ? err.message : 'Sync failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={sync}
        disabled={busy}
        className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-[#bbf7d0] bg-white text-xs font-semibold text-[#15803d] hover:bg-[#f0fdf4] disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
      >
        <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
        {busy ? 'Syncing…' : 'Sync trust scores'}
      </button>
      {message && (
        <span className={`text-[11px] ${error ? 'text-rose-600' : 'text-[#4b7a5e]'}`}>
          {message}
        </span>
      )}
    </div>
  );
}
