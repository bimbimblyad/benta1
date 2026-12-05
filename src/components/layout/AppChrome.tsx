'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import Navbar from './Navbar';
import Footer from './Footer';
import AccountStatusGuard from './AccountStatusGuard';
import AuthThemeGuard from './AuthThemeGuard';
import LiveProfileSync from './LiveProfileSync';

// Full-screen pages still keep the navbar but hide the footer.
const NO_FOOTER_PATHS = ['/assistant', '/messages'];

// Authentication screens are intentionally chrome-free so the focus stays on the form.
const AUTH_PATHS = [
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/verify-email',
  '/pending-approval',
  '/suspended',
];

export default function AppChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAuthScreen = AUTH_PATHS.some(
    (path) => pathname === path || pathname.startsWith(path + '/')
  );
  const hideFooter = NO_FOOTER_PATHS.some(
    (path) => pathname === path || pathname.startsWith(path + '/')
  );

  if (isAuthScreen) {
    return (
      <>
        <AuthThemeGuard />
        <LiveProfileSync />
        <AccountStatusGuard />
        <main className="flex-1 min-h-0">{children}</main>
      </>
    );
  }

  return (
    <>
      <LiveProfileSync />
      <AccountStatusGuard />
      <Navbar />
      <main className="flex-1 min-h-0">{children}</main>
      {!hideFooter && <Footer />}
    </>
  );
}
