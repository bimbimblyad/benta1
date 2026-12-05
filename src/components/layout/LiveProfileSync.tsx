'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { setAvatar } from '@/lib/avatar-store';
import { REALTIME_MODE } from '@/lib/realtimeMode';

/**
 * Keeps profile photos/names in sync across every open page. SSE is used on a
 * local single-process server; on Vercel we poll a lightweight endpoint.
 */
export default function LiveProfileSync() {
  const router = useRouter();
  const { data: session, status } = useSession();

  useEffect(() => {
    if (status !== 'authenticated') return;

    const applyProfile = (detail: any) => {
      if (!detail?.userId) return;
      if (typeof detail.avatarUrl === 'string') setAvatar(detail.userId, detail.avatarUrl);
      window.dispatchEvent(new CustomEvent('profile:updated', { detail }));
      router.refresh();
    };

    const onProfileEvent = (event: Event) => {
      const detail = (event as CustomEvent).detail || {};
      if (detail.userId) setAvatar(detail.userId, detail.avatarUrl ?? detail.url);
    };
    window.addEventListener('profile:updated', onProfileEvent);

    let source: EventSource | null = null;
    let timer: ReturnType<typeof setInterval> | null = null;
    let lastSync = Date.now();
    let lastTrust: number | undefined;

    if (REALTIME_MODE === 'sse') {
      source = new EventSource('/api/sse');
      source.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === 'profile_updated') applyProfile(data.data);
          if (data.type === 'trust_updated') {
            // Only the affected account needs to refetch; a full refresh is
            // signalled by an empty userIds list.
            const ids: string[] = data.data?.userIds ?? [];
            const myId = (session?.user as any)?.id;
            if (ids.length === 0 || (myId && ids.includes(myId))) router.refresh();
          }
        } catch {
          /* ignore malformed events */
        }
      };
    } else {
      const poll = async () => {
        if (document.hidden) return;
        try {
          const res = await fetch('/api/user/me', { cache: 'no-store' });
          if (!res.ok) return;
          const me = await res.json();
          const changedAt = me.updatedAt ? new Date(me.updatedAt).getTime() : 0;
          if (changedAt > lastSync) {
            lastSync = changedAt;
            applyProfile({ userId: me.id, avatarUrl: me.avatarUrl });
          }
          if (lastTrust !== undefined && me.trustScore !== lastTrust) {
            router.refresh();
          }
          lastTrust = me.trustScore;
        } catch {
          /* retry on next tick */
        }
      };
      timer = setInterval(poll, 10_000);
    }

    return () => {
      source?.close();
      if (timer) clearInterval(timer);
      window.removeEventListener('profile:updated', onProfileEvent);
    };
  }, [status, router, session]);

  return null;
}
