'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { formatPHP } from '@/lib/utils';
import {
  Bell,
  ShieldCheck,
  MessageSquare,
  ShoppingBag,
  DollarSign,
  Star,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  Flag,
  X,
  Loader2,
  ChevronLeft,
  ArrowLeft,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { notificationHref } from '@/lib/notificationLinks';
import { safeMessagePreview, sanitizePayload } from '@/lib/notificationText';
import { REALTIME_MODE } from '@/lib/realtimeMode';

const TYPE_CONFIG: Record<string, { icon: React.ReactNode; color: string; label: string }> = {
  VERIFICATION_RESULT: { icon: <ShieldCheck className="w-4 h-4" />, color: 'bg-blue-500', label: 'Verification' },
  NEW_MESSAGE: { icon: <MessageSquare className="w-4 h-4" />, color: 'bg-[#16a34a]', label: 'New Message' },
  TUTOR_APPROVED: { icon: <ShieldCheck className="w-4 h-4" />, color: 'bg-emerald-500', label: 'Tutor Approved' },
  TUTOR_REJECTED: { icon: <AlertTriangle className="w-4 h-4" />, color: 'bg-rose-500', label: 'Tutor Update' },
  NEW_PROPOSAL: { icon: <ShoppingBag className="w-4 h-4" />, color: 'bg-purple-500', label: 'New Proposal' },
  PROPOSAL_SELECTED: { icon: <CheckCircle2 className="w-4 h-4" />, color: 'bg-blue-500', label: 'Proposal Selected' },
  ORDER_PAID: { icon: <DollarSign className="w-4 h-4" />, color: 'bg-emerald-500', label: 'Payment Received' },
  ORDER_RECEIVED: { icon: <ShoppingBag className="w-4 h-4" />, color: 'bg-indigo-500', label: 'New Order' },
  ORDER_STATUS_CHANGED: { icon: <Calendar className="w-4 h-4" />, color: 'bg-amber-500', label: 'Order Update' },
  MEETUP_REMINDER: { icon: <Calendar className="w-4 h-4" />, color: 'bg-rose-500', label: 'Meetup Reminder' },
  REPORT_OUTCOME: { icon: <AlertTriangle className="w-4 h-4" />, color: 'bg-orange-500', label: 'Report Update' },
  REVIEW_RECEIVED: { icon: <Star className="w-4 h-4" />, color: 'bg-amber-500', label: 'New Review' },
  REVIEW_REPLY: { icon: <MessageSquare className="w-4 h-4" />, color: 'bg-teal-500', label: 'Review Reply' },
  EVENT_PENDING: { icon: <Calendar className="w-4 h-4" />, color: 'bg-amber-500', label: 'Event Review' },
  EVENT_APPROVED: { icon: <CheckCircle2 className="w-4 h-4" />, color: 'bg-emerald-500', label: 'Event Published' },
  EVENT_REJECTED: { icon: <AlertTriangle className="w-4 h-4" />, color: 'bg-rose-500', label: 'Event Update' },
  EVENT_REMINDER: { icon: <Calendar className="w-4 h-4" />, color: 'bg-pink-500', label: 'Event Reminder' },
  PAYOUT_RELEASED: { icon: <DollarSign className="w-4 h-4" />, color: 'bg-emerald-500', label: 'Payout Released' },
  NEW_REPORT: { icon: <Flag className="w-4 h-4" />, color: 'bg-rose-500', label: 'New Report' },
  REPORT_INFO_REQUESTED: { icon: <Flag className="w-4 h-4" />, color: 'bg-blue-500', label: 'More Info Requested' },
  MODERATION_WARNING: { icon: <AlertTriangle className="w-4 h-4" />, color: 'bg-amber-500', label: 'Moderation Warning' },
  MODERATION_ACTION: { icon: <ShieldCheck className="w-4 h-4" />, color: 'bg-orange-500', label: 'Account Moderation' },
  REVIEW_AVAILABLE: { icon: <Star className="w-4 h-4" />, color: 'bg-amber-500', label: 'Review Available' },
  LISTING_PENDING_REVIEW: { icon: <ShoppingBag className="w-4 h-4" />, color: 'bg-amber-500', label: 'Listing Needs Review' },
  LISTING_REVIEW_RESULT: { icon: <ShieldCheck className="w-4 h-4" />, color: 'bg-emerald-500', label: 'Listing Review' },
};

const ORDER_STATUS_TEXT: Record<string, string> = {
  PENDING_PAYMENT: 'Waiting for payment',
  PAID_HELD: 'Payment received — funds held in escrow',
  READY_FOR_MEETUP: 'Ready for meetup',
  IN_PROGRESS: 'In progress',
  DELIVERED: 'Handed over',
  COMPLETED: 'Completed — funds released',
  CANCELLED: 'Cancelled',
  DISPUTED: 'Under dispute',
};

interface Notification {
  id: string;
  type: string;
  payloadJson: any;
  isRead: boolean;
  createdAt: string;
}

export default function NotificationsPage() {
  const router = useRouter();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [cursor, setCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [highlightId, setHighlightId] = useState<string | null>(null);

  // notifications opened from a link (?notification=id) are highlighted and
  // marked read so the click has a visible outcome even without a target page.
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('notification');
    if (!id) return;
    setHighlightId(id);
    setNotifications(prev => prev.map(n => (n.id === id ? { ...n, isRead: true } : n)));
    void fetch(`/api/notifications/${id}`, { method: 'PUT' }).catch(() => {});
    const timer = setTimeout(() => {
      document.getElementById(`notification-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 350);
    return () => clearTimeout(timer);
  }, []);

  const fetchNotifications = useCallback(async (isLoadMore = false) => {
    try {
      const url = isLoadMore && cursor ? `/api/notifications?cursor=${cursor}` : '/api/notifications';
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        if (isLoadMore) {
          setNotifications(prev => [...prev, ...data.notifications]);
        } else {
          setNotifications(data.notifications || []);
        }
        setCursor(data.nextCursor);
        setHasMore(!!data.nextCursor);
      }
    } catch (e) {
      console.error('Failed to load notifications:', e);
    } finally {
      setLoading(false);
    }
  }, [cursor]);

  useEffect(() => {
    fetchNotifications();
    if (REALTIME_MODE !== 'poll') return;
    const timer = setInterval(() => {
      if (!document.hidden) void fetchNotifications();
    }, 15_000);
    return () => clearInterval(timer);
  }, [fetchNotifications]);

  const markAsRead = async (notificationId: string) => {
    try {
      await fetch(`/api/notifications/${notificationId}`, { method: 'PUT' });
      setNotifications(prev => prev.map(n => n.id === notificationId ? { ...n, isRead: true } : n));
      window.dispatchEvent(new Event('notifications:changed'));
    } catch (e) {
      console.error('Failed to mark as read:', e);
    }
  };

  const markAllAsRead = async () => {
    try {
      await fetch('/api/notifications/read-all', { method: 'POST' });
      setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
      window.dispatchEvent(new Event('notifications:changed'));
    } catch (e) {
      console.error('Failed to mark all as read:', e);
    }
  };

  const deleteNotification = async (notificationId: string) => {
    try {
      await fetch(`/api/notifications/${notificationId}`, { method: 'DELETE' });
      setNotifications(prev => prev.filter(n => n.id !== notificationId));
      window.dispatchEvent(new Event('notifications:changed'));
    } catch (e) {
      console.error('Failed to delete notification:', e);
    }
  };

  const getNotificationLink = (notification: Notification) =>
    notificationHref(notification, false);

  const renderNotificationContent = (notification: Notification) => {
    const type = notification.type;
    // Strip any internal file paths before rendering notification text.
    const payloadJson = sanitizePayload({
      ...notification.payloadJson,
      ...(type === 'NEW_MESSAGE' && typeof notification.payloadJson?.preview === 'string'
        ? { preview: safeMessagePreview(notification.payloadJson.preview) }
        : {}),
    });
    const config = TYPE_CONFIG[type] || { icon: <Bell className="w-4 h-4" />, color: 'bg-gray-500', label: 'Notification' };

    switch (type) {
      case 'VERIFICATION_RESULT':
        return (
          <div>
            <p className="font-semibold text-sm text-[#0c1f13]">Account {payloadJson.approved ? 'Approved' : 'Rejected'}</p>
            <p className="text-xs text-[#4b7a5e] mt-1">{payloadJson.reason || 'Your verification status has been updated.'}</p>
          </div>
        );
      case 'TUTOR_APPROVED':
      case 'TUTOR_REJECTED':
        return (
          <div>
            <p className="font-semibold text-sm text-[#0c1f13]">{config.label}</p>
            <p className="text-xs text-[#4b7a5e] mt-1">{payloadJson.message}</p>
          </div>
        );
      case 'NEW_MESSAGE':
        return (
          <div>
            <p className="font-semibold text-sm text-[#0c1f13]">New message from {payloadJson.senderName}</p>
            <p className="text-xs text-[#4b7a5e] mt-1 line-clamp-1">{payloadJson.preview}</p>
          </div>
        );
      case 'NEW_PROPOSAL':
        return (
          <div>
            <p className="font-semibold text-sm text-[#0c1f13]">New proposal on your need</p>
            <p className="text-xs text-[#4b7a5e] mt-1">{payloadJson.proposerName} submitted a proposal</p>
            {payloadJson.price && (
              <p className="text-xs font-mono-data font-semibold text-[#15803d] mt-1">{formatPHP(payloadJson.price)}</p>
            )}
          </div>
        );
      case 'PROPOSAL_SELECTED':
        return (
          <div>
            <p className="font-semibold text-sm text-[#0c1f13]">Your proposal was selected!</p>
            <p className="text-xs text-[#4b7a5e] mt-1">The poster chose your proposal. Check the need thread.</p>
          </div>
        );
      case 'ORDER_PAID':
        return (
          <div>
            <p className="font-semibold text-sm text-[#0c1f13]">
              Payment received{payloadJson.itemTitle ? ` for ${payloadJson.itemTitle}` : ''}
            </p>
            {payloadJson.amount != null && (
              <p className="text-xs font-mono-data font-semibold text-[#15803d] mt-1">{formatPHP(payloadJson.amount)}</p>
            )}
            <p className="text-xs text-[#4b7a5e] mt-1">Your payment is held safely in escrow until you receive the item.</p>
          </div>
        );
      case 'ORDER_RECEIVED':
        return (
          <div>
            <p className="font-semibold text-sm text-[#0c1f13]">
              New order{payloadJson.itemTitle ? `: ${payloadJson.itemTitle}` : ''}
            </p>
            {payloadJson.amount != null && (
              <p className="text-xs font-mono-data font-semibold text-[#15803d] mt-1">{formatPHP(payloadJson.amount)}</p>
            )}
            <p className="text-xs text-[#4b7a5e] mt-1">The buyer has paid. Prepare the item for meetup.</p>
          </div>
        );
      case 'ORDER_STATUS_CHANGED': {
        const previous = ORDER_STATUS_TEXT[payloadJson.previousStatus] || 'Previous update';
        const next = ORDER_STATUS_TEXT[payloadJson.newStatus] || 'Status updated';
        return (
          <div>
            <p className="font-semibold text-sm text-[#0c1f13]">
              {payloadJson.itemTitle || 'Your order'}: {next.toLowerCase()}
            </p>
            <p className="text-xs text-[#4b7a5e] mt-1">
              {previous} → {next}
            </p>
            <p className="text-xs text-[#4b7a5e] mt-1">Tap to see the order details.</p>
          </div>
        );
      }
      case 'MEETUP_REMINDER':
        return (
          <div>
            <p className="font-semibold text-sm text-[#0c1f13]">
              Meetup reminder{payloadJson.itemTitle ? `: ${payloadJson.itemTitle}` : ''}
            </p>
            <p className="text-xs text-[#4b7a5e] mt-1">
              Your meetup is scheduled soon. Open the order for the safe spot and handover code.
            </p>
          </div>
        );
      case 'REVIEW_RECEIVED':
        return (
          <div>
            <p className="font-semibold text-sm text-[#0c1f13]">New review received</p>
            <div className="flex items-center gap-1 mt-1">
              {[1, 2, 3, 4, 5].map(star => (
                <Star key={star} className={star <= payloadJson.rating ? 'w-4 h-4 fill-amber-500 text-amber-500' : 'w-4 h-4 text-[#bbf7d0]'} />
              ))}
            </div>
            <p className="text-xs text-[#4b7a5e] mt-1 line-clamp-2">{payloadJson.text}</p>
          </div>
        );
      case 'REVIEW_REPLY':
        return (
          <div>
            <p className="font-semibold text-sm text-[#0c1f13]">Seller replied to your review</p>
            <p className="text-xs text-[#4b7a5e] mt-1 line-clamp-2">{payloadJson.sellerReply}</p>
          </div>
        );
      case 'EVENT_REMINDER':
        return (
          <div>
            <p className="font-semibold text-sm text-[#0c1f13]">Event starting soon</p>
            <p className="text-xs text-[#4b7a5e] mt-1">{payloadJson.eventTitle}</p>
            <p className="text-xs text-[#4b7a5e] mt-1">{payloadJson.location}</p>
          </div>
        );
      case 'NEW_REPORT':
        return (
          <div>
            <p className="font-semibold text-sm text-[#0c1f13]">New report received</p>
            <p className="text-xs text-[#4b7a5e] mt-1">
              {payloadJson.reason} — {payloadJson.targetLabel || payloadJson.targetType} reported. A moderator is reviewing.
            </p>
          </div>
        );
      case 'PAYOUT_RELEASED':
        return (
          <div>
            <p className="font-semibold text-sm text-[#0c1f13]">Payout processed</p>
            <p className="text-xs font-mono-data font-semibold text-[#15803d] mt-1">{formatPHP(payloadJson.amount)}</p>
            <p className="text-xs text-[#4b7a5e] mt-1">Funds sent to your {payloadJson.method} account.</p>
          </div>
        );
      case 'REVIEW_AVAILABLE':
        return (
          <div>
            <p className="font-semibold text-sm text-[#0c1f13]">
              {payloadJson.itemTitle ? `How was your ${payloadJson.itemTitle}?` : 'Leave a review'}
            </p>
            <p className="text-xs text-[#4b7a5e] mt-1">
              The order is complete. Share your experience with other students.
            </p>
          </div>
        );
      case 'LISTING_REVIEW_RESULT':
        return (
          <div>
            <p className="font-semibold text-sm text-[#0c1f13]">
              {payloadJson.approved
                ? `Your listing is live${payloadJson.listingTitle ? `: ${payloadJson.listingTitle}` : ''}`
                : `Changes needed${payloadJson.listingTitle ? `: ${payloadJson.listingTitle}` : ''}`}
            </p>
            <p className="text-xs text-[#4b7a5e] mt-1">
              {payloadJson.approved
                ? 'An admin approved it. Buyers can now find it in the marketplace.'
                : payloadJson.reason || 'An admin asked for changes before this listing can go live.'}
            </p>
          </div>
        );
      case 'LISTING_PENDING_REVIEW':
        return (
          <div>
            <p className="font-semibold text-sm text-[#0c1f13]">
              Review needed{payloadJson.listingTitle ? `: ${payloadJson.listingTitle}` : ''}
            </p>
            <p className="text-xs text-[#4b7a5e] mt-1">
              {payloadJson.sellerName
                ? `${payloadJson.sellerName} submitted this listing.`
                : 'A seller submitted this listing.'}{' '}
              Approve or reject it in the review queue.
            </p>
          </div>
        );
      case 'MODERATION_WARNING':
      case 'MODERATION_ACTION':
      case 'REPORT_INFO_REQUESTED':
        return (
          <div>
            <p className="font-semibold text-sm text-[#0c1f13]">{config.label}</p>
            <p className="text-xs text-[#4b7a5e] mt-1">{payloadJson.message || 'A moderator has reviewed the report.'}</p>
          </div>
        );
      default:
        return (
          <div>
            <p className="font-semibold text-sm text-[#0c1f13]">{payloadJson.itemTitle || config.label}</p>
            <p className="text-xs text-[#4b7a5e] mt-1">You have a new notification.</p>
          </div>
        );
    }
  };

  const formatTime = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    if (diff < 60000) return 'Just now';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
    return date.toLocaleDateString('en-PH', { month: 'short', day: 'numeric' });
  };

  const filteredNotifications = notifications.filter(n => filter === 'all' || (filter === 'unread' && !n.isRead));
  const unreadCount = notifications.filter(n => !n.isRead).length;

  return (
    <div className="min-h-screen bg-[#f5faf6] px-4 py-8">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="mb-6 flex items-center justify-between">
          <Link href="/home" className="p-2 text-[#4b7a5e] hover:text-[#16a34a] rounded-lg hover:bg-[#f0fdf4] transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div className="flex-1 text-center">
            <h1 className="font-display text-2xl font-black text-[#0c1f13]">Notifications</h1>
            <p className="text-sm text-[#4b7a5e]">{unreadCount} unread</p>
          </div>
          {unreadCount > 0 && (
            <button
              onClick={markAllAsRead}
              className="px-3 py-1.5 rounded-lg bg-[#16a34a] text-white text-xs font-semibold hover:bg-[#15803d] transition-colors"
            >
              Mark all read
            </button>
          )}
        </div>

        {/* Filter Tabs */}
        <div className="mb-4 flex gap-2">
          <button
            onClick={() => setFilter('all')}
            className={cn(
              'px-3 py-1.5 rounded-full text-xs font-semibold transition-colors',
              filter === 'all' ? 'bg-[#16a34a] text-white' : 'bg-white text-[#4b7a5e] border border-[#bbf7d0] hover:border-[#16a34a] hover:text-[#16a34a]'
            )}
          >
            All
          </button>
          <button
            onClick={() => setFilter('unread')}
            className={cn(
              'px-3 py-1.5 rounded-full text-xs font-semibold transition-colors',
              filter === 'unread' ? 'bg-[#16a34a] text-white' : 'bg-white text-[#4b7a5e] border border-[#bbf7d0] hover:border-[#16a34a] hover:text-[#16a34a]'
            )}
          >
            Unread {unreadCount > 0 && <span className="ml-1 px-1.5 py-0.5 rounded-full bg-white/30 text-[10px] font-bold">{unreadCount}</span>}
          </button>
        </div>

        {/* Notifications List */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map(i => (
              <div key={i} className="animate-pulse bg-white rounded-xl border border-[#bbf7d0] p-4">
                <div className="flex gap-3">
                  <div className="w-10 h-10 rounded-full bg-gray-200" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 bg-gray-200 rounded w-1/3" />
                    <div className="h-3 bg-gray-200 rounded w-3/4" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : filteredNotifications.length === 0 ? (
          <div className="text-center py-16 space-y-3">
            <Bell className="w-16 h-16 text-[#bbf7d0] mx-auto" />
            <h2 className="font-display text-xl font-bold text-[#0c1f13]">No notifications</h2>
            <p className="text-sm text-[#4b7a5e] max-w-md mx-auto">
              {filter === 'unread' ? 'All caught up! No unread notifications.' : 'You\'ll see notifications here when you receive messages, orders, or updates.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredNotifications.map(notification => {
              const config = TYPE_CONFIG[notification.type] || { icon: <Bell className="w-4 h-4" />, color: 'bg-gray-500', label: 'Notification' };
              const link = getNotificationLink(notification);

              return (
                <Link
                  key={notification.id}
                  id={`notification-${notification.id}`}
                  href={link}
                  onClick={e => {
                    if (!notification.isRead) {
                      e.preventDefault();
                      markAsRead(notification.id).then(() => router.push(link));
                    }
                  }}
                  className={cn(
                    'block p-4 rounded-xl border transition-colors relative group',
                    highlightId === notification.id
                      ? 'bg-amber-50 border-amber-400 ring-2 ring-amber-200'
                      : notification.isRead
                        ? 'bg-white border-[#bbf7d0]'
                        : 'bg-[#f0fdf4] border-[#16a34a]/30'
                  )}
                >
                  <div className="flex gap-3">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${config.color} text-white`}>
                      {config.icon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-semibold text-sm text-[#0c1f13]">{config.label}</span>
                        <span className="text-[10px] text-[#4b7a5e] whitespace-nowrap mt-0.5">{formatTime(notification.createdAt)}</span>
                      </div>
                      <div className="mt-2">{renderNotificationContent(notification)}</div>
                    </div>
                    {!notification.isRead && (
                      <div className="absolute top-3 right-3 w-2.5 h-2.5 rounded-full bg-[#16a34a]" aria-label="Unread" />
                    )}
                  </div>
                </Link>
              );
            })}

            {hasMore && (
              <button
                onClick={() => fetchNotifications(true)}
                disabled={loading}
                className="w-full py-3 rounded-xl border border-[#bbf7d0] text-sm font-semibold text-[#4b7a5e] hover:border-[#16a34a] hover:text-[#16a34a] transition-colors disabled:opacity-50"
              >
                {loading ? <Loader2 className="w-5 h-5 animate-spin mx-auto" /> : 'Load more notifications'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}