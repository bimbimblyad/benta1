import { signIn } from '@/auth';
import { AuthError } from 'next-auth';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { authenticateCredentials } from '@/lib/credentials';

const signinSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

export async function POST(request: Request) {
  try {
    const parsed = signinSchema.safeParse(await request.json());

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0].message },
        { status: 400 }
      );
    }

    const { email, password } = parsed.data;

    // Validate first so the caller gets a precise reason (invalid password,
    // pending approval, rejection, suspension) instead of a generic error.
    const result = await authenticateCredentials(email, password);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 401 });
    }

    // Issue the NextAuth session cookie. The credentials check above already
    // succeeded, so an AuthError here is only a redundant re-verification.
    try {
      await signIn('credentials', { email, password, redirect: false });
    } catch (error) {
      if (!(error instanceof AuthError)) throw error;
    }

    return NextResponse.json({ success: true, user: result.user });
  } catch (error) {
    console.error('Signin error:', error);
    return NextResponse.json(
      { error: 'An error occurred during sign in' },
      { status: 500 }
    );
  }
}
