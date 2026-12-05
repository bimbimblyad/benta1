'use client';

import React, { useState, useEffect , Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Loader2, ShieldCheck, Lock, Eye, EyeOff, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { cn } from '@/lib/utils';

const resetSchema = z.object({
  password: z.string().min(8, 'Password must be at least 8 characters'),
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
});

type ResetForm = z.infer<typeof resetSchema>;

function ResetPasswordPageContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [tokenValid, setTokenValid] = useState<boolean | null>(null);
  const [showSuccess, setShowSuccess] = useState(false);

  const token = searchParams.get('token');
  const email = searchParams.get('email');

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetForm>({
    resolver: zodResolver(resetSchema),
    defaultValues: { password: '', confirmPassword: '' },
  });

  // Validate token on mount
  useEffect(() => {
    if (!token || !email) {
      setError('Invalid or missing reset link. Please request a new one.');
      setTokenValid(false);
      return;
    }
    setTokenValid(true);
  }, [token, email]);

  const onSubmit = async (data: ResetForm) => {
    if (!token || !email) return;

    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, email, password: data.password }),
      });

      const result = await res.json();

      if (!res.ok) {
        setError(result.error || 'Failed to reset password. Please try again.');
        return;
      }

      setShowSuccess(true);
    } catch {
      setError('An unexpected error occurred. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  if (!tokenValid) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f5faf6] px-4 py-12">
        <div className="w-full max-w-md text-center">
          <Link href="/" className="inline-flex items-center gap-2 mb-6">
            <span className="font-display font-black text-3xl tracking-tight text-black dark:text-white">
              e-ben<span className="text-[#16a34a] dark:text-[#4ade80]">TAU</span>
            </span>
          </Link>
          <div className="bg-white rounded-2xl border border-[#bbf7d0] shadow-sm p-8 space-y-6">
            <div className="mx-auto w-16 h-16 rounded-full bg-rose-100 flex items-center justify-center">
              <Lock className="w-8 h-8 text-rose-600" />
            </div>
            <h1 className="font-display text-2xl font-black text-[#0c1f13]">Invalid Reset Link</h1>
            <p className="text-sm text-[#4b7a5e]">
              This password reset link is invalid or has expired.
            </p>
            <Link
              href="/forgot-password"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#16a34a] text-white font-semibold text-sm hover:bg-[#15803d] shadow-sm transition-colors"
            >
              Request New Link
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (showSuccess) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f5faf6] px-4 py-12">
        <div className="w-full max-w-md text-center">
          <Link href="/" className="inline-flex items-center gap-2 mb-6">
            <span className="font-display font-black text-3xl tracking-tight text-black dark:text-white">
              e-ben<span className="text-[#16a34a] dark:text-[#4ade80]">TAU</span>
            </span>
          </Link>
          <div className="bg-white rounded-2xl border border-[#bbf7d0] shadow-sm p-8 space-y-6">
            <div className="mx-auto w-16 h-16 rounded-full bg-[#dcfce7] flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8 text-[#16a34a]" />
            </div>
            <h1 className="font-display text-2xl font-black text-[#0c1f13]">Password Updated</h1>
            <p className="text-sm text-[#4b7a5e]">
              Your password has been successfully reset. You can now sign in with your new password.
            </p>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#16a34a] text-white font-semibold text-sm hover:bg-[#15803d] shadow-sm transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Sign In
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f5faf6] px-4 py-12">
      <div className="w-full max-w-md">
        {/* Brand Header */}
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex items-center gap-2 mb-6">
            <span className="font-display font-black text-3xl tracking-tight text-black dark:text-white">
              e-ben<span className="text-[#16a34a] dark:text-[#4ade80]">TAU</span>
            </span>
          </Link>
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#dcfce7] text-[#15803d] font-mono-data text-xs uppercase tracking-wider font-bold">
            <ShieldCheck className="w-4 h-4" />
            Verified TAU Campus Network
          </div>
        </div>

        {/* Card */}
        <div className="bg-white rounded-2xl border border-[#bbf7d0] shadow-sm p-8 space-y-6">
          <div className="text-center space-y-2">
            <div className="mx-auto w-12 h-12 rounded-full bg-[#f0fdf4] flex items-center justify-center">
              <Lock className="w-6 h-6 text-[#16a34a]" />
            </div>
            <h1 className="font-display text-2xl font-black text-[#0c1f13]">Create new password</h1>
            <p className="text-sm text-[#4b7a5e]">Your new password must be different from previous passwords</p>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-2" role="alert">
              <span className="flex-shrink-0">⚠</span>
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
            {/* New Password */}
            <div>
              <label htmlFor="password" className="block text-sm font-medium text-[#0c1f13] mb-1.5">
                New Password
              </label>
              <div className="relative">
                <input
                  {...register('password')}
                  type={showPassword ? 'text' : 'password'}
                  id="password"
                  autoComplete="new-password"
                  className={cn(
                    'w-full px-4 py-2.5 rounded-xl border bg-white text-sm transition-colors pr-12',
                    'focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]',
                    errors.password ? 'border-rose-300' : 'border-[#bbf7d0]'
                  )}
                  placeholder="••••••••"
                  disabled={isLoading}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#4b7a5e] hover:text-[#16a34a] transition-colors"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
              {errors.password && (
                <p className="mt-1.5 text-xs text-rose-600" role="alert">{errors.password.message}</p>
              )}
              <p className="mt-1.5 text-[11px] text-[#4b7a5e]">At least 8 characters</p>
            </div>

            {/* Confirm Password */}
            <div>
              <label htmlFor="confirmPassword" className="block text-sm font-medium text-[#0c1f13] mb-1.5">
                Confirm New Password
              </label>
              <input
                {...register('confirmPassword')}
                type={showPassword ? 'text' : 'password'}
                id="confirmPassword"
                autoComplete="new-password"
                className={cn(
                  'w-full px-4 py-2.5 rounded-xl border bg-white text-sm transition-colors',
                  'focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]',
                  errors.confirmPassword ? 'border-rose-300' : 'border-[#bbf7d0]'
                )}
                placeholder="••••••••"
                disabled={isLoading}
              />
              {errors.confirmPassword && (
                <p className="mt-1.5 text-xs text-rose-600" role="alert">{errors.confirmPassword.message}</p>
              )}
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isLoading}
              className={cn(
                'w-full py-3 px-4 rounded-xl font-semibold text-sm transition-all shadow-sm',
                'focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:ring-offset-2',
                isLoading
                  ? 'bg-[#16a34a]/70 cursor-not-allowed'
                  : 'bg-[#16a34a] text-white hover:bg-[#15803d]'
              )}
            >
              {isLoading ? (
                <span className="flex items-center justify-center gap-2">
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Resetting...
                </span>
              ) : (
                'Reset Password'
              )}
            </button>
          </form>

          {/* Back to Login */}
          <div className="text-center text-sm text-[#4b7a5e] pt-4 border-t border-[#bbf7d0]/60">
            <Link href="/login" className="font-semibold text-[#16a34a] hover:underline flex items-center justify-center gap-1.5">
              <ArrowLeft className="w-4 h-4" />
              Back to Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
export default function ResetPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ResetPasswordPageContent />
    </Suspense>
  );
}
