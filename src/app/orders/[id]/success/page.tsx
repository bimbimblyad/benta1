'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { formatPHP } from '@/lib/utils';
import {
  Loader2,
  CheckCircle2,
  AlertCircle,
  Clock,
  ShieldCheck,
  ChevronRight,
  ArrowLeft,
  CreditCard,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export default function OrderSuccessPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const orderId = params.id as string;
  const success = searchParams.get('success') === 'true';
  const cancelled = searchParams.get('cancelled') === 'true';

  const [order, setOrder] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [polling, setPolling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchOrder();

    // Poll for payment status if success=true but order not yet updated
    if (success) {
      startPolling();
    }
  }, [orderId, success]);

  const fetchOrder = async () => {
    try {
      const res = await fetch(`/api/orders/${orderId}`);
      if (res.ok) {
        const data = await res.json();
        setOrder(data.order);

        // If payment is complete, stop polling
        if (data.order.status === 'PAID_HELD' || data.order.status === 'READY_FOR_MEETUP') {
          setPolling(false);
        }
      }
    } catch (e) {
      console.error('Failed to fetch order:', e);
    } finally {
      setLoading(false);
    }
  };

  const startPolling = () => {
    setPolling(true);
    let attempts = 0;
    const maxAttempts = 20; // Poll for up to 60 seconds

    const poll = async () => {
      if (!polling || attempts >= maxAttempts) {
        setPolling(false);
        return;
      }

      attempts++;
      try {
        const res = await fetch(`/api/orders/${orderId}`);
        if (res.ok) {
          const data = await res.json();
          if (data.order.status === 'PAID_HELD' || data.order.status === 'READY_FOR_MEETUP') {
            setOrder(data.order);
            setPolling(false);
            return;
          }
        }
      } catch (e) {
        console.error('Polling error:', e);
      }

      setTimeout(poll, 3000);
    };

    poll();
  };

  if (loading && !order) {
    return (
      <div className="min-h-screen bg-[#f5faf6] flex items-center justify-center px-4">
        <div className="text-center space-y-4">
          <Loader2 className="w-12 h-12 animate-spin text-[#16a34a] mx-auto" />
          <h1 className="font-display text-xl font-bold text-[#0c1f13]">Checking payment status...</h1>
          <p className="text-sm text-[#4b7a5e]">Please wait while we verify your payment</p>
        </div>
      </div>
    );
  }

  if (cancelled) {
    return (
      <div className="min-h-screen bg-[#f5faf6] flex items-center justify-center px-4">
        <div className="text-center space-y-4 max-w-md">
          <div className="w-16 h-16 rounded-full bg-amber-100 mx-auto flex items-center justify-center">
            <Clock className="w-8 h-8 text-amber-600" />
          </div>
          <h1 className="font-display text-xl font-bold text-[#0c1f13]">Payment Cancelled</h1>
          <p className="text-sm text-[#4b7a5e]">You cancelled the payment. Your order is still pending.</p>
          <Link
            href={`/orders/${orderId}`}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#16a34a] text-white font-semibold text-sm hover:bg-[#15803d] shadow-sm transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Order
          </Link>
        </div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-screen bg-[#f5faf6] flex items-center justify-center px-4">
        <div className="text-center space-y-4 max-w-md">
          <AlertCircle className="w-16 h-16 text-rose-500 mx-auto" />
          <h1 className="font-display text-xl font-bold text-[#0c1f13]">Order not found</h1>
          <p className="text-sm text-[#4b7a5e]">We couldn't find this order. It may have been cancelled or expired.</p>
          <Link
            href="/orders"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#16a34a] text-white font-semibold text-sm hover:bg-[#15803d] shadow-sm transition-colors"
          >
            View My Orders
          </Link>
        </div>
      </div>
    );
  }

  const isPaid = ['PAID_HELD', 'READY_FOR_MEETUP', 'IN_PROGRESS', 'DELIVERED', 'COMPLETED'].includes(order.status);
  const isPending = order.status === 'PENDING_PAYMENT';

  return (
    <div className="min-h-screen bg-[#f5faf6] px-4 py-8">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="mb-6 flex items-center gap-4">
          <Link href="/orders" className="p-2 text-[#4b7a5e] hover:text-[#16a34a] rounded-lg hover:bg-[#f0fdf4] transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="font-display text-2xl font-black text-[#0c1f13]">
              {isPaid ? 'Payment Successful!' : 'Payment Pending'}
            </h1>
            <p className="text-sm text-[#4b7a5e]">Order {order.orderNumber}</p>
          </div>
        </div>

        {/* Status Card */}
        <div className={cn(
          'rounded-2xl p-6 text-center space-y-4',
          isPaid ? 'bg-[#dcfce7] border border-[#bbf7d0]' : 'bg-amber-50 border border-amber-200'
        )}>
          <div className={cn(
            'w-16 h-16 rounded-full mx-auto flex items-center justify-center',
            isPaid ? 'bg-[#16a34a]' : 'bg-amber-500'
          )}>
            {isPaid ? (
              <CheckCircle2 className="w-8 h-8 text-white" />
            ) : (
              <Loader2 className="w-8 h-8 text-white animate-spin" />
            )}
          </div>

          <div>
            <h2 className="font-display text-xl font-bold text-[#0c1f13]">
              {isPaid ? 'Payment Confirmed' : 'Waiting for Payment'}
            </h2>
            <p className="text-sm text-[#4b7a5e] mt-1">
              {isPaid
                ? 'Your payment has been received and is securely held in escrow.'
                : 'Your payment is being processed. This usually takes a few moments.'}
            </p>
          </div>

          {isPending && polling && (
            <div className="text-xs text-[#4b7a5e] animate-pulse">
              Checking payment status... (this may take up to 60 seconds)
            </div>
          )}
        </div>

        {/* Next Steps */}
        {isPaid && order.meetupCodeHash && (
          <div className="mt-6 bg-white rounded-2xl border border-[#bbf7d0] overflow-hidden">
            <div className="p-6 border-b border-[#bbf7d0]/60 bg-[#f5faf6]">
              <h2 className="font-display text-lg font-bold text-[#0c1f13] flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#16a34a]" />
                Next Steps
              </h2>
            </div>
            <div className="p-6 space-y-4">
              <div className="p-4 rounded-xl bg-[#f0fdf4] border border-[#bbf7d0]">
                <h3 className="font-semibold text-sm text-[#0c1f13] mb-2 flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-[#16a34a]" />
                  Funds Secured in Escrow
                </h3>
                <p className="text-xs text-[#15803d]">
                  Your payment of <strong>{formatPHP(order.totalCentavos)}</strong> is held safely until you confirm receipt at the meetup.
                </p>
              </div>

              {order.meetupSpot && (
                <div className="p-4 rounded-xl bg-blue-50 border border-blue-200">
                  <h3 className="font-semibold text-sm text-blue-800 mb-2 flex items-center gap-2">
                    <ChevronRight className="w-4 h-4" />
                    Meetup Scheduled
                  </h3>
                  <p className="text-xs text-blue-700">
                    <strong>{order.meetupSpot.name}</strong> ·
                    {order.meetupAt
                      ? new Date(order.meetupAt).toLocaleDateString('en-PH', { weekday: 'long', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })
                      : 'Time TBD'}
                  </p>
                  <p className="text-xs text-blue-700 mt-1">{order.meetupSpot.note}</p>
                </div>
              )}

              <div className="p-4 rounded-xl bg-white border border-[#bbf7d0] space-y-2">
                <h3 className="font-semibold text-sm text-[#0c1f13] mb-2">What happens next:</h3>
                <ol className="text-xs text-[#4b7a5e] space-y-1 list-decimal list-inside">
                  <li>Seller prepares your item/service</li>
                  <li>Meet at the Safe Spot at the scheduled time</li>
                  <li>Show the 6-digit handover code to the seller</li>
                  <li>Seller enters the code to confirm handover</li>
                  <li>Funds are released to the seller</li>
                  <li>You can leave a review after 72 hours</li>
                </ol>
              </div>

              <Link
                href={`/orders/${orderId}`}
                className="block w-full py-3 px-4 rounded-xl bg-[#16a34a] text-white font-semibold text-sm hover:bg-[#15803d] shadow-sm transition-colors text-center"
              >
                View Order Details
              </Link>
            </div>
          </div>
        )}

        {!isPaid && !isPending && (
          <div className="mt-6 bg-white rounded-2xl border border-[#bbf7d0] p-6 text-center space-y-4">
            <AlertCircle className="w-12 h-12 text-rose-500 mx-auto" />
            <h2 className="font-display text-lg font-bold text-[#0c1f13]">Payment Not Completed</h2>
            <p className="text-sm text-[#4b7a5e]">
              Your payment was not completed. The order is still pending payment.
            </p>
            <Link
              href={`/checkout?orderId=${orderId}`}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#16a34a] text-white font-semibold text-sm hover:bg-[#15803d] shadow-sm transition-colors"
            >
              <CreditCard className="w-4 h-4" />
              Try Payment Again
            </Link>
          </div>
        )}

        {/* Protection Info */}
        <div className="mt-6 p-4 rounded-xl bg-white border border-[#bbf7d0] space-y-3 text-xs text-[#15803d]">
          <div className="flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
            <span><strong>Protected by PayMongo Escrow:</strong> Funds held until you confirm receipt.</span>
          </div>
          <div className="flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
            <span><strong>Safe Meetup Spots:</strong> Verified campus locations with 6-digit handover code.</span>
          </div>
          <div className="flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
            <span><strong>Dispute Protection:</strong> 72-hour window to open a dispute if item doesn't match.</span>
          </div>
        </div>
      </div>
    </div>
  );
}