'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Clock,
  Eye,
  FileQuestion,
  Loader2,
  MessageSquareOff,
  Save,
  Send,
  ShieldAlert,
  SlidersHorizontal,
  Trash2,
  UserX,
  XCircle,
} from 'lucide-react';

type ActionId =
  | 'WARN'
  | 'TEMP_SUSPEND'
  | 'RESTRICT_MESSAGING'
  | 'RESTRICT_FEATURES'
  | 'REMOVE_MESSAGES'
  | 'SUSPEND'
  | 'BAN'
  | 'DISMISS'
  | 'REQUEST_INFO';

const ACTIONS: {
  id: ActionId;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  tone: string;
  duration?: boolean;
  destructive?: boolean;
}[] = [
  {
    id: 'WARN',
    label: 'Send Warning',
    description: 'Send a warning notification about inappropriate behavior or rule violations.',
    icon: Send,
    tone: 'bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100',
    destructive: true,
  },
  {
    id: 'TEMP_SUSPEND',
    label: 'Issue Temporary Suspension',
    description: 'Temporarily restrict the account for 3, 7, or 30 days.',
    icon: Clock,
    tone: 'bg-orange-50 border-orange-200 text-orange-800 hover:bg-orange-100',
    duration: true,
    destructive: true,
  },
  {
    id: 'RESTRICT_MESSAGING',
    label: 'Restrict Messaging',
    description: 'Prevent the user from sending messages for a chosen period.',
    icon: MessageSquareOff,
    tone: 'bg-blue-50 border-blue-200 text-blue-800 hover:bg-blue-100',
    duration: true,
    destructive: true,
  },
  {
    id: 'RESTRICT_FEATURES',
    label: 'Restrict Account Features',
    description: 'Temporarily disable posting, buying, or selling.',
    icon: SlidersHorizontal,
    tone: 'bg-indigo-50 border-indigo-200 text-indigo-800 hover:bg-indigo-100',
    duration: true,
    destructive: true,
  },
  {
    id: 'REMOVE_MESSAGES',
    label: 'Remove Inappropriate Messages',
    description: 'Delete the reported message or the user’s messages in the reported chat.',
    icon: Trash2,
    tone: 'bg-rose-50 border-rose-200 text-rose-800 hover:bg-rose-100',
    destructive: true,
  },
  {
    id: 'SUSPEND',
    label: 'Suspend Account',
    description: 'Temporarily deactivate the account for serious violations.',
    icon: UserX,
    tone: 'bg-orange-50 border-orange-200 text-orange-800 hover:bg-orange-100',
    destructive: true,
  },
  {
    id: 'BAN',
    label: 'Permanently Ban Account',
    description: 'Disable the account for severe or repeated violations.',
    icon: Ban,
    tone: 'bg-red-50 border-red-200 text-red-800 hover:bg-red-100',
    destructive: true,
  },
  {
    id: 'DISMISS',
    label: 'Dismiss Report',
    description: 'Close the report if no violation was found.',
    icon: XCircle,
    tone: 'bg-gray-50 border-gray-200 text-gray-700 hover:bg-gray-100',
  },
  {
    id: 'REQUEST_INFO',
    label: 'Request More Information',
    description: 'Ask the reporting user for extra evidence or clarification.',
    icon: FileQuestion,
    tone: 'bg-blue-50 border-blue-200 text-blue-800 hover:bg-blue-100',
  },
];

const REQUIRES_DURATION: ActionId[] = ['TEMP_SUSPEND', 'RESTRICT_MESSAGING', 'RESTRICT_FEATURES'];

export function ReportActions({
  reportId,
  status,
  resolutionNotes,
}: {
  reportId: string;
  status: string;
  resolutionNotes: string;
}) {
  const router = useRouter();
  const [notes, setNotes] = useState(resolutionNotes);
  const [durationDays, setDurationDays] = useState(7);
  const [busy, setBusy] = useState<ActionId | 'SAVE' | null>(null);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);

  const apply = async (action: ActionId) => {
    const config = ACTIONS.find((a) => a.id === action)!;
    if (config.destructive) {
      const ok = window.confirm(`${config.label}? This will be recorded in the audit log.`);
      if (!ok) return;
    }
    if (REQUIRES_DURATION.includes(action) && !durationDays) {
      setMessage({ text: 'Choose a duration first.', error: true });
      return;
    }

    setBusy(action);
    setMessage(null);
    try {
      const res = await fetch(`/api/admin/reports/${reportId}/action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          notes,
          ...(REQUIRES_DURATION.includes(action) ? { durationDays } : {}),
        }),
      });
      const data = await res.json().catch(() => ({}) as { error?: string });
      if (!res.ok) throw new Error(data.error || 'Failed to apply action');
      setMessage({ text: `${config.label} applied.`, error: false });
      router.refresh();
    } catch (err: any) {
      setMessage({ text: err.message, error: true });
    } finally {
      setBusy(null);
    }
  };

  const saveNotes = async () => {
    setBusy('SAVE');
    setMessage(null);
    try {
      const res = await fetch(`/api/admin/reports/${reportId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, resolutionNotes: notes }),
      });
      const data = await res.json().catch(() => ({}) as { error?: string });
      if (!res.ok) throw new Error(data.error || 'Failed to save notes');
      setMessage({ text: 'Notes saved.', error: false });
      router.refresh();
    } catch (err: any) {
      setMessage({ text: err.message, error: true });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-5">
      <label className="block">
        <span className="block text-xs font-semibold text-[#4b7a5e] mb-1.5 uppercase tracking-wider">
          Notes / reason
        </span>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={3}
          maxLength={2000}
          className="w-full px-3 py-2 rounded-xl border border-[#bbf7d0] bg-[#f9fdfa] text-sm text-[#0c1f13] focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a] resize-none"
          placeholder="What did you find, and what action did you take?"
        />
      </label>

      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-xs font-semibold text-[#4b7a5e]">
          Duration
          <select
            value={durationDays}
            onChange={(e) => setDurationDays(Number(e.target.value))}
            className="px-2.5 py-1.5 rounded-lg border border-[#bbf7d0] bg-white text-sm text-[#0c1f13]"
          >
            {[3, 7, 30, 90].map((days) => (
              <option key={days} value={days}>{days} days</option>
            ))}
          </select>
        </label>
        <button
          type="button"
          onClick={() => void saveNotes()}
          disabled={busy !== null}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#bbf7d0] text-xs font-semibold text-[#4b7a5e] hover:bg-[#f7fdf9] disabled:opacity-50"
        >
          {busy === 'SAVE' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
          Save notes
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {ACTIONS.map((config) => {
          const Icon = config.icon;
          const isBusy = busy === config.id;
          return (
            <div key={config.id} className={`border rounded-xl p-3 flex flex-col gap-2 ${config.tone}`}>
              <div className="flex items-start gap-2">
                <Icon className="w-4 h-4 mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-bold">{config.label}</p>
                  <p className="text-[11px] opacity-80 mt-0.5">{config.description}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void apply(config.id)}
                disabled={busy !== null}
                className="mt-auto inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/85 text-xs font-bold hover:bg-white disabled:opacity-50 transition-colors"
              >
                {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                {isBusy ? 'Applying…' : 'Apply'}
              </button>
            </div>
          );
        })}
      </div>

      {message && (
        <p className={`flex items-center gap-1.5 text-xs font-semibold ${message.error ? 'text-rose-600' : 'text-[#15803d]'}`}>
          {message.error ? <AlertTriangle className="w-3.5 h-3.5" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
          {message.text}
        </p>
      )}

      <div className="flex items-center gap-2 text-[11px] text-[#7ba58c]">
        <ShieldAlert className="w-3.5 h-3.5" />
        All moderation actions are stored in the audit log and sent to the reported user as a notification.
      </div>
    </div>
  );
}
