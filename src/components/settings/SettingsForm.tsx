'use client';

import React, { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import {
  CheckCircle2,
  AlertCircle,
  Loader2,
  Save,
  KeyRound,
  User as UserIcon,
  Camera,
  ImagePlus,
  Trash2,
} from 'lucide-react';

interface SettingsUser {
  email: string;
  username: string;
  fullName: string;
  courseOrDept: string;
  phone: string;
  bio: string;
  socialHandle: string;
  avatarUrl: string;
  coverUrl: string;
  role: string;
  status: string;
  createdAt: string;
}

export function SettingsForm({ user }: { user: SettingsUser }) {
  const router = useRouter();
  const { data: session, update } = useSession();

  const [profile, setProfile] = useState({
    username: user.username,
    fullName: user.fullName,
    courseOrDept: user.courseOrDept,
    phone: user.phone,
    bio: user.bio,
    socialHandle: user.socialHandle,
    avatarUrl: user.avatarUrl,
    coverUrl: user.coverUrl,
  });
  const [profileState, setProfileState] = useState<{ saving: boolean; message: string; error: boolean }>({
    saving: false,
    message: '',
    error: false,
  });
  const [photoState, setPhotoState] = useState<{ saving: boolean; message: string; error: boolean }>({
    saving: false,
    message: '',
    error: false,
  });
  const [previews, setPreviews] = useState<{ avatar: string; cover: string }>({ avatar: '', cover: '' });

  const avatarInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);

  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [passwordState, setPasswordState] = useState<{ saving: boolean; message: string; error: boolean }>({
    saving: false,
    message: '',
    error: false,
  });

  const updateProfile =
    (field: keyof typeof profile) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setProfile((prev) => ({ ...prev, [field]: e.target.value }));

  const initials =
    profile.fullName
      .split(' ')
      .map((n) => n[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'U';

  const displayAvatar = previews.avatar || profile.avatarUrl;
  const displayCover = previews.cover || profile.coverUrl;

  // Keep the navbar and every other avatar image on the page in sync instantly.
  const notifyAvatar = (url: string) => {
    const detail = { userId: (session?.user as any)?.id, avatarUrl: url, version: Date.now() };
    window.dispatchEvent(new CustomEvent('profile:avatar', { detail: { url, version: detail.version } }));
    window.dispatchEvent(new CustomEvent('profile:updated', { detail }));
  };

  const uploadPhoto = async (kind: 'avatar' | 'cover', file: File, previewUrl: string) => {
    setPhotoState({ saving: true, message: '', error: false });
    try {
      const fd = new FormData();
      fd.append(kind, file);
      const res = await fetch('/api/user/profile/images', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to upload image');
      const next = data.user || {};
      setProfile((prev) => ({
        ...prev,
        ...(next.avatarUrl !== undefined ? { avatarUrl: next.avatarUrl || '' } : {}),
        ...(next.coverUrl !== undefined ? { coverUrl: next.coverUrl || '' } : {}),
      }));
      setPreviews((prev) => {
        const old = prev[kind];
        if (old) URL.revokeObjectURL(old);
        return { ...prev, [kind]: '' };
      });
      setPhotoState({
        saving: false,
        message: kind === 'avatar' ? 'Profile picture updated.' : 'Cover photo updated.',
        error: false,
      });
      if (kind === 'avatar' && next.avatarUrl !== undefined) {
        notifyAvatar(next.avatarUrl || '');
      }
      try {
        // Pass the new URL explicitly so the JWT/session keeps it after reload.
        if (kind === 'avatar' && next.avatarUrl !== undefined) {
          await update({ image: next.avatarUrl || null } as any);
        } else {
          await update();
        }
      } catch {
        /* ignore */
      }
      router.refresh();
    } catch (err: any) {
      setPreviews((prev) => {
        const old = prev[kind];
        if (old) URL.revokeObjectURL(old);
        return { ...prev, [kind]: '' };
      });
      setPhotoState({ saving: false, message: err.message, error: true });
    } finally {
      if (previewUrl.startsWith('blob:')) {
        // revoked in success/error paths above when appropriate; keep safe
      }
      if (kind === 'avatar' && avatarInputRef.current) avatarInputRef.current.value = '';
      if (kind === 'cover' && coverInputRef.current) coverInputRef.current.value = '';
    }
  };

  const onPickPhoto = (kind: 'avatar' | 'cover') => (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const previewUrl = URL.createObjectURL(file);
    setPreviews((prev) => {
      const old = prev[kind];
      if (old) URL.revokeObjectURL(old);
      return { ...prev, [kind]: previewUrl };
    });
    void uploadPhoto(kind, file, previewUrl);
  };

  const removePhoto = async (kind: 'avatar' | 'cover') => {
    setPhotoState({ saving: true, message: '', error: false });
    try {
      const payload = { ...profile, [kind === 'avatar' ? 'avatarUrl' : 'coverUrl']: '' };
      const res = await fetch('/api/user/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to remove image');
      setPreviews((prev) => {
        const old = prev[kind];
        if (old) URL.revokeObjectURL(old);
        return { ...prev, [kind]: '' };
      });
      setProfile((prev) => ({ ...prev, [kind === 'avatar' ? 'avatarUrl' : 'coverUrl']: '' }));
      setPhotoState({
        saving: false,
        message: kind === 'avatar' ? 'Profile picture removed.' : 'Cover photo removed.',
        error: false,
      });
      if (kind === 'avatar') notifyAvatar('');
      try {
        await update(kind === 'avatar' ? ({ image: null } as any) : undefined);
      } catch {
        /* ignore */
      }
      router.refresh();
    } catch (err: any) {
      setPhotoState({ saving: false, message: err.message, error: true });
    }
  };

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileState({ saving: true, message: '', error: false });

    try {
      const res = await fetch('/api/user/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(profile),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save profile');

      setProfileState({ saving: false, message: 'Profile saved.', error: false });
      if (typeof data.user?.username === 'string') {
        setProfile((prev) => ({ ...prev, username: data.user.username }));
      }
      if (typeof data.user?.avatarUrl === 'string') {
        notifyAvatar(data.user.avatarUrl);
      }
      try {
        if (typeof data.user?.avatarUrl === 'string') {
          await update({ image: data.user.avatarUrl } as any);
        } else {
          await update();
        }
      } catch {
        /* ignore */
      }
      router.refresh();
    } catch (err: any) {
      setProfileState({ saving: false, message: err.message, error: true });
    }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordState({ saving: true, message: '', error: false });

    if (passwords.newPassword !== passwords.confirm) {
      setPasswordState({ saving: false, message: 'New passwords do not match.', error: true });
      return;
    }

    try {
      const res = await fetch('/api/user/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword: passwords.currentPassword,
          newPassword: passwords.newPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to change password');

      setPasswords({ currentPassword: '', newPassword: '', confirm: '' });
      setPasswordState({ saving: false, message: 'Password changed.', error: false });
    } catch (err: any) {
      setPasswordState({ saving: false, message: err.message, error: true });
    }
  };

  return (
    <div className="space-y-6">
      {/* Photos */}
      <section className="bg-white rounded-2xl border border-[#bbf7d0] shadow-sm overflow-hidden">
        <div className="p-6 pb-4">
          <h2 className="font-display text-lg font-bold text-[#0c1f13] flex items-center gap-2">
            <Camera className="w-5 h-5 text-[#15803d]" />
            Profile photos
          </h2>
          <p className="text-sm text-[#4b7a5e] mt-1">Add a cover photo and a profile picture so others can recognize you.</p>
        </div>

        {/* Cover */}
        <div className="relative h-36 sm:h-44 bg-gradient-to-r from-[#15803d] via-[#16a34a] to-[#14532d]">
          {displayCover ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={displayCover}
              alt="Cover preview"
              className="absolute inset-0 w-full h-full object-cover"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = 'none';
              }}
            />
          ) : (
            <div className="absolute inset-0 opacity-20 bg-[radial-gradient(circle_at_1px_1px,white_1px,transparent_0)] [background-size:18px_18px]" />
          )}
          <div className="absolute inset-x-0 bottom-0 p-3 sm:p-4 flex items-center justify-end gap-2">
            <input
              ref={coverInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={onPickPhoto('cover')}
            />
            {profile.coverUrl && !previews.cover && (
              <button
                type="button"
                onClick={() => void removePhoto('cover')}
                disabled={photoState.saving}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/90 backdrop-blur text-rose-600 text-xs font-semibold hover:bg-white disabled:opacity-60"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Remove
              </button>
            )}
            <button
              type="button"
              onClick={() => coverInputRef.current?.click()}
              disabled={photoState.saving}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/90 backdrop-blur text-[#0c1f13] text-xs font-semibold hover:bg-white disabled:opacity-60"
            >
              {photoState.saving && previews.cover ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImagePlus className="w-3.5 h-3.5" />}
              {displayCover ? 'Change cover' : 'Add cover photo'}
            </button>
          </div>
        </div>

        {/* Avatar row */}
        <div className="px-6 pb-5">
          <div className="flex flex-col sm:flex-row sm:items-end gap-4 -mt-10 sm:-mt-12">
            <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-full border-4 border-white bg-[#15803d] text-white font-bold text-2xl sm:text-3xl flex items-center justify-center overflow-hidden shadow-sm shrink-0">
              {displayAvatar ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={displayAvatar}
                  alt="Profile picture preview"
                  className="absolute inset-0 w-full h-full object-cover"
                  onError={(e) => {
                    setPreviews((prev) => ({ ...prev, avatar: '' }));
                    setProfile((prev) => ({ ...prev, avatarUrl: '' }));
                  }}
                />
              ) : (
                <span className="font-mono-data">{initials}</span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 pb-1">
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={onPickPhoto('avatar')}
              />
              <button
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                disabled={photoState.saving}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#15803d] text-white text-xs font-semibold hover:bg-[#14532d] disabled:opacity-60"
              >
                {photoState.saving && previews.avatar ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5" />}
                {displayAvatar ? 'Change picture' : 'Add profile picture'}
              </button>
              {profile.avatarUrl && !previews.avatar && (
                <button
                  type="button"
                  onClick={() => void removePhoto('avatar')}
                  disabled={photoState.saving}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 text-rose-600 text-xs font-semibold hover:bg-rose-50 disabled:opacity-60"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove
                </button>
              )}
            </div>
          </div>
          <div className="mt-3">
            <Status state={photoState} />
            <p className="text-[11px] text-[#4b7a5e] mt-1">JPEG, PNG, or WebP. Profile picture up to 5MB, cover up to 8MB.</p>
          </div>
        </div>
      </section>

      <form onSubmit={saveProfile} className="bg-white rounded-2xl border border-[#bbf7d0] shadow-sm p-6 space-y-4">
        <h2 className="font-display text-lg font-bold text-[#0c1f13] flex items-center gap-2">
          <UserIcon className="w-5 h-5 text-[#15803d]" />
          Public profile
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Username">
            <input
              value={profile.username}
              onChange={(e) => setProfile((prev) => ({ ...prev, username: e.target.value.toLowerCase().replace(/[^a-z0-9._]/g, '') }))}
              required
              minLength={3}
              maxLength={20}
              pattern="[a-z0-9][a-z0-9._]*"
              className={inputClass}
              placeholder="yourusername"
            />
          </Field>
          <Field label="Full name">
            <input value={profile.fullName} onChange={updateProfile('fullName')} required minLength={2} maxLength={100} className={inputClass} />
          </Field>
          <Field label="Course / department">
            <input value={profile.courseOrDept} onChange={updateProfile('courseOrDept')} required maxLength={100} className={inputClass} />
          </Field>
          <Field label="Phone">
            <input value={profile.phone} onChange={updateProfile('phone')} required maxLength={20} className={inputClass} />
          </Field>
        </div>

        <p className="text-[11px] text-[#4b7a5e]">
          Your profile will be at <span className="font-mono-data font-semibold">/profile/{profile.username || 'yourusername'}</span>
        </p>

        <Field label="Bio (optional)">
          <textarea value={profile.bio} onChange={updateProfile('bio')} maxLength={1000} rows={4} className={inputClass} placeholder="Tell the community a little about yourself." />
        </Field>

        <div className="flex items-center justify-between gap-3 pt-2">
          <Status state={profileState} />
          <button type="submit" disabled={profileState.saving} className={buttonClass}>
            {profileState.saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Save changes
          </button>
        </div>
      </form>

      <form onSubmit={changePassword} className="bg-white rounded-2xl border border-[#bbf7d0] shadow-sm p-6 space-y-4">
        <h2 className="font-display text-lg font-bold text-[#0c1f13] flex items-center gap-2">
          <KeyRound className="w-5 h-5 text-[#15803d]" />
          Change password
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Field label="Current password">
            <input type="password" value={passwords.currentPassword} onChange={(e) => setPasswords((p) => ({ ...p, currentPassword: e.target.value }))} required className={inputClass} autoComplete="current-password" />
          </Field>
          <Field label="New password">
            <input type="password" value={passwords.newPassword} onChange={(e) => setPasswords((p) => ({ ...p, newPassword: e.target.value }))} required minLength={8} className={inputClass} autoComplete="new-password" />
          </Field>
          <Field label="Confirm new password">
            <input type="password" value={passwords.confirm} onChange={(e) => setPasswords((p) => ({ ...p, confirm: e.target.value }))} required minLength={8} className={inputClass} autoComplete="new-password" />
          </Field>
        </div>

        <div className="flex items-center justify-between gap-3 pt-2">
          <Status state={passwordState} />
          <button type="submit" disabled={passwordState.saving} className={buttonClass}>
            {passwordState.saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
            Update password
          </button>
        </div>
      </form>

      <section className="bg-white rounded-2xl border border-[#bbf7d0] shadow-sm p-6">
        <h2 className="font-display text-lg font-bold text-[#0c1f13] mb-4">Account</h2>
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <ReadOnly label="Email" value={user.email} />
          <ReadOnly label="Role" value={user.role} />
          <ReadOnly label="Verification status" value={user.status} />
          <ReadOnly label="Member since" value={new Date(user.createdAt).toLocaleDateString('en-PH', { month: 'long', day: 'numeric', year: 'numeric' })} />
        </dl>
        <p className="text-xs text-[#4b7a5e] mt-4">
          Email, school ID, and verification status can only be changed by an administrator.
        </p>
      </section>
    </div>
  );
}

const inputClass =
  'w-full px-3 py-2 rounded-xl border border-[#bbf7d0] bg-[#f9fdfa] text-sm text-[#0c1f13] focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]';

const buttonClass =
  'inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#15803d] text-white text-sm font-semibold hover:bg-[#14532d] transition-colors disabled:opacity-60 disabled:cursor-not-allowed';

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="block text-xs font-semibold text-[#4b7a5e] mb-1">{label}</span>
      {children}
    </label>
  );
}

function ReadOnly({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold text-[#4b7a5e] uppercase tracking-wider">{label}</dt>
      <dd className="text-sm text-[#0c1f13] mt-1">{value}</dd>
    </div>
  );
}

function Status({ state }: { state: { message: string; error: boolean } }) {
  if (!state.message) return <span />;
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${state.error ? 'text-rose-600' : 'text-[#15803d]'}`}>
      {state.error ? <AlertCircle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
      {state.message}
    </span>
  );
}
