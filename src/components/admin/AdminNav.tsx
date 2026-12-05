'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { ComponentType } from 'react';
import {
  LayoutDashboard,
  ShieldCheck,
  ShoppingBag,
  ReceiptText,
  Wallet,
  Flag,
  Users,
  GraduationCap,
  Calendar,
  MapPin,
  ScrollText,
  Download,
  Settings,
  User as UserIcon,
  ExternalLink,
  MoreHorizontal,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';

type BadgeKey = 'verifications' | 'listings' | 'reports';

type AdminLink = {
  href: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  exact?: boolean;
  badge?: BadgeKey;
};

const ADMIN_LINKS: AdminLink[] = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/admin/profile', label: 'Profile Settings', icon: UserIcon },
  { href: '/admin/verification', label: 'Verifications', icon: ShieldCheck, badge: 'verifications' },
  { href: '/admin/listings', label: 'Listings', icon: ShoppingBag, badge: 'listings' },
  { href: '/admin/orders', label: 'Orders', icon: ReceiptText },
  { href: '/admin/reports', label: 'Reports', icon: Flag, badge: 'reports' },
  { href: '/admin/payments', label: 'Payments', icon: Wallet },
  { href: '/admin/users', label: 'Users', icon: Users },
  { href: '/admin/tutors', label: 'Tutors', icon: GraduationCap },
  { href: '/admin/events', label: 'Events', icon: Calendar },
  { href: '/admin/safe-spots', label: 'Safe Spots', icon: MapPin },
  { href: '/admin/audit', label: 'Audit Log', icon: ScrollText },
  { href: '/admin/export', label: 'Export', icon: Download },
  { href: '/admin/settings', label: 'Categories & Fees', icon: Settings },
];

const PRIMARY_LINKS = ADMIN_LINKS.slice(0, 6);
const SECONDARY_LINKS = ADMIN_LINKS.slice(6);

export default function AdminNav({
  badges,
}: {
  badges?: Partial<Record<BadgeKey, number>>;
}) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    setMoreOpen(false);
  }, [pathname]);

  const isActive = (link: AdminLink) =>
    link.exact ? pathname === link.href : pathname === link.href || pathname.startsWith(link.href + '/');

  const renderLink = (link: AdminLink, panel = false) => {
    const active = isActive(link);
    const Icon = link.icon;
    const count = link.badge ? badges?.[link.badge] ?? 0 : 0;

    return (
      <Link
        key={link.href}
        href={link.href}
        aria-current={active ? 'page' : undefined}
        onClick={() => setMoreOpen(false)}
        className={cn(
          'inline-flex items-center gap-1.5 rounded-lg font-semibold whitespace-nowrap transition-all duration-200',
          panel
            ? 'px-3 py-2.5 text-sm hover:translate-x-1'
            : 'px-2.5 py-2 text-[13px] hover:-translate-y-0.5 hover:shadow-sm',
          active
            ? 'bg-amber-100 text-amber-900'
            : 'text-[#4b7a5e] hover:bg-[#f7fdf9] hover:text-[#0c1f13]'
        )}
      >
        <Icon className={cn('w-4 h-4 shrink-0', active ? 'text-amber-700' : 'text-[#7ba58c]')} />
        {link.label}
        {count > 0 && (
          <span
            className={cn(
              'ml-0.5 min-w-[18px] px-1.5 py-0.5 rounded-full text-[10px] font-bold font-mono-data text-center',
              active ? 'bg-amber-700 text-white' : 'bg-amber-100 text-amber-800'
            )}
          >
            {count > 99 ? '99+' : count}
          </span>
        )}
      </Link>
    );
  };

  const marketplaceLink = (panel = false) => (
    <Link
      href="/marketplace"
      onClick={() => setMoreOpen(false)}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-lg font-semibold whitespace-nowrap text-[#15803d] hover:bg-[#f0fdf4] transition-all duration-200',
        panel
          ? 'px-3 py-2.5 text-sm hover:translate-x-1'
          : 'px-2.5 py-2 text-[13px] hover:-translate-y-0.5 hover:shadow-sm',
        !panel && 'ml-auto'
      )}
    >
      Marketplace
      <ExternalLink className="w-3.5 h-3.5" />
    </Link>
  );

  return (
    <div className="border-b border-amber-200/80 bg-white/95 backdrop-blur sticky top-16 lg:top-[4.5rem] z-30">
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Wide screens: every section in a wrapping row */}
        <nav
          aria-label="Admin sections"
          className="hidden xl:flex flex-wrap items-center gap-1 py-2"
        >
          <span className="inline-flex items-center gap-1.5 pr-3 mr-1 border-r border-amber-200 text-[10px] font-bold uppercase tracking-[0.14em] text-amber-700 whitespace-nowrap">
            <ShieldCheck className="w-3.5 h-3.5" />
            Admin
          </span>
          {ADMIN_LINKS.map((link) => renderLink(link))}
          {marketplaceLink()}
        </nav>

        {/* Narrow screens: main sections + an overflow menu */}
        <div className="xl:hidden">
          <div className="flex items-center gap-1 py-2">
            <nav
              aria-label="Primary admin sections"
              className="flex-1 min-w-0 flex items-center gap-1 overflow-x-auto no-scrollbar"
            >
              {PRIMARY_LINKS.map((link) => renderLink(link))}
            </nav>
            <button
              type="button"
              onClick={() => setMoreOpen((open) => !open)}
              aria-expanded={moreOpen}
              aria-label={moreOpen ? 'Close more admin sections' : 'More admin sections'}
              className={cn(
                'inline-flex items-center gap-1 px-2.5 py-2 rounded-lg text-[13px] font-semibold whitespace-nowrap shrink-0 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm',
                moreOpen
                  ? 'bg-amber-100 text-amber-900'
                  : 'text-[#4b7a5e] hover:bg-[#f7fdf9] hover:text-[#0c1f13]'
              )}
            >
              {moreOpen ? <X className="w-4 h-4" /> : <MoreHorizontal className="w-4 h-4" />}
              More
            </button>
          </div>

          {moreOpen && (
            <>
              <div
                className="fixed inset-0 z-20"
                aria-hidden="true"
                onClick={() => setMoreOpen(false)}
              />
              <div className="absolute left-4 right-4 mt-1 z-30 p-3 bg-white border border-[#bbf7d0] rounded-2xl shadow-xl animate-in fade-in-0 zoom-in-95">
                <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-[#7ba58c] font-mono-data">
                  More admin sections
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1">
                  {SECONDARY_LINKS.map((link) => renderLink(link, true))}
                  {marketplaceLink(true)}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
