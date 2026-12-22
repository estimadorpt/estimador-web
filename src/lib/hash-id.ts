/**
 * The id an address's hash names ("#a-%C3%A9poca" is "a-época"), or null when
 * there is none. A malformed escape ("#%E0%A4%A") is read as written instead of
 * throwing, which inside an effect would take the page down.
 */
export function hashId(hash: string): string | null {
  const raw = hash.replace(/^#/, '');
  if (!raw) return null;
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}
