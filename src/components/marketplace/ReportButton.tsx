'use client';

import React, { useEffect, useState } from 'react';
import { Flag, Loader2, X, AlertCircle, CheckCircle2 } from 'lucide-react';
import { REPORT_REASONS } from '@/lib/reportReasons';

interface ReportButtonProps {
  targetType: 'USER' | 'LISTING' | 'BUSINESS' | 'THREAD' | 'COMMENT' | 'MESSAGE' | 'TUTOR' | 'EVENT' | 'REVIEW';
  targetId: string;
  /** What the user is reporting, used in the dialog copy. */
  targetLabel?: string;
}

/**
 * "Report" trigger + modal. Posts to /api/reports, which creates the Report row
 * and notifies every admin.
 */
export function ReportButton({ targetType, targetId, targetLabel }: ReportButtonProps) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<string>(REPORT_REASONS[0].value);
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = '';
    };
  }, [open]);

  const close = () => {
    setOpen(false);
    // Keep the success state for the next open only until it has been seen once.
    setTimeout(() => {
      setDone(false);
      setError(null);
    }, 150);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetType, targetId, reason, description }),
      });

      const data = await res.json().catch(() => ({}));

      if (res.status === 401) {
        window.location.href = `/login?callbackUrl=${encodeURIComponent(window.location.pathname)}`;
        return;
      }

      if (!res.ok) throw new Error(data.error || 'Could not submit the report');

      setDone(true);
      setDescription('');
      setReason(REPORT_REASONS[0].value);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="px-4 py-2 rounded-xl border border-rose-300 text-rose-600 text-sm font-semibold hover:bg-rose-50 transition-colors"
      >
        Report Listing
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm"
          onClick={(event) => {
            if (event.target === event.currentTarget) close();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="report-dialog-title"
            className="w-full max-w-lg bg-white rounded-2xl border border-[#bbf7d0] shadow-xl overflow-hidden"
          >
            <div className="flex items-start justify-between gap-4 p-5 border-b border-[#bbf7d0]">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-lg bg-rose-50 shrink-0">
                  <Flag className="w-5 h-5 text-rose-600" />
                </div>
                <div>
                  <h2 id="report-dialog-title" className="font-display text-lg font-bold text-[#0c1f13]">
                    Report this listing
                  </h2>
                  <p className="text-xs text-[#4b7a5e] mt-0.5">
                    {targetLabel ? `"${targetLabel}"` : 'This item'} will be reviewed by a moderator.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={close}
                className="p-1.5 rounded-lg text-[#4b7a5e] hover:bg-[#f0fdf4] hover:text-[#0c1f13] transition-colors"
                aria-label="Close report dialog"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {done ? (
              <div className="p-6 space-y-4 text-center">
                <CheckCircle2 className="w-12 h-12 text-[#16a34a] mx-auto" />
                <div>
                  <h3 className="font-display text-base font-bold text-[#0c1f13]">Report submitted</h3>
                  <p className="text-sm text-[#4b7a5e] mt-1">
                    Thank you. A moderator will review this listing. You can track it from your notifications.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={close}
                  className="px-4 py-2 rounded-xl bg-[#16a34a] text-white text-sm font-semibold hover:bg-[#15803d] transition-colors"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={submit} className="p-5 space-y-4">
                {error && (
                  <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-2" role="alert">
                    <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                    {error}
                  </div>
                )}

                <label className="block">
                  <span className="block text-xs font-semibold text-[#4b7a5e] uppercase tracking-wider mb-1.5">
                    Why are you reporting this?
                  </span>
                  <select
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-[#bbf7d0] bg-white text-sm text-[#0c1f13] focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]"
                  >
                    {REPORT_REASONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="block text-xs font-semibold text-[#4b7a5e] uppercase tracking-wider mb-1.5">
                    What happened?
                  </span>
                  <textarea
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                    rows={4}
                    minLength={10}
                    maxLength={2000}
                    required
                    placeholder="Include as much detail as you can — dates, messages, what was promised versus what you received."
                    className="w-full px-3 py-2.5 rounded-xl border border-[#bbf7d0] bg-white text-sm text-[#0c1f13] focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a] resize-none"
                  />
                  <span className="block text-[11px] text-[#4b7a5e] mt-1">
                    {description.length}/2000 characters
                  </span>
                </label>

                <div className="flex items-center justify-end gap-3 pt-1">
                  <button
                    type="button"
                    onClick={close}
                    className="px-4 py-2 rounded-xl border border-[#bbf7d0] text-sm font-semibold text-[#4b7a5e] hover:border-[#16a34a] hover:text-[#16a34a] transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting || description.trim().length < 10}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-600 text-white text-sm font-semibold hover:bg-rose-700 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Flag className="w-4 h-4" />}
                    Submit report
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
