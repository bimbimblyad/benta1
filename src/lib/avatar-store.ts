// Client-side avatar registry. Profile images are broadcast over SSE and via
// local custom events; every avatar image subscribes here so a change is
// reflected on every open page immediately, without a manual refresh.

export type AvatarEntry = { url: string; version: number };

const entries = new Map<string, AvatarEntry>();
const listeners = new Set<() => void>();

export function getAvatarEntry(userId?: string | null): AvatarEntry | undefined {
  return userId ? entries.get(userId) : undefined;
}

export function subscribeAvatar(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function setAvatar(userId: string | null | undefined, url: string | null | undefined): void {
  if (!userId) return;
  const nextUrl = url || '';
  const previous = entries.get(userId);
  if (previous && previous.url === nextUrl) return;
  entries.set(userId, { url: nextUrl, version: Date.now() });
  listeners.forEach((listener) => listener());
}

/** Apply the live override (with a cache-buster) when one exists for this user. */
export function resolveAvatarUrl(
  src: string | null | undefined,
  userId?: string | null
): string | null {
  const entry = getAvatarEntry(userId);
  if (entry) {
    if (!entry.url) return null;
    return `${entry.url}${entry.url.includes('?') ? '&' : '?'}v=${entry.version}`;
  }
  return src || null;
}
