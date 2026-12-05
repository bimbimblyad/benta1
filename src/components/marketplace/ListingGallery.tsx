'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Video } from 'lucide-react';

export interface GalleryMedia {
  id: string;
  url: string;
  kind: 'IMAGE' | 'VIDEO' | string;
  order: number;
}

interface ListingGalleryProps {
  media: GalleryMedia[];
  title: string;
}

/**
 * Image/video gallery with previous/next controls and clickable thumbnails.
 * Used on the listing detail page so buyers can browse every photo easily.
 */
export function ListingGallery({ media, title }: ListingGalleryProps) {
  const [index, setIndex] = useState(0);

  const count = media.length;
  const current = media[index];

  const goPrev = useCallback(() => {
    setIndex((i) => (i - 1 + count) % count);
  }, [count]);

  const goNext = useCallback(() => {
    setIndex((i) => (i + 1) % count);
  }, [count]);

  // Keyboard navigation when the main area is focused.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (count <= 1) return;
      if (e.key === 'ArrowLeft') goPrev();
      if (e.key === 'ArrowRight') goNext();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [count, goPrev, goNext]);

  // Keep index in range if the media list changes.
  useEffect(() => {
    if (index >= count) setIndex(0);
  }, [count, index]);

  if (!count) {
    return (
      <div className="aspect-[4/3] bg-gray-100 flex items-center justify-center text-6xl text-gray-300">
        📦
      </div>
    );
  }

  const isVideo = current?.kind === 'VIDEO';

  return (
    <div className="relative">
      {/* Main media */}
      <div
        className="relative aspect-[4/3] bg-gray-100 group"
        tabIndex={0}
        aria-roledescription="carousel"
        aria-label={`${title} gallery`}
      >
        {isVideo ? (
          <video
            key={current.id}
            src={current.url}
            className="w-full h-full object-contain bg-black"
            controls
            playsInline
          />
        ) : (
          <img
            key={current.id}
            src={current.url}
            alt={`${title} — image ${index + 1} of ${count}`}
            className="w-full h-full object-contain bg-gray-100"
          />
        )}

        {count > 1 && (
          <>
            <button
              type="button"
              onClick={goPrev}
              className="absolute left-2 sm:left-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-white/90 text-[#0c1f13] shadow-md border border-[#bbf7d0] hover:bg-white hover:border-[#16a34a] transition-all opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100"
              aria-label="Previous image"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={goNext}
              className="absolute right-2 sm:right-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-white/90 text-[#0c1f13] shadow-md border border-[#bbf7d0] hover:bg-white hover:border-[#16a34a] transition-all opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100"
              aria-label="Next image"
            >
              <ChevronRight className="w-5 h-5" />
            </button>

            <div className="absolute bottom-3 right-3 px-2.5 py-1 rounded-full bg-black/60 text-white text-xs font-semibold font-mono-data">
              {index + 1} / {count}
            </div>
          </>
        )}

        {isVideo && (
          <div className="absolute top-3 left-3 px-2 py-1 rounded-full bg-black/60 text-white text-[11px] font-semibold flex items-center gap-1 pointer-events-none">
            <Video className="w-3.5 h-3.5" />
            Video
          </div>
        )}
      </div>

      {/* Thumbnails */}
      {count > 1 && (
        <div className="p-4 border-t border-[#bbf7d0] overflow-x-auto">
          <div className="flex gap-2 min-w-max" role="tablist" aria-label="Gallery thumbnails">
            {media.map((item, i) => {
              const active = i === index;
              const thumbIsVideo = item.kind === 'VIDEO';
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setIndex(i)}
                  className={`relative w-20 h-20 rounded-lg overflow-hidden border-2 transition-colors flex-shrink-0 ${
                    active ? 'border-[#16a34a] ring-2 ring-[#16a34a]/30' : 'border-transparent hover:border-[#16a34a]'
                  }`}
                  aria-label={thumbIsVideo ? `View video ${i + 1}` : `View image ${i + 1}`}
                >
                  {thumbIsVideo ? (
                    <>
                      <video
                        // #t=0.1 paints the first frame so the strip is not blank.
                        src={item.url.includes('#') ? item.url : `${item.url}#t=0.1`}
                        className="w-full h-full object-cover"
                        muted
                        playsInline
                        preload="metadata"
                      />
                      <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                        <Video className="w-5 h-5 text-white" />
                      </div>
                    </>
                  ) : (
                    <img src={item.url} alt="" className="w-full h-full object-cover" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
