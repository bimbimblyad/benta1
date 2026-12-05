'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Bell,
  CheckCircle2,
  MessageSquare,
  ShoppingBag,
  Star,
  Calendar,
  ShieldCheck,
  DollarSign,
  Flag,
  AlertTriangle,
  Loader2,
} from 'lucide-react';
import { formatPHP } from '@/lib/utils';
import { notificationHref } from '@/lib/notificationLinks';
import { safeMessagePreview, sanitizePayload } from '@/lib/notificationText';
import { REALTIME_MODE } from '@/lib/realtimeMode';

interface NotificationItem {
  id: string;
  type: string;
  payloadJson: any;
  isRead: boolean;
  createdAt: string;
}

type NotificationMeta = {
  title: string;
  body?: string | null;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  tone: string;
};

const ORDER_STATUS_TEXT: Record<string, string> = {
  PENDING_PAYMENT: 'Waiting for payment',
  PAID_HELD: 'Payment received',
  READY_FOR_MEETUP: 'Ready for meetup',
  IN_PROGRESS: 'In progress',
  DELIVERED: 'Handed over',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
  DISPUTED: 'Under dispute',
};

function metaFor(notification: NotificationItem, isAdmin = false): NotificationMeta {
  const type = notification.type;
  // Strip any internal file paths before anything reaches the UI.
  const payloadJson = sanitizePayload({
    ...notification.payloadJson,
    ...(type === 'NEW_MESSAGE' && typeof notification.payloadJson?.preview === 'string'
      ? { preview: safeMessagePreview(notification.payloadJson.preview) }
      : {}),
  });
  const fallback: NotificationMeta = {
    title: 'Notification',
    body: 'You have a new notification.',
    href: '/notifications',
    icon: Bell,
    tone: 'bg-[#f0fdf4] text-[#15803d]',
  };

  switch (type) {
    case 'VERIFICATION_RESULT':
      return {
        title: payloadJson?.approved ? 'Account approved' : 'Verification update',
        body: payloadJson?.reason || 'Your verification status has been updated.',
        href: '/profile',
        icon: ShieldCheck,
        tone: 'bg-blue-50 text-blue-700',
      };
    case 'TUTOR_APPROVED':
      return {
        title: 'Tutor profile approved',
        body: payloadJson?.message || 'Your tutor profile is now published to students.',
        href: '/tutoring',
        icon: ShieldCheck,
        tone: 'bg-emerald-50 text-emerald-700',
      };
    case 'TUTOR_REJECTED':
      return {
        title: 'Tutor application update',
        body: payloadJson?.message || 'Your application was not approved.',
        href: '/tutoring',
        icon: AlertTriangle,
        tone: 'bg-rose-50 text-rose-700',
      };
    case 'NEW_MESSAGE':
      return {
        title: `New message from ${payloadJson?.senderName || 'a member'}`,
        body: payloadJson?.preview,
        href: `/messages?conversationId=${payloadJson?.conversationId ?? ''}`,
        icon: MessageSquare,
        tone: 'bg-blue-50 text-blue-700',
      };
    case 'NEW_PROPOSAL':
      return {
        title: 'New proposal on your need',
        body: `${payloadJson?.proposerName || 'Someone'} submitted a proposal${
          payloadJson?.price ? ` · ${formatPHP(payloadJson.price)}` : ''
        }`,
        href: `/needs/${payloadJson?.needId ?? ''}`,
        icon: ShoppingBag,
        tone: 'bg-purple-50 text-purple-700',
      };
    case 'PROPOSAL_SELECTED':
      return {
        title: 'Your proposal was selected!',
        body: 'The poster chose your proposal. Check the need thread.',
        href: `/needs/${payloadJson?.needId ?? ''}`,
        icon: CheckCircle2,
        tone: 'bg-emerald-50 text-emerald-700',
      };
    case 'ORDER_PAID':
      return {
        title: `Payment received${payloadJson?.itemTitle ? `: ${payloadJson.itemTitle}` : ''}`,
        body: 'Funds are held in escrow until you receive the item.',
        href: `/orders/${payloadJson?.orderId ?? ''}`,
        icon: DollarSign,
        tone: 'bg-emerald-50 text-emerald-700',
      };
    case 'ORDER_RECEIVED':
      return {
        title: `New order${payloadJson?.itemTitle ? `: ${payloadJson.itemTitle}` : ''}`,
        body: 'The buyer has paid. Prepare the item for meetup.',
        href: `/orders/${payloadJson?.orderId ?? ''}`,
        icon: ShoppingBag,
        tone: 'bg-emerald-50 text-emerald-700',
      };
    case 'ORDER_STATUS_CHANGED': {
      const previous = ORDER_STATUS_TEXT[payloadJson?.previousStatus] || 'Previous update';
      const next = ORDER_STATUS_TEXT[payloadJson?.newStatus] || 'Status updated';
      return {
        title: `${payloadJson?.itemTitle || 'Your order'}: ${next.toLowerCase()}`,
        body: `${previous} → ${next}`,
        href: `/orders/${payloadJson?.orderId ?? ''}`,
        icon: Calendar,
        tone: 'bg-amber-50 text-amber-700',
      };
    }
    case 'MEETUP_REMINDER':
      return {
        title: `Meetup reminder${payloadJson?.itemTitle ? `: ${payloadJson.itemTitle}` : ''}`,
        body: 'Your meetup is scheduled soon. Open the order for the handover code.',
        href: `/orders/${payloadJson?.orderId ?? ''}`,
        icon: Calendar,
        tone: 'bg-rose-50 text-rose-700',
      };
    case 'REVIEW_RECEIVED':
      return {
        title: 'New review received',
        body: payloadJson?.text,
        href: `/orders/${payloadJson?.orderId ?? ''}`,
        icon: Star,
        tone: 'bg-amber-50 text-amber-700',
      };
    case 'REVIEW_REPLY':
      return {
        title: 'Seller replied to your review',
        body: payloadJson?.sellerReply,
        href: `/orders/${payloadJson?.orderId ?? ''}`,
        icon: MessageSquare,
        tone: 'bg-teal-50 text-teal-700',
      };
    case 'EVENT_PENDING':
      return {
        title: `Event review needed${payloadJson?.title ? `: ${payloadJson.title}` : ''}`,
        body: `${payloadJson?.ownerName || 'A member'} submitted an event. Approve it to publish it to TAU members.`,
        href: '/admin/events',
        icon: Calendar,
        tone: 'bg-amber-50 text-amber-700',
      };
    case 'EVENT_APPROVED':
      return {
        title: `Event approved${payloadJson?.eventTitle ? `: ${payloadJson.eventTitle}` : ''}`,
        body: payloadJson?.message || 'Your event is now published to TAU members.',
        href: payloadJson?.eventId ? `/events/${payloadJson.eventId}` : '/events',
        icon: CheckCircle2,
        tone: 'bg-emerald-50 text-emerald-700',
      };
    case 'EVENT_REJECTED':
      return {
        title: `Event update${payloadJson?.eventTitle ? `: ${payloadJson.eventTitle}` : ''}`,
        body: payloadJson?.message || 'Your event was not approved.',
        href: payloadJson?.eventId ? `/events/${payloadJson.eventId}` : '/events',
        icon: AlertTriangle,
        tone: 'bg-rose-50 text-rose-700',
      };
    case 'EVENT_REMINDER':
      return {
        title: 'Event starting soon',
        body: [payloadJson?.eventTitle, payloadJson?.location].filter(Boolean).join(' · '),
        href: `/events/${payloadJson?.eventId ?? ''}`,
        icon: Calendar,
        tone: 'bg-pink-50 text-pink-700',
      };
    case 'PAYOUT_RELEASED':
      return {
        title: 'Payout processed',
        body: payloadJson?.amount ? `${formatPHP(payloadJson.amount)} sent` : 'Funds have been released.',
        href: '/wallet',
        icon: DollarSign,
        tone: 'bg-emerald-50 text-emerald-700',
      };
    case 'REVIEW_AVAILABLE':
      return {
        title: payloadJson?.itemTitle ? `How was your ${payloadJson.itemTitle}?` : 'Leave a review',
        body: 'The order is complete. Share your experience with other students.',
        href: `/orders/${payloadJson?.orderId ?? ''}/review`,
        icon: Star,
        tone: 'bg-amber-50 text-amber-700',
      };
    case 'LISTING_PENDING_REVIEW':
      return {
        title: `Review needed${payloadJson?.listingTitle ? `: ${payloadJson.listingTitle}` : ''}`,
        body: `${payloadJson?.sellerName ? `${payloadJson.sellerName} submitted` : 'A seller submitted'} this listing. Open the review queue.`,
        href: '/admin/listings?status=PENDING_REVIEW',
        icon: ShoppingBag,
        tone: 'bg-amber-50 text-amber-700',
      };
    case 'LISTING_REVIEW_RESULT':
      return {
        title: payloadJson?.approved
          ? `Listing approved${payloadJson?.listingTitle ? `: ${payloadJson.listingTitle}` : ''}`
          : `Changes needed${payloadJson?.listingTitle ? `: ${payloadJson.listingTitle}` : ''}`,
        body: payloadJson?.approved
          ? 'It is now visible in the marketplace.'
          : payloadJson?.reason || 'An admin asked for changes before it can go live.',
        href: payloadJson?.listingId ? `/marketplace/${payloadJson.listingId}` : '/dashboard/seller',
        icon: ShieldCheck,
        tone: payloadJson?.approved ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700',
      };
    case 'NEW_REPORT':
      return {
        title: 'New report received',
        body: `${payloadJson?.reason || 'Report'} — ${
          payloadJson?.targetLabel || payloadJson?.targetType || 'a listing'
        } reported.`,
        href: payloadJson?.reportId ? `/admin/reports/${payloadJson.reportId}` : '/admin/reports',
        icon: Flag,
        tone: 'bg-rose-50 text-rose-700',
      };
    case 'REPORT_OUTCOME':
    case 'REPORT_INFO_REQUESTED':
    case 'MODERATION_WARNING':
    case 'MODERATION_ACTION':
      return {
        title:
          type === 'MODERATION_WARNING'
            ? 'Moderation warning'
            : type === 'MODERATION_ACTION'
              ? 'Account moderation update'
              : type === 'REPORT_INFO_REQUESTED'
                ? 'More information requested'
                : 'Report update',
        body: payloadJson?.message || 'A moderator has reviewed the report.',
        href:
          type === 'REPORT_INFO_REQUESTED'
            ? '/notifications'
            : isAdmin && payloadJson?.reportId
              ? `/admin/reports/${payloadJson.reportId}`
              : '/notifications',
        icon: AlertTriangle,
        tone: 'bg-orange-50 text-orange-700',
      };
    default:
      return payloadJson?.itemTitle
        ? { ...fallback, title: payloadJson.itemTitle }
        : fallback;
  }
}

function formatTime(dateStr: string) {
  const date = new Date(dateStr);
  const diff = Date.now() - date.getTime();
  if (diff < 60_000) return 'Just now';
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`;
  return date.toLocaleDateString('en-PH', { month: 'short', day: 'numeric' });
}

export default function NotificationBell({ unread, isAdmin = false }: { unread: boolean; isAdmin?: boolean }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);

  const panelRef = useRef<HTMLDivElement>(null);

  // Close on navigation.
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  // Close on Escape.
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  // Load the latest notifications whenever the panel opens.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        const res = await fetch('/api/notifications?limit=6', { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled) setItems(data.notifications || []);
      } catch {
        /* ignore */
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    const timer = REALTIME_MODE === 'poll' ? setInterval(load, 15_000) : undefined;
    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
    };
  }, [open]);

  const markRead = async (id: string) => {
    try {
      await fetch(`/api/notifications/${id}`, { method: 'PUT' });
      setItems(prev => prev.map(n => (n.id === id ? { ...n, isRead: true } : n)));
      window.dispatchEvent(new Event('notifications:changed'));
    } catch {
      /* ignore */
    }
  };

  const markAllRead = async () => {
    try {
      await fetch('/api/notifications/read-all', { method: 'POST' });
      setItems(prev => prev.map(n => ({ ...n, isRead: true })));
      window.dispatchEvent(new Event('notifications:changed'));
    } catch {
      /* ignore */
    }
  };

  const unreadInList = items.filter(item => !item.isRead).length;

  return (
    <div className="relative hidden sm:block">
      <button
        type="button"
        onClick={() => setOpen(prev => !prev)}
        className={`relative grid place-items-center w-10 h-10 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 ${
          open || pathname.startsWith('/notifications')
            ? 'text-[#15803d] bg-[#f0fdf4]'
            : 'text-[#4b7a5e] hover:text-[#0c1f13] hover:bg-[#f0fdf4]'
        }`}
        aria-label={`Notifications${unread ? ', unread' : ''}`}
        aria-haspopup="true"
        aria-expanded={open}
      >
        <Bell className="w-5 h-5" />
        {unread && (
          <span className="absolute top-1.5 right-2 w-2.5 h-2.5 rounded-full bg-[#f59e0b] ring-2 ring-white" />
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} aria-hidden="true" />
          <div
            ref={panelRef}
            role="dialog"
            aria-label="Notifications"
            className="absolute right-0 mt-2 w-80 sm:w-96 max-w-[calc(100vw-1.5rem)] bg-white rounded-xl border border-[#bbf7d0] shadow-xl shadow-emerald-950/10 z-50 overflow-hidden animate-in fade-in-0 zoom-in-95"
          >
            <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-[#bbf7d0]/60">
              <div className="flex items-center gap-2 min-w-0">
                <h2 className="font-display font-black text-base text-[#0c1f13]">Notifications</h2>
                {unreadInList > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-[#dcfce7] text-[#15803d] text-[10px] font-bold font-mono-data">
                    {unreadInList} new
                  </span>
                )}
              </div>
              {(unread || unreadInList > 0) && (
                <button
                  type="button"
                  onClick={markAllRead}
                  className="text-[11px] font-semibold text-[#15803d] hover:text-[#14532d] hover:underline whitespace-nowrap"
                >
                  Mark all read
                </button>
              )}
            </div>

            <div className="max-h-[60vh] overflow-y-auto">
              {loading ? (
                <div className="flex items-center justify-center gap-2 py-10 text-sm text-[#4b7a5e]">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Loading notifications…
                </div>
              ) : items.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 py-10 px-4 text-center">
                  <Bell className="w-8 h-8 text-[#bbf7d0]" />
                  <p className="text-sm font-semibold text-[#0c1f13]">You&apos;re all caught up</p>
                  <p className="text-xs text-[#4b7a5e]">New notifications will show up here.</p>
                </div>
              ) : (
                items.map(notification => {
                  const meta = {
                    ...metaFor(notification, isAdmin),
                    href: notificationHref(notification, isAdmin),
                  };
                  const Icon = meta.icon;
                  return (
                    <Link
                      key={notification.id}
                      href={meta.href}
                      onClick={() => {
                        if (!notification.isRead) void markRead(notification.id);
                        setOpen(false);
                      }}
                      className={`flex items-start gap-3 px-4 py-3 border-b border-[#bbf7d0]/40 last:border-b-0 transition-colors hover:bg-[#f7fdf9] ${
                        notification.isRead ? 'bg-white' : 'bg-[#f0fdf4]/60'
                      }`}
                    >
                      <span className={`grid place-items-center w-8 h-8 rounded-xl shrink-0 ${meta.tone}`}>
                        <Icon className="w-4 h-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-start gap-2">
                          <span className="flex-1 text-[13px] font-semibold text-[#0c1f13] leading-snug line-clamp-2">
                            {meta.title}
                          </span>
                          {!notification.isRead && (
                            <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#16a34a] shrink-0" />
                          )}
                        </span>
                        {meta.body && (
                          <span className="block text-xs text-[#4b7a5e] mt-0.5 line-clamp-2">
                            {meta.body}
                          </span>
                        )}
                        <span className="block text-[10px] text-[#4b7a5e] font-mono-data mt-1">
                          {formatTime(notification.createdAt)}
                        </span>
                      </span>
                    </Link>
                  );
                })
              )}
            </div>

            <Link
              href="/notifications"
              onClick={() => setOpen(false)}
              className="block text-center px-4 py-2.5 text-xs font-semibold text-[#15803d] bg-[#f7fdf9] hover:bg-[#f0fdf4] border-t border-[#bbf7d0]/60 transition-colors"
            >
              View all notifications
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
