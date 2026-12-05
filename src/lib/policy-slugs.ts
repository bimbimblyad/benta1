/**
 * Static policy metadata. Safe to import from client components — unlike
 * `policies.ts`, this module does not read files from disk.
 */
export const POLICY_TITLES: Record<string, string> = {
  'academic-integrity': 'Academic Integrity Policy',
  'safe-meetup': 'Safe Meetup Policy',
  escrow: 'Payment & Escrow Policy',
  refunds: 'Refund & Dispute Policy',
  'trust-score': 'Trust Score Policy',
  verification: 'Verification Policy',
  privacy: 'Data Privacy Policy (RA 10173 Compliance)',
  'seller-rules': 'Seller Rules',
  terms: 'Terms of Service Summary',
};

export const POLICY_SLUGS = Object.keys(POLICY_TITLES);
