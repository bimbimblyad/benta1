'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSession, signOut } from 'next-auth/react';
import { AlertTriangle, Ban, Loader2, LogOut, ShieldAlert } from 'lucide-react';

const COUNTDOWN_SECONDS = 8;

export default function SuspendedPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [seconds, setSeconds] = useState(COUNTDOWN_SECONDS);
  const [leaving, setLeaving] = useState(false);

  const userStatus = (session?.user as any)?.status;
  const isBanned = userStatus === 'BANNED';

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.replace('/login');
    }
  }, [status, router]);

  useEffect(() => {
    if (status !== 'authenticated' || leaving) return;
    if (seconds <= 0) {
      setLeaving(true);
      void signOut({ callbackUrl: '/login' });
      return;
    }
    const timer = setTimeout(() => setSeconds((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds, status, leaving]);

  return (
    <main className="min-h-screen flex items-center justify-center bg-[#f5faf6] px-4 py-12">
      <div className="w-full max-w-lg bg-white rounded-3xl border border-amber-200 shadow-xl shadow-amber-950/5 p-8 sm:p-10 text-center space-y-6">
        <div className="mx-auto grid place-items-center w-16 h-16 rounded-2xl bg-amber-100 text-amber-700">
          {isBanned ? <Ban className="w-8 h-8" /> : <AlertTriangle className="w-8 h-8" />}
        </div>

        <div className="space-y-2">
          <h1 className="font-display text-2xl sm:text-3xl font-black text-[#0c1f13]">
            {isBanned ? 'Account permanently banned' : 'Account temporarily suspended'}
          </h1>
          <p className="text-sm text-[#4b7a5e]">
            {isBanned
              ? 'Your account has been permanently disabled after a moderation review. If you believe this is a mistake, contact the e-benTAU administrators.'
              : 'Your account access has been paused after a moderation review. You will be signed out automatically. Please contact the administrators if you need clarification.'}
          </p>
        </div>

        <div className="flex items-start gap-2 text-left text-xs text-[#4b7a5e] bg-amber-50 border border-amber-200 rounded-xl p-3">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
          <span>
            Your active session is no longer valid. Sign in again once the suspension period has ended.
          </span>
        </div>

        {status === 'authenticated' ? (
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => {
                setLeaving(true);
                void signOut({ callbackUrl: '/login' });
              }}
              disabled={leaving}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#16a34a] text-white font-semibold text-sm hover:bg-[#15803d] disabled:opacity-60 transition-colors"
            >
              {leaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogOut className="w-4 h-4" />}
              {leaving ? 'Signing out…' : 'Sign out now'}
            </button>
            <p className="text-xs text-[#7ba58c]">
              You will be signed out automatically in {seconds} second{seconds === 1 ? '' : 's'}.
            </p>
          </div>
        ) : (
          <Link
            href="/login"
            className="inline-flex items-center justify-center px-5 py-3 rounded-xl bg-[#16a34a] text-white font-semibold text-sm hover:bg-[#15803d] transition-colors"
          >
            Go to sign in
          </Link>
        )}
      </div>
    </main>
  );
}
