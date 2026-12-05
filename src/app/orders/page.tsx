'use client';

import React, { useEffect, useState , Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { formatPHP } from '@/lib/utils';
import { useSession } from 'next-auth/react';
import {
  ShoppingBag,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Truck,
  RotateCcw,
  DollarSign,
  ShieldCheck,
  MapPin,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Eye,
  Star,
  MessageSquare,
  AlertTriangle,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { ListingThumbnail } from '@/components/marketplace/ListingThumbnail';
import { SafeAvatarImage } from '@/components/profile/SafeProfileImage';

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  PENDING_PAYMENT: { label: 'Pending Payment', color: 'bg-amber-100 text-amber-800', icon: <Clock className="w-3.5 h-3.5" /> },
  PAID_HELD: { label: 'Paid (Held in Escrow)', color: 'bg-blue-100 text-blue-800', icon: <ShieldCheck className="w-3.5 h-3.5" /> },
  READY_FOR_MEETUP: { label: 'Ready for Meetup', color: 'bg-purple-100 text-purple-800', icon: <MapPin className="w-3.5 h-3.5" /> },
  IN_PROGRESS: { label: 'In Progress', color: 'bg-indigo-100 text-indigo-800', icon: <Truck className="w-3.5 h-3.5" /> },
  DELIVERED: { label: 'Delivered', color: 'bg-teal-100 text-teal-800', icon: <CheckCircle2 className="w-3.5 h-3.5" /> },
  COMPLETED: { label: 'Completed', color: 'bg-[#dcfce7] text-[#15803d]', icon: <CheckCircle2 className="w-3.5 h-3.5" /> },
  CANCELLED: { label: 'Cancelled', color: 'bg-gray-100 text-gray-700', icon: <XCircle className="w-3.5 h-3.5" /> },
  EXPIRED: { label: 'Expired', color: 'bg-gray-100 text-gray-700', icon: <Clock className="w-3.5 h-3.5" /> },
  DISPUTED: { label: 'Disputed', color: 'bg-rose-100 text-rose-800', icon: <AlertTriangle className="w-3.5 h-3.5" /> },
  REFUND_PENDING: { label: 'Refund Pending', color: 'bg-orange-100 text-orange-800', icon: <RotateCcw className="w-3.5 h-3.5" /> },
  REFUNDED: { label: 'Refunded', color: 'bg-gray-100 text-gray-700', icon: <RotateCcw className="w-3.5 h-3.5" /> },
};

interface Order {
  id: string;
  orderNumber: string;
  status: string;
  subtotalCentavos: number;
  feeCentavos: number;
  totalCentavos: number;
  paymentMethod: string;
  meetupAt: string | null;
  meetupSpot: { id: string; name: string; note: string } | null;
  createdAt: string;
  completedAt: string | null;
  buyer: { id: string; fullName: string; email: string; avatarUrl: string | null; trustScore: number; courseOrDept: string };
  seller: { id: string; fullName: string; email: string; avatarUrl: string | null; trustScore: number; courseOrDept: string };
  items: Array<{
    id: string;
    qty: number;
    titleSnapshot: string;
    unitPriceCentavos: number;
    listing: { id: string; title: string; category: { name: string } | null; media: { url: string; kind: string }[] };
  }>;
  payments: Array<{ id: string; provider: string; method: string | null; status: string; amountCentavos: number; paidAt: string | null }>;
  dispute: { id: string; status: string } | null;
  review: { id: string; rating: number } | null;
}

function OrdersPageContent() {
  const searchParams = useSearchParams();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 0 });
  const [activeStatus, setActiveStatus] = useState<string>('All');

  useEffect(() => {
    fetchOrders();
  }, [searchParams, activeStatus, pagination.page]);

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('page', String(pagination.page));
      params.set('limit', String(pagination.limit));
      if (activeStatus !== 'All') params.set('status', activeStatus);

      const res = await fetch(`/api/orders?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setOrders(data.orders || []);
        setPagination(prev => ({ ...prev, total: data.pagination.total, totalPages: data.pagination.totalPages }));
      }
    } catch (e) {
      console.error('Failed to fetch orders:', e);
    } finally {
      setLoading(false);
    }
  };

  const getStatusConfig = (status: string) => STATUS_CONFIG[status] || { label: status, color: 'bg-gray-100 text-gray-700', icon: <ShoppingBag className="w-3.5 h-3.5" /> };

  return (
    <div className="min-h-screen bg-[#f5faf6] px-4 py-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="font-display text-2xl font-black text-[#0c1f13]">My Orders</h1>
            <p className="text-sm text-[#4b7a5e]">Track and manage your purchases and sales</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {['All', 'PENDING_PAYMENT', 'PAID_HELD', 'READY_FOR_MEETUP', 'IN_PROGRESS', 'DELIVERED', 'COMPLETED', 'DISPUTED', 'CANCELLED'].map(status => (
              <button
                key={status}
                onClick={() => { setActiveStatus(status); setPagination(p => ({ ...p, page: 1 })); }}
                className={cn(
                  'px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors',
                  activeStatus === status
                    ? 'bg-[#16a34a] text-white'
                    : 'bg-white text-[#4b7a5e] border border-[#bbf7d0] hover:border-[#16a34a] hover:text-[#16a34a]'
                )}
              >
                {status === 'All' ? 'All' : STATUS_CONFIG[status]?.label || status}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map(i => (
              <div key={i} className="bg-white rounded-2xl border border-[#bbf7d0] p-6 animate-pulse">
                <div className="flex gap-4">
                  <div className="w-20 h-20 rounded-xl bg-gray-100" />
                  <div className="flex-1 space-y-3">
                    <div className="h-4 bg-gray-100 rounded w-1/3" />
                    <div className="h-4 bg-gray-100 rounded w-1/4" />
                    <div className="h-4 bg-gray-100 rounded w-1/5" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : orders.length === 0 ? (
          <div className="text-center py-20 space-y-4">
            <ShoppingBag className="w-16 h-16 text-[#bbf7d0] mx-auto" />
            <h2 className="font-display text-xl font-bold text-[#0c1f13]">No orders yet</h2>
            <p className="text-sm text-[#4b7a5e] max-w-md mx-auto">
              {activeStatus !== 'All' ? 'No orders with this status.' : 'Start shopping to see your orders here!'}
            </p>
            <Link
              href="/marketplace"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#16a34a] text-white font-semibold text-sm hover:bg-[#15803d] shadow-sm transition-colors"
            >
              <ShoppingBag className="w-4 h-4" />
              Browse Marketplace
            </Link>
          </div>
        ) : (
          <>
            <div className="space-y-4">
              {orders.map(order => (
                <OrderCard key={order.id} order={order} />
              ))}
            </div>

            {/* Pagination */}
            {pagination.totalPages > 1 && (
              <nav className="flex items-center justify-center gap-2 mt-8" aria-label="Pagination">
                <button
                  onClick={() => setPagination(p => ({ ...p, page: p.page - 1 }))}
                  disabled={pagination.page === 1}
                  className={cn(
                    'px-4 py-2 rounded-xl border font-semibold text-sm transition-colors',
                    pagination.page === 1
                      ? 'border-[#bbf7d0]/50 text-[#bbf7d0] cursor-not-allowed'
                      : 'border-[#bbf7d0] text-[#4b7a5e] hover:border-[#16a34a] hover:text-[#16a34a]'
                  )}
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                <div className="flex items-center gap-1">
                  {Array.from({ length: Math.min(5, pagination.totalPages) }, (_, i) => {
                    let pageNum: number;
                    if (pagination.totalPages <= 5) pageNum = i + 1;
                    else if (pagination.page <= 3) pageNum = i + 1;
                    else if (pagination.page >= pagination.totalPages - 2) pageNum = pagination.totalPages - 4 + i;
                    else pageNum = pagination.page - 2 + i;
                    return (
                      <button
                        key={pageNum}
                        onClick={() => setPagination(p => ({ ...p, page: pageNum }))}
                        className={cn(
                          'w-10 h-10 rounded-xl font-semibold text-sm transition-colors flex items-center justify-center',
                          pagination.page === pageNum
                            ? 'bg-[#16a34a] text-white'
                            : 'border border-[#bbf7d0] text-[#4b7a5e] hover:border-[#16a34a] hover:text-[#16a34a]'
                        )}
                      >
                        {pageNum}
                      </button>
                    );
                  })}
                </div>

                <button
                  onClick={() => setPagination(p => ({ ...p, page: p.page + 1 }))}
                  disabled={pagination.page === pagination.totalPages}
                  className={cn(
                    'px-4 py-2 rounded-xl border font-semibold text-sm transition-colors',
                    pagination.page === pagination.totalPages
                      ? 'border-[#bbf7d0]/50 text-[#bbf7d0] cursor-not-allowed'
                      : 'border-[#bbf7d0] text-[#4b7a5e] hover:border-[#16a34a] hover:text-[#16a34a]'
                  )}
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </nav>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function OrderCard({ order }: { order: Order }) {
  const router = useRouter();
  const { data: session } = useSession();
  const currentUserId = (session?.user as any)?.id;
  const isAdmin = (session?.user as any)?.role === 'ADMIN';
  const statusConfig = STATUS_CONFIG[order.status] || STATUS_CONFIG.PENDING_PAYMENT;
  const isBuyer = !!currentUserId && (currentUserId === order.buyer.id || isAdmin) && currentUserId !== order.seller.id;
  const canReview = !!currentUserId && currentUserId === order.buyer.id && ['DELIVERED', 'COMPLETED'].includes(order.status) && !order.review;
  const primaryItem = order.items[0];
  const itemCount = (order.items || []).reduce((sum, item) => sum + (item.qty || 0), 0);

  return (
    <div
      role="link"
      tabIndex={0}
      onClick={() => router.push(`/orders/${order.id}`)}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); router.push(`/orders/${order.id}`); } }}
      className="block cursor-pointer"
    >
      <div className="bg-white rounded-2xl border border-[#bbf7d0] overflow-hidden hover:shadow-lg hover:border-[#16a34a] transition-all">
        <div className="p-4 sm:p-6">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-3">
              <span className="font-mono-data text-xs uppercase tracking-wider text-[#15803d] font-bold">
                Order {order.orderNumber}
              </span>
              <span className={cn('px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider flex items-center gap-1.5', statusConfig.color)}>
                {statusConfig.icon}
                {statusConfig.label}
              </span>
            </div>
            <div className="text-right">
              <p className="font-display font-black text-lg text-[#15803d]">{formatPHP(order.totalCentavos)}</p>
              <p className="text-xs text-[#4b7a5e]">{new Date(order.createdAt).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })}</p>
            </div>
          </div>

          {/* Items Preview */}
          <div className="flex gap-3 mb-4 overflow-x-auto pb-2">
            {order.items.slice(0, 3).map((item, idx) => {
              const listing = item.listing as any;
              const img = (
                <div className="w-20 h-20 rounded-xl overflow-hidden bg-gray-100">
                  <ListingThumbnail
                    media={listing?.media}
                    title={item.titleSnapshot}
                    className="w-full h-full object-cover"
                  />
                </div>
              );
              return (
                <div key={item.id} className="flex-shrink-0 relative">
                  {listing?.id ? (
                    <Link href={`/marketplace/${listing.id}`} className="block" onClick={(e) => e.stopPropagation()}>
                      {img}
                    </Link>
                  ) : (
                    img
                  )}
                  {idx === 2 && order.items.length > 3 && (
                    <div className="absolute inset-0 bg-black/50 flex items-center justify-center text-white text-xs font-semibold">
                      +{order.items.length - 3}
                    </div>
                  )}
                </div>
              );
            })}
            {order.items.length > 3 && (
              <span className="text-xs text-[#4b7a5e] pt-2">+{order.items.length - 3} more items</span>
            )}
          </div>

          {/* Counterparty & Meetup */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-[#bbf7d0]/60">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-[#16a34a] text-white font-bold text-xs flex items-center justify-center overflow-hidden shrink-0">
                {(() => {
                  const counterparty = isBuyer ? order.seller : order.buyer;
                  return (
                    <SafeAvatarImage
                      src={counterparty.avatarUrl}
                      userId={counterparty.id}
                      className="w-full h-full object-cover"
                      fallback={<span>{counterparty.fullName.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()}</span>}
                    />
                  );
                })()}
              </div>
              <div>
                <p className="font-medium text-sm text-[#0c1f13]">
                  {isBuyer ? `From ${order.seller.fullName}` : `To ${order.buyer.fullName}`}
                </p>
                <p className="text-xs text-[#4b7a5e]">{(order.items[0]?.listing as any)?.category?.name || 'Marketplace'}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {order.meetupSpot && (
                <span className="px-2.5 py-1 rounded-full bg-[#f0fdf4] text-[#16a34a] text-xs font-semibold flex items-center gap-1">
                  <MapPin className="w-3 h-3" />
                  {order.meetupSpot.name}
                </span>
              )}
              {order.meetupAt && (
                <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 text-xs font-semibold flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {new Date(order.meetupAt).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                </span>
              )}
              {order.status === 'PAID_HELD' && isBuyer && (
                <Link href={`/checkout?orderId=${order.id}`} onClick={(e) => e.stopPropagation()} className="px-3 py-1.5 rounded-full bg-[#16a34a] text-white text-xs font-semibold hover:bg-[#15803d] transition-colors">
                  Complete Checkout
                </Link>
              )}
              {canReview && (
                <Link href={`/orders/${order.id}/review`} onClick={(e) => e.stopPropagation()} className="px-3 py-1.5 rounded-full bg-amber-500 text-white text-xs font-semibold hover:bg-amber-600 transition-colors">
                  {order.status === 'DELIVERED' ? 'Leave Review' : 'Leave Feedback'}
                </Link>
              )}
              {order.review && (
                <span className="px-2.5 py-1 rounded-full bg-[#dcfce7] text-[#15803d] text-xs font-semibold flex items-center gap-1">
                  <Star className="w-3 h-3 fill-current" />
                  Reviewed {order.review.rating}/5
                </span>
              )}
              {order.dispute && (
                <span className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-700 text-xs font-semibold flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" />
                  Dispute
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
export default function OrdersPage() {
  return (
    <Suspense fallback={null}>
      <OrdersPageContent />
    </Suspense>
  );
}
