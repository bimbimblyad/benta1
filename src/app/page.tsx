import React from 'react';
import Link from 'next/link';
import EventSlideshow from '@/components/home/EventSlideshow';
import { getPublishedEvents, toHomeEvents } from '@/lib/events';
import {
  ShoppingBag,
  MessageSquare,
  GraduationCap,
  MapPin,
  Sparkles,
  ArrowRight,
  Star,
  Heart,
  Calendar,
} from 'lucide-react';
import { formatPHP } from '@/lib/utils';

const CATEGORIES = [
  { name: 'Books & Notes', slug: 'books', icon: '📚' },
  { name: 'Electronics', slug: 'electronics', icon: '💻' },
  { name: 'Uniforms & Wear', slug: 'uniforms', icon: '👕' },
  { name: 'Art & Crafts', slug: 'art-crafts', icon: '🎨' },
  { name: 'Campus Services', slug: 'services', icon: '⚡' },
  { name: 'Food & Treats', slug: 'food', icon: '🍱' },
  { name: 'Dorm Items', slug: 'dorm', icon: '📦' },
  { name: 'Peer Tutoring', slug: 'tutoring', icon: '🎓' },
  { name: 'Others', slug: 'others', icon: '🗂️' },
];

const FEATURED_PRODUCTS = [
  {
    id: 'prod-1',
    title: 'Calculus Early Transcendentals 8th Ed',
    priceCentavos: 45000,
    category: 'Books & Notes',
    seller: 'Marco Santos',
    course: 'BSIT 3A',
    trustScore: 4.9,
    imageUrl: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=600&auto=format&fit=crop&q=80',
    condition: 'Used – Good',
  },
  {
    id: 'prod-2',
    title: 'TAU Official Embroidered Polo Shirt (Medium)',
    priceCentavos: 35000,
    category: 'Uniforms & Wear',
    seller: 'Angela Cruz',
    course: 'BSA 2B',
    trustScore: 4.8,
    imageUrl: 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=600&auto=format&fit=crop&q=80',
    condition: 'New',
  },
  {
    id: 'prod-3',
    title: 'Casio fx-991ES Plus Scientific Calculator',
    priceCentavos: 85000,
    category: 'Electronics',
    seller: 'Christian Reyes',
    course: 'BSCE 4A',
    trustScore: 5.0,
    imageUrl: 'https://images.unsplash.com/photo-1594980596870-8aa52a78d8cd?w=600&auto=format&fit=crop&q=80',
    condition: 'Used – Good',
  },
  {
    id: 'prod-4',
    title: 'Handmade Crochet Sunflower Keychain',
    priceCentavos: 12000,
    category: 'Art & Crafts',
    seller: 'Bea Villanueva',
    course: 'BSHM 1A',
    trustScore: 4.7,
    imageUrl: 'https://images.unsplash.com/photo-1547949003-9792a18a2601?w=600&auto=format&fit=crop&q=80',
    condition: 'New',
  },
];

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const publishedEvents = await getPublishedEvents(4);
  const slideEvents = toHomeEvents(publishedEvents);

  return (
    <div className="space-y-16 pb-20">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-[#052e16] text-white pt-12 sm:pt-16 pb-14 sm:pb-20 px-4 sm:px-6 lg:px-8">
        <div
          className="absolute inset-0 opacity-15 pointer-events-none"
          style={{
            backgroundImage:
              'radial-gradient(circle at 15% 85%, #16a34a 0%, transparent 50%), radial-gradient(circle at 85% 15%, #15803d 0%, transparent 50%)',
          }}
        />

        <div className="relative max-w-4xl mx-auto text-center">
          <div className="mx-auto flex flex-col items-center space-y-5 sm:space-y-6">
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-black leading-[1.05] tracking-tight">
              Your campus. <br />
              <span className="text-[#86efac]">Your hustle.</span>
            </h1>

            <p className="text-sm sm:text-base lg:text-lg text-emerald-100/90 max-w-2xl mx-auto leading-relaxed">
              Trade textbooks, offer creative skills, request peer tutoring, or sell dorm essentials — safely, transparently, and exclusively within the Tarlac Agricultural University community.
            </p>

            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-center gap-3 pt-1 sm:pt-2">
              <Link
                href="/marketplace"
                className="px-6 py-3 rounded-xl bg-[#15803d] hover:bg-[#14532d] text-white font-semibold text-sm shadow-lg shadow-emerald-950/40 transition-all flex items-center justify-center gap-2"
              >
                <ShoppingBag className="w-4 h-4" />
                Explore Marketplace
              </Link>
              <Link
                href="/needs"
                className="px-6 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-sm border border-white/20 backdrop-blur-sm transition-all flex items-center justify-center gap-2"
              >
                <MessageSquare className="w-4 h-4" />
                Interactive Needs Board
              </Link>
            </div>

            {slideEvents.length > 0 && (
              <div className="mt-10 w-full">
                <p className="mb-3 flex items-center justify-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#86efac]">
                  <Calendar className="h-3.5 w-3.5" />
                  Upcoming Campus Events
                </p>
                <EventSlideshow events={slideEvents} />
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Category Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="font-mono-data text-xs uppercase tracking-wider text-[#15803d] font-bold">
              Browse by Department & Needs
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-black text-[#0c1f13] mt-1">
              Popular Categories
            </h2>
          </div>
          <Link
            href="/marketplace"
            className="text-sm font-semibold text-[#15803d] hover:text-[#14532d] flex items-center gap-1"
          >
            All categories <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
          {CATEGORIES.map((cat) => (
            <Link
              key={cat.slug}
              href={`/marketplace?category=${encodeURIComponent(cat.name)}`}
              className="p-4 rounded-xl bg-white border border-[#bbf7d0] hover:border-[#16a34a] hover:shadow-md transition-all flex items-center gap-3.5 group"
            >
              <span className="text-2xl group-hover:scale-110 transition-transform">
                {cat.icon}
              </span>
              <div>
                <h3 className="text-sm font-semibold text-[#0c1f13] group-hover:text-[#14532d] transition-colors">
                  {cat.name}
                </h3>
                <span className="text-[11px] text-[#4b7a5e]">Browse listings</span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured Marketplace Listings */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="font-mono-data text-xs uppercase tracking-wider text-[#15803d] font-bold">
              Trending now
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-black text-[#0c1f13] mt-1">
              Featured Products
            </h2>
          </div>
          <Link
            href="/login"
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#15803d] text-white hover:bg-[#14532d] shadow-sm transition-colors"
          >
            See More
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {FEATURED_PRODUCTS.map((prod, index) => {
            const initials = prod.seller
              .split(' ')
              .map((name) => name[0])
              .join('')
              .slice(0, 2);
            const avatarTone = [
              'bg-emerald-600',
              'bg-blue-600',
              'bg-amber-600',
              'bg-violet-600',
            ][index % 4];

            return (
              <div
                key={prod.id}
                className="group rounded-2xl bg-white border border-[#bbf7d0] overflow-hidden hover:shadow-lg transition-shadow flex flex-col"
              >
                <div className="relative overflow-hidden">
                  <img
                    src={prod.imageUrl}
                    alt={prod.title}
                    className="w-full h-44 object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <Link
                    href="/login"
                    aria-label="Save to wishlist"
                    className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/90 flex items-center justify-center shadow hover:scale-110 transition-transform"
                  >
                    <Heart className="w-4 h-4 text-[#4b7a5e]" />
                  </Link>
                  <span className="absolute top-3 left-3 text-xs font-semibold px-2.5 py-1 rounded-full bg-white/90 text-[#15803d]">
                    {prod.category}
                  </span>
                </div>

                <div className="p-3.5 flex-1 flex flex-col">
                  <p className="font-semibold text-sm leading-snug mb-1 text-[#0c1f13] line-clamp-2">
                    {prod.title}
                  </p>

                  <div className="flex items-center gap-1.5 mb-1.5">
                    <div className={`w-5 h-5 rounded-full flex items-center justify-center text-white text-[9px] font-bold ${avatarTone}`}>
                      {initials}
                    </div>
                    <span className="text-xs text-[#4b7a5e]">{prod.seller}</span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-xs text-[#4b7a5e]">{prod.condition}</span>
                    <span className="font-mono-data font-bold text-[#15803d]">
                      {formatPHP(prod.priceCentavos)}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 mt-1.5 text-xs text-[#4b7a5e]">
                    <span className="text-amber-500 tracking-tight">
                      {'★'.repeat(Math.max(1, Math.round(prod.trustScore)))}
                    </span>
                    <span className="ml-1">{prod.trustScore.toFixed(1)}</span>
                  </div>

                  <Link
                    href="/login"
                    className="mt-3 w-full text-white text-xs font-semibold py-2 rounded-full bg-[#052e16] hover:bg-[#0c1f13] transition-colors text-center"
                  >
                    Message Seller
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Whole-platform overview */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <span className="font-mono-data text-xs uppercase tracking-wider text-[#15803d] font-bold">
              One Campus, Everything Connected
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-black text-[#0c1f13] mt-1">
              A closer look at e-benTAU
            </h2>
            <p className="text-sm text-[#4b7a5e] mt-1 max-w-2xl">
              Browse the marketplace, ask for help, find a tutor, discover events, and meet up safely — all in one place built for TAU.
            </p>
          </div>
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#bbf7d0] text-xs font-semibold text-[#15803d] hover:bg-[#f0fdf4] transition-colors"
          >
            Sign in to explore
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            {
              title: 'Marketplace',
              description: 'Buy and sell textbooks, gadgets, uniforms, and more with verified students.',
              href: '/marketplace',
              icon: ShoppingBag,
              tint: 'bg-[#dcfce7] text-[#15803d]',
            },
            {
              title: 'Needs Board',
              description: 'Post what you need and receive proposals from classmates who can help.',
              href: '/needs',
              icon: MessageSquare,
              tint: 'bg-blue-50 text-blue-700',
            },
            {
              title: 'Peer Tutoring',
              description: 'Find approved tutors for concept reviews, study support, and exam prep help.',
              href: '/tutoring',
              icon: GraduationCap,
              tint: 'bg-amber-50 text-amber-700',
            },
            {
              title: 'Campus Events',
              description: 'Discover product launches, campus promotions, and student activities.',
              href: '/events',
              icon: Calendar,
              tint: 'bg-violet-50 text-violet-700',
            },
            {
              title: 'Safe Meetup Map',
              description: 'Choose verified campus handover spots and complete meetups with a 6-digit code.',
              href: '/safe-map',
              icon: MapPin,
              tint: 'bg-teal-50 text-teal-700',
            },
            {
              title: 'AI Campus Assistant',
              description: 'Ask about platform features, policies, payments, and safety in seconds.',
              href: '/assistant',
              icon: Sparkles,
              tint: 'bg-rose-50 text-rose-700',
            },
          ].map((item) => (
            <Link
              key={item.title}
              href={item.href}
              className="group p-5 rounded-2xl bg-white border border-[#bbf7d0] hover:border-[#16a34a] hover:shadow-md transition-all"
            >
              <div className={`inline-grid place-items-center w-10 h-10 rounded-xl ${item.tint}`}>
                <item.icon className="w-5 h-5" />
              </div>
              <h3 className="font-display text-base font-bold text-[#0c1f13] mt-3 flex items-center justify-between gap-2">
                {item.title}
                <ArrowRight className="w-4 h-4 text-[#16a34a] group-hover:translate-x-1 transition-transform" />
              </h3>
              <p className="text-xs text-[#4b7a5e] mt-1 leading-relaxed">{item.description}</p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
