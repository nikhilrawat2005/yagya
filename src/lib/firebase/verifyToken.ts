import 'server-only';
import { cookies } from 'next/headers';
import { isAdminEmail } from '@/lib/auth/roles.server';
import { SESSION_COOKIE_NAME, verifySessionToken } from '@/lib/security/session';

interface FirebaseLookupUser {
  localId?: string;
  email?: string;
  emailVerified?: boolean;
  disabled?: boolean;
}

interface FirebaseLookupResponse {
  users?: FirebaseLookupUser[];
}

export type VerifiedUserResult =
  | { ok: true; uid: string; email: string; emailVerified: boolean }
  | { ok: false; status: number; message: string };

export type VerifiedAdminResult = VerifiedUserResult;

function parseCookiesFromHeader(cookieHeader: string | null): Record<string, string> {
  if (!cookieHeader) return {};
  const out: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        out[key] = decodeURIComponent(val);
      } catch {
        out[key] = val;
      }
    }
  }
  return out;
}

/**
 * Verifies a Firebase Auth ID token against Identity Toolkit.
 */
export async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedUserResult> {
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim();
  if (!apiKey) {
    return {
      ok: false,
      status: 500,
      message: 'Authentication service is temporarily unavailable.',
    };
  }

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
        cache: 'no-store',
      }
    );

    if (!res.ok) {
      return {
        ok: false,
        status: 401,
        message: 'Invalid or expired session token. Please sign in again.',
      };
    }

    const data = (await res.json()) as FirebaseLookupResponse;
    const user = data.users?.[0];
    if (!user?.localId || !user?.email || user.disabled) {
      return {
        ok: false,
        status: 401,
        message: 'Unable to verify user session.',
      };
    }

    return {
      ok: true,
      uid: user.localId,
      email: user.email.toLowerCase(),
      emailVerified: Boolean(user.emailVerified),
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown network error';
    console.error('[verifyFirebaseIdToken] Identity Toolkit request failed:', message);
    return {
      ok: false,
      status: 500,
      message: 'Unable to verify authentication session right now.',
    };
  }
}

/**
 * Verifies the caller's identity from either:
 * 1) Authorization: Bearer <firebaseIdToken>, OR
 * 2) Signed HttpOnly session cookie.
 */
export async function verifyFirebaseUserRequest(request: Request): Promise<VerifiedUserResult> {
  const authHeader = request.headers.get('authorization') || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const idToken = match?.[1]?.trim();

  if (idToken) {
    return verifyFirebaseIdToken(idToken);
  }

  const cookieMap = parseCookiesFromHeader(request.headers.get('cookie'));
  const sessionToken = cookieMap[SESSION_COOKIE_NAME];
  if (sessionToken) {
    const claims = await verifySessionToken(sessionToken);
    if (claims) {
      return {
        ok: true,
        uid: claims.uid,
        email: claims.email,
        emailVerified: true,
      };
    }
  }

  return {
    ok: false,
    status: 401,
    message: 'Authentication required. Please sign in again.',
  };
}

/**
 * Verifies caller identity AND confirms the email is in the server-side admin allowlist.
 */
export async function verifyAdminRequest(request: Request): Promise<VerifiedAdminResult> {
  const userResult = await verifyFirebaseUserRequest(request);
  if (!userResult.ok) {
    return userResult;
  }

  if (!isAdminEmail(userResult.email)) {
    return {
      ok: false,
      status: 403,
      message: 'Admin privileges are required for this action.',
    };
  }

  return userResult;
}

/**
 * Server Component / Server Action session guard reading the signed HttpOnly cookie.
 */
export async function getServerSessionClaims() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export async function requireAdminSession() {
  const claims = await getServerSessionClaims();
  if (!claims || claims.role !== 'admin' || !isAdminEmail(claims.email)) {
    return null;
  }
  return claims;
}
