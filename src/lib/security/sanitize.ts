/**
 * Client-and-server safe URL / redirect / JSON-LD sanitization helpers.
 */

/**
 * Validates a relative post-login redirect path to prevent Open Redirects
 * (blocks `https://evil.com`, `//evil.com`, `/\evil.com`, `javascript:`, etc.).
 */
export function safeRedirectPath(candidate: string | null | undefined, fallback: string): string {
  if (!candidate) return fallback;
  const trimmed = candidate.trim();
  if (
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.startsWith('/\\') ||
    trimmed.includes('\r') ||
    trimmed.includes('\n')
  ) {
    return fallback;
  }
  try {
    const parsed = new URL(trimmed, 'https://yagyafoods.com');
    if (parsed.origin !== 'https://yagyafoods.com') {
      return fallback;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

/**
 * Validates that a dynamic image/link URL uses a safe relative path or https/http scheme.
 */
export function isSafeHttpOrRelativeUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//') && !trimmed.startsWith('/\\')) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Serializes JSON-LD safely for inline script tags by escaping `<`, `>`, `&`, and line separators.
 */
export function safeJsonLdStringify(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

/**
 * Strips keys starting with `$` or containing `.` recursively to prevent NoSQL/JSON operator injection.
 */
export function sanitizeNoSqlKeys<T>(input: T): T {
  if (Array.isArray(input)) {
    return input.map((item) => sanitizeNoSqlKeys(item)) as unknown as T;
  }
  if (input !== null && typeof input === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
      if (key.startsWith('$') || key.includes('.')) continue;
      out[key] = sanitizeNoSqlKeys(value);
    }
    return out as T;
  }
  return input;
}
