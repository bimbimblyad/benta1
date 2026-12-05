import React from 'react';

export interface ThumbMedia {
  url: string;
  kind?: string | null;
}

interface ListingThumbnailProps {
  media?: ThumbMedia[] | null;
  title?: string;
  /** Sizing/object-fit classes for the media element. */
  className?: string;
  /** Load immediately instead of lazily (above-the-fold cards only). */
  eager?: boolean;
}

const VIDEO_EXTENSION = /\.(mp4|webm|mov|m4v|ogv)(?:[?#]|$)/i;

function isVideoMedia(media: ThumbMedia): boolean {
  return media.kind === 'VIDEO' || VIDEO_EXTENSION.test(media.url);
}

/**
 * The thumbnail every listing card uses. Uploaded media can be a video, and a
 * video URL cannot render inside an <img> — that left video listings with a
 * blank card while the detail page played the clip. Pick the first image, fall
 * back to the first video, and fall back to the placeholder when there is none.
 */
export function ListingThumbnail({ media, title, className, eager }: ListingThumbnailProps) {
  const items = (media ?? []).filter((item) => item && item.url);
  const image = items.find((item) => !isVideoMedia(item));
  const video = items.find(isVideoMedia);

  if (image) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={image.url}
        alt={title ?? ''}
        className={className}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
      />
    );
  }

  if (video) {
    return (
      <video
        // #t=0.1 makes the browser paint a frame instead of a black box.
        src={video.url.includes('#') ? video.url : `${video.url}#t=0.1`}
        className={className}
        muted
        playsInline
        preload="metadata"
        aria-label={title ? `${title} (video)` : 'Listing video'}
      />
    );
  }

  return (
    <div className="w-full h-full flex items-center justify-center text-4xl text-gray-300">📦</div>
  );
}
