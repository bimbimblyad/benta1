'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { formatPHP } from '@/lib/utils';
import {
  ShoppingBag,
  DollarSign,
  Eye,
  Clock,
  TrendingUp,
  Star,
  Heart,
  Package2,
  Plus,
  Edit,
  Trash2,
  ShieldCheck,
  AlertTriangle,
  Loader2,
  ChevronLeft,
  Filter,
  X,
  MapPin,
  CheckCircle2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { ListingThumbnail } from '@/components/marketplace/ListingThumbnail';

interface SellerListing {
  id: string;
  title: string;
  type: string;
  condition: string;
  priceCentavos: number;
  stock: number;
  slots: number;
  status: string;
  views: number;
  createdAt: string;
  rejectionReason: string | null;
  category: { name: string };
  media: { url: string; kind: string }[];
  _count: { orderItems: number; favorites: number };
}

interface SellerStats {
  totalListings: number;
  activeListings: number;
  pendingReviewListings: number;
  totalSales: number;
  totalViews: number;
  totalRevenue: number;
  avgTrustScore: number;
}

interface OrderSummary {
  id: string;
  orderNumber: string;
  status: string;
  totalCentavos: number;
  createdAt: string;
  items: Array<{ titleSnapshot: string; qty: number }>;
}

export default function SellerDashboardPage() {
  const [stats, setStats] = useState<SellerStats | null>(null);
  const [listings, setListings] = useState<SellerListing[]>([]);
  const [recentOrders, setRecentOrders] = useState<OrderSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'overview' | 'listings' | 'orders'>('overview');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [deleting, setDeleting] = useState<string | null>(null);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      const [statsRes, listingsRes, ordersRes] = await Promise.all([
        fetch('/api/dashboard/seller/stats'),
        fetch('/api/dashboard/seller/listings?limit=20'),
        fetch('/api/dashboard/seller/orders?limit=5'),
      ]);

      if (statsRes.ok) setStats(await statsRes.json());
      if (listingsRes.ok) {
        const data = await listingsRes.json();
        setListings(data.listings || []);
      }
      if (ordersRes.ok) {
        const data = await ordersRes.json();
        setRecentOrders(data.orders || []);
      }
    } catch (e) {
      console.error('Failed to fetch dashboard:', e);
    } finally {
      setLoading(false);
    }
  };

  const deleteListing = async (id: string) => {
    if (!confirm('Are you sure you want to delete this listing?')) return;
    setDeleting(id);
    try {
      const res = await fetch(`/api/listings/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setListings(prev => prev.filter(l => l.id !== id));
        fetchDashboardData(); // Refresh stats
      }
    } catch (e) {
      console.error('Delete failed:', e);
    } finally {
      setDeleting(null);
    }
  };

  const getStatusConfig = (status: string) => {
    const configs: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
      ACTIVE: { label: 'Active', color: 'bg-[#dcfce7] text-[#15803d]', icon: <ShieldCheck className="w-3.5 h-3.5" /> },
      PENDING_REVIEW: { label: 'Pending Review', color: 'bg-amber-100 text-amber-800', icon: <Clock className="w-3.5 h-3.5" /> },
      REJECTED: { label: 'Needs Changes', color: 'bg-rose-100 text-rose-700', icon: <AlertTriangle className="w-3.5 h-3.5" /> },
      DRAFT: { label: 'Draft', color: 'bg-gray-100 text-gray-700', icon: <Clock className="w-3.5 h-3.5" /> },
      HIDDEN: { label: 'Hidden', color: 'bg-amber-100 text-amber-700', icon: <Eye className="w-3.5 h-3.5" /> },
      SOLD_OUT: { label: 'Sold Out', color: 'bg-rose-100 text-rose-700', icon: <AlertTriangle className="w-3.5 h-3.5" /> },
      REMOVED: { label: 'Removed', color: 'bg-gray-100 text-gray-500', icon: <X className="w-3.5 h-3.5" /> },
    };
    return configs[status] || { label: status, color: 'bg-gray-100 text-gray-700', icon: <Package2 className="w-3.5 h-3.5" /> };
  };

  const filteredListings = listings.filter(l => statusFilter === 'All' || l.status === statusFilter);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f5faf6] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-[#16a34a]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f5faf6] px-4 py-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <Link href="/marketplace" className="p-2 text-[#4b7a5e] hover:text-[#16a34a] rounded-lg hover:bg-[#f0fdf4] transition-colors">
            <ChevronLeft className="w-5 h-5" />
          </Link>
          <div>
            <div className="flex items-center gap-2 mb-1">
              <h1 className="font-display text-2xl font-black text-[#0c1f13]">Seller Dashboard</h1>
              <span className="px-2.5 py-1 rounded-full bg-[#dcfce7] text-[#15803d] text-xs font-bold uppercase tracking-wider font-mono-data">
                Verified Seller
              </span>
            </div>
            <p className="text-sm text-[#4b7a5e]">Manage your listings, track sales, and grow your business</p>
          </div>
          <Link
            href="/sell/new"
            className="px-5 py-2.5 rounded-xl bg-[#16a34a] text-white font-semibold text-sm hover:bg-[#15803d] shadow-sm transition-colors flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            New Listing
          </Link>
        </div>

        {/* Tabs */}
        <div className="mb-6 flex items-center gap-1 border-b border-[#bbf7d0]">
          {(['overview', 'listings', 'orders'] as const).map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={cn(
                'px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors',
                activeTab === tab
                  ? 'border-[#16a34a] text-[#16a34a]'
                  : 'border-transparent text-[#4b7a5e] hover:text-[#0c1f13]'
              )}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </div>

        {activeTab === 'overview' && stats && (
          <>
            {/* Stats Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
              <StatCard label="Total Listings" value={stats.totalListings} icon={<Package2 className="w-6 h-6" />} color="bg-[#dcfce7] text-[#15803d]" />
              <StatCard label="Active Listings" value={stats.activeListings} icon={<ShieldCheck className="w-6 h-6" />} color="bg-blue-100 text-blue-700" />
              <StatCard label="Pending Review" value={stats.pendingReviewListings ?? 0} icon={<Clock className="w-6 h-6" />} color="bg-amber-100 text-amber-700" />
              <StatCard label="Total Sales" value={stats.totalSales} icon={<ShoppingBag className="w-6 h-6" />} color="bg-purple-100 text-purple-700" />
              <StatCard label="Revenue" value={formatPHP(stats.totalRevenue)} icon={<DollarSign className="w-6 h-6" />} color="bg-[#dcfce7] text-[#15803d]" />
            </div>

            {/* Quick Actions */}
            <div className="bg-white rounded-2xl border border-[#bbf7d0] p-6">
              <h2 className="font-display text-lg font-bold text-[#0c1f13] mb-4 flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-[#16a34a]" />
                Quick Actions
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <Link href="/sell/new" className="p-4 rounded-xl border border-[#bbf7d0] hover:border-[#16a34a] hover:bg-[#f0fdf4] transition-colors text-center space-y-2">
                  <Plus className="w-8 h-8 text-[#16a34a] mx-auto" />
                  <span className="font-semibold text-sm text-[#0c1f13]">New Listing</span>
                </Link>
                <Link href="/dashboard/seller?tab=listings" className="p-4 rounded-xl border border-[#bbf7d0] hover:border-[#16a34a] hover:bg-[#f0fdf4] transition-colors text-center space-y-2">
                  <Eye className="w-8 h-8 text-[#16a34a] mx-auto" />
                  <span className="font-semibold text-sm text-[#0c1f13]">Manage Listings</span>
                </Link>
                <Link href="/orders" className="p-4 rounded-xl border border-[#bbf7d0] hover:border-[#16a34a] hover:bg-[#f0fdf4] transition-colors text-center space-y-2">
                  <ShoppingBag className="w-8 h-8 text-[#16a34a] mx-auto" />
                  <span className="font-semibold text-sm text-[#0c1f13]">View Orders</span>
                </Link>
                <Link href="/favorites" className="p-4 rounded-xl border border-[#bbf7d0] hover:border-[#15803d] hover:bg-[#f0fdf4] transition-colors text-center space-y-2">
                  <Heart className="w-8 h-8 text-[#15803d] mx-auto" />
                  <span className="font-semibold text-sm text-[#0c1f13]">Wishlist</span>
                </Link>
              </div>
            </div>
          </>
        )}

        {activeTab === 'listings' && (
          <>
            <div className="bg-white rounded-2xl border border-[#bbf7d0] p-4 mb-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <h2 className="font-display text-lg font-bold text-[#0c1f13]">Your Listings ({listings.length})</h2>
                <div className="flex flex-wrap gap-2">
                  {['All', 'ACTIVE', 'PENDING_REVIEW', 'REJECTED', 'DRAFT', 'HIDDEN', 'SOLD_OUT'].map(status => (
                    <button
                      key={status}
                      onClick={() => setStatusFilter(status)}
                      className={cn(
                        'px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors',
                        statusFilter === status
                          ? 'bg-[#16a34a] text-white'
                          : 'bg-white text-[#4b7a5e] border border-[#bbf7d0] hover:border-[#16a34a] hover:text-[#16a34a]'
                      )}
                    >
                      {status === 'All' ? 'All' : getStatusConfig(status).label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {filteredListings.length === 0 ? (
              <div className="text-center py-16">
                <Package2 className="w-12 h-12 text-[#bbf7d0] mx-auto mb-3" />
                <h3 className="font-display text-xl font-bold text-[#0c1f13]">No listings yet</h3>
                <p className="text-sm text-[#4b7a5e] mt-1">Create your first listing to start selling</p>
                <Link href="/sell/new" className="mt-4 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#16a34a] text-white font-semibold text-sm hover:bg-[#15803d] shadow-sm transition-colors">
                  <Plus className="w-4 h-4" />
                  Create Listing
                </Link>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredListings.map(listing => (
                  <SellerListingCard key={listing.id} listing={listing} onDelete={deleteListing} deleting={deleting} />
                ))}
              </div>
            )}
          </>
        )}

        {activeTab === 'orders' && (
          <>
            <div className="bg-white rounded-2xl border border-[#bbf7d0] p-4 mb-6">
              <h2 className="font-display text-lg font-bold text-[#0c1f13]">Recent Orders ({recentOrders.length})</h2>
            </div>
            {recentOrders.length === 0 ? (
              <div className="text-center py-16">
                <ShoppingBag className="w-12 h-12 text-[#bbf7d0] mx-auto mb-3" />
                <h3 className="font-display text-xl font-bold text-[#0c1f13]">No orders yet</h3>
                <p className="text-sm text-[#4b7a5e] mt-1">Your sales will appear here</p>
              </div>
            ) : (
              <div className="space-y-4">
                {recentOrders.map(order => (
                  <OrderSummaryCard key={order.id} order={order} />
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function StatCard({ label, value, icon, color }: { label: string; value: number | string; icon: React.ReactNode; color: string }) {
  return (
    <div className="p-6 rounded-2xl bg-white border border-[#bbf7d0] shadow-sm">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs text-[#4b7a5e] uppercase tracking-wider font-semibold">{label}</p>
          <p className="font-display font-black text-3xl text-[#0c1f13] mt-1">{value}</p>
        </div>
        <div className={`p-3 rounded-xl ${color}`}>{icon}</div>
      </div>
    </div>
  );
}

function getStatusConfig(status: string) {
  const configs: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
    ACTIVE: { label: 'Active', color: 'bg-[#dcfce7] text-[#15803d]', icon: <ShieldCheck className="w-3.5 h-3.5" /> },
    PENDING_REVIEW: { label: 'Pending Review', color: 'bg-amber-100 text-amber-800', icon: <Clock className="w-3.5 h-3.5" /> },
    REJECTED: { label: 'Needs Changes', color: 'bg-rose-100 text-rose-700', icon: <AlertTriangle className="w-3.5 h-3.5" /> },
    DRAFT: { label: 'Draft', color: 'bg-gray-100 text-gray-700', icon: <Clock className="w-3.5 h-3.5" /> },
    HIDDEN: { label: 'Hidden', color: 'bg-amber-100 text-amber-700', icon: <Eye className="w-3.5 h-3.5" /> },
    SOLD_OUT: { label: 'Sold Out', color: 'bg-rose-100 text-rose-700', icon: <AlertTriangle className="w-3.5 h-3.5" /> },
    REMOVED: { label: 'Removed', color: 'bg-gray-100 text-gray-500', icon: <X className="w-3.5 h-3.5" /> },
  };
  return configs[status] || { label: status, color: 'bg-gray-100 text-gray-700', icon: <Package2 className="w-3.5 h-3.5" /> };
}

function SellerListingCard({ listing, onDelete, deleting }: { listing: SellerListing; onDelete: (id: string) => void; deleting: string | null }) {
  const statusConfig = getStatusConfig(listing.status);

  return (
    <div className="bg-white rounded-2xl border border-[#bbf7d0] overflow-hidden hover:shadow-lg hover:border-[#16a34a] transition-all">
      <div className="p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <Link href={`/marketplace/${listing.id}`} className="flex-shrink-0">
            <div className="relative w-20 h-20 rounded-xl overflow-hidden bg-gray-100">
              <ListingThumbnail
                media={listing.media}
                title={listing.title}
                className="w-full h-full object-cover"
              />
            </div>
          </Link>
          <div className="flex-1 min-w-0 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex-1 min-w-0">
              <Link href={`/marketplace/${listing.id}`} className="font-semibold text-base text-[#0c1f13] hover:text-[#16a34a] transition-colors line-clamp-1 block">
                {listing.title}
              </Link>
              <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs text-[#4b7a5e]">
                <span className="px-2 py-0.5 rounded-full bg-[#dcfce7] text-[#15803d] font-semibold">{listing.category.name}</span>
                <span className="px-2 py-0.5 rounded-full bg-[#f0fdf4] text-[#15803d] font-semibold">{listing.condition.replace('_', ' ')}</span>
                <span className={cn('px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider font-mono-data flex items-center gap-1.5', statusConfig.color)}>
                  {statusConfig.icon}
                  {statusConfig.label}
                </span>
              </div>
              <div className="flex items-center gap-4 mt-2 text-sm text-[#4b7a5e]">
                <span className="flex items-center gap-1"><Eye className="w-3.5 h-3.5" /> {listing.views} views</span>
                <span className="flex items-center gap-1"><Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" /> {listing._count.favorites} saves</span>
                <span className="flex items-center gap-1"><ShoppingBag className="w-3.5 h-3.5" /> {listing._count.orderItems} sales</span>
              </div>
              {listing.status === 'PENDING_REVIEW' && (
                <p className="mt-2 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                  Waiting for admin approval — buyers cannot see this listing yet.
                </p>
              )}
              {listing.status === 'REJECTED' && (
                <p className="mt-2 text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1.5">
                  Admin feedback: {listing.rejectionReason || 'Please update the details and resubmit.'}
                </p>
              )}
            </div>
            <div className="flex flex-col sm:flex-row items-end sm:items-center justify-end gap-3">
              <div className="text-right">
                <p className="font-mono-data text-lg font-black text-[#15803d]">{formatPHP(listing.priceCentavos)}</p>
                <p className="text-xs text-[#4b7a5e]">{listing.type === 'PRODUCT' ? `${listing.stock} in stock` : `${listing.slots > 0 ? listing.slots : 'Unlimited'} slots`}</p>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  href={`/sell/${listing.id}/edit`}
                  className="px-3 py-2 rounded-xl border border-[#bbf7d0] text-[#4b7a5e] text-sm font-semibold hover:border-[#16a34a] hover:text-[#16a34a] transition-colors flex items-center gap-2"
                >
                  <Edit className="w-4 h-4" />
                  Edit
                </Link>
                {deleting === listing.id ? (
                  <button disabled className="px-3 py-2 rounded-xl bg-gray-100 text-gray-400 text-sm font-semibold cursor-not-allowed">
                    <Loader2 className="w-4 h-4 animate-spin" />
                  </button>
                ) : (
                  <button
                    onClick={() => onDelete(listing.id)}
                    className="px-3 py-2 rounded-xl border border-rose-300 text-rose-600 text-sm font-semibold hover:bg-rose-50 transition-colors flex items-center gap-2"
                  >
                    <Trash2 className="w-4 h-4" />
                    Delete
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function OrderSummaryCard({ order }: { order: OrderSummary }) {
  const STATUS_CONFIG: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
    PENDING_PAYMENT: { label: 'Pending', color: 'bg-amber-100 text-amber-800', icon: <Clock className="w-3.5 h-3.5" /> },
    PAID_HELD: { label: 'Paid', color: 'bg-blue-100 text-blue-800', icon: <ShieldCheck className="w-3.5 h-3.5" /> },
    READY_FOR_MEETUP: { label: 'Ready', color: 'bg-purple-100 text-purple-800', icon: <MapPin className="w-3.5 h-3.5" /> },
    IN_PROGRESS: { label: 'In Progress', color: 'bg-indigo-100 text-indigo-800', icon: <Package2 className="w-3.5 h-3.5" /> },
    DELIVERED: { label: 'Delivered', color: 'bg-teal-100 text-teal-800', icon: <CheckCircle2 className="w-3.5 h-3.5" /> },
    COMPLETED: { label: 'Complete', color: 'bg-[#dcfce7] text-[#15803d]', icon: <CheckCircle2 className="w-3.5 h-3.5" /> },
    CANCELLED: { label: 'Cancelled', color: 'bg-gray-100 text-gray-700', icon: <X className="w-3.5 h-3.5" /> },
    DISPUTED: { label: 'Disputed', color: 'bg-rose-100 text-rose-800', icon: <AlertTriangle className="w-3.5 h-3.5" /> },
  };
  const statusConfig = STATUS_CONFIG[order.status] || { label: order.status, color: 'bg-gray-100 text-gray-700', icon: <Package2 className="w-3.5 h-3.5" /> };

  return (
    <Link href={`/orders/${order.id}`} className="block">
      <div className="bg-white rounded-2xl border border-[#bbf7d0] overflow-hidden hover:shadow-lg hover:border-[#16a34a] transition-all">
        <div className="p-4 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="font-mono-data text-xs uppercase tracking-wider text-[#15803d] font-bold">
                {order.items[0]?.titleSnapshot || 'Order'}
                {order.items.length > 1 ? ` +${order.items.length - 1} more` : ''}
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
          <div className="pt-4 border-t border-[#bbf7d0]/60 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {order.items.slice(0, 2).map((item, idx) => (
                <span key={idx} className="px-2.5 py-1 rounded-full bg-[#f0fdf4] text-[#16a34a] text-xs font-semibold">
                  {item.titleSnapshot} × {item.qty}
                </span>
              ))}
              {order.items.length > 2 && (
                <span className="px-2.5 py-1 rounded-full bg-gray-100 text-gray-600 text-xs font-semibold">
                  +{order.items.length - 2} more
                </span>
              )}
            </div>
            <Link href={`/orders/${order.id}`} className="px-3 py-1.5 rounded-xl bg-[#16a34a] text-white text-xs font-semibold hover:bg-[#15803d] transition-colors">
              View Details
            </Link>
          </div>
        </div>
      </div>
    </Link>
  );
}