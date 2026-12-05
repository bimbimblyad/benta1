'use client';

import { useState } from 'react';
import { AlertCircle, CheckCircle2, Download, Loader2 } from 'lucide-react';

export default function ExportCsvButton({
  type,
  variant = 'card',
  filters,
  fields,
  disabled = false,
  label,
}: {
  type: string;
  variant?: 'card' | 'header';
  /** Extra query parameters applied to the export, e.g. role, course, group. */
  filters?: Record<string, string | undefined>;
  /** Optional subset of columns to include in the CSV. */
  fields?: string[];
  disabled?: boolean;
  label?: string;
}) {
  const [state, setState] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const handleExport = async () => {
    setState('loading');
    setMessage('');
    try {
      const params = new URLSearchParams({ type });
      for (const [key, value] of Object.entries(filters ?? {})) {
        if (value) params.set(key, value);
      }
      if (fields?.length) params.set('fields', fields.join(','));

      const res = await fetch(`/api/admin/export?${params.toString()}`, {
        cache: 'no-store',
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Could not generate the CSV file.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const disposition = res.headers.get('Content-Disposition') ?? '';
      const filename = disposition.match(/filename="([^"]+)"/)?.[1];
      link.download = filename ?? `ebentau-${type}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setState('done');
      setMessage('Downloaded.');
    } catch (err: any) {
      setState('error');
      setMessage(err.message || 'Export failed. Please try again.');
    }
  };

  const isHeader = variant === 'header';
  const busy = state === 'loading';
  const isDisabled = busy || disabled;

  return (
    <div className={isHeader ? 'flex flex-col items-end gap-1' : 'mt-4'}>
      <button
        type="button"
        onClick={handleExport}
        disabled={isDisabled}
        className={
          isHeader
            ? 'px-4 py-2 rounded-xl bg-[#16a34a] text-white font-semibold text-sm hover:bg-[#15803d] transition-colors flex items-center gap-2 disabled:opacity-60'
            : 'w-full px-4 py-2.5 rounded-xl bg-[#16a34a] text-white font-semibold text-sm hover:bg-[#15803d] transition-colors flex items-center justify-center gap-2 disabled:opacity-60'
        }
      >
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
        {busy
          ? 'Preparing CSV...'
          : (label ?? (disabled ? 'No matching rows' : 'Export CSV'))}
      </button>
      {state === 'done' && (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#15803d]">
          <CheckCircle2 className="w-3.5 h-3.5" />
          {message}
        </span>
      )}
      {state === 'error' && (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600" role="alert">
          <AlertCircle className="w-3.5 h-3.5" />
          {message}
        </span>
      )}
    </div>
  );
}
