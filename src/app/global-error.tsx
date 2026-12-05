'use client';

import React, { useEffect } from 'react';

/**
 * After a rebuild/deploy the hashed JS chunks change. A tab that was opened
 * before the deploy can still request an old chunk and fail with a
 * ChunkLoadError. Reload once so it picks up the current build.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    if (/chunk|loading chunk/i.test(error.message || '')) {
      try {
        const key = 'ebentau-chunk-reload';
        const last = Number(sessionStorage.getItem(key) || 0);
        if (Date.now() - last > 3000) {
          sessionStorage.setItem(key, String(Date.now()));
          window.location.reload();
          return;
        }
      } catch {
        /* storage unavailable */
      }
    }
  }, [error]);

  return (
    <html lang="en" suppressHydrationWarning>
      <body style={{ margin: 0, fontFamily: 'system-ui, sans-serif', background: '#f5faf6', color: '#0c1f13' }}>
        <div style={{ maxWidth: 520, margin: '15vh auto', padding: 24, textAlign: 'center' }}>
          <h1 style={{ fontSize: 22, marginBottom: 8 }}>Something went wrong</h1>
          <p style={{ fontSize: 14, color: '#4b7a5e', marginBottom: 20 }}>
            The page could not load. Reloading usually fixes it.
          </p>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
            <button
              onClick={() => reset()}
              style={{ padding: '10px 18px', borderRadius: 10, border: '1px solid #bbf7d0', background: 'white', cursor: 'pointer' }}
            >
              Try again
            </button>
            <button
              onClick={() => window.location.reload()}
              style={{ padding: '10px 18px', borderRadius: 10, border: 0, background: '#16a34a', color: 'white', cursor: 'pointer' }}
            >
              Reload page
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
