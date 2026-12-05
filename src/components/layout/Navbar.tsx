'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSession, signOut } from 'next-auth/react';
import NotificationBell from './NotificationBell';
import {
  ShoppingBag,
  Sparkles,
  Menu,
  X,
  ShieldCheck,
  User as UserIcon,
  LogOut,
  ChevronDown,
  Home,
  Store,
  MessageSquare,
  GraduationCap,
  Calendar,
  MapPin,
  MessageCircle,
  Wallet,
  Package,
  Settings,
  Bell,
  Heart,
  Moon,
  Sun,
  Star,
} from 'lucide-react';

const NAV_LINKS = [
  { href: '/home', label: 'Home', icon: Home },
  { href: '/marketplace', label: 'Marketplace', icon: Store },
  { href: '/needs', label: 'Needs Board', icon: MessageSquare },
  { href: '/tutoring', label: 'Tutoring', icon: GraduationCap },
  { href: '/events', label: 'Events', icon: Calendar },
  { href: '/safe-map', label: 'Safe Map', icon: MapPin },
  { href: '/messages', label: 'Messages', icon: MessageCircle },
];

const ACCOUNT_LINKS = [
  { href: '/profile', label: 'Profile', icon: UserIcon },
  { href: '/trust-score', label: 'Trust Score', icon: Star },
  { href: '/favorites', label: 'Wishlist', icon: Heart },
  { href: '/orders', label: 'My Orders', icon: Package },
  { href: '/wallet', label: 'My Wallet', icon: Wallet },
  { href: '/settings', label: 'Settings', icon: Settings },
];

// Admin accounts use the dashboard and their own profile settings page.
const ADMIN_ACCOUNT_LINKS = [
  { href: '/admin/profile', label: 'Settings', icon: Settings },
];

export default function Navbar() {
  const pathname = usePathname();
  const { data: session, status } = useSession();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [cartCount, setCartCount] = useState<number>(0);
  const [hasUnreadNotifications, setHasUnreadNotifications] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [isDark, setIsDark] = useState(false);
  const [avatarOverride, setAvatarOverride] = useState<{ url: string; version: number } | null>(null);
  const mobileDrawerRef = useRef<HTMLDivElement>(null);

  const isLoggedIn = status === 'authenticated';
  const user = session?.user;
  const userRole = (user as any)?.role;
  const isAdmin = isLoggedIn && userRole === 'ADMIN';
  const userStatus = (user as any)?.status;
  const sessionImage = (user as any)?.image as string | null | undefined;
  // A freshly uploaded avatar overrides the session value right away; the
  // cache-buster makes the browser fetch the new file instead of the old one.
  const rawAvatar = avatarOverride ? avatarOverride.url || null : sessionImage;
  const userImage = rawAvatar
    ? avatarOverride?.url
      ? `${rawAvatar}${rawAvatar.includes('?') ? '&' : '?'}v=${avatarOverride.version}`
      : rawAvatar
    : null;
  const firstName = user?.name?.split(' ')[0] || 'User';
  const initials =
    user?.name
      ?.split(' ')
      .map((n: string) => n[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'U';

  const isActive = (href: string) =>
    pathname === href || (href !== '/home' && pathname.startsWith(href + '/'));

  const accountLinks = isAdmin ? ADMIN_ACCOUNT_LINKS : ACCOUNT_LINKS;
  const showSignOut = isLoggedIn;

  // Close menus on navigation.
  useEffect(() => {
    setMobileMenuOpen(false);
    setProfileMenuOpen(false);
  }, [pathname]);

  // Keep the hamburger switch in sync with the class applied before hydration.
  useEffect(() => {
    setIsDark(document.documentElement.classList.contains('dark'));
  }, []);

  // Profile picture uploads notify us so the navbar avatar updates instantly.
  const currentUserId = (user as any)?.id;
  useEffect(() => {
    const onAvatarUpdated = (event: Event) => {
      const detail = (event as CustomEvent<{ url: string; version: number }>).detail;
      if (detail) setAvatarOverride({ url: detail.url, version: detail.version });
    };
    const onProfileUpdated = (event: Event) => {
      const detail = (event as CustomEvent<{ userId?: string; avatarUrl?: string | null }>).detail;
      if (detail?.userId && detail.userId === currentUserId && typeof detail.avatarUrl === 'string') {
        setAvatarOverride({ url: detail.avatarUrl || '', version: Date.now() });
      }
    };
    window.addEventListener('profile:avatar', onAvatarUpdated);
    window.addEventListener('profile:updated', onProfileUpdated);
    return () => {
      window.removeEventListener('profile:avatar', onAvatarUpdated);
      window.removeEventListener('profile:updated', onProfileUpdated);
    };
  }, [currentUserId]);

  const toggleDarkMode = () => {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.classList.toggle('dark', next);
    try {
      localStorage.setItem('ebentau-theme', next ? 'dark' : 'light');
    } catch {
      /* storage unavailable */
    }
  };

  // Add a subtle shadow once the page is scrolled.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Live cart count.
  useEffect(() => {
    let cancelled = false;
    const loadCart = async () => {
      if (!isLoggedIn) {
        setCartCount(0);
        return;
      }
      try {
        const res = await fetch('/api/cart');
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled) {
          setCartCount(
            (data.cartItems || []).reduce((sum: number, item: any) => sum + (item.qty || 0), 0)
          );
        }
      } catch {
        /* ignore */
      }
    };
    loadCart();
    return () => {
      cancelled = true;
    };
  }, [isLoggedIn, pathname]);

  // Unread notification indicator.
  useEffect(() => {
    if (!isLoggedIn || userStatus !== 'VERIFIED') {
      setHasUnreadNotifications(false);
      return;
    }
    let cancelled = false;
    const checkUnread = async () => {
      try {
        const res = await fetch('/api/notifications?unread=true&limit=1', { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled) {
          setHasUnreadNotifications((data.notifications || []).length > 0);
        }
      } catch {
        /* ignore */
      }
    };
    checkUnread();
    const onChanged = () => checkUnread();
    window.addEventListener('notifications:changed', onChanged);
    return () => {
      cancelled = true;
      window.removeEventListener('notifications:changed', onChanged);
    };
  }, [isLoggedIn, userStatus, pathname]);

  // Lock body scroll while the mobile drawer is open.
  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = '';
      };
    }
  }, [mobileMenuOpen]);

  // Keep hidden drawer links out of the tab order / accessibility tree.
  useEffect(() => {
    const drawer = mobileDrawerRef.current;
    if (!drawer) return;
    if (mobileMenuOpen) {
      drawer.removeAttribute('inert');
    } else {
      drawer.setAttribute('inert', '');
    }
  }, [mobileMenuOpen]);

  const handleSignOut = () => {
    signOut({ callbackUrl: '/login' });
    setProfileMenuOpen(false);
    setMobileMenuOpen(false);
  };

  return (
    <>
      <header
        className={`sticky top-0 z-40 w-full bg-white/85 backdrop-blur-xl transition-shadow duration-300 ${
          scrolled ? 'shadow-[0_8px_30px_-12px_rgba(5,46,22,0.25)]' : 'border-b border-[#bbf7d0]/70'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 lg:h-[4.5rem] gap-2">
            {/* Brand */}
            <div className="flex items-center gap-2 lg:gap-6 min-w-0">
              <Link
                href={isAdmin ? '/admin' : isLoggedIn ? '/home' : '/'}
                className="flex items-center group min-w-0"
              >
                <span className="font-display font-black text-xl sm:text-2xl lg:text-[28px] tracking-tight text-black dark:text-white leading-none truncate transition-colors">
                  e-ben<span className="text-[#16a34a] dark:text-[#4ade80]">TAU</span>
                </span>
              </Link>

              {/* Desktop Navigation */}
              <nav className="hidden lg:flex items-center gap-0.5">
                {isLoggedIn &&
                  userStatus === 'VERIFIED' &&
                  !isAdmin &&
                  NAV_LINKS.map((item) => {
                    const active = isActive(item.href);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={`nav-link relative px-2.5 py-2 rounded-lg text-[13px] font-semibold whitespace-nowrap transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm ${
                          active
                            ? 'bg-[#f0fdf4] text-[#15803d]'
                            : 'text-[#4b7a5e] hover:text-[#0c1f13] hover:bg-[#f7fdf9] after:absolute after:inset-x-3 after:-bottom-[1px] after:h-0.5 after:rounded-full after:bg-[#16a34a] after:scale-x-0 after:transition-transform after:duration-200 hover:after:scale-x-100'
                        }`}
                      >
                        {item.label}
                        {active && (
                          <span className="absolute inset-x-2.5 -bottom-[1px] h-0.5 rounded-full bg-[#16a34a]" />
                        )}
                      </Link>
                    );
                  })}
                {isAdmin && (
                  <Link
                    href="/admin"
                    className={`px-2.5 py-2 rounded-lg text-[13px] font-semibold flex items-center gap-1.5 whitespace-nowrap transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm ${
                      pathname.startsWith('/admin')
                        ? 'bg-amber-100 text-amber-800'
                        : 'text-amber-700 hover:bg-amber-50'
                    }`}
                  >
                    <ShieldCheck className="w-4 h-4" />
                    Admin Dashboard
                  </Link>
                )}
              </nav>
            </div>

            {/* Right Actions */}
            <div className="flex items-center gap-1 sm:gap-2.5 shrink-0">
              {isLoggedIn && userStatus === 'VERIFIED' && (
                <Link
                  href="/assistant"
                  className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#f0fdf4] text-[#15803d] border border-[#bbf7d0] hover:bg-[#dcfce7] hover:border-[#86efac] transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Ask AI</span>
                </Link>
              )}

              {isLoggedIn && userStatus === 'VERIFIED' ? (
                <>
                  {/* Cart */}
                  <Link
                    href="/cart"
                    className="relative grid place-items-center w-10 h-10 text-[#4b7a5e] hover:text-[#0c1f13] rounded-lg hover:bg-[#f0fdf4] transition-colors"
                    title="Cart"
                    aria-label={`Cart${cartCount ? `, ${cartCount} items` : ''}`}
                  >
                    <ShoppingBag className="w-5 h-5" />
                    {cartCount > 0 && (
                      <span className="absolute top-0.5 right-0.5 min-w-[18px] h-[18px] px-1 bg-[#16a34a] text-white text-[10px] font-bold rounded-md flex items-center justify-center ring-2 ring-white">
                        {cartCount > 9 ? '9+' : cartCount}
                      </span>
                    )}
                  </Link>

                  {/* Notifications (icon + dropdown list) */}
                  <NotificationBell unread={hasUnreadNotifications} isAdmin={isAdmin} />

                  {/* Profile Dropdown */}
                  <div className="relative">
                    <button
                      onClick={() => setProfileMenuOpen(!profileMenuOpen)}
                      className="flex items-center gap-2 pl-1.5 pr-2 sm:pr-3 py-1 rounded-lg border border-[#bbf7d0] hover:border-[#16a34a] transition-all bg-white focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30"
                      aria-expanded={profileMenuOpen}
                      aria-haspopup="true"
                    >
                      <div className="relative w-8 h-8 rounded-full bg-gradient-to-br from-[#16a34a] to-[#15803d] text-white font-bold text-xs flex items-center justify-center font-mono-data shadow-inner overflow-hidden">
                        <span>{initials}</span>
                        {userImage ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={userImage}
                            alt=""
                            className="absolute inset-0 w-full h-full object-cover"
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).style.display = 'none';
                            }}
                          />
                        ) : null}
                      </div>
                      <span className="hidden sm:inline-block text-xs font-semibold text-[#0c1f13] max-w-[80px] truncate">
                        {firstName}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-[#4b7a5e] transition-transform ${profileMenuOpen ? 'rotate-180' : ''}`}
                      />
                    </button>

                    {profileMenuOpen && (
                      <>
                        <div
                          className="fixed inset-0 z-40"
                          onClick={() => setProfileMenuOpen(false)}
                          aria-hidden="true"
                        />
                        <div className="absolute right-0 mt-2 w-64 bg-white rounded-xl border border-[#bbf7d0] shadow-xl shadow-emerald-950/10 py-2 z-50 animate-in fade-in-0 zoom-in-95">
                          <div className="px-4 py-3 border-b border-[#bbf7d0]/60">
                            <p className="font-semibold text-sm text-[#0c1f13] truncate">{user?.name}</p>
                            <p className="text-xs text-[#4b7a5e] truncate">{user?.email}</p>
                            <div className="flex items-center gap-2 mt-2 flex-wrap">
                              <span
                                className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider font-mono-data ${
                                  userRole === 'ADMIN'
                                    ? 'bg-amber-100 text-amber-800'
                                    : userRole === 'EMPLOYEE'
                                      ? 'bg-blue-100 text-blue-800'
                                      : 'bg-[#dcfce7] text-[#15803d]'
                                }`}
                              >
                                {userRole}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider font-mono-data ${
                                  userStatus === 'VERIFIED'
                                    ? 'bg-[#dcfce7] text-[#15803d]'
                                    : userStatus === 'PENDING'
                                      ? 'bg-amber-100 text-amber-800'
                                      : 'bg-rose-100 text-rose-800'
                                }`}
                              >
                                {userStatus}
                              </span>
                            </div>
                          </div>

                          <div className="py-1">
                            {isAdmin && (
                              <Link
                                href="/admin"
                                className="flex items-center gap-3 px-4 py-2.5 text-sm font-semibold text-amber-700 hover:bg-amber-50 transition-all duration-200 hover:translate-x-0.5"
                                onClick={() => setProfileMenuOpen(false)}
                              >
                                <ShieldCheck className="w-4 h-4" />
                                Admin Dashboard
                              </Link>
                            )}
                            {accountLinks.map((item) => (
                              <Link
                                key={item.href}
                                href={item.href}
                                className="flex items-center gap-3 px-4 py-2.5 text-sm text-[#4b7a5e] hover:bg-[#f0fdf4] hover:text-[#16a34a] transition-all duration-200 hover:translate-x-0.5"
                                onClick={() => setProfileMenuOpen(false)}
                              >
                                <item.icon className="w-4 h-4" />
                                {item.label}
                              </Link>
                            ))}
                          </div>

                          {showSignOut && (
                            <>
                              <div className="border-t border-[#bbf7d0]/60 my-1" />

                              <button
                                onClick={handleSignOut}
                                className="flex items-center gap-3 w-full px-4 py-2.5 text-sm text-rose-600 hover:bg-rose-50 transition-all duration-200 hover:translate-x-0.5"
                              >
                                <LogOut className="w-4 h-4" />
                                Sign Out
                              </button>
                            </>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                </>
              ) : (
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <Link
                    href="/login"
                    className="px-3 sm:px-3.5 py-2 text-sm font-semibold rounded-lg text-[#15803d] hover:bg-[#f0fdf4] transition-colors"
                  >
                    Log in
                  </Link>
                  <Link
                    href="/register"
                    className="px-3 sm:px-3.5 py-2 text-sm font-semibold rounded-lg bg-[#16a34a] text-white hover:bg-[#15803d] shadow-sm shadow-emerald-900/20 transition-colors"
                  >
                    Register
                  </Link>
                </div>
              )}

              {/* Mobile menu button */}
              <button
                onClick={() => setMobileMenuOpen(true)}
                className="grid place-items-center w-10 h-10 text-[#4b7a5e] hover:text-[#0c1f13] rounded-lg hover:bg-[#f0fdf4] transition-colors"
                aria-label="Open navigation menu"
              >
                <Menu className="w-6 h-6" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Drawer */}
      <div
        ref={mobileDrawerRef}
        className={`fixed inset-0 z-50 transition-opacity duration-300 ${
          mobileMenuOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
        aria-hidden={!mobileMenuOpen}
      >
        <div
          className="absolute inset-0 bg-[#052e16]/50 backdrop-blur-sm"
          onClick={() => setMobileMenuOpen(false)}
        />
        <aside
          className={`absolute right-0 top-0 h-full w-[86%] max-w-sm bg-white shadow-2xl flex flex-col transition-transform duration-300 ease-out ${
            mobileMenuOpen ? 'translate-x-0' : 'translate-x-full'
          }`}
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div className="flex items-center justify-between px-5 h-16 border-b border-[#bbf7d0]/70">
            <span className="font-display font-black text-2xl tracking-tight text-black dark:text-white">
              e-ben<span className="text-[#16a34a] dark:text-[#4ade80]">TAU</span>
            </span>
            <button
              onClick={() => setMobileMenuOpen(false)}
              className="grid place-items-center w-10 h-10 rounded-lg text-[#4b7a5e] hover:bg-[#f0fdf4] hover:text-[#0c1f13] transition-colors"
              aria-label="Close navigation menu"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-4 py-4">
            {/* Appearance */}
            <div className="flex items-center justify-between gap-3 px-3 py-2.5 mb-3 rounded-lg bg-[#f7fdf9] border border-[#bbf7d0]/60">
              <div className="flex items-center gap-2 min-w-0">
                {isDark ? <Moon className="w-5 h-5 text-[#16a34a] shrink-0" /> : <Sun className="w-5 h-5 text-[#16a34a] shrink-0" />}
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#0c1f13]">Dark mode</p>
                  <p className="text-[11px] text-[#4b7a5e]">{isDark ? 'On' : 'Off'}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={toggleDarkMode}
                role="switch"
                aria-checked={isDark}
                aria-label="Toggle dark mode"
                className={`relative w-11 h-6 rounded-full transition-colors shrink-0 ${
                  isDark ? 'bg-[#16a34a]' : 'bg-[#bbf7d0]'
                }`}
              >
                <span
                  style={{ backgroundColor: '#ffffff' }}
                  className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full shadow-sm transition-transform ${
                    isDark ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {isLoggedIn && (
              <div className="flex items-center gap-3 px-2 pb-4 mb-3 border-b border-[#bbf7d0]/60">
                <div className="relative w-11 h-11 rounded-full bg-gradient-to-br from-[#16a34a] to-[#15803d] text-white font-bold text-sm flex items-center justify-center font-mono-data shrink-0 overflow-hidden">
                  <span>{initials}</span>
                  {userImage ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={userImage}
                      alt=""
                      className="absolute inset-0 w-full h-full object-cover"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).style.display = 'none';
                      }}
                    />
                  ) : null}
                </div>
                <div className="min-w-0">
                  <p className="font-semibold text-sm text-[#0c1f13] truncate">{user?.name}</p>
                  <p className="text-xs text-[#4b7a5e] truncate">
                    {userRole === 'ADMIN' ? 'Administrator' : userStatus === 'VERIFIED' ? 'Verified member' : 'Pending verification'}
                  </p>
                </div>
              </div>
            )}

            {isLoggedIn && userStatus === 'VERIFIED' ? (
              <nav className="space-y-1">
                {!isAdmin &&
                  NAV_LINKS.map((item) => {
                    const active = isActive(item.href);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-[15px] font-semibold transition-all duration-200 hover:translate-x-1 hover:shadow-sm ${
                          active
                            ? 'bg-[#f0fdf4] text-[#15803d]'
                            : 'text-[#4b7a5e] hover:bg-[#f7fdf9] hover:text-[#0c1f13]'
                        }`}
                      >
                        <item.icon className={`w-5 h-5 ${active ? 'text-[#16a34a]' : 'text-[#7ba58c]'}`} />
                        {item.label}
                        {active && <span className="ml-auto w-1.5 h-1.5 rounded-full bg-[#16a34a]" />}
                      </Link>
                    );
                  })}

                <Link
                  href="/notifications"
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-[15px] font-semibold transition-all duration-200 hover:translate-x-1 hover:shadow-sm ${
                    pathname.startsWith('/notifications')
                      ? 'bg-[#f0fdf4] text-[#15803d]'
                      : 'text-[#4b7a5e] hover:bg-[#f7fdf9] hover:text-[#0c1f13]'
                  }`}
                >
                  <Bell
                    className={`w-5 h-5 ${
                      pathname.startsWith('/notifications') ? 'text-[#16a34a]' : 'text-[#7ba58c]'
                    }`}
                  />
                  Notifications
                  {hasUnreadNotifications && (
                    <span className="ml-auto inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#b45309]">
                      <span className="w-2 h-2 rounded-full bg-[#f59e0b]" />
                      New
                    </span>
                  )}
                </Link>

                {isAdmin && (
                  <Link
                    href="/admin"
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-[15px] font-semibold transition-all duration-200 hover:translate-x-1 hover:shadow-sm ${
                      pathname.startsWith('/admin')
                        ? 'bg-amber-100 text-amber-800'
                        : 'text-amber-700 hover:bg-amber-50'
                    }`}
                  >
                    <ShieldCheck className="w-5 h-5" />
                    Admin Dashboard
                  </Link>
                )}

                <div className="pt-3 mt-3 border-t border-[#bbf7d0]/60 space-y-1">
                  <p className="px-3 pb-1 text-[11px] font-bold uppercase tracking-wider text-[#7ba58c] font-mono-data">
                    Account
                  </p>
                  {accountLinks.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-[15px] font-medium text-[#4b7a5e] hover:bg-[#f7fdf9] hover:text-[#0c1f13] transition-all duration-200 hover:translate-x-1 hover:shadow-sm"
                    >
                      <item.icon className="w-5 h-5 text-[#7ba58c]" />
                      {item.label}
                    </Link>
                  ))}
                  <Link
                    href="/assistant"
                    className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-[15px] font-medium text-[#16a34a] hover:bg-[#f0fdf4] transition-all duration-200 hover:translate-x-1 hover:shadow-sm"
                  >
                    <Sparkles className="w-5 h-5" />
                    AI Assistant
                  </Link>
                </div>
              </nav>
            ) : !isLoggedIn ? (
              <div className="space-y-2 pt-1">
                <Link
                  href="/login"
                  className="block px-3 py-2.5 rounded-lg text-[15px] font-semibold text-[#15803d] text-center border border-[#bbf7d0] hover:bg-[#f0fdf4] transition-colors"
                >
                  Log in
                </Link>
                <Link
                  href="/register"
                  className="block px-3 py-2.5 rounded-lg text-[15px] font-semibold bg-[#16a34a] text-white text-center hover:bg-[#15803d] transition-colors"
                >
                  Register
                </Link>
              </div>
            ) : (
              <Link
                href="/pending-approval"
                className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-[15px] font-semibold text-amber-700 bg-amber-50"
              >
                <ShieldCheck className="w-5 h-5" />
                Verification pending
              </Link>
            )}
          </div>

          {showSignOut && (
            <div className="p-4 border-t border-[#bbf7d0]/70">
              <button
                onClick={handleSignOut}
                className="flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-lg text-sm font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                Sign Out
              </button>
            </div>
          )}
        </aside>
      </div>
    </>
  );
}
