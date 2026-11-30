import { isAdminEmail } from '@/lib/auth/roles';

interface FirebaseLookupUser {
  localId?: string;
  email?: string;
  disabled?: boolean;
}

interface FirebaseLookupResponse {
  users?: FirebaseLookupUser[];
}

export type VerifiedUserResult =
  | { ok: true; uid: string; email: string }
  | { ok: false; status: number; message: string };

export type VerifiedAdminResult = VerifiedUserResult;

/**
 * Verifies a Firebase Auth ID token sent in the Authorization Bearer header.
 */
export async function verifyFirebaseUserRequest(request: Request): Promise<VerifiedUserResult> {
  const authHeader = request.headers.get('authorization') || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const idToken = match?.[1]?.trim();

  if (!idToken) {
    return {
      ok: false,
      status: 401,
      message: 'Authentication required. Please sign in again.',
    };
  }

  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim();
  if (!apiKey) {
    return {
      ok: false,
      status: 500,
      message: 'Firebase API key is not configured on the server.',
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
        message: 'Invalid or expired session token. Please refresh and sign in again.',
      };
    }

    const data = (await res.json()) as FirebaseLookupResponse;
    const user = data.users?.[0];
    if (!user?.localId || !user?.email || user.disabled) {
      return {
        ok: false,
        status: 401,
        message: 'Unable to verify Firebase user session.',
      };
    }

    return {
      ok: true,
      uid: user.localId,
      email: user.email.toLowerCase(),
    };
  } catch {
    return {
      ok: false,
      status: 500,
      message: 'Unable to verify authentication session right now.',
    };
  }
}

/**
 * Verifies a Firebase Auth ID token and confirms the caller is an allowlisted Yagya administrator.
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
