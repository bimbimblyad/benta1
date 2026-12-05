'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, UserCheck, UserX } from 'lucide-react';

interface VerificationActionsProps {
  userId: string;
  fullName: string;
}

export default function VerificationActions({ userId, fullName }: VerificationActionsProps) {
  const router = useRouter();
  const [busy, setBusy] = useState<'approve' | 'reject' | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function submit(action: 'approve' | 'reject') {
    setBusy(action);
    setError(null);
    setNotice(null);

    try {
      const res = await fetch('/api/admin/verify-user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          action,
          ...(action === 'reject' ? { reason: reason.trim() || undefined } : {}),
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(data.error || `Could not ${action} ${fullName}. Please try again.`);
        return;
      }

      setRejecting(false);
      setReason('');

      if (data.emailSent === false) {
        setNotice(
          `${action === 'approve' ? 'Approved' : 'Rejected'}, but the email could not be sent. The user will still see the result in their notifications.`
        );
      }

      router.refresh();
    } catch {
      setError('Network error. Please check your connection and try again.');
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => submit('approve')}
        disabled={busy !== null}
        className="w-full px-4 py-2.5 rounded-xl bg-[#16a34a] text-white font-semibold text-sm hover:bg-[#15803d] shadow-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
      >
        {busy === 'approve' ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserCheck className="w-4 h-4" />}
        {busy === 'approve' ? 'Approving...' : 'Approve'}
      </button>

      {!rejecting ? (
        <button
          type="button"
          onClick={() => setRejecting(true)}
          disabled={busy !== null}
          className="w-full px-4 py-2.5 rounded-xl border border-rose-300 text-rose-600 font-semibold text-sm hover:bg-rose-50 transition-colors flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
        >
          <UserX className="w-4 h-4" />
          Reject
        </button>
      ) : (
        <div className="space-y-2 p-3 rounded-xl border border-rose-200 bg-rose-50/60">
          <label htmlFor={`reason-${userId}`} className="block text-[10px] font-bold uppercase tracking-wider text-rose-700">
            Reason for rejection
          </label>
          <textarea
            id={`reason-${userId}`}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={2}
            placeholder="e.g. School ID photo is unreadable"
            className="w-full px-3 py-2 rounded-lg border border-rose-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-rose-300"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => submit('reject')}
              disabled={busy !== null}
              className="flex-1 px-3 py-2 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 transition-colors flex items-center justify-center gap-1 disabled:opacity-60"
            >
              {busy === 'reject' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UserX className="w-3.5 h-3.5" />}
              {busy === 'reject' ? 'Rejecting...' : 'Confirm reject'}
            </button>
            <button
              type="button"
              onClick={() => { setRejecting(false); setReason(''); }}
              disabled={busy !== null}
              className="px-3 py-2 rounded-lg border border-rose-200 bg-white text-rose-700 text-xs font-semibold hover:bg-rose-50 transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {error && (
        <p className="text-xs text-rose-600" role="alert">
          {error}
        </p>
      )}

      {notice && (
        <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2" role="status">
          {notice}
        </p>
      )}
    </div>
  );
}
