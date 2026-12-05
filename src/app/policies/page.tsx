import type { Metadata } from 'next';
import Link from 'next/link';
import { ShieldCheck, ChevronRight } from 'lucide-react';
import { listPolicies } from '@/lib/policies';

export const metadata: Metadata = {
  title: 'Platform Policies — e-benTAU',
};

const DESCRIPTIONS: Record<string, string> = {
  'academic-integrity': 'What peer tutoring may and may not be used for, and how violations are handled.',
  'safe-meetup': 'The five verified campus handover spots, the 6-digit code, and meetup safety rules.',
  escrow: 'How PayMongo escrow works, when funds release, and what fees apply.',
  refunds: 'Cancellation, the dispute window, and how admins resolve claims.',
  'trust-score': 'How the 0–5.0 trust score is calculated and what the badges mean.',
  verification: 'Requirements for TAU student and employee verification, and ID photo protection.',
  privacy: 'What data e-benTAU collects and your rights under RA 10173.',
  'seller-rules': 'Listing standards, fulfilment expectations, and prohibited items.',
  terms: 'The short version of the Terms of Service you agreed to at registration.',
};

export default function PoliciesIndexPage() {
  const policies = listPolicies();

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
      <header className="mb-8">
        <div className="inline-flex items-center gap-2 text-xs font-semibold px-3 py-1.5 rounded-full bg-[#dcfce7] text-[#15803d] mb-4">
          <ShieldCheck className="w-4 h-4" />
          Trust &amp; Safety
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-black text-[#0c1f13]">Platform Policies</h1>
        <p className="text-sm text-[#4b7a5e] mt-2 max-w-2xl">
          These are the rules every e-benTAU member agrees to when registering. They cover academic
          integrity, safe meetups, escrow payments, and your data privacy rights.
        </p>
      </header>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {policies.map((policy) => (
          <Link
            key={policy.slug}
            href={`/policies/${policy.slug}`}
            className="group p-5 rounded-2xl bg-white border border-[#bbf7d0] hover:border-[#16a34a] hover:shadow-md transition-all flex items-start gap-3"
          >
            <ShieldCheck className="w-5 h-5 text-[#16a34a] shrink-0 mt-0.5" />
            <div className="min-w-0">
              <h2 className="font-semibold text-sm text-[#0c1f13] group-hover:text-[#16a34a] transition-colors">
                {policy.title}
              </h2>
              <p className="text-xs text-[#4b7a5e] mt-1 leading-relaxed">
                {DESCRIPTIONS[policy.slug] ?? 'Read the full policy.'}
              </p>
            </div>
            <ChevronRight className="w-4 h-4 text-[#4b7a5e] group-hover:text-[#16a34a] ml-auto shrink-0" />
          </Link>
        ))}
      </div>
    </div>
  );
}
