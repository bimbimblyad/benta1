'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ShieldCheck, ArrowUpRight } from 'lucide-react';
import { POLICY_SLUGS } from '@/lib/policy-slugs';

const EXPLORE_LINKS = [
  { href: '/marketplace', label: 'Marketplace Listings' },
  { href: '/needs', label: 'Interactive Needs Board' },
  { href: '/tutoring', label: 'Peer Tutoring & Study Packs' },
  { href: '/events', label: 'Campus Pop-ups & Events' },
];

const TRUST_LINKS = [
  { href: '/safe-map', label: 'Approved Safe Meetup Spots' },
  { href: '/policies/academic-integrity', label: 'Academic Integrity Policy' },
  { href: '/policies/safe-meetup', label: 'Safe Handover Guidelines' },
  { href: '/policies/escrow', label: 'PayMongo Protected Escrow' },
];

const ACCOUNT_LINKS = [
  { href: '/profile', label: 'My Profile' },
  { href: '/trust-score', label: 'Trust Score' },
  { href: '/wallet', label: 'Transaction History' },
  { href: '/policies/privacy', label: 'Data Privacy (RA 10173)' },
  { href: '/policies/terms', label: 'Terms of Service' },
];

export default function Footer() {
  const pathname = usePathname();

  // Policy pages keep only the brand and a short description in the footer.
  if (pathname === '/policies' || POLICY_SLUGS.some((slug) => pathname === `/policies/${slug}`)) {
    return (
      <footer className="relative mt-auto border-t border-[#bbf7d0] bg-white text-[#4b7a5e] dark:bg-[#122018] dark:border-[#26432f]">
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#16a34a]/50 to-transparent" />
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 flex flex-col items-center text-center gap-2">
          <Link href="/" className="inline-flex items-center justify-center group">
            <span className="font-display font-black text-2xl sm:text-3xl tracking-tight text-black dark:text-white">
              e-ben<span className="text-[#16a34a] dark:text-[#4ade80]">TAU</span>
            </span>
          </Link>
          <p className="text-xs sm:text-sm leading-relaxed max-w-xl">
            A smart campus marketplace and services platform built for the Tarlac Agricultural University
            community — safe, verified, and student-first.
          </p>
        </div>
      </footer>
    );
  }

  return (
    <footer className="relative mt-auto border-t border-[#bbf7d0] bg-white text-[#4b7a5e] text-sm">
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#16a34a]/50 to-transparent" />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-x-5 gap-y-6 sm:gap-x-8 sm:gap-y-8 lg:gap-10">
          {/* Brand & Thesis Tag */}
          <div className="col-span-2 space-y-3 sm:space-y-4 lg:col-span-1">
            <Link href="/" className="inline-flex items-center group">
              <span className="font-display font-black text-xl sm:text-2xl tracking-tight text-black dark:text-white transition-colors">
                e-ben<span className="text-[#16a34a] dark:text-[#4ade80]">TAU</span>
              </span>
            </Link>
            <p className="text-[11px] sm:text-xs leading-relaxed max-w-xs">
              A smart campus marketplace and services platform built for the Tarlac Agricultural University
              community — safe, verified, and student-first.
            </p>
            <div className="inline-flex items-center gap-1.5 w-fit max-w-full text-[11px] sm:text-xs text-[#15803d] font-semibold bg-[#f0fdf4] border border-[#bbf7d0] rounded-full px-3 py-1">
              <ShieldCheck className="w-4 h-4 shrink-0 text-[#16a34a]" />
              <span>Verified TAU Community</span>
            </div>
          </div>

          {/* Explore */}
          <div>
            <p className="font-mono-data text-[10px] sm:text-[11px] uppercase tracking-wider font-bold text-[#0c1f13] mb-2 sm:mb-3">
              Explore
            </p>
            <ul className="space-y-2 sm:space-y-2.5 text-[11px] sm:text-xs leading-snug">
              {EXPLORE_LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="group inline-flex items-center gap-1 hover:text-[#16a34a] transition-colors"
                  >
                    {link.label}
                    <ArrowUpRight className="w-3 h-3 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Safety & Trust */}
          <div>
            <p className="font-mono-data text-[10px] sm:text-[11px] uppercase tracking-wider font-bold text-[#0c1f13] mb-2 sm:mb-3">
              Safety & Trust
            </p>
            <ul className="space-y-2 sm:space-y-2.5 text-[11px] sm:text-xs leading-snug">
              {TRUST_LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="group inline-flex items-center gap-1 hover:text-[#16a34a] transition-colors"
                  >
                    {link.label}
                    <ArrowUpRight className="w-3 h-3 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Account & Legal */}
          <div className="col-span-2 sm:col-span-2 lg:col-span-1">
            <p className="font-mono-data text-[10px] sm:text-[11px] uppercase tracking-wider font-bold text-[#0c1f13] mb-2 sm:mb-3">
              Account & Legal
            </p>
            <ul className="space-y-2 sm:space-y-2.5 text-[11px] sm:text-xs leading-snug">
              {ACCOUNT_LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="group inline-flex items-center gap-1 hover:text-[#16a34a] transition-colors"
                  >
                    {link.label}
                    <ArrowUpRight className="w-3 h-3 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </footer>
  );
}
