/**
 * Lightweight profanity filter for user-generated content.
 * Masks offensive words with asterisks while preserving the first letter.
 * The list is intentionally small and conservative to avoid false positives.
 */

const RAW_TERMS = [
  // English
  'fuck', 'fucking', 'fucked', 'fucker', 'motherfucker', 'mf',
  'shit', 'shitty', 'bullshit',
  'bitch', 'bastard', 'asshole', 'ass',
  'dick', 'cock', 'pussy', 'cunt',
  'whore', 'slut',
  'nigger', 'nigga', 'faggot', 'fag', 'retard',
  'porn', 'nude', 'nudes',
  // Filipino / Tagalog
  'putangina', 'puta', 'tangina', 'pota', 'tang ina',
  'gago', 'gaga', 'ulol', 'tarantado',
  'bobo', 'tanga', 'inutil',
  'leche', 'lintik',
  'pakyu', 'pak you',
  'bwisit', 'piste',
  'punyeta', 'hayop ka',
  'kantot', 'jakol', 'salsal',
  'puke', 'titi', 'pekpek', 'bayag',
  'shet', 'pucha',
];

function escapeRegExp(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Build a single regex. Use word boundaries where possible; for phrases, allow
// whitespace between tokens. Longer terms first to avoid partial masking.
const TERMS = Array.from(new Set(RAW_TERMS.map((t) => t.trim().toLowerCase()).filter(Boolean)))
  .sort((a, b) => b.length - a.length);

const TERM_PATTERN = TERMS.map((t) => {
  const parts = t.split(/\s+/).map(escapeRegExp);
  return parts.join('\\s+');
}).join('|');

const PROFANITY_RE = new RegExp(`\\b(${TERM_PATTERN})\\b`, 'gi');

export function hasProfanity(text: string): boolean {
  if (!text) return false;
  PROFANITY_RE.lastIndex = 0;
  return PROFANITY_RE.test(text);
}

export function maskProfanity(text: string): string {
  if (!text || typeof text !== 'string') return text;
  PROFANITY_RE.lastIndex = 0;
  return text.replace(PROFANITY_RE, (match) => {
    if (match.length <= 1) return '*';
    return match[0] + '*'.repeat(match.length - 1);
  });
}

/** For search queries: strip offensive terms entirely (return cleaned string). */
export function sanitizeSearchQuery(text: string): string {
  if (!text || typeof text !== 'string') return text;
  PROFANITY_RE.lastIndex = 0;
  return text
    .replace(PROFANITY_RE, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}
