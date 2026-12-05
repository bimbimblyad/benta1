'use client';

import React, { useState , Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff, Loader2, ShieldCheck } from 'lucide-react';
import { cn } from '@/lib/utils';
import AuthThemeToggle from '@/components/layout/AuthThemeToggle';

const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

type LoginForm = z.infer<typeof loginSchema>;

function LoginPageContent() {
  const searchParams = useSearchParams();
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(searchParams.get('error') || null);
  const [isLoading, setIsLoading] = useState(false);
  const verified = searchParams.get('verified') === 'true';

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (data: LoginForm) => {
    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/auth/signin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      const result = await res.json();

      if (!res.ok) {
        setError(result.error || 'Login failed. Please try again.');
        return;
      }

      // Only allow internal paths; never redirect to another site.
      const requested = searchParams.get('callbackUrl');
      const safeCallback =
        requested && requested.startsWith('/') && !requested.startsWith('//')
          ? requested
          : null;

      // Admins land in the admin panel; everyone else keeps the normal app flow.
      const target =
        result.user?.role === 'ADMIN'
          ? safeCallback?.startsWith('/admin')
            ? safeCallback
            : '/admin'
          : safeCallback || '/home';

      // Full navigation so the SessionProvider re-reads the new session cookie
      // instead of keeping the previous user's cached session.
      window.location.href = target;
    } catch {
      setError('An unexpected error occurred. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center bg-gradient-to-b from-[#f0fdf4] via-[#f5faf6] to-white dark:from-[#0a1410] dark:via-[#0d1b13] dark:to-[#122018] px-4 py-10 sm:py-12 overflow-hidden">
      <AuthThemeToggle />
      <div
        className="pointer-events-none absolute inset-0 opacity-60"
        style={{
          backgroundImage:
            'radial-gradient(circle at 10% 10%, rgba(22,163,74,0.10) 0%, transparent 40%), radial-gradient(circle at 90% 90%, rgba(13,148,136,0.08) 0%, transparent 40%)',
        }}
      />
      <div className="relative w-full max-w-md">
        {/* Brand Header */}
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex items-center mb-6 group">
            <span className="font-display font-black text-4xl tracking-tight text-black dark:text-white transition-colors">
              e-ben<span className="text-[#16a34a] dark:text-[#4ade80]">TAU</span>
            </span>
          </Link>
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#dcfce7] text-[#15803d] font-mono-data text-xs uppercase tracking-wider font-bold">
              <ShieldCheck className="w-4 h-4" />
              Verified TAU Campus Network
            </div>
          </div>
        </div>

        {/* Login Card */}
        <div className="bg-white rounded-2xl border border-[#bbf7d0] shadow-xl shadow-emerald-950/5 p-6 sm:p-8 space-y-6">
          <div className="text-center space-y-2">
            <h1 className="font-display text-2xl font-black text-[#0c1f13]">Welcome back</h1>
            <p className="text-sm text-[#4b7a5e]">Sign in to access your campus marketplace</p>
          </div>

          {verified && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              Email verified! You can now sign in.
            </div>
          )}

          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-2" role="alert">
              <span className="flex-shrink-0">⚠</span>
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
            {/* Email */}
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-[#0c1f13] mb-1.5">
                Email Address
              </label>
              <input
                {...register('email')}
                type="email"
                id="email"
                autoComplete="email"
                className={cn(
                  'w-full px-4 py-2.5 rounded-xl border bg-white text-sm transition-colors',
                  'focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]',
                  errors.email ? 'border-rose-300' : 'border-[#bbf7d0]'
                )}
                placeholder="yourname@gmail.com"
                disabled={isLoading}
              />
              {errors.email && (
                <p className="mt-1.5 text-xs text-rose-600" role="alert">{errors.email.message}</p>
              )}
            </div>

            {/* Password */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="password" className="block text-sm font-medium text-[#0c1f13]">
                  Password
                </label>
                <Link
                  href="/forgot-password"
                  className="text-xs font-medium text-[#16a34a] hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <input
                  {...register('password')}
                  type={showPassword ? 'text' : 'password'}
                  id="password"
                  autoComplete="current-password"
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
                  Signing in...
                </span>
              ) : (
                'Sign In'
              )}
            </button>
          </form>

          {/* Divider */}
          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-[#bbf7d0]" />
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="px-4 bg-white text-[#4b7a5e]">Or continue with</span>
            </div>
          </div>

          {/* Register Link */}
          <div className="text-center text-sm text-[#4b7a5e]">
            <span>Don't have an account? </span>
            <Link href="/register" className="font-semibold text-[#16a34a] hover:underline">
              Register as TAU Student/Employee
            </Link>
          </div>

          {/* Policy Links */}
          <div className="pt-4 border-t border-[#bbf7d0]/60 space-y-2 text-xs text-[#4b7a5e] text-center">
            <p>By signing in, you agree to our</p>
            <div className="flex justify-center gap-4 flex-wrap">
              <Link href="/policies/terms" className="hover:text-[#16a34a] underline">Terms of Service</Link>
              <Link href="/policies/privacy" className="hover:text-[#16a34a] underline">Privacy Notice</Link>
              <Link href="/policies/academic-integrity" className="hover:text-[#16a34a] underline">Academic Integrity</Link>
              <Link href="/policies/safe-meetup" className="hover:text-[#16a34a] underline">Safe Meetup</Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginPageContent />
    </Suspense>
  );
}
