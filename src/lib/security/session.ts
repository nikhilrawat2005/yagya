/**
 * Edge-and-Node compatible HMAC-SHA256 signed HttpOnly session token utilities.
 */

export const SESSION_COOKIE_NAME =
  process.env.NODE_ENV === 'production' ? '__Host-yagya_session' : 'yagya_session';

export const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours

export interface SessionClaims {
  uid: string;
  email: string;
  role: 'admin' | 'customer';
  iat: number;
  exp: number;
}

const globalSecretStore = globalThis as unknown as {
  __yagyaEphemeralSessionSecret?: string;
};

function getSessionSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim();
  if (configured && configured.length >= 32) {
    return configured;
  }
  // Ephemeral fallback when SESSION_SECRET is not explicitly provisioned
  if (!globalSecretStore.__yagyaEphemeralSessionSecret) {
    const fallbackSeed =
      process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
      process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim() ||
      'dev-fallback-session-secret-change-in-prod';
    globalSecretStore.__yagyaEphemeralSessionSecret = `yagya:${fallbackSeed}`;
  }
  return globalSecretStore.__yagyaEphemeralSessionSecret;
}

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlDecode(str: string): Uint8Array | null {
  try {
    const padLen = (4 - (str.length % 4)) % 4;
    const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat(padLen);
    const binary = atob(padded);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  } catch {
    return null;
  }
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  return crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

export async function signSessionToken(
  payload: Omit<SessionClaims, 'iat' | 'exp'>,
  ttlSeconds = SESSION_TTL_SECONDS
): Promise<string> {
  const nowSec = Math.floor(Date.now() / 1000);
  const fullClaims: SessionClaims = {
    ...payload,
    iat: nowSec,
    exp: nowSec + ttlSeconds,
  };

  const encoder = new TextEncoder();
  const payloadB64 = base64UrlEncode(encoder.encode(JSON.stringify(fullClaims)));
  const key = await importHmacKey(getSessionSecret());
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(payloadB64));
  const sigB64 = base64UrlEncode(new Uint8Array(sig));
  return `${payloadB64}.${sigB64}`;
}

export async function verifySessionToken(token: string | undefined | null): Promise<SessionClaims | null> {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;

  const sigBytes = base64UrlDecode(sigB64);
  if (!sigBytes) return null;

  try {
    const key = await importHmacKey(getSessionSecret());
    const encoder = new TextEncoder();
    const valid = await crypto.subtle.verify(
      'HMAC',
      key,
      sigBytes.buffer as ArrayBuffer,
      encoder.encode(payloadB64)
    );
    if (!valid) return null;

    const payloadBytes = base64UrlDecode(payloadB64);
    if (!payloadBytes) return null;
    const parsed = JSON.parse(new TextDecoder().decode(payloadBytes)) as SessionClaims;
    const nowSec = Math.floor(Date.now() / 1000);
    if (
      !parsed ||
      typeof parsed.uid !== 'string' ||
      typeof parsed.email !== 'string' ||
      (parsed.role !== 'admin' && parsed.role !== 'customer') ||
      typeof parsed.exp !== 'number' ||
      parsed.exp <= nowSec
    ) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}
