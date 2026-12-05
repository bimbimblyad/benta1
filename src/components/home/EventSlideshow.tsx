'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  MapPin,
} from 'lucide-react';

export type HomeEvent = {
  id: string;
  title: string;
  description: string;
  type: string;
  startsAt: string;
  endsAt: string | null;
  locationTag: string;
  bannerUrl: string | null;
};

const TYPE_LABELS: Record<string, string> = {
  PRODUCT_LAUNCH: 'Product Launch',
  CAMPUS_PROMO: 'Campus Promotion',
};

function formatDate(value: string) {
  return new Date(value).toLocaleDateString('en-PH', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

function formatTime(value: string) {
  return new Date(value).toLocaleTimeString('en-PH', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function EventSlideshow({ events }: { events: HomeEvent[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    if (paused || events.length <= 1) return;
    const timer = setInterval(() => {
      setIndex((current) => (current + 1) % events.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [paused, index, events.length]);

  if (events.length === 0) return null;

  const go = (step: number) => {
    setIndex((current) => (current + step + events.length) % events.length);
  };

  return (
    <div
      className="relative w-full max-w-5xl mx-auto overflow-hidden rounded-2xl border border-white/20 bg-white/5 shadow-2xl shadow-emerald-950/40"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={(event) => {
        touchStartX.current = event.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(event) => {
        if (touchStartX.current === null) return;
        const delta = (event.changedTouches[0]?.clientX ?? touchStartX.current) - touchStartX.current;
        if (Math.abs(delta) > 50) go(delta < 0 ? 1 : -1);
        touchStartX.current = null;
      }}
      aria-roledescription="carousel"
      aria-label="Upcoming campus events"
    >
      <div className="relative h-[360px] sm:h-[340px] lg:h-[380px]">
        {events.map((event, position) => {
          const isActive = position === index;
          return (
            <div
              key={event.id}
              className={`absolute inset-0 transition-opacity duration-700 ${
                isActive ? 'opacity-100' : 'pointer-events-none opacity-0'
              }`}
              aria-hidden={!isActive}
            >
              {event.bannerUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={event.bannerUrl}
                  alt={event.title}
                  className="h-full w-full object-cover"
                  loading={position === 0 ? 'eager' : 'lazy'}
                />
              ) : (
                <div className="h-full w-full bg-gradient-to-br from-[#14532d] to-[#052e16]" />
              )}

              <div className="absolute inset-0 bg-gradient-to-t from-[#052e16]/95 via-[#052e16]/55 to-transparent" />

              <div className="absolute inset-x-0 bottom-0 p-5 sm:p-7 lg:p-9 text-left">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#86efac] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#052e16]">
                  <CalendarDays className="h-3 w-3" />
                  {TYPE_LABELS[event.type] ?? event.type}
                </span>

                <h2 className="mt-2.5 font-display text-xl sm:text-2xl lg:text-3xl font-black leading-tight text-white">
                  {event.title}
                </h2>
                <p className="mt-1.5 line-clamp-2 max-w-2xl text-xs sm:text-sm text-emerald-100/90">
                  {event.description}
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] sm:text-xs font-medium text-emerald-100/90">
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays className="h-3.5 w-3.5 text-[#86efac]" />
                    {formatDate(event.startsAt)} · {formatTime(event.startsAt)}
                    {event.endsAt ? ` – ${formatTime(event.endsAt)}` : ''}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-[#86efac]" />
                    {event.locationTag}
                  </span>
                </div>

                <Link
                  href={`/events/${event.id}`}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-[#052e16] hover:bg-[#86efac] transition-colors"
                >
                  View event
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          );
        })}

        {events.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => go(-1)}
              aria-label="Previous event"
              className="absolute left-3 top-1/2 z-10 hidden -translate-y-1/2 rounded-full bg-black/40 p-2 text-white backdrop-blur-sm hover:bg-black/60 transition-colors sm:block"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              aria-label="Next event"
              className="absolute right-3 top-1/2 z-10 hidden -translate-y-1/2 rounded-full bg-black/40 p-2 text-white backdrop-blur-sm hover:bg-black/60 transition-colors sm:block"
            >
              <ChevronRight className="h-5 w-5" />
            </button>

            <div className="absolute right-4 top-4 z-10 flex gap-1.5">
              {events.map((event, dot) => (
                <button
                  key={event.id}
                  type="button"
                  onClick={() => setIndex(dot)}
                  aria-label={`Go to event ${dot + 1}`}
                  className={`h-2 rounded-full transition-all ${
                    dot === index ? 'w-6 bg-white' : 'w-2 bg-white/50 hover:bg-white/80'
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
