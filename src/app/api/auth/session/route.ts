import { NextResponse } from 'next/server';
import { getUserRole, isAdminEmail } from '@/lib/auth/roles.server';
import { verifyFirebaseIdToken } from '@/lib/firebase/verifyToken';
import {
  rateLimitExceededResponse,
  safeJsonError,
  verifySameOrigin,
} from '@/lib/security/http';
import { checkRateLimit, getClientIp } from '@/lib/security/rateLimit';
import {
  SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
  signSessionToken,
} from '@/lib/security/session';

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return safeJsonError(403, 'Forbidden cross-origin request.');
  }

  const ip = getClientIp(request);
  const rl = await checkRateLimit(`session:${ip}`, {
    id: 'auth_session',
    limit: 20,
    windowSeconds: 15 * 60,
  });
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl.retryAfterSeconds);
  }

  const authHeader = request.headers.get('authorization') || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const idToken = match?.[1]?.trim();

  if (!idToken) {
    return safeJsonError(401, 'Authentication required.');
  }

  const verified = await verifyFirebaseIdToken(idToken);
  if (!verified.ok) {
    return safeJsonError(verified.status, verified.message);
  }

  try {
    const role = getUserRole(verified.email);
    const signedToken = await signSessionToken({
      uid: verified.uid,
      email: verified.email,
      role,
    });

    const res = NextResponse.json({
      ok: true,
      role,
      isAdmin: isAdminEmail(verified.email),
    });

    res.cookies.set(SESSION_COOKIE_NAME, signedToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: SESSION_TTL_SECONDS,
    });

    return res;
  } catch (err) {
    return safeJsonError(500, 'Unable to initialize session right now.', err);
  }
}

export async function DELETE(request: Request) {
  if (!verifySameOrigin(request)) {
    return safeJsonError(403, 'Forbidden cross-origin request.');
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  return res;
}
