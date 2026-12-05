'use client';

import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { getAvatarEntry, resolveAvatarUrl, subscribeAvatar } from '@/lib/avatar-store';

export function SafeCoverImage({ src, className }: { src: string; className?: string }) {
  const [broken, setBroken] = useState(false);
  if (!src || broken) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      className={className}
      onError={() => setBroken(true)}
    />
  );
}

export function SafeAvatarImage({
  src,
  userId,
  className,
  fallback,
}: {
  src?: string | null;
  userId?: string | null;
  className?: string;
  fallback: React.ReactNode;
}) {
  const [broken, setBroken] = useState(false);
  // Re-render whenever this user's avatar is updated anywhere in the app.
  useSyncExternalStore(
    subscribeAvatar,
    () => getAvatarEntry(userId),
    () => undefined
  );
  const resolved = resolveAvatarUrl(src, userId);

  useEffect(() => {
    setBroken(false);
  }, [resolved]);

  if (!resolved || broken) return <>{fallback}</>;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={resolved}
      alt=""
      className={className}
      onError={() => setBroken(true)}
    />
  );
}
