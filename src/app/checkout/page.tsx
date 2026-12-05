'use client';

import React, { useEffect, useState , Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { formatPHP } from '@/lib/utils';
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
  ChevronRight,
  Lock,
  ArrowLeft,
  User,
  Package2,
  DollarSign,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { ListingThumbnail } from '@/components/marketplace/ListingThumbnail';

/**
 * PayMongo escrow is available only when the seller's trust score is 4.5+.
 * In test mode the payment is simulated locally (no real money is charged).
 */

interface CartItem {
  id: string;
  qty: number;
  listing: {
    id: string;
    title: string;
    priceCentavos: number;
    condition: string;
    type: string;
    seller: { id: string; fullName: string; courseOrDept: string; trustScore: number };
    category: { name: string };
    media: { url: string; kind: string }[];
  };
}

interface SafeSpot {
  id: string;
  name: string;
  note: string;
  lat: number;
  lng: number;
  hours: string | null;
}

interface CheckoutData {
  cartItems: CartItem[];
  subtotalCentavos: number;
}

function CheckoutPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const orderId = searchParams.get('orderId');
  // Buy Now passes a single listing so the cart is left untouched.
  const buyNowListingId = searchParams.get('listingId');
  const buyNowQty = Math.max(1, parseInt(searchParams.get('qty') || '1', 10) || 1);

  const [step, setStep] = useState(1); // 1: Review, 2: Meetup, 3: Payment
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cartData, setCartData] = useState<CheckoutData | null>(null);
  const [safeSpots, setSafeSpots] = useState<SafeSpot[]>([]);
  const [selectedSpotId, setSelectedSpotId] = useState<string>('');
  const [meetupDate, setMeetupDate] = useState('');
  const [meetupTime, setMeetupTime] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'PAYMONGO' | 'CASH_MEETUP'>('CASH_MEETUP');
  const [showMeetupCode, setShowMeetupCode] = useState<string | null>(null);

  // All items in a checkout belong to one seller (enforced by the API).
  const sellerTrustScore = cartData?.cartItems[0]?.listing?.seller?.trustScore ?? null;
  const paymongoAvailable = sellerTrustScore !== null && sellerTrustScore >= 4.5;
  const PAYMENT_METHODS = [
    {
      value: 'CASH_MEETUP' as const,
      label: 'Cash at Meetup',
      icon: Smartphone,
      desc: 'Reserve the item now and pay the seller in person at a Safe Spot',
      disabled: false,
    },
    {
      value: 'PAYMONGO' as const,
      label: 'PayMongo (GCash, Maya, Cards)',
      icon: CreditCard,
      desc: paymongoAvailable
        ? 'Secure online payment held in escrow (simulated in test mode)'
        : 'Available only for sellers with a 4.5★ trust score or above',
      disabled: !paymongoAvailable,
    },
  ];

  useEffect(() => {
    const fetchData = async () => {
      try {
        if (orderId) {
          // Fetch existing order
          const res = await fetch(`/api/orders/${orderId}`);
          if (res.ok) {
            const data = await res.json();
            // Convert order to cart-like data
            setCartData({
              cartItems: data.order.items.map((item: any) => ({
                id: item.id,
                qty: item.qty,
                listing: item.listing,
              })),
              subtotalCentavos: data.order.subtotalCentavos,
            });
            setLoading(false);
            setStep(2); // Skip to meetup selection for existing orders
            return;
          }
        }

        if (buyNowListingId) {
          // Buy Now: order just this listing, whatever is in the cart is ignored.
          const [listingRes, buyNowSpotsRes] = await Promise.all([
            fetch(`/api/listings/${buyNowListingId}`),
            fetch('/api/safe-spots'),
          ]);

          const listingResult = await listingRes.json();
          const buyNowSpotsResult = await buyNowSpotsRes.json();

          if (!listingRes.ok || !listingResult.listing) {
            throw new Error(listingResult.error || 'This listing is no longer available');
          }

          setCartData({
            cartItems: [
              {
                id: listingResult.listing.id,
                qty: buyNowQty,
                listing: listingResult.listing,
              },
            ],
            subtotalCentavos: listingResult.listing.priceCentavos * buyNowQty,
          });
          setSafeSpots(buyNowSpotsResult.spots || []);
          return;
        }

        // Fetch cart for new checkout
        const [cartRes, spotsRes] = await Promise.all([
          fetch('/api/cart'),
          fetch('/api/safe-spots'),
        ]);

        const cartResult = await cartRes.json();
        const spotsResult = await spotsRes.json();

        if (cartResult.cartItems?.length > 0) {
          setCartData({
            cartItems: cartResult.cartItems,
            subtotalCentavos: cartResult.subtotalCentavos,
          });
        }
        setSafeSpots(spotsResult.spots || []);
      } catch (e) {
        console.error('Checkout fetch error:', e);
        setError(e instanceof Error ? e.message : 'Failed to load checkout data');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [orderId, buyNowListingId, buyNowQty]);

  // Fall back to cash if the seller is not eligible for online payment.
  useEffect(() => {
    if (cartData && !paymongoAvailable && paymentMethod === 'PAYMONGO') {
      setPaymentMethod('CASH_MEETUP');
    }
  }, [cartData, paymongoAvailable, paymentMethod]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f5faf6] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-[#16a34a]" />
      </div>
    );
  }

  if (!cartData || cartData.cartItems.length === 0) {
    return (
      <div className="min-h-screen bg-[#f5faf6] flex items-center justify-center px-4">
        <div className="text-center space-y-4 max-w-md">
          <div className="w-16 h-16 rounded-full bg-gray-100 mx-auto flex items-center justify-center">
            <Package2 className="w-8 h-8 text-gray-400" />
          </div>
          <h1 className="font-display text-xl font-bold text-[#0c1f13]">Nothing to checkout</h1>
          <p className="text-sm text-[#4b7a5e]">Your cart is empty. Add items before proceeding.</p>
          <Link
            href="/marketplace"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#16a34a] text-white font-semibold text-sm hover:bg-[#15803d] shadow-sm transition-colors"
          >
            Continue Shopping
          </Link>
        </div>
      </div>
    );
  }

  const subtotalCentavos = cartData.subtotalCentavos;
  const platformFeeBps = 0;
  const feeCentavos = Math.round(subtotalCentavos * platformFeeBps / 10000);
  const totalCentavos = subtotalCentavos + feeCentavos;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setProcessing(true);

    // Never use PayMongo unless it is enabled AND the seller qualifies (4.5★+).
    const method: 'PAYMONGO' | 'CASH_MEETUP' = paymongoAvailable ? paymentMethod : 'CASH_MEETUP';
    if (paymentMethod === 'PAYMONGO' && !paymongoAvailable) {
      setError('Online payment requires a seller with a 4.5★ trust score or above.');
      setProcessing(false);
      return;
    }

    try {
      // Validate meetup selection
      if (!selectedSpotId) {
        setError('Please select a meetup spot');
        setProcessing(false);
        return;
      }
      if (!meetupDate || !meetupTime) {
        setError('Please select meetup date and time');
        setProcessing(false);
        return;
      }

      const meetupAt = new Date(`${meetupDate}T${meetupTime}`);

      // Create order
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          buyNowListingId
            ? {
                listingId: buyNowListingId,
                qty: buyNowQty,
                meetupSpotId: selectedSpotId,
                meetupAt: meetupAt.toISOString(),
                paymentMethod: method,
              }
            : {
                cartItemIds: cartData.cartItems.map(item => item.id),
                meetupSpotId: selectedSpotId,
                meetupAt: meetupAt.toISOString(),
                paymentMethod: method,
              }
        ),
      });

      const result = await res.json();

      if (!res.ok) {
        throw new Error(result.error || 'Failed to create order');
      }

      if (result.needsPayment && result.order?.id) {
        // Redirect to PayMongo checkout
        const paymongoRes = await fetch('/api/paymongo/checkout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ orderId: result.order.id }),
        });

        const paymongoResult = await paymongoRes.json();
        if (paymongoResult.checkoutUrl) {
          window.location.href = paymongoResult.checkoutUrl;
        } else {
          throw new Error('Failed to create payment session');
        }
      } else {
        // Cash meetup - show meetup code
        setShowMeetupCode(result.order?.meetupCode || null);
        setStep(3);
      }
    } catch (e: any) {
      setError(e.message || 'Checkout failed. Please try again.');
    } finally {
      setProcessing(false);
    }
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-PH', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  };

  return (
    <div className="min-h-screen bg-[#f5faf6] px-4 py-8">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-6 flex items-center gap-4">
          <Link
            href={buyNowListingId ? `/marketplace/${buyNowListingId}` : '/cart'}
            className="p-2 text-[#4b7a5e] hover:text-[#16a34a] rounded-lg hover:bg-[#f0fdf4] transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="font-display text-2xl font-black text-[#0c1f13]">Checkout</h1>
            <p className="text-sm text-[#4b7a5e]">Review and confirm your order</p>
          </div>
        </div>

        {!showMeetupCode && (
          <>
            {/* Progress Steps */}
            <div className="mb-6 flex items-center gap-2">
              <div className={`flex-1 h-1.5 rounded-full ${step >= 1 ? 'bg-[#16a34a]' : 'bg-[#bbf7d0]'}`} />
              <div className={`w-8 h-8 rounded-full border-2 flex items-center justify-center text-xs font-bold ${step >= 1 ? 'border-[#16a34a] bg-white text-[#16a34a]' : 'border-[#bbf7d0] bg-white text-[#bbf7d0]'}`}>1</div>
              <div className={`flex-1 h-1.5 rounded-full ${step >= 2 ? 'bg-[#16a34a]' : 'bg-[#bbf7d0]'}`} />
              <div className={`w-8 h-8 rounded-full border-2 flex items-center justify-center text-xs font-bold ${step >= 2 ? 'border-[#16a34a] bg-white text-[#16a34a]' : 'border-[#bbf7d0] bg-white text-[#bbf7d0]'}`}>2</div>
              <div className={`flex-1 h-1.5 rounded-full ${step >= 3 ? 'bg-[#16a34a]' : 'bg-[#bbf7d0]'}`} />
              <div className={`w-8 h-8 rounded-full border-2 flex items-center justify-center text-xs font-bold ${step >= 3 ? 'border-[#16a34a] bg-white text-[#16a34a]' : 'border-[#bbf7d0] bg-white text-[#bbf7d0]'}`}>3</div>
            </div>
            <div className="flex justify-between text-xs text-[#4b7a5e] mb-8 px-2">
              <span className={step >= 1 ? 'font-semibold text-[#16a34a]' : ''}>Order Review</span>
              <span className={step >= 2 ? 'font-semibold text-[#16a34a]' : ''}>Meetup Details</span>
              <span className={step >= 3 ? 'font-semibold text-[#16a34a]' : ''}>Payment</span>
            </div>
          </>
        )}

        {error && (
          <div className="mb-6 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-2" role="alert">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            {error}
          </div>
        )}

        {showMeetupCode && (
          <div className="mb-6 p-6 rounded-2xl bg-gradient-to-br from-[#dcfce7] via-[#f0fdf4] to-white dark:from-[#0f2418] dark:via-[#143524] dark:to-[#122018] border border-[#16a34a] text-center space-y-4 animate-in zoom-in-95">
            <CheckCircle2 className="w-12 h-12 text-[#16a34a] mx-auto" />
            <h2 className="font-display text-2xl font-black text-[#0c1f13] dark:text-[#e8f3ec]">Order Confirmed!</h2>
            <p className="text-sm text-[#4b7a5e]">Your order is placed. Pay with cash at the meetup.</p>
            <div className="p-4 rounded-xl bg-white border border-[#bbf7d0] inline-block">
              <p className="text-xs text-[#4b7a5e] uppercase tracking-wider font-semibold">Your Handover Code</p>
              <p className="font-display font-black text-3xl text-[#15803d] font-mono-data tracking-widest">{showMeetupCode}</p>
              <p className="text-xs text-[#4b7a5e] mt-1">Show this 6-digit code to the seller at the meetup</p>
            </div>
            <p className="text-xs text-[#4b7a5e]">Didn&apos;t copy it? You can view or generate a new handover code anytime from your order details page.</p>
            <div className="text-xs text-[#4b7a5e] space-y-1">
              <p>Funds will be released after you confirm receipt</p>
              <p>Dispute within 72 hours if item doesn't match</p>
            </div>
            <Link
              href="/orders"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#16a34a] text-white font-semibold text-sm hover:bg-[#15803d] shadow-sm transition-colors"
            >
              View My Orders
            </Link>
          </div>
        )}

        {/* Step 1: Order Review */}
        {!showMeetupCode && step === 1 && (
          <div className="space-y-6 animate-in fade-in-0">
            <div className="bg-white rounded-2xl border border-[#bbf7d0] overflow-hidden">
              <div className="px-4 py-3 border-b border-[#bbf7d0]/60 bg-[#f5faf6]">
                <h2 className="font-display text-lg font-bold text-[#0c1f13]">Order Review</h2>
              </div>
              <div className="divide-y divide-[#bbf7d0]/60">
                {cartData.cartItems.map((item) => (
                  <div key={item.id} className="p-4 flex flex-col sm:flex-row gap-4">
                    <Link href={`/marketplace/${item.listing.id}`} className="flex-shrink-0">
                      <div className="relative w-20 h-20 rounded-xl overflow-hidden bg-gray-100">
                        <ListingThumbnail
                          media={item.listing.media}
                          title={item.listing.title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    </Link>
                    <div className="flex-1 min-w-0">
                      <Link href={`/marketplace/${item.listing.id}`} className="font-semibold text-sm text-[#0c1f13] hover:text-[#16a34a] line-clamp-1 block">
                        {item.listing.title}
                      </Link>
                      <p className="text-xs text-[#4b7a5e] mt-0.5">{item.listing.seller.fullName} · {item.listing.seller.courseOrDept}</p>
                      <p className="font-mono-data text-sm font-black text-[#15803d] mt-1">
                        {formatPHP(item.listing.priceCentavos)} × {item.qty}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono-data font-bold text-[#15803d]">
                        {formatPHP(item.listing.priceCentavos * item.qty)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-[#bbf7d0] p-4 space-y-2">
              <div className="flex justify-between text-sm text-[#4b7a5e]">
                <span>Subtotal ({cartData.cartItems.reduce((sum, i) => sum + i.qty, 0)} items)</span>
                <span className="font-semibold text-[#0c1f13]">{formatPHP(subtotalCentavos)}</span>
              </div>
              <div className="flex justify-between text-sm text-[#4b7a5e]">
                <span>Platform Fee</span>
                <span className="font-semibold text-[#0c1f13]">{formatPHP(feeCentavos)}</span>
              </div>
              <div className="border-t border-[#bbf7d0] pt-2 flex justify-between">
                <span className="font-display font-bold text-[#0c1f13]">Total</span>
                <span className="font-display font-black text-xl text-[#15803d]">{formatPHP(totalCentavos)}</span>
              </div>
            </div>

            <button
              onClick={() => setStep(2)}
              className="w-full py-3.5 px-4 rounded-xl bg-[#16a34a] text-white font-semibold text-base hover:bg-[#15803d] shadow-sm transition-colors flex items-center justify-center gap-2"
            >
              Continue to Meetup Details <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        )}

        {/* Step 2: Meetup Details */}
        {!showMeetupCode && step === 2 && (
          <div className="space-y-6 animate-in fade-in-0">
            <div className="bg-white rounded-2xl border border-[#bbf7d0] p-6 space-y-6">
              <h2 className="font-display text-lg font-bold text-[#0c1f13] flex items-center gap-2">
                <MapPin className="w-5 h-5 text-[#16a34a]" />
                Select Meetup Spot
              </h2>
              <p className="text-sm text-[#4b7a5e]">Choose a verified Safe Spot on campus for the handover</p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {safeSpots.map(spot => (
                  <label
                    key={spot.id}
                    className={cn(
                      'p-4 rounded-xl border-2 text-left cursor-pointer transition-all',
                      selectedSpotId === spot.id
                        ? 'border-[#16a34a] bg-[#f0fdf4]'
                        : 'border-[#bbf7d0] hover:border-[#16a34a] hover:bg-[#f0fdf4]'
                    )}
                  >
                    <input
                      type="radio"
                      name="meetupSpot"
                      value={spot.id}
                      checked={selectedSpotId === spot.id}
                      onChange={() => setSelectedSpotId(spot.id)}
                      className="sr-only"
                    />
                    <div className="flex items-start gap-3">
                      <div className="p-2 rounded-lg bg-[#dcfce7] shrink-0">
                        <MapPin className="w-5 h-5 text-[#16a34a]" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-semibold text-sm text-[#0c1f13]">{spot.name}</h3>
                        <p className="text-xs text-[#4b7a5e] mt-0.5 line-clamp-2">{spot.note}</p>
                        {spot.hours && (
                          <div className="flex items-center gap-1 text-[10px] text-[#4b7a5e] mt-1">
                            <Clock className="w-3 h-3" />
                            {spot.hours}
                          </div>
                        )}
                      </div>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-[#bbf7d0] p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-[#0c1f13] flex items-center gap-2">
                <Calendar className="w-5 h-5 text-[#16a34a]" />
                Select Meetup Date & Time
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="meetupDate" className="block text-sm font-medium text-[#0c1f13] mb-1.5">
                    Date <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    id="meetupDate"
                    value={meetupDate}
                    onChange={e => setMeetupDate(e.target.value)}
                    min={new Date().toISOString().split('T')[0]}
                    max={new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]}
                    className="w-full px-4 py-2.5 rounded-xl border border-[#bbf7d0] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="meetupTime" className="block text-sm font-medium text-[#0c1f13] mb-1.5">
                    Time <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="time"
                    id="meetupTime"
                    value={meetupTime}
                    onChange={e => setMeetupTime(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-[#bbf7d0] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]"
                    required
                  />
                </div>
              </div>

              <div className="p-3 rounded-xl bg-[#f0fdf4] border border-[#bbf7d0] text-xs text-[#15803d] flex items-start gap-2">
                <Clock className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  <strong className="block font-semibold">Safe Meetup Reminder:</strong>
                  Both parties must be present. The buyer shows the 6-digit code, seller enters it to confirm handover.
                  Guards at each spot can assist if needed.
                </span>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setStep(1)}
                className="flex-1 px-5 py-3 rounded-xl border border-[#bbf7d0] text-center text-sm font-semibold text-[#4b7a5e] hover:border-[#16a34a] hover:text-[#16a34a] transition-colors"
              >
                Back
              </button>
              <button
                onClick={() => setStep(3)}
                className="flex-1 px-5 py-3 rounded-xl bg-[#16a34a] text-white font-semibold text-base hover:bg-[#15803d] shadow-sm transition-colors flex items-center justify-center gap-2"
              >
                Continue to Payment <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Payment */}
        {!showMeetupCode && step === 3 && (
          <div className="space-y-6 animate-in fade-in-0">
            <div className="bg-white rounded-2xl border border-[#bbf7d0] p-6 space-y-6">
              <h2 className="font-display text-lg font-bold text-[#0c1f13] flex items-center gap-2">
                <Lock className="w-5 h-5 text-[#16a34a]" />
                Choose Payment Method
              </h2>

              {!paymongoAvailable && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-700 text-xs text-amber-800 dark:text-amber-200 leading-relaxed">
                  <strong className="font-semibold">PayMongo escrow is not available for this seller.</strong>{' '}
                  Online payment requires a seller trust score of 4.5★ or above
                  {sellerTrustScore !== null ? ` (this seller is ${sellerTrustScore.toFixed(1)}★)` : ''}.
                  Please use Cash at Meetup — the 6-digit handover code still protects both sides.
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {PAYMENT_METHODS.map(method => (
                  <label
                    key={method.value}
                    aria-disabled={method.disabled}
                    className={cn(
                      'p-5 rounded-xl border-2 transition-all',
                      method.disabled
                        ? 'border-[#bbf7d0] dark:border-[#26432f] bg-gray-50 dark:bg-[#243029] opacity-60 cursor-not-allowed'
                        : paymentMethod === method.value
                        ? 'border-[#16a34a] bg-[#f0fdf4] dark:bg-[#14251b] cursor-pointer'
                        : 'border-[#bbf7d0] hover:border-[#16a34a] hover:bg-[#f0fdf4] cursor-pointer'
                    )}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      value={method.value}
                      checked={paymentMethod === method.value}
                      onChange={() => setPaymentMethod(method.value)}
                      disabled={method.disabled}
                      className="sr-only"
                    />
                    <div className="flex items-center gap-4">
                      <div className="p-3 rounded-xl bg-[#dcfce7] shrink-0">
                        <method.icon className="w-6 h-6 text-[#16a34a]" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-sm text-[#0c1f13]">{method.label}</h3>
                        <p className="text-xs text-[#4b7a5e] mt-0.5">{method.desc}</p>
                      </div>
                    </div>
                  </label>
                ))}
              </div>

              {paymentMethod === 'PAYMONGO' && (
                <div className="p-4 rounded-xl bg-[#f0fdf4] border border-[#bbf7d0] space-y-2 text-sm text-[#15803d]">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span><strong>Protected by PayMongo Escrow:</strong> Your payment is held until you confirm receipt.</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Supported: GCash, Maya, GrabPay, Cards, QR Ph, Online Banking</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Auto-released after 72 hours if no action</span>
                  </div>
                </div>
              )}

              {paymentMethod === 'CASH_MEETUP' && (
                <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-2 text-sm text-amber-800">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span><strong>Less Protection:</strong> No escrow hold. Cash handed directly to seller.</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>Disputes harder to resolve without payment proof</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-amber-600" />
                    <span>Still requires 6-digit handover code at Safe Spot</span>
                  </div>
                </div>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-[#bbf7d0] p-4 space-y-2">
              <div className="flex justify-between text-sm text-[#4b7a5e]">
                <span>Subtotal</span>
                <span className="font-semibold text-[#0c1f13]">{formatPHP(subtotalCentavos)}</span>
              </div>
              <div className="flex justify-between text-sm text-[#4b7a5e]">
                <span>Platform Fee</span>
                <span className="font-semibold text-[#0c1f13]">{formatPHP(feeCentavos)}</span>
              </div>
              <div className="border-t border-[#bbf7d0] pt-2 flex justify-between">
                <span className="font-display font-bold text-[#0c1f13]">Total</span>
                <span className="font-display font-black text-xl text-[#15803d]">{formatPHP(totalCentavos)}</span>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setStep(2)}
                className="flex-1 px-5 py-3 rounded-xl border border-[#bbf7d0] text-center text-sm font-semibold text-[#4b7a5e] hover:border-[#16a34a] hover:text-[#16a34a] transition-colors"
              >
                Back
              </button>
              <button
                onClick={handleSubmit}
                disabled={processing}
                className={`flex-1 px-5 py-3.5 rounded-xl font-semibold text-base shadow-sm transition-all flex items-center justify-center gap-2 ${
                  processing
                    ? 'bg-[#16a34a]/70 text-white cursor-not-allowed'
                    : paymentMethod === 'PAYMONGO'
                    ? 'bg-[#16a34a] text-white hover:bg-[#15803d]'
                    : 'bg-[#052e16] text-white hover:bg-[#042211]'
                }`}
              >
                {processing ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Processing...
                  </>
                ) : paymentMethod === 'PAYMONGO' ? (
                  <>
                    <CreditCard className="w-5 h-5" />
                    Pay with PayMongo
                  </>
                ) : (
                  <>
                    <Smartphone className="w-5 h-5" />
                    Confirm Cash Meetup
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
export default function CheckoutPage() {
  return (
    <Suspense fallback={null}>
      <CheckoutPageContent />
    </Suspense>
  );
}
