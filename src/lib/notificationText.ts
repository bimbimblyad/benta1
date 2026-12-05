// Notification text is rendered in the bell dropdown and the notifications
// page. Never let internal storage paths (or other local file paths) leak
// into that text.

const PATH_PATTERNS: RegExp[] = [
  // Uploads / private storage paths, with an optional origin or drive prefix.
  /(?:https?:\/\/[^\s"'<>]+)?\/?(?:uploads|private|storage|media)\/[^\s"'<>]+/gi,
  // Windows drive and UNC paths.
  /(?:[a-zA-Z]:\\|\\\\)[^\s"'<>]+/g,
  // Common absolute server roots.
  /\/(?:home|Users|var|tmp|opt|root|srv|usr)\/[^\s"'<>]+/g,
];

const MEDIA_FILE = /\.(?:jpe?g|png|webp|gif|mp4|webm)$/i;
const MEDIA_PATH = /(?:^|\s)(?:https?:\/\/[^\s]+)?\/?(?:uploads|private|storage|media)\//i;

export function sanitizeNotificationText(value: unknown, fallback = ''): string {
  if (typeof value !== 'string') return fallback;
  let text = value;
  for (const pattern of PATH_PATTERNS) {
    text = text.replace(pattern, 'a file');
  }
  return text.trim() || fallback;
}

/** Chat notification previews: replace storage URLs with a friendly label. */
export function safeMessagePreview(value: unknown): string {
  if (typeof value !== 'string') return 'New message';
  const raw = value.trim();
  if (MEDIA_PATH.test(raw) || MEDIA_FILE.test(raw)) return 'Media attachment';
  return sanitizeNotificationText(raw, 'New message');
}

/** Recursively sanitize every string in a notification payload. */
export function sanitizePayload<T>(value: T): T {
  if (typeof value === 'string') return sanitizeNotificationText(value) as T;
  if (Array.isArray(value)) return value.map((item) => sanitizePayload(item)) as T;
  if (value && typeof value === 'object') {
    const result: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      result[key] = sanitizePayload(item);
    }
    return result as T;
  }
  return value;
}
