import 'server-only';
import crypto from 'node:crypto';
import { siteConfig } from '@/config/site';

function getUnsubscribeSecret(): string {
  const configured =
    process.env.SESSION_SECRET?.trim() ||
    process.env.SMTP_PASS?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (configured && configured.length >= 16) {
    return `yagya-unsub:${configured}`;
  }
  return `yagya-unsub-local:${process.cwd()}`;
}

export function signUnsubscribeToken(email: string): string {
  const normalized = email.trim().toLowerCase();
  const payload = Buffer.from(normalized, 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getUnsubscribeSecret())
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyUnsubscribeToken(token?: string | null): string | null {
  if (!token || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;

  const expected = crypto
    .createHmac('sha256', getUnsubscribeSecret())
    .update(payload)
    .digest();
  const actual = Buffer.from(sig, 'base64url');
  if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) {
    return null;
  }

  try {
    const email = Buffer.from(payload, 'base64url').toString('utf8').trim().toLowerCase();
    return email.includes('@') ? email : null;
  } catch {
    return null;
  }
}

export function buildUnsubscribeUrl(email: string): string {
  const token = signUnsubscribeToken(email);
  return `${siteConfig.siteUrl}/api/newsletter/unsubscribe?token=${encodeURIComponent(token)}`;
}
