import { prisma } from '@/lib/prisma';

const USERNAME_PATTERN = /^[a-z0-9][a-z0-9._]{2,19}$/;

/** Normalize user input into a URL-safe username. */
export function normalizeUsername(value: string): string {
  return value.trim().toLowerCase();
}

export function isValidUsername(value: string): boolean {
  return USERNAME_PATTERN.test(value);
}

export function profileHref(user: { id: string; username?: string | null }): string {
  return `/profile/${encodeURIComponent(user.username || user.id)}`;
}

/**
 * Resolve a profile URL segment as either a username (canonical) or a legacy
 * user ID. Returns the canonical identity so pages can redirect old links.
 */
export async function getProfileIdentity(segment: string) {
  return prisma.user.findFirst({
    where: { OR: [{ username: segment }, { id: segment }] },
    select: { id: true, username: true },
  });
}
