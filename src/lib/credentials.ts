import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';

export type AuthenticatedUser = {
  id: string;
  email: string;
  name: string;
  role: string;
  status: string;
  image: string | null;
};

export type CredentialResult =
  | { ok: true; user: AuthenticatedUser }
  | { ok: false; error: string };

/**
 * Validates an email/password pair and returns either the session user or a
 * human-readable reason the sign-in was rejected.
 */
export async function authenticateCredentials(
  email: string,
  password: string
): Promise<CredentialResult> {
  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase().trim() },
  });

  if (!user || !user.passwordHash) {
    return { ok: false, error: 'Invalid email or password' };
  }

  const isValid = await bcrypt.compare(password, user.passwordHash);
  if (!isValid) {
    return { ok: false, error: 'Invalid email or password' };
  }

  if (user.status !== 'VERIFIED') {
    if (user.status === 'PENDING') {
      return {
        ok: false,
        error: 'Your account is pending admin approval. Please wait for verification.',
      };
    }
    if (user.status === 'REJECTED') {
      return {
        ok: false,
        error: `Your registration was rejected: ${user.rejectionReason || 'No reason provided'}`,
      };
    }
    if (user.status === 'BANNED') {
      return {
        ok: false,
        error: 'This account has been permanently banned from e-benTAU.',
      };
    }
    return {
      ok: false,
      error: 'Your account has been suspended. Contact support for assistance.',
    };
  }

  return {
    ok: true,
    user: {
      id: user.id,
      email: user.email,
      name: user.fullName,
      role: user.role,
      status: user.status,
      image: user.avatarUrl,
    },
  };
}
