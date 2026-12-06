import 'server-only';
import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { siteConfig } from '@/config/site';

const REDACTED_KEYS = new Set([
  'password',
  'passwordhash',
  'token',
  'idtoken',
  'authorization',
  'secret',
  'apikey',
  'service_role_key',
]);

function redactValue(val: unknown): unknown {
  if (val === null || val === undefined) return val;
  if (Array.isArray(val)) return val.map(redactValue);
  if (typeof val === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (REDACTED_KEYS.has(k.toLowerCase())) {
        out[k] = '[REDACTED]';
      } else {
        out[k] = redactValue(v);
      }
    }
    return out;
  }
  return val;
}

/**
 * Logs full error details server-side with a correlation ID while returning
 * only safe, non-sensitive error responses to the client.
 */
export function safeJsonError(
  status: number,
  publicMessage: string,
  err?: unknown,
  extra?: Record<string, unknown>
): NextResponse {
  const correlationId = `err_${crypto.randomBytes(4).toString('hex')}`;
  if (err) {
    const safeErr =
      err instanceof Error
        ? { name: err.name, message: err.message }
        : redactValue(err);
    console.error(`[${correlationId}]`, publicMessage, safeErr);
  }

  return NextResponse.json(
    {
      ok: false,
      message: publicMessage,
      correlationId,
      ...(extra ?? {}),
    },
    { status }
  );
}

/**
 * Verifies Origin / Referer against Host / configured site origin for CSRF defense
 * on state-changing API routes.
 */
export function verifySameOrigin(request: Request): boolean {
  const method = request.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return true;
  }

  const originHeader = request.headers.get('origin');
  const refererHeader = request.headers.get('referer');
  const sourceUrl = originHeader || refererHeader;

  if (!sourceUrl) {
    // Allow non-browser server-to-server calls in dev; require Origin/Referer in production
    return process.env.NODE_ENV !== 'production';
  }

  let sourceOrigin: string;
  try {
    sourceOrigin = new URL(sourceUrl).origin;
  } catch {
    return false;
  }

  const allowedOrigins = new Set<string>();
  try {
    allowedOrigins.add(new URL(siteConfig.siteUrl).origin);
  } catch {
    // ignore
  }

  const host = request.headers.get('x-forwarded-host') || request.headers.get('host');
  const proto = request.headers.get('x-forwarded-proto') || (process.env.NODE_ENV === 'production' ? 'https' : 'http');
  if (host) {
    allowedOrigins.add(`${proto}://${host}`);
    allowedOrigins.add(`https://${host}`);
    allowedOrigins.add(`http://${host}`);
  }

  if (process.env.VERCEL_URL) {
    allowedOrigins.add(`https://${process.env.VERCEL_URL}`);
  }

  return allowedOrigins.has(sourceOrigin);
}

export function rateLimitExceededResponse(retryAfterSeconds: number): NextResponse {
  return NextResponse.json(
    {
      ok: false,
      message: 'Too many requests. Please wait a moment and try again.',
    },
    {
      status: 429,
      headers: {
        'Retry-After': String(Math.max(1, retryAfterSeconds)),
      },
    }
  );
}
