'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Megaphone, X } from 'lucide-react';
import NewPromotionForm from './NewPromotionForm';

export default function CreatePromotionButton() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-[#bbf7d0] bg-white text-sm font-semibold text-[#15803d] hover:border-[#16a34a] hover:bg-[#f0fdf4] transition-colors"
      >
        <Megaphone className="w-4 h-4" />
        Promote Your Business
      </button>

      {open && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-[#052e16]/50 backdrop-blur-sm"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Create business promotion"
            className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white rounded-2xl border border-[#bbf7d0] shadow-2xl p-6"
          >
            <div className="flex items-start justify-between gap-3 mb-5">
              <div>
                <h2 className="font-display text-xl font-black text-[#0c1f13] flex items-center gap-2">
                  <Megaphone className="w-5 h-5 text-[#16a34a]" />
                  Promote your business or stall
                </h2>
                <p className="text-xs text-[#4b7a5e] mt-1">
                  Submissions are reviewed by an admin before appearing on the promotions page.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-2 rounded-lg text-[#4b7a5e] hover:bg-[#f0fdf4] hover:text-[#16a34a] transition-colors"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <NewPromotionForm embedded />

            <div className="mt-5 pt-4 border-t border-[#bbf7d0]/60 text-xs text-[#4b7a5e]">
              Want to see what&apos;s live?{' '}
              <Link href="/promotions" className="font-semibold text-[#16a34a] hover:underline">
                Browse approved promotions
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
