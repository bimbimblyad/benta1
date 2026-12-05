'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Clock, Loader2, Pencil, Trash2, XCircle } from 'lucide-react';

interface Tutor {
  id: string;
  status: string;
  subjects: string[];
  bio: string;
  rateCentavos: number;
  isFree: boolean;
}

export default function MyTutorProfile() {
  const router = useRouter();
  const [tutor, setTutor] = useState<Tutor | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [form, setForm] = useState({ subjects: '', bio: '', rate: '' });

  useEffect(() => {
    let cancelled = false;
    fetch('/api/tutoring/me', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { tutor: null }))
      .then((data) => {
        if (cancelled) return;
        setTutor(data.tutor || null);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const startEdit = () => {
    if (!tutor) return;
    setForm({
      subjects: tutor.subjects.join(', '),
      bio: tutor.bio,
      rate: String(tutor.rateCentavos / 100),
    });
    setMessage('');
    setEditing(true);
  };

  const save = async () => {
    setBusy(true);
    setMessage('');
    try {
      const res = await fetch('/api/tutoring/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subjects: form.subjects.split(',').map((s) => s.trim()).filter(Boolean),
          bio: form.bio,
          isFree: Number(form.rate) === 0,
          rateCentavos: Math.round(Number(form.rate) * 100),
        }),
      });
      const data = await res.json().catch(() => ({}) as { error?: string });
      if (!res.ok) throw new Error(data.error || 'Failed to save');
      setTutor(data.tutor);
      setEditing(false);
      setMessage('Profile updated.');
      router.refresh();
    } catch (err: any) {
      setMessage(err.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    setMessage('');
    try {
      const res = await fetch('/api/tutoring/me', { method: 'DELETE' });
      const data = await res.json().catch(() => ({}) as { error?: string });
      if (!res.ok) throw new Error(data.error || 'Failed to delete');
      setShowDeleteConfirm(false);
      setTutor(null);
      setEditing(false);
      setMessage('Tutor profile deleted.');
      router.refresh();
    } catch (err: any) {
      setShowDeleteConfirm(false);
      setMessage(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (loading) return null;
  if (!tutor) return null;

  return (
    <section className="rounded-2xl border border-[#bbf7d0] bg-[#f0fdf4] p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-bold text-[#0c1f13]">My Tutor Profile</h2>
          <p className="text-xs text-[#4b7a5e] mt-0.5">
            {tutor.subjects.slice(0, 3).join(', ')}
            {tutor.subjects.length > 3 ? ` +${tutor.subjects.length - 3} more` : ''}
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
            tutor.status === 'APPROVED'
              ? 'bg-[#dcfce7] text-[#15803d]'
              : tutor.status === 'PENDING'
                ? 'bg-amber-100 text-amber-800'
                : 'bg-rose-100 text-rose-700'
          }`}
        >
          {tutor.status === 'APPROVED' ? <CheckCircle2 className="w-3 h-3" /> : tutor.status === 'PENDING' ? <Clock className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
          {tutor.status}
        </span>
      </div>

      {tutor.status === 'PENDING' && (
        <p className="text-xs text-amber-800">Your application is waiting for admin approval before it appears to students.</p>
      )}
      {tutor.status === 'REJECTED' && (
        <p className="text-xs text-rose-700">Your application was not approved. Edit it below to resubmit for review.</p>
      )}

      {editing ? (
        <div className="space-y-3 rounded-xl bg-white p-4 border border-[#bbf7d0]">
          <label className="block">
            <span className="block text-xs font-semibold text-[#4b7a5e] mb-1">Subjects (comma separated)</span>
            <input
              value={form.subjects}
              onChange={(e) => setForm({ ...form, subjects: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[#bbf7d0] text-sm"
            />
          </label>
          <label className="block">
            <span className="block text-xs font-semibold text-[#4b7a5e] mb-1">Rate (₱ per hour, 0 = free)</span>
            <input
              type="number"
              min="0"
              value={form.rate}
              onChange={(e) => setForm({ ...form, rate: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[#bbf7d0] text-sm"
            />
          </label>
          <label className="block">
            <span className="block text-xs font-semibold text-[#4b7a5e] mb-1">Bio</span>
            <textarea
              value={form.bio}
              onChange={(e) => setForm({ ...form, bio: e.target.value })}
              rows={3}
              className="w-full px-3 py-2 rounded-lg border border-[#bbf7d0] text-sm resize-none"
            />
          </label>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={save}
              disabled={busy}
              className="px-4 py-2 rounded-lg bg-[#16a34a] text-white text-xs font-semibold hover:bg-[#15803d] disabled:opacity-50 inline-flex items-center gap-1"
            >
              {busy && <Loader2 className="w-3 h-3 animate-spin" />}
              Save changes
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              disabled={busy}
              className="px-4 py-2 rounded-lg border border-[#bbf7d0] text-xs font-semibold text-[#4b7a5e] hover:bg-[#f7fdf9]"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={startEdit}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#bbf7d0] text-[#4b7a5e] text-xs font-semibold hover:border-[#16a34a] hover:text-[#16a34a]"
          >
            <Pencil className="w-3.5 h-3.5" />
            Edit profile
          </button>
          <button
            type="button"
            onClick={() => setShowDeleteConfirm(true)}
            disabled={busy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-300 text-rose-600 text-xs font-semibold hover:bg-rose-50 disabled:opacity-50"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete profile
          </button>
        </div>
      )}

      {showDeleteConfirm && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/45 backdrop-blur-[2px]"
          style={{ top: 'calc(-1 * env(safe-area-inset-top, 0px) - 24px)', paddingTop: 'calc(1rem + env(safe-area-inset-top, 0px) + 24px)' }}
          role="dialog"
          aria-modal="true"
          aria-label="Delete tutor profile confirmation"
          onClick={() => { if (!busy) setShowDeleteConfirm(false); }}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white dark:bg-[#102216] border border-[#bbf7d0] dark:border-[#1f3d2b] shadow-xl p-6 space-y-4 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display text-lg font-bold text-[#0c1f13] dark:text-white">Delete tutor profile?</h3>
                <p className="text-sm text-[#4b7a5e] dark:text-[#86a891] mt-1">This will permanently remove your tutor profile. This action cannot be undone.</p>
              </div>
            </div>
            <div className="flex gap-3 justify-end">
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(false)}
                disabled={busy}
                className="px-4 py-2 rounded-xl border border-[#bbf7d0] dark:border-[#1f3d2b] text-sm font-semibold text-[#4b7a5e] dark:text-[#86a891] hover:border-[#16a34a] hover:text-[#16a34a] transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={remove}
                disabled={busy}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-sm font-semibold hover:bg-rose-700 transition-colors disabled:opacity-50 inline-flex items-center gap-2"
              >
                {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                Delete profile
              </button>
            </div>
          </div>
        </div>
      )}

      {message && <p className="text-xs text-[#4b7a5e]">{message}</p>}
    </section>
  );
}
