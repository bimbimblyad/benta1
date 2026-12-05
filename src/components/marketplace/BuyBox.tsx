'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ShoppingBag,
  Heart,
  Share2,
  Truck,
  Calendar,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Copy,
  Link2,
} from 'lucide-react';

interface BuyBoxProps {
  listingId: string;
  title: string;
  /** PRODUCT or SERVICE */
  type: string;
  /** ListingStatus */
  status: string;
  stock: number;
  initialFavorited: boolean;
  initialInCart: boolean;
}

type Message = { text: string; error: boolean; href?: string };

/**
 * The marketplace buy box. Every control here calls a real API — these buttons
 * used to be inert markup on a server component.
 */
export function BuyBox({
  listingId,
  title,
  type,
  status,
  stock,
  initialFavorited,
  initialInCart,
}: BuyBoxProps) {
  const router = useRouter();

  const [inCart, setInCart] = useState(initialInCart);
  const [favorited, setFavorited] = useState(initialFavorited);
  const [busy, setBusy] = useState<null | 'cart' | 'buy' | 'favorite'>(null);
  const [message, setMessage] = useState<Message | null>(null);
  const [showShare, setShowShare] = useState(false);
  const [copied, setCopied] = useState(false);
  const [canNativeShare, setCanNativeShare] = useState(false);

  useEffect(() => {
    setCanNativeShare(typeof navigator !== 'undefined' && typeof navigator.share === 'function');
  }, []);

  useEffect(() => {
    setFavorited(initialFavorited);
  }, [initialFavorited]);

  useEffect(() => {
    let active = true;
    const syncFavorite = async () => {
      try {
        const res = await fetch(`/api/favorites?listingId=${encodeURIComponent(listingId)}`, {
          cache: 'no-store',
        });
        if (!res.ok) return;
        const data = await res.json().catch(() => ({}));
        if (active && typeof data.favorited === 'boolean') setFavorited(data.favorited);
      } catch {
        // ignore - keep current state
      }
    };

    syncFavorite();
    const onFocus = () => { void syncFavorite(); };
    const onVisible = () => { if (document.visibilityState === 'visible') void syncFavorite(); };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      active = false;
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [listingId]);

  const isService = type === 'SERVICE';
  // Services have no stock counter (slots === 0 means "unlimited"), products do.
  const available = status === 'ACTIVE' && (isService || stock > 0);

  const addToCart = async () => {
    const res = await fetch('/api/cart', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ listingId, qty: 1 }),
    });

    if (res.status === 401) {
      router.push(`/login?callbackUrl=${encodeURIComponent(`/marketplace/${listingId}`)}`);
      return false;
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Could not add this item to your cart');

    setInCart(true);
    router.refresh();
    return true;
  };

  const handleAddToCart = async () => {
    setBusy('cart');
    setMessage(null);
    try {
      if (inCart) {
        setMessage({ text: 'Already in your cart.', error: false, href: '/cart' });
        return;
      }
      await addToCart();
      setMessage({ text: 'Added to cart.', error: false, href: '/cart' });
    } catch (error: any) {
      setMessage({ text: error.message, error: true });
    } finally {
      setBusy(null);
    }
  };

  const handleBuyNow = () => {
    setBusy('buy');
    setMessage(null);
    // Buy Now checks out this listing only. It never adds to (or reads from) the
    // cart, so anything already in the cart stays there and is not ordered.
    router.push(`/checkout?listingId=${encodeURIComponent(listingId)}&qty=1`);
  };

  const handleFavorite = async () => {
    setBusy('favorite');
    setMessage(null);

    const next = !favorited;
    setFavorited(next); // optimistic

    try {
      const res = await fetch('/api/favorites', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ listingId }),
      });

      if (res.status === 401) {
        setFavorited(!next);
        router.push(`/login?callbackUrl=${encodeURIComponent(`/marketplace/${listingId}`)}`);
        return;
      }

      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not save this item');

      setFavorited(!!data.favorited);
      setMessage({
        text: data.favorited ? 'Added to your wishlist.' : 'Removed from your wishlist.',
        error: false,
        href: data.favorited ? '/favorites' : undefined,
      });
      router.refresh();
    } catch (error: any) {
      setFavorited(!next);
      setMessage({ text: error.message, error: true });
    } finally {
      setBusy(null);
    }
  };

  const [shareUrl, setShareUrl] = useState(`/marketplace/${listingId}`);
  const shareText = `Check out "${title}" on e-benTAU`;

  useEffect(() => {
    setShareUrl(`${window.location.origin}/marketplace/${listingId}`);
  }, [listingId]);

  const handleCopyLink = async () => {
    setMessage(null);
    const url = shareUrl.startsWith('http') ? shareUrl : `${window.location.origin}${shareUrl}`;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = url;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        textarea.style.left = '-9999px';
        document.body.appendChild(textarea);
        textarea.select();
        textarea.setSelectionRange(0, url.length);
        const ok = document.execCommand('copy');
        document.body.removeChild(textarea);
        if (!ok) throw new Error('copy failed');
      }
      setCopied(true);
      setMessage({ text: 'Link copied to clipboard.', error: false });
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setMessage({ text: `Copy this link: ${url}`, error: false });
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title, text: shareText, url: shareUrl });
        return;
      } catch (error: any) {
        if (error?.name === 'AbortError') return;
      }
    }
    await handleCopyLink();
  };

  return (
    <>
      {!inCart && available && (
        <button
          type="button"
          onClick={handleAddToCart}
          disabled={busy !== null}
          className="w-full py-3 px-4 rounded-xl font-semibold text-sm transition-all shadow-sm flex items-center justify-center gap-2 bg-[#16a34a] text-white hover:bg-[#15803d] disabled:opacity-70 disabled:cursor-not-allowed"
        >
          {busy === 'cart' ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <ShoppingBag className="w-4 h-4" />
          )}
          Add to Cart
        </button>
      )}

      {inCart && (
        <div className="space-y-2">
          <div className="w-full py-3 px-4 rounded-xl bg-[#f0fdf4] border border-[#bbf7d0] text-[#15803d] text-sm font-semibold flex items-center justify-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            In your cart
          </div>
          <Link
            href="/cart"
            className="block text-center text-xs font-semibold text-[#16a34a] hover:underline"
          >
            View cart
          </Link>
        </div>
      )}

      <button
        type="button"
        onClick={handleBuyNow}
        disabled={!available || busy !== null}
        className={`w-full py-3.5 px-4 rounded-xl font-semibold text-sm transition-all shadow-sm flex items-center justify-center gap-2 ${
          available
            ? 'bg-[#052e16] text-white hover:bg-[#042211]'
            : 'bg-gray-100 text-gray-500 cursor-not-allowed'
        }`}
      >
        {busy === 'buy' ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : isService ? (
          <Calendar className="w-4 h-4" />
        ) : (
          <Truck className="w-4 h-4" />
        )}
        {isService ? 'Book Service' : 'Buy Now'}
      </button>

      <button
        type="button"
        onClick={handleFavorite}
        disabled={busy === 'favorite'}
        className={`w-full py-2.5 px-4 rounded-xl border font-semibold text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-70 ${
          favorited
            ? 'border-rose-300 text-rose-600 hover:bg-rose-50'
            : 'border-[#bbf7d0] text-[#4b7a5e] hover:border-[#16a34a] hover:text-[#16a34a]'
        }`}
      >
        {busy === 'favorite' ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <Heart className={`w-4 h-4 ${favorited ? 'fill-current' : ''}`} />
        )}
        {favorited ? 'In Wishlist' : 'Add to Wishlist'}
      </button>

      <div className="space-y-2">
        <button
          type="button"
          onClick={() => setShowShare((v) => !v)}
          className="w-full py-2.5 px-4 rounded-xl border border-[#bbf7d0] text-[#4b7a5e] text-sm font-semibold hover:border-[#16a34a] hover:text-[#16a34a] transition-colors flex items-center justify-center gap-2"
          aria-expanded={showShare}
        >
          <Share2 className="w-4 h-4" />
          Share
        </button>

        {showShare && (
          <div className="rounded-xl border border-[#bbf7d0] bg-[#f0fdf4] p-3 space-y-2">
            <button
              type="button"
              onClick={handleCopyLink}
              className="w-full py-2 px-3 rounded-lg bg-white border border-[#bbf7d0] text-[#0c1f13] text-xs font-semibold hover:border-[#16a34a] transition-colors flex items-center justify-center gap-2"
            >
              {copied ? <CheckCircle2 className="w-4 h-4 text-[#16a34a]" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Copied!' : 'Copy link'}
            </button>
            <div className="grid grid-cols-2 gap-2">
              <a
                href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="py-2 px-3 rounded-lg bg-white border border-[#bbf7d0] text-[#0c1f13] text-xs font-semibold hover:border-[#16a34a] transition-colors text-center"
              >
                Facebook
              </a>
              <a
                href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="py-2 px-3 rounded-lg bg-white border border-[#bbf7d0] text-[#0c1f13] text-xs font-semibold hover:border-[#16a34a] transition-colors text-center"
              >
                X
              </a>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(`${shareText} ${shareUrl}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="py-2 px-3 rounded-lg bg-white border border-[#bbf7d0] text-[#0c1f13] text-xs font-semibold hover:border-[#16a34a] transition-colors text-center"
              >
                WhatsApp
              </a>
              <a
                href={`https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(shareText)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="py-2 px-3 rounded-lg bg-white border border-[#bbf7d0] text-[#0c1f13] text-xs font-semibold hover:border-[#16a34a] transition-colors text-center"
              >
                Telegram
              </a>
            </div>
            {canNativeShare && (
              <button
                type="button"
                onClick={handleNativeShare}
                className="w-full py-2 px-3 rounded-lg bg-white border border-[#bbf7d0] text-[#0c1f13] text-xs font-semibold hover:border-[#16a34a] transition-colors flex items-center justify-center gap-2"
              >
                <Link2 className="w-4 h-4" />
                More sharing options
              </button>
            )}
          </div>
        )}
      </div>

      {message && (
        <div
          role="status"
          className={`flex items-start gap-2 text-xs font-medium rounded-lg px-3 py-2 ${
            message.error ? 'bg-rose-50 text-rose-700' : 'bg-[#f0fdf4] text-[#15803d]'
          }`}
        >
          {message.error ? (
            <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
          ) : (
            <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 shrink-0" />
          )}
          <span>
            {message.text}
            {message.href && (
              <>
                {' '}
                <Link href={message.href} className="underline font-semibold">
                  Open
                </Link>
              </>
            )}
          </span>
        </div>
      )}

      {!available && (
        <p className="text-xs text-[#4b7a5e] text-center">
          This listing is not available for {isService ? 'booking' : 'purchase'} right now.
        </p>
      )}
    </>
  );
}
