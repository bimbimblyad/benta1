/**
 * Report reasons shown in the "Report" dialog and validated by POST /api/reports.
 *
 * Shared between client and server, so keep this file free of server-only imports.
 * The label (not the key) is what gets stored in Report.reason and shown in the
 * admin moderation queue.
 */
export const REPORT_REASONS = [
  { value: 'SCAM', label: 'Scam or fraud' },
  { value: 'COUNTERFEIT', label: 'Counterfeit or fake item' },
  { value: 'PROHIBITED_ITEM', label: 'Prohibited or unsafe item' },
  { value: 'MISLEADING', label: 'Misleading description or photos' },
  { value: 'HARASSMENT', label: 'Harassment or threats' },
  { value: 'SPAM', label: 'Spam or duplicate listing' },
  { value: 'OTHER', label: 'Something else' },
] as const;

export type ReportReasonValue = (typeof REPORT_REASONS)[number]['value'];

export const REPORT_REASON_VALUES = REPORT_REASONS.map((reason) => reason.value) as [
  ReportReasonValue,
  ...ReportReasonValue[],
];

export function reportReasonLabel(value: string): string {
  return REPORT_REASONS.find((reason) => reason.value === value)?.label ?? value;
}
