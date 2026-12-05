'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { formatPHP } from '@/lib/utils';
import { useSession } from 'next-auth/react';
import {
  ShieldCheck,
  MapPin,
  Clock,
  Calendar,
  CreditCard,
  Smartphone,
  QrCode,
  Loader2,
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Lock,
  ArrowLeft,
  User,
  Package2,
  DollarSign,
  MessageSquare,
  Star,
  Eye,
  Trash2,
  AlertTriangle,
  RotateCcw,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { ListingThumbnail } from '@/components/marketplace/ListingThumbnail';

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: React.ReactNode; description: string }> = {
  PENDING_PAYMENT: { label: 'Pending Payment', color: 'bg-amber-100 text-amber-800', icon: <Clock className="w-4 h-4" />, description: 'Waiting for payment to be completed' },
  PAID_HELD: { label: 'Paid (Held in Escrow)', color: 'bg-blue-100 text-blue-800', icon: <ShieldCheck className="w-4 h-4" />, description: 'Payment received, funds held securely until meetup' },
  READY_FOR_MEETUP: { label: 'Ready for Meetup', color: 'bg-purple-100 text-purple-800', icon: <MapPin className="w-4 h-4" />, description: 'Seller preparing item, meetup scheduled' },
  IN_PROGRESS: { label: 'In Progress', color: 'bg-indigo-100 text-indigo-800', icon: <Package2 className="w-4 h-4" />, description: 'Meetup in progress or service being delivered' },
  DELIVERED: { label: 'Delivered', color: 'bg-teal-100 text-teal-800', icon: <CheckCircle2 className="w-4 h-4" />, description: 'Item/service delivered, awaiting buyer confirmation' },
  COMPLETED: { label: 'Completed', color: 'bg-[#dcfce7] text-[#15803d]', icon: <CheckCircle2 className="w-4 h-4" />, description: 'Transaction complete, funds released to seller' },
  CANCELLED: { label: 'Cancelled', color: 'bg-gray-100 text-gray-700', icon: <X className="w-4 h-4" />, description: 'Order was cancelled' },
  EXPIRED: { label: 'Expired', color: 'bg-gray-100 text-gray-700', icon: <Clock className="w-4 h-4" />, description: 'Payment not completed in time' },
  DISPUTED: { label: 'Disputed', color: 'bg-rose-100 text-rose-800', icon: <AlertTriangle className="w-4 h-4" />, description: 'Dispute opened, under review' },
  REFUND_PENDING: { label: 'Refund Pending', color: 'bg-orange-100 text-orange-800', icon: <RotateCcw className="w-4 h-4" />, description: 'Refund being processed' },
  REFUNDED: { label: 'Refunded', color: 'bg-gray-100 text-gray-700', icon: <RotateCcw className="w-4 h-4" />, description: 'Full refund processed' },
};

interface Order {
  id: string;
  orderNumber: string;
  status: string;
  source: string;
  subtotalCentavos: number;
  feeCentavos: number;
  totalCentavos: number;
  paymentMethod: string;
  meetupAt: string | null;
  meetupCodeHash: string | null;
  expiresAt: string | null;
  completedAt: string | null;
  createdAt: string;
  buyer: { id: string; fullName: string; email: string; phone: string; avatarUrl: string | null; courseOrDept: string; trustScore?: number | null };
  seller: { id: string; fullName: string; email: string; phone: string; avatarUrl: string | null; courseOrDept: string; trustScore?: number | null };
  items: Array<{
    id: string;
    qty: number;
    titleSnapshot: string;
    unitPriceCentavos: number;
    listing: { id: string; title: string; condition: string; type: string; media: { url: string; kind: string }[] };
  }>;
  payments: Array<{ id: string; provider: string; method: string | null; status: string; amountCentavos: number; providerPaymentId: string | null; paidAt: string | null }>;
  dispute: { id: string; status: string; reason: string; openedById: string } | null;
  meetupSpot: { id: string; name: string; note: string; lat: number; lng: number; hours: string | null; photoUrl: string | null } | null;
  review: { id: string; rating: number; text: string; mediaUrls: string[] | null; sellerReply: string | null } | null;
}

export default function OrderDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { data: session } = useSession();
  const orderId = params.id as string;

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showMeetupCode, setShowMeetupCode] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [meetupCodeInput, setMeetupCodeInput] = useState('');
  const [processing, setProcessing] = useState(false);
  const [handoverCode, setHandoverCode] = useState<string | null>(null);
  const [codeLoading, setCodeLoading] = useState(false);

  useEffect(() => {
    fetchOrder();
  }, [orderId]);

  const fetchOrder = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/orders/${orderId}`);
      if (res.ok) {
        const data = await res.json();
        setOrder(data.order);
      } else if (res.status === 404) {
        setError('Order not found');
      } else {
        const err = await res.json();
        setError(err.error || 'Failed to load order');
      }
    } catch (e) {
      console.error('Order fetch error:', e);
      setError('Failed to load order');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmMeetup = async () => {
    if (meetupCodeInput.length !== 6) {
      setError('Please enter the 6-digit meetup code');
      return;
    }

    setProcessing(true);
    setError(null);
    try {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'DELIVERED', meetupCode: meetupCodeInput }),
      });

      if (res.ok) {
        setShowConfirmModal(false);
        setMeetupCodeInput('');
        fetchOrder();
      } else {
        const err = await res.json();
        setError(err.error || 'Invalid meetup code');
      }
    } catch (e) {
      setError('Failed to confirm meetup');
    } finally {
      setProcessing(false);
    }
  };

  const handleUpdateStatus = async (status: string, confirmText?: string) => {
    if (confirmText && !confirm(confirmText)) return;
    setProcessing(true);
    setError(null);
    try {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        fetchOrder();
      } else {
        const err = await res.json();
        setError(err.error || 'Failed to update order');
      }
    } catch (e) {
      setError('Failed to update order');
    } finally {
      setProcessing(false);
    }
  };

  const handleRevealHandoverCode = async () => {
    setCodeLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/orders/${orderId}/meetup-code`, { method: 'POST' });
      const data = await res.json();
      if (res.ok) {
        setHandoverCode(data.meetupCode);
      } else {
        setError(data.error || 'Failed to get handover code');
      }
    } catch (e) {
      setError('Failed to get handover code');
    } finally {
      setCodeLoading(false);
    }
  };

  const handleCancelOrder = async () => {
    await handleUpdateStatus('CANCELLED', 'Are you sure you want to cancel this order?');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f5faf6] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-[#16a34a]" />
      </div>
    );
  }

  if (error && !order) {
    return (
      <div className="min-h-screen bg-[#f5faf6] flex items-center justify-center px-4">
        <div className="text-center space-y-4 max-w-md">
          <AlertCircle className="w-16 h-16 text-rose-500 mx-auto" />
          <h1 className="font-display text-xl font-bold text-[#0c1f13]">{error}</h1>
          <Link
            href="/orders"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#16a34a] text-white font-semibold text-sm hover:bg-[#15803d] shadow-sm transition-colors"
          >
            Back to Orders
          </Link>
        </div>
      </div>
    );
  }

  if (!order) return null;

  const currentUserId = (session?.user as any)?.id;
  const isAdmin = (session?.user as any)?.role === 'ADMIN';
  const statusConfig = STATUS_CONFIG[order.status] || { label: order.status, color: 'bg-gray-100 text-gray-700', icon: <Package2 className="w-4 h-4" />, description: '' };
  const isBuyer = !!currentUserId && (currentUserId === order.buyer.id || isAdmin);
  const isSeller = !!currentUserId && currentUserId === order.seller.id;
  const canConfirm = (isBuyer || isSeller) && ['READY_FOR_MEETUP', 'IN_PROGRESS'].includes(order.status);
  const canCancel = (isBuyer || isSeller) && ['PENDING_PAYMENT', 'PAID_HELD', 'READY_FOR_MEETUP'].includes(order.status);
  const canReview = !!currentUserId && currentUserId === order.buyer.id && ['DELIVERED', 'COMPLETED'].includes(order.status) && !order.review;
  const canMarkReady = isSeller && order.status === 'PAID_HELD';
  const canMarkInProgress = isSeller && ['PAID_HELD', 'READY_FOR_MEETUP'].includes(order.status);
  const canComplete = (isBuyer || isAdmin) && order.status === 'DELIVERED';
  const canViewHandoverCode = isBuyer && ['PAID_HELD', 'READY_FOR_MEETUP', 'IN_PROGRESS'].includes(order.status);
  const canEnterHandoverCode = canConfirm;

  return (
    <div className="min-h-screen bg-[#f5faf6] px-4 py-8">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-6 flex items-center gap-4">
          <Link href="/orders" className="p-2 text-[#4b7a5e] hover:text-[#16a34a] rounded-lg hover:bg-[#f0fdf4] transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1">
              <span className="font-mono-data text-xs uppercase tracking-wider text-[#15803d] font-bold">
                Order {order.orderNumber}
              </span>
              <span className={cn('px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider flex items-center gap-1.5', statusConfig.color)}>
                {statusConfig.icon}
                {statusConfig.label}
              </span>
            </div>
            <p className="text-sm text-[#4b7a5e]">{statusConfig.description}</p>
          </div>
        </div>

        {error && (
          <div className="mb-6 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-2" role="alert">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            {error}
          </div>
        )}

        {/* Progress Timeline */}
        <div className="mb-6">
          <div className="relative">
            <div className="absolute left-8 top-0 bottom-0 w-0.5 bg-[#bbf7d0]" />
            {[
              { key: 'PENDING_PAYMENT', label: 'Payment', icon: <CreditCard className="w-4 h-4" /> },
              { key: 'PAID_HELD', label: 'Paid', icon: <ShieldCheck className="w-4 h-4" /> },
              { key: 'READY_FOR_MEETUP', label: 'Ready', icon: <MapPin className="w-4 h-4" /> },
              { key: 'IN_PROGRESS', label: 'Meetup', icon: <Package2 className="w-4 h-4" /> },
              { key: 'DELIVERED', label: 'Delivered', icon: <CheckCircle2 className="w-4 h-4" /> },
              { key: 'COMPLETED', label: 'Complete', icon: <CheckCircle2 className="w-4 h-4" /> },
            ].map((step, index) => {
              const isActive = [
                'PENDING_PAYMENT',
                'PAID_HELD',
                'READY_FOR_MEETUP',
                'IN_PROGRESS',
                'DELIVERED',
                'COMPLETED',
              ].indexOf(order.status) >= index;
              const isCurrent = [
                'PENDING_PAYMENT',
                'PAID_HELD',
                'READY_FOR_MEETUP',
                'IN_PROGRESS',
                'DELIVERED',
                'COMPLETED',
              ].indexOf(order.status) === index;
              return (
                <div key={step.key} className="relative flex items-start">
                  <div className="relative z-10 flex items-center">
                    <div className={cn(
                      'w-8 h-8 rounded-full border-3 flex items-center justify-center transition-all',
                      isActive ? 'border-[#16a34a] bg-white' : 'border-[#bbf7d0] bg-white',
                      isCurrent && 'ring-4 ring-[#16a34a]/20'
                    )}>
                      {isActive ? step.icon : <div className="w-2 h-2 rounded-full bg-[#bbf7d0]" />}
                    </div>
                    <span className={cn('ml-3 text-xs font-semibold whitespace-nowrap', isActive ? 'text-[#16a34a]' : 'text-[#4b7a5e]')}>
                      {step.label}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-6">
            {/* Order Items */}
            <div className="bg-white rounded-2xl border border-[#bbf7d0] overflow-hidden">
              <div className="px-6 py-4 border-b border-[#bbf7d0]/60 bg-[#f5faf6]">
                <h2 className="font-display text-lg font-bold text-[#0c1f13]">Order Items ({order.items.reduce((sum, i) => sum + i.qty, 0)} items)</h2>
              </div>
              <div className="divide-y divide-[#bbf7d0]/60">
                {order.items.map((item) => {
                  const listing = item.listing as any;
                  const detailText = listing
                    ? `${String(listing.condition || '').replace('_', ' ')} · ${String(listing.type || '')}`
                    : 'Order item';
                  const content = (
                    <>
                      <div className="flex-shrink-0">
                        <div className="relative w-24 h-24 rounded-xl overflow-hidden bg-gray-100">
                          <ListingThumbnail
                            media={listing?.media}
                            title={item.titleSnapshot}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      </div>
                      <div className="flex-1 min-w-0">
                        <span className={cn('font-semibold text-base text-[#0c1f13] line-clamp-1 block', listing?.id && 'hover:text-[#16a34a] transition-colors')}>
                          {item.titleSnapshot}
                        </span>
                        <p className="text-sm text-[#4b7a5e] mt-1">{detailText}</p>
                        <p className="font-mono-data text-sm font-black text-[#15803d] mt-1">
                          {formatPHP(item.unitPriceCentavos)} × {item.qty}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-mono-data font-bold text-lg text-[#15803d]">
                          {formatPHP(item.unitPriceCentavos * item.qty)}
                        </p>
                      </div>
                    </>
                  );

                  return listing?.id ? (
                    <Link key={item.id} href={`/marketplace/${listing.id}`} className="p-4 sm:p-6 flex flex-col sm:flex-row gap-4">
                      {content}
                    </Link>
                  ) : (
                    <div key={item.id} className="p-4 sm:p-6 flex flex-col sm:flex-row gap-4">
                      {content}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Counterparty Info */}
            <div className="bg-white rounded-2xl border border-[#bbf7d0] p-6">
              <h2 className="font-display text-lg font-bold text-[#0c1f13] mb-4 flex items-center gap-2">
                <User className="w-5 h-5 text-[#16a34a]" />
                {isBuyer ? 'Seller' : 'Buyer'} Details
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-full bg-[#16a34a] text-white font-bold text-lg flex items-center justify-center font-mono-data">
                    {isBuyer ? order.seller.fullName.slice(0,2).toUpperCase() : order.buyer.fullName.slice(0,2).toUpperCase()}
                  </div>
                  <div>
                    <h3 className="font-semibold text-base text-[#0c1f13]">{isBuyer ? order.seller.fullName : order.buyer.fullName}</h3>
                    <p className="text-sm text-[#4b7a5e]">{isBuyer ? order.seller.courseOrDept : order.buyer.courseOrDept}</p>
                    <div className="flex items-center gap-2 mt-2">
                      <span className="flex items-center gap-1 font-mono-data text-xs font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded">
                        <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                        {(isBuyer ? order.seller.trustScore : order.buyer.trustScore)?.toFixed?.(1) ?? '4.0'}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <Link
                    href={`/messages?userId=${isBuyer ? order.seller.id : order.buyer.id}`}
                    className="flex-1 px-4 py-2.5 rounded-xl bg-[#16a34a] text-white font-semibold text-sm hover:bg-[#15803d] shadow-sm transition-colors flex items-center justify-center gap-2"
                  >
                    <MessageSquare className="w-4 h-4" />
                    Message
                  </Link>
                </div>
              </div>
            </div>

            {/* Meetup Details */}
            {(order.meetupSpot || order.meetupAt) && (
              <div className="bg-white rounded-2xl border border-[#bbf7d0] p-6">
                <h2 className="font-display text-lg font-bold text-[#0c1f13] mb-4 flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-[#16a34a]" />
                  Meetup Details
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {order.meetupSpot && (
                    <div className="p-4 rounded-xl bg-[#f0fdf4] border border-[#bbf7d0]">
                      <h3 className="font-semibold text-sm text-[#0c1f13] mb-2 flex items-center gap-2">
                        <MapPin className="w-4 h-4 text-[#16a34a]" />
                        Safe Spot
                      </h3>
                      <p className="text-base font-medium text-[#0c1f13]">{order.meetupSpot.name}</p>
                      <p className="text-sm text-[#4b7a5e] mt-1">{order.meetupSpot.note}</p>
                      {order.meetupSpot.hours && (
                        <div className="flex items-center gap-1 text-xs text-[#4b7a5e] mt-2">
                          <Clock className="w-3 h-3" />
                          {order.meetupSpot.hours}
                        </div>
                      )}
                    </div>
                  )}
                  {order.meetupAt && (
                    <div className="p-4 rounded-xl bg-amber-50 border border-amber-200">
                      <h3 className="font-semibold text-sm text-amber-800 mb-2 flex items-center gap-2">
                        <Calendar className="w-4 h-4" />
                        Scheduled Time
                      </h3>
                      <p className="text-base font-medium text-amber-900">
                        {new Date(order.meetupAt).toLocaleDateString('en-PH', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Handover Code */}
            {(canViewHandoverCode || canEnterHandoverCode) && (
              <div className="bg-white rounded-2xl border border-[#bbf7d0] p-6 space-y-4">
                <h2 className="font-display text-lg font-bold text-[#0c1f13] flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-[#16a34a]" />
                  Handover Code
                </h2>
                <p className="text-sm text-[#4b7a5e]">
                  {canViewHandoverCode
                    ? "Show this 6-digit code to the seller at the meetup. For your security, the code is not stored in plain text—if you didn't copy it after checkout, generate a new one below (this replaces the previous code)."
                    : "Ask the buyer for the 6-digit handover code at the meetup and enter it below to confirm delivery. Only the buyer can view or regenerate the code, so it can't be confirmed without them."}
                </p>

                {canViewHandoverCode &&
                  (handoverCode ? (
                    <div className="p-4 rounded-xl bg-[#f0fdf4] border border-[#16a34a] text-center space-y-1">
                      <p className="text-xs text-[#4b7a5e] uppercase tracking-wider font-semibold">Handover Code</p>
                      <p className="font-display font-black text-3xl text-[#15803d] font-mono-data tracking-widest">{handoverCode}</p>
                      <p className="text-xs text-[#4b7a5e]">Only share this with the seller in person at the Safe Spot.</p>
                    </div>
                  ) : (
                    <div className="p-4 rounded-xl bg-[#f5faf6] border border-dashed border-[#bbf7d0] text-sm text-[#4b7a5e]">
                      Didn&apos;t copy your code after placing the order? Click below to generate and view a new handover code for this order.
                    </div>
                  ))}

                {canViewHandoverCode && (
                  <button
                    onClick={handleRevealHandoverCode}
                    disabled={codeLoading}
                    className="px-4 py-2.5 rounded-xl border border-[#16a34a] text-[#15803d] font-semibold text-sm hover:bg-[#f0fdf4] transition-colors disabled:opacity-50 inline-flex items-center gap-2"
                  >
                    {codeLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <QrCode className="w-4 h-4" />}
                    {handoverCode ? 'Generate New Code' : 'Show / Generate Handover Code'}
                  </button>
                )}

                {canEnterHandoverCode && (
                  <div className="pt-2 border-t border-[#bbf7d0]/60 space-y-3">
                    <p className="text-sm text-[#4b7a5e]">
                      {isSeller
                        ? "At the meetup, enter the buyer's 6-digit handover code to confirm the item/service was handed over and mark the order delivered."
                        : "After the meetup, enter the handover code to confirm you received the item/service and mark the order delivered."}
                    </p>
                    <div className="flex flex-col sm:flex-row gap-3">
                      <input
                        type="text"
                        value={meetupCodeInput}
                        onChange={e => setMeetupCodeInput(e.target.value.toUpperCase())}
                        maxLength={6}
                        placeholder="123456"
                        className="flex-1 px-4 py-3 rounded-xl border border-[#bbf7d0] bg-white text-center text-xl font-mono-data font-bold tracking-widest focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]"
                      />
                      <button
                        onClick={handleConfirmMeetup}
                        disabled={meetupCodeInput.length !== 6 || processing}
                        className="px-5 py-3 rounded-xl bg-[#16a34a] text-white font-semibold text-base hover:bg-[#15803d] shadow-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {processing ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Confirm Handover'}
                      </button>
                    </div>
                    <p className="text-xs text-[#4b7a5e]">
                      {isSeller
                        ? "Only enter the code once the buyer is in front of you and has handed over the item/service."
                        : "Only enter the code once the seller is in front of you and has handed over the item/service."}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Actions */}
            <div className="bg-white rounded-2xl border border-[#bbf7d0] p-6 space-y-3">
              <h2 className="font-display text-lg font-bold text-[#0c1f13] mb-4">Actions</h2>
              <div className="flex flex-wrap gap-3">
                {canMarkReady && (
                  <button
                    onClick={() => handleUpdateStatus('READY_FOR_MEETUP')}
                    disabled={processing}
                    className="px-4 py-2.5 rounded-xl bg-[#16a34a] text-white font-semibold text-sm hover:bg-[#15803d] transition-colors disabled:opacity-50 flex items-center gap-2"
                  >
                    <MapPin className="w-4 h-4" />
                    Mark Ready for Meetup
                  </button>
                )}
                {canMarkInProgress && (
                  <button
                    onClick={() => handleUpdateStatus('IN_PROGRESS')}
                    disabled={processing}
                    className="px-4 py-2.5 rounded-xl border border-[#bbf7d0] text-[#15803d] bg-[#f0fdf4] font-semibold text-sm hover:border-[#16a34a] transition-colors disabled:opacity-50 flex items-center gap-2"
                  >
                    <Package2 className="w-4 h-4" />
                    {order.status === 'PAID_HELD' ? 'Mark Meetup Started' : 'Mark Meetup In Progress'}
                  </button>
                )}
                {canComplete && (
                  <button
                    onClick={() =>
                      handleUpdateStatus(
                        'COMPLETED',
                        'Complete this order and release the held funds to the seller?'
                      )
                    }
                    disabled={processing}
                    className="px-4 py-2.5 rounded-xl bg-[#16a34a] text-white font-semibold text-sm hover:bg-[#15803d] transition-colors disabled:opacity-50 flex items-center gap-2"
                  >
                    <DollarSign className="w-4 h-4" />
                    {isBuyer && !isSeller ? 'Confirm Receipt & Release Funds' : 'Complete Order & Release Funds'}
                  </button>
                )}
                {canCancel && (
                  <button
                    onClick={handleCancelOrder}
                    disabled={processing}
                    className="px-4 py-2.5 rounded-xl border border-rose-300 text-rose-600 font-semibold text-sm hover:bg-rose-50 transition-colors disabled:opacity-50"
                  >
                    Cancel Order
                  </button>
                )}
                {canReview && (
                  <div className="w-full sm:w-auto space-y-2">
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm">
                      <p className="font-semibold">
                        {order.status === 'DELIVERED'
                          ? 'Meetup confirmed — please rate your experience'
                          : 'Order completed — share your feedback'}
                      </p>
                      <p className="text-xs text-amber-800 mt-0.5">
                        Your 1–5 star review helps other students and is factored into the seller&apos;s trust score.
                      </p>
                    </div>
                    <Link
                      href={`/orders/${order.id}/review`}
                      className="inline-flex w-full sm:w-auto px-4 py-2.5 rounded-xl bg-amber-500 text-white font-semibold text-sm hover:bg-amber-600 transition-colors items-center justify-center gap-2"
                    >
                      <Star className="w-4 h-4" />
                      {order.status === 'DELIVERED' ? 'Leave Review' : 'Leave Feedback'}
                    </Link>
                  </div>
                )}
                {isSeller && order.status === 'DELIVERED' && (
                  <p className="w-full text-xs text-[#4b7a5e]">
                    Handover confirmed. Waiting for the buyer to confirm receipt — the held funds are released to you when they do.
                  </p>
                )}
                {order.review && (
                  <span className="px-4 py-2.5 rounded-xl bg-[#dcfce7] text-[#15803d] font-semibold text-sm flex items-center gap-2">
                    <Star className="w-4 h-4 fill-current" />
                    Review Submitted ({order.review.rating}/5)
                  </span>
                )}
                {isSeller && ['PAID_HELD', 'READY_FOR_MEETUP', 'IN_PROGRESS'].includes(order.status) && (
                  <p className="w-full text-xs text-[#4b7a5e]">
                    Coordinate the meetup with the buyer and get the 6-digit handover code from them at handover. Enter it in the Handover Code card once the meetup is in progress to confirm delivery.
                  </p>
                )}
                {order.dispute && (
                  <span className="px-4 py-2.5 rounded-xl bg-rose-100 text-rose-700 font-semibold text-sm flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4" />
                    Dispute Open
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Sidebar: Order Summary */}
          <div className="lg:col-span-1">
            <div className="sticky top-24 bg-white rounded-2xl border border-[#bbf7d0] p-6 shadow-sm space-y-4">
              <h2 className="font-display text-lg font-bold text-[#0c1f13] border-b border-[#bbf7d0] pb-4">Order Summary</h2>

              <div className="space-y-2 text-sm">
                <div className="flex justify-between text-[#4b7a5e]">
                  <span>Subtotal</span>
                  <span className="font-semibold text-[#0c1f13]">{formatPHP(order.subtotalCentavos)}</span>
                </div>
                <div className="flex justify-between text-[#4b7a5e]">
                  <span>Platform Fee</span>
                  <span className="font-semibold text-[#0c1f13]">{formatPHP(order.feeCentavos)}</span>
                </div>
                <div className="flex justify-between text-[#4b7a5e]">
                  <span>Payment Method</span>
                  <span className="font-semibold text-[#0c1f13]">{order.paymentMethod === 'PAYMONGO' ? 'PayMongo (Online)' : 'Cash at Meetup'}</span>
                </div>
                <div className="border-t border-[#bbf7d0] pt-2 flex justify-between">
                  <span className="font-display font-bold text-[#0c1f13]">Total</span>
                  <span className="font-display font-black text-xl text-[#15803d]">{formatPHP(order.totalCentavos)}</span>
                </div>
              </div>

              {/* Payment Status */}
              <div className="p-4 rounded-xl bg-[#f0fdf4] border border-[#bbf7d0] space-y-2">
                <h3 className="font-semibold text-sm text-[#0c1f13] flex items-center gap-2">
                  <Lock className="w-4 h-4 text-[#16a34a]" />
                  Payment Status
                </h3>
                {order.payments.map(p => (
                  <div key={p.id} className="flex items-center justify-between text-xs">
                    <span className="text-[#4b7a5e] capitalize">{p.provider} {p.method ? `(${p.method})` : ''}</span>
                    <span className={cn('font-semibold px-2 py-0.5 rounded-full text-[10px]', p.status === 'PAID' ? 'bg-[#dcfce7] text-[#15803d]' : p.status === 'FAILED' ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700')}>
                      {p.status}
                    </span>
                  </div>
                ))}
              </div>

              {/* Protection Info */}
              <div className="p-4 rounded-xl bg-white border border-[#bbf7d0] space-y-3 text-xs text-[#15803d]">
                <div className="flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
                  <span><strong>Protected Payment:</strong> Funds held until you confirm receipt.</span>
                </div>
                <div className="flex items-start gap-2">
                  <MapPin className="w-4 h-4 shrink-0 mt-0.5" />
                  <span><strong>Safe Meetup:</strong> Verified campus spots with 6-digit handover code.</span>
                </div>
                <div className="flex items-start gap-2">
                  <RotateCcw className="w-4 h-4 shrink-0 mt-0.5" />
                  <span><strong>Dispute Window:</strong> 72 hours after meetup to open a dispute.</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}