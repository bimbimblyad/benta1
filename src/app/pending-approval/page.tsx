'use client';

import React from 'react';
import Link from 'next/link';
import { ShieldCheck, Clock, Mail, CheckCircle2, AlertCircle } from 'lucide-react';

export default function PendingApprovalPage() {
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

        {/* Status Card */}
        <div className="bg-white rounded-2xl border border-[#bbf7d0] shadow-sm p-8 space-y-6">
          {/* Icon */}
          <div className="mx-auto w-20 h-20 rounded-full bg-amber-100 flex items-center justify-center">
            <Clock className="w-10 h-10 text-amber-600" />
          </div>

          {/* Title */}
          <div className="space-y-2">
            <h1 className="font-display text-2xl font-black text-[#0c1f13]">Account Under Review</h1>
            <p className="text-sm text-[#4b7a5e]">
              Thank you for registering! Your account is being reviewed by TAU administrators.
            </p>
          </div>

          {/* Status Badge */}
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-amber-50 border border-amber-200 text-amber-800">
            <AlertCircle className="w-5 h-5" />
            <span className="font-semibold text-sm">PENDING APPROVAL</span>
          </div>

          {/* What to expect */}
          <div className="p-5 rounded-xl bg-[#f0fdf4] border border-[#bbf7d0] space-y-4 text-left">
            <h3 className="font-semibold text-sm text-[#15803d] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              What happens next
            </h3>
            <ul className="space-y-3 text-sm text-[#4b7a5e]">
              <li className="flex items-start gap-3">
                <div className="flex-shrink-0 w-6 h-6 rounded-full bg-[#16a34a] text-white text-[10px] font-bold flex items-center justify-center font-mono-data">1</div>
                <span>Admins verify your school ID photo and details</span>
              </li>
              <li className="flex items-start gap-3">
                <div className="flex-shrink-0 w-6 h-6 rounded-full bg-[#16a34a] text-white text-[10px] font-bold flex items-center justify-center font-mono-data">2</div>
                <span>You'll receive an email notification (check spam folder)</span>
              </li>
              <li className="flex items-start gap-3">
                <div className="flex-shrink-0 w-6 h-6 rounded-full bg-[#16a34a] text-white text-[10px] font-bold flex items-center justify-center font-mono-data">3</div>
                <span>Once approved, sign in at <strong className="text-[#16a34a]">/login</strong> to access the marketplace</span>
              </li>
            </ul>
          </div>

          {/* Timeline */}
          <div className="p-5 rounded-xl bg-white border border-[#bbf7d0] space-y-4 text-left">
            <h3 className="font-semibold text-sm text-[#0c1f13] flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#16a34a]" />
              Typical timeline
            </h3>
            <div className="space-y-2 text-sm text-[#4b7a5e]">
              <div className="flex items-center gap-2 text-[#16a34a]">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Most approvals within <strong>24 hours</strong> on weekdays</span>
              </div>
              <div className="flex items-center gap-2 text-[#4b7a5e]">
                <span className="w-4 h-4 shrink-0 text-[10px]">📅</span>
                <span>Weekends/holidays may take <strong>up to 48 hours</strong></span>
              </div>
              <div className="flex items-center gap-2 text-rose-600">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>If rejected, you'll receive a reason and can re-register</span>
              </div>
            </div>
          </div>

          {/* Contact */}
          <div className="pt-4 border-t border-[#bbf7d0]/60 space-y-2 text-sm text-[#4b7a5e]">
            <p>Didn't receive an email after 48 hours?</p>
            <Link href="mailto:support@tau.edu.ph" className="text-[#16a34a] hover:underline flex items-center justify-center gap-1.5 font-medium">
              <Mail className="w-4 h-4" />
              Contact TAU IT Support
            </Link>
          </div>

          {/* Back to login */}
          <div className="pt-4">
            <Link
              href="/login"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#16a34a] text-white font-semibold text-sm hover:bg-[#15803d] shadow-sm transition-colors"
            >
              <ShieldCheck className="w-4 h-4" />
              Back to Sign In
            </Link>
          </div>
        </div>

        {/* Note */}
        <p className="mt-6 text-xs text-[#4b7a5e] max-w-xs mx-auto">
          This is a campus-only platform. Only verified TAU students and employees can access the marketplace.
        </p>
      </div>
    </div>
  );
}