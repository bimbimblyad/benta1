'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Loader2, ShieldCheck, Mail, ArrowLeft } from 'lucide-react';
import { cn } from '@/lib/utils';

const forgotSchema = z.object({
  email: z.string().email('Invalid email address'),
});

type ForgotForm = z.infer<typeof forgotSchema>;

export default function ForgotPasswordPage() {
  const [showSuccess, setShowSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotForm>({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = async (data: ForgotForm) => {
    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      const result = await res.json();

      if (!res.ok) {
        setError(result.error || 'Failed to send reset email. Please try again.');
        return;
      }

      setShowSuccess(true);
    } catch {
      setError('An unexpected error occurred. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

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
          {showSuccess ? (
            // Success State
            <div className="text-center space-y-4">
              <div className="mx-auto w-16 h-16 rounded-full bg-[#dcfce7] flex items-center justify-center">
                <Mail className="w-8 h-8 text-[#16a34a]" />
              </div>
              <h1 className="font-display text-2xl font-black text-[#0c1f13]">Check your email</h1>
              <p className="text-sm text-[#4b7a5e]">
                If an account exists for that email, we've sent password reset instructions.
              </p>
              <div className="p-4 rounded-lg bg-[#f0fdf4] border border-[#bbf7d0] text-sm text-[#15803d]">
                <p className="font-semibold">Didn't receive the email?</p>
                <ul className="list-disc list-inside space-y-1 mt-2 text-left">
                  <li>Check your spam/junk folder</li>
                  <li>Make sure you used the same email you registered with</li>
                  <li>Wait a few minutes and try again</li>
                </ul>
              </div>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#16a34a] text-white font-semibold text-sm hover:bg-[#15803d] shadow-sm transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to Sign In
              </Link>
            </div>
          ) : (
            // Form State
            <>
              <div className="text-center space-y-2">
                <h1 className="font-display text-2xl font-black text-[#0c1f13]">Forgot password?</h1>
                <p className="text-sm text-[#4b7a5e]">Enter your email and we'll send you a reset link</p>
              </div>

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
                      Sending...
                    </span>
                  ) : (
                    'Send Reset Link'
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
            </>
          )}
        </div>
      </div>
    </div>
  );
}