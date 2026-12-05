'use client';

import React, { useEffect, useState , Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import { ShieldCheck, Loader2, CheckCircle2, AlertCircle, Mail, ArrowLeft } from 'lucide-react';

function VerifyEmailPageContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('');

  useEffect(() => {
    const verifyEmail = async () => {
      const token = searchParams.get('token');
      const email = searchParams.get('email');

      if (!token || !email) {
        setStatus('error');
        setMessage('Invalid verification link. Missing token or email.');
        return;
      }

      try {
        const res = await fetch(`/api/auth/verify-email?token=${encodeURIComponent(token)}&email=${encodeURIComponent(email)}`, {
          method: 'GET',
        });

        const result = await res.json();

        if (!res.ok) {
          setStatus('error');
          setMessage(result.error || 'Verification failed. Please try again.');
          return;
        }

        setStatus('success');
        setMessage('Email verified successfully! You can now sign in.');

        // Redirect to login after 3 seconds
        setTimeout(() => {
          router.push('/login?verified=true');
          router.refresh();
        }, 3000);
      } catch {
        setStatus('error');
        setMessage('An unexpected error occurred. Please try again.');
      }
    };

    verifyEmail();
  }, [searchParams, router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f5faf6] px-4 py-12">
      <div className="w-full max-w-md text-center">
        {/* Brand */}
        <div className="mb-8">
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
          {status === 'loading' && (
            <div className="space-y-4">
              <div className="mx-auto w-16 h-16 rounded-full bg-[#f0fdf4] flex items-center justify-center">
                <Loader2 className="w-8 h-8 text-[#16a34a] animate-spin" />
              </div>
              <h1 className="font-display text-2xl font-black text-[#0c1f13]">Verifying your email</h1>
              <p className="text-sm text-[#4b7a5e]">Please wait while we verify your email address...</p>
            </div>
          )}

          {status === 'success' && (
            <div className="space-y-4">
              <div className="mx-auto w-16 h-16 rounded-full bg-[#dcfce7] flex items-center justify-center">
                <CheckCircle2 className="w-8 h-8 text-[#16a34a]" />
              </div>
              <h1 className="font-display text-2xl font-black text-[#0c1f13]">Email Verified!</h1>
              <p className="text-sm text-[#4b7a5e]">{message}</p>
              <div className="p-4 rounded-lg bg-[#f0fdf4] border border-[#bbf7d0] text-sm text-[#15803d]">
                Redirecting to sign in...
              </div>
              <Link
                href="/login?verified=true"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#16a34a] text-white font-semibold text-sm hover:bg-[#15803d] shadow-sm transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                Sign In Now
              </Link>
            </div>
          )}

          {status === 'error' && (
            <div className="space-y-4">
              <div className="mx-auto w-16 h-16 rounded-full bg-rose-100 flex items-center justify-center">
                <AlertCircle className="w-8 h-8 text-rose-600" />
              </div>
              <h1 className="font-display text-2xl font-black text-[#0c1f13]">Verification Failed</h1>
              <p className="text-sm text-rose-600">{message}</p>
              <div className="space-y-3">
                <Link
                  href="/forgot-password"
                  className="block px-5 py-2.5 rounded-xl bg-[#16a34a] text-white font-semibold text-sm hover:bg-[#15803d] shadow-sm transition-colors"
                >
                  Request New Verification Email
                </Link>
                <Link
                  href="/register"
                  className="block px-5 py-2.5 rounded-xl border border-[#bbf7d0] text-[#4b7a5e] font-semibold text-sm hover:border-[#16a34a] hover:text-[#16a34a] transition-colors"
                >
                  Register Again
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
export default function VerifyEmailPage() {
  return (
    <Suspense fallback={null}>
      <VerifyEmailPageContent />
    </Suspense>
  );
}
