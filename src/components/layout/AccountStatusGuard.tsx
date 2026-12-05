'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { useSession, signOut } from 'next-auth/react';

/**
 * The JWT still says VERIFIED after an admin suspends an account, so middleware
 * alone cannot react on the next refresh. This guard checks the live database
 * status on mount, on navigation, and periodically, then routes the user to the
 * suspension explanation while ending the stale session.
 */
export default function AccountStatusGuard() {
  const { status } = useSession();
  const pathname = usePathname();
  const leavingRef = useRef(false);

  useEffect(() => {
    if (status !== 'authenticated' || leavingRef.current) return;
    if (pathname === '/suspended') return;

    let cancelled = false;

    const check = async () => {
      try {
        const res = await fetch('/api/account-status', { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        if (cancelled || leavingRef.current) return;
        if (data.status === 'SUSPENDED' || data.status === 'BANNED') {
          leavingRef.current = true;
          await signOut({ callbackUrl: '/suspended' });
        }
      } catch {
        // Offline/failed check — try again on the next navigation or interval.
      }
    };

    void check();
    const interval = setInterval(() => void check(), 30_000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [status, pathname]);

  return null;
}
