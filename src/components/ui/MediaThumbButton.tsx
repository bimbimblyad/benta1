'use client';

import type { ReactNode } from 'react';

type MediaThumbButtonProps = {
  url: string;
  kind: 'image' | 'video';
  className?: string;
  ariaLabel: string;
  children: ReactNode;
};

export default function MediaThumbButton({
  url,
  kind,
  className,
  ariaLabel,
  children,
}: MediaThumbButtonProps) {
  const showMedia = () => {
    const main = document.getElementById('main-media');
    if (!main) return;
    if (kind === 'image') {
      (main as HTMLImageElement).src = url;
      return;
    }
    main.outerHTML = `<video src="${url}" class="w-full h-full object-cover" muted controls></video>`;
  };

  return (
    <button type="button" onClick={showMedia} className={className} aria-label={ariaLabel}>
      {children}
    </button>
  );
}
