'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, Loader2, ShieldAlert } from 'lucide-react';

interface UserRowActionsProps {
  user: {
    id: string;
    fullName: string;
    role: string;
    status: string;
    trustScore: number;
    phone: string;
    courseOrDept: string;
    isSelf: boolean;
  };
}

const ROLES = ['STUDENT', 'EMPLOYEE', 'ADMIN', 'MODERATOR'];
const STATUSES = ['VERIFIED', 'SUSPENDED', 'REJECTED', 'PENDING'];

type PendingAction = 'suspend' | 'reinstate' | 'delete' | null;

export default function UserRowActions({ user }: UserRowActionsProps) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirmAction, setConfirmAction] = useState<PendingAction>(null);
  const [passwordAction, setPasswordAction] = useState<PendingAction>(null);
  const [adminPassword, setAdminPassword] = useState('');
  const [form, setForm] = useState({
    fullName: user.fullName,
    phone: user.phone,
    courseOrDept: user.courseOrDept,
    role: user.role,
    status: user.status,
    trustScore: user.trustScore.toString(),
  });

  const locked = user.isSelf || user.role === 'ADMIN';
  const suspended = user.status === 'SUSPENDED';

  function openAction(action: PendingAction) {
    setError('');
    setAdminPassword('');
    setConfirmAction(action);
  }

  function closeDialogs() {
    if (busy) return;
    setConfirmAction(null);
    setPasswordAction(null);
    setAdminPassword('');
  }

  function proceedToPassword() {
    setPasswordAction(confirmAction);
    setConfirmAction(null);
    setAdminPassword('');
    setError('');
  }

  async function saveEdit() {
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/admin/users/${user.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: form.fullName.trim(),
          phone: form.phone.trim(),
          courseOrDept: form.courseOrDept.trim(),
          role: form.role,
          status: form.status,
          trustScore: Number(form.trustScore),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Could not update this user.');
        return;
      }
      setEditing(false);
      router.refresh();
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function submitPasswordAction() {
    if (!passwordAction) return;
    if (!adminPassword.trim()) {
      setError('Admin password is required.');
      return;
    }

    setBusy(true);
    setError('');
    try {
      const isDelete = passwordAction === 'delete';
      const nextStatus = passwordAction === 'suspend' ? 'SUSPENDED' : 'VERIFIED';
      const res = await fetch(`/api/admin/users/${user.id}`, {
        method: isDelete ? 'DELETE' : 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          isDelete
            ? { adminPassword }
            : { status: nextStatus, adminPassword }
        ),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Action failed. Please try again.');
        return;
      }
      setPasswordAction(null);
      setAdminPassword('');
      router.refresh();
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  const actionCopy: Record<Exclude<PendingAction, null>, { title: string; message: string; confirm: string; passwordTitle: string; passwordMessage: string; submit: string; tone: 'danger' | 'safe' }> = {
    suspend: {
      title: 'Suspend user?',
      message: `Suspend ${user.fullName}? They will lose access until reinstated.`,
      confirm: 'OK',
      passwordTitle: 'Confirm admin password',
      passwordMessage: `Enter your admin password to suspend ${user.fullName}.`,
      submit: 'Suspend user',
      tone: 'danger',
    },
    reinstate: {
      title: 'Reinstate user?',
      message: `Reinstate ${user.fullName}? They will regain access to the marketplace.`,
      confirm: 'OK',
      passwordTitle: 'Confirm admin password',
      passwordMessage: `Enter your admin password to reinstate ${user.fullName}.`,
      submit: 'Reinstate user',
      tone: 'safe',
    },
    delete: {
      title: 'Delete user?',
      message: `Delete ${user.fullName}? This will remove the user account permanently.`,
      confirm: 'OK',
      passwordTitle: 'Confirm admin password',
      passwordMessage: `Enter your admin password to permanently delete ${user.fullName}.`,
      submit: 'Delete user',
      tone: 'danger',
    },
  };

  const activeConfirm = confirmAction ? actionCopy[confirmAction] : null;
  const activePassword = passwordAction ? actionCopy[passwordAction] : null;

  return (
    <>
      <div className="flex flex-col items-start gap-1">
        <div className="flex items-center gap-1 flex-wrap">
          <Link
            href={`/admin/users/${user.id}`}
            className="px-2 py-1 rounded-lg border border-[#bbf7d0] text-[#4b7a5e] text-xs hover:border-[#16a34a] hover:text-[#16a34a] transition-colors"
          >
            View
          </Link>
          <button
            type="button"
            onClick={() => { setEditing(true); setError(''); }}
            disabled={locked}
            title={locked ? 'Protected account' : undefined}
            className="px-2 py-1 rounded-lg border border-amber-300 text-amber-700 text-xs hover:bg-amber-50 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Edit
          </button>
          <button
            type="button"
            onClick={() => openAction(suspended ? 'reinstate' : 'suspend')}
            disabled={locked || busy}
            title={locked ? 'Protected account' : undefined}
            className={`px-2 py-1 rounded-lg border text-xs transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
              suspended
                ? 'border-[#16a34a] text-[#15803d] hover:bg-[#f0fdf4]'
                : 'border-rose-300 text-rose-600 hover:bg-rose-50'
            }`}
          >
            {suspended ? 'Reinstate' : 'Suspend'}
          </button>
          <button
            type="button"
            onClick={() => openAction('delete')}
            disabled={locked || busy}
            title={locked ? 'Protected account' : undefined}
            className="px-2 py-1 rounded-lg border border-rose-300 text-rose-600 text-xs hover:bg-rose-50 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Delete
          </button>
        </div>
        {error && !editing && !confirmAction && !passwordAction && (
          <span className="flex items-center gap-1 text-[10px] text-rose-600" role="alert">
            <AlertCircle className="w-3 h-3" />
            {error}
          </span>
        )}
      </div>

      {activeConfirm && (
        <ModalShell title={activeConfirm.title} onClose={closeDialogs} busy={busy}>
          <p className="text-sm text-[#4b7a5e]">{activeConfirm.message}</p>
          <div className="flex items-center justify-end gap-2 pt-4">
            <button
              type="button"
              onClick={closeDialogs}
              disabled={busy}
              className="px-4 py-2 rounded-xl border border-[#bbf7d0] text-sm font-semibold text-[#4b7a5e] hover:bg-[#f7fdf9] disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={proceedToPassword}
              disabled={busy}
              className={`px-4 py-2 rounded-xl text-white text-sm font-semibold disabled:opacity-60 ${
                activeConfirm.tone === 'danger' ? 'bg-rose-600 hover:bg-rose-700' : 'bg-[#16a34a] hover:bg-[#15803d]'
              }`}
            >
              {activeConfirm.confirm}
            </button>
          </div>
        </ModalShell>
      )}

      {activePassword && (
        <ModalShell title={activePassword.passwordTitle} onClose={closeDialogs} busy={busy}>
          <div className="space-y-3">
            <div className="flex items-start gap-3 p-3 rounded-xl bg-amber-50 border border-amber-200">
              <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <p className="text-sm text-amber-900">{activePassword.passwordMessage}</p>
            </div>
            <label className="block">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-[#4b7a5e] mb-1">Admin password</span>
              <input
                type="password"
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void submitPasswordAction(); } }}
                className={inputClass}
                placeholder="Enter your admin password"
                autoFocus
              />
            </label>
            {error && (
              <p className="flex items-center gap-1.5 text-xs text-rose-600" role="alert">
                <AlertCircle className="w-3.5 h-3.5" />
                {error}
              </p>
            )}
          </div>
          <div className="flex items-center justify-end gap-2 pt-4">
            <button
              type="button"
              onClick={closeDialogs}
              disabled={busy}
              className="px-4 py-2 rounded-xl border border-[#bbf7d0] text-sm font-semibold text-[#4b7a5e] hover:bg-[#f7fdf9] disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={submitPasswordAction}
              disabled={busy}
              className={`px-4 py-2 rounded-xl text-white text-sm font-semibold disabled:opacity-60 flex items-center gap-2 ${
                activePassword.tone === 'danger' ? 'bg-rose-600 hover:bg-rose-700' : 'bg-[#16a34a] hover:bg-[#15803d]'
              }`}
            >
              {busy && <Loader2 className="w-4 h-4 animate-spin" />}
              {activePassword.submit}
            </button>
          </div>
        </ModalShell>
      )}

      {editing && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-[#052e16]/50 backdrop-blur-sm"
            onClick={() => !busy && setEditing(false)}
            aria-hidden="true"
          />
          <div
            className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white rounded-2xl border border-[#bbf7d0] shadow-2xl p-6 space-y-4"
            role="dialog"
            aria-modal="true"
            aria-label={`Edit ${user.fullName}`}
          >
            <div>
              <h2 className="font-display text-xl font-black text-[#0c1f13]">Edit user</h2>
              <p className="text-xs text-[#4b7a5e] mt-1">{user.fullName} • {user.role}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Full name">
                <input
                  value={form.fullName}
                  onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
                  className={inputClass}
                />
              </Field>
              <Field label="Phone">
                <input
                  value={form.phone}
                  onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                  className={inputClass}
                />
              </Field>
              <Field label="Course / department">
                <input
                  value={form.courseOrDept}
                  onChange={(e) => setForm((f) => ({ ...f, courseOrDept: e.target.value }))}
                  className={inputClass}
                />
              </Field>
              <Field label="Trust score">
                <input
                  type="number"
                  min={0}
                  max={5}
                  step={0.1}
                  value={form.trustScore}
                  onChange={(e) => setForm((f) => ({ ...f, trustScore: e.target.value }))}
                  className={inputClass}
                />
              </Field>
              <Field label="Role">
                <select
                  value={form.role}
                  onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}
                  className={inputClass}
                >
                  {ROLES.map((role) => (
                    <option key={role} value={role}>{role}</option>
                  ))}
                </select>
              </Field>
              <Field label="Status">
                <select
                  value={form.status}
                  onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
                  className={inputClass}
                >
                  {STATUSES.map((status) => (
                    <option key={status} value={status}>{status}</option>
                  ))}
                </select>
              </Field>
            </div>

            {error && (
              <p className="flex items-center gap-1.5 text-xs text-rose-600" role="alert">
                <AlertCircle className="w-3.5 h-3.5" />
                {error}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#bbf7d0]/60">
              <button
                type="button"
                onClick={() => setEditing(false)}
                disabled={busy}
                className="px-4 py-2 rounded-xl border border-[#bbf7d0] text-sm font-semibold text-[#4b7a5e] hover:bg-[#f7fdf9] disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveEdit}
                disabled={busy}
                className="px-4 py-2 rounded-xl bg-[#16a34a] text-white text-sm font-semibold hover:bg-[#15803d] disabled:opacity-60 flex items-center gap-2"
              >
                {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                Save changes
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

const inputClass =
  'w-full px-3 py-2 rounded-xl border border-[#bbf7d0] bg-[#f9fdfa] text-sm text-[#0c1f13] focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]';

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="block text-[11px] font-bold uppercase tracking-wider text-[#4b7a5e] mb-1">{label}</span>
      {children}
    </label>
  );
}

function ModalShell({
  title,
  onClose,
  busy,
  children,
}: {
  title: string;
  onClose: () => void;
  busy: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-[#052e16]/50 backdrop-blur-sm"
        onClick={() => !busy && onClose()}
        aria-hidden="true"
      />
      <div
        className="relative w-full max-w-md bg-white rounded-2xl border border-[#bbf7d0] shadow-2xl p-6"
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <h2 className="font-display text-xl font-black text-[#0c1f13] mb-2">{title}</h2>
        {children}
      </div>
    </div>
  );
}
