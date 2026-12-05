'use client';

import { useState } from 'react';
import { Heart } from 'lucide-react';
import Link from 'next/link';
import EventLikeButton from '@/components/events/EventLikeButton';

export default function EventLikeSection({
  eventId,
  initialLiked,
  initialCount,
  avatars,
  hasMore,
  userId,
}: {
  eventId: string;
  initialLiked: boolean;
  initialCount: number;
  avatars: string[];
  hasMore: boolean;
  userId: string | null;
}) {
  const [count, setCount] = useState(Math.max(0, initialCount));

  const handleLikeChange = (_liked: boolean, nextCount: number) => {
    setCount(Math.max(0, nextCount));
  };

  const visibleAvatars = avatars.slice(0, 10);

  return (
    <div className="bg-white rounded-2xl border border-[#bbf7d0] p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h3 className="font-display text-lg font-bold text-[#0c1f13] flex items-center gap-2">
          <Heart className="w-5 h-5 text-rose-500 fill-rose-500" />
          Likes ({count})
        </h3>
        {userId ? (
          <EventLikeButton
            eventId={eventId}
            initialLiked={initialLiked}
            initialCount={initialCount}
            onChange={handleLikeChange}
          />
        ) : (
          <Link
            href={`/login?callbackUrl=/events/${eventId}`}
            className="inline-flex items-center gap-2 rounded-xl bg-[#16a34a] px-4 py-2 text-sm font-semibold text-white hover:bg-[#15803d] transition-colors"
          >
            <Heart className="w-4 h-4" />
            Sign in to like
          </Link>
        )}
      </div>

      {count > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {visibleAvatars.map((uid) => (
            <span
              key={uid}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-rose-50 text-rose-500 border-2 border-white shadow-sm"
              title="Liked this event"
            >
              <Heart className="h-4 w-4 fill-rose-500" />
            </span>
          ))}
          {hasMore && (
            <span className="inline-flex h-9 items-center rounded-full bg-gray-100 px-3 text-xs font-semibold text-gray-600">
              +{Math.max(0, count - visibleAvatars.length)} more
            </span>
          )}
        </div>
      )}
    </div>
  );
}
