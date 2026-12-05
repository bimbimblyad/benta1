'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Pencil, X, Check, Loader2 } from 'lucide-react';

export default function UsernameEditor({ username }: { username: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(username);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await fetch('/api/user/username', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: value.trim().toLowerCase() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update username');
      const next = data.user?.username as string;
      setOpen(false);
      router.replace(`/profile/${encodeURIComponent(next)}`);
      router.refresh();
    } catch (err: any) {
      setError(err.message || 'Failed to update username');
    } finally {
      setSaving(false);
    }
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => {
          setValue(username);
          setError('');
          setOpen(true);
        }}
        className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/90 backdrop-blur text-[#0c1f13] text-xs font-semibold hover:bg-white shadow-sm transition-colors"
      >
        <Pencil className="w-3.5 h-3.5" />
        Edit username
      </button>
    );
  }

  return (
    <div className="absolute top-3 right-3 z-20 w-64 p-3 rounded-xl bg-white border border-[#bbf7d0] shadow-xl">
      <div className="flex items-center justify-between mb-2">
        <p className="text-xs font-bold text-[#0c1f13]">Edit username</p>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="p-1 rounded text-[#4b7a5e] hover:bg-[#f0fdf4]"
          aria-label="Cancel"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      <form onSubmit={save} className="space-y-2">
        <div className="flex items-center text-xs text-[#4b7a5e] border border-[#bbf7d0] rounded-lg px-2 focus-within:ring-2 focus-within:ring-[#16a34a]/30">
          <span className="text-[#7ba58c]">/profile/</span>
          <input
            autoFocus
            value={value}
            onChange={(e) => setValue(e.target.value.toLowerCase().replace(/[^a-z0-9._]/g, ''))}
            minLength={3}
            maxLength={20}
            pattern="[a-z0-9][a-z0-9._]*"
            required
            className="flex-1 min-w-0 py-1.5 bg-transparent text-[#0c1f13] focus:outline-none"
          />
        </div>
        {error && <p className="text-[11px] text-rose-600" role="alert">{error}</p>}
        <button
          type="submit"
          disabled={saving}
          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#16a34a] text-white text-xs font-semibold hover:bg-[#15803d] disabled:opacity-50"
        >
          {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
          Save username
        </button>
      </form>
    </div>
  );
}
