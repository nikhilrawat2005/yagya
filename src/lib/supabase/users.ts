import { getFirebaseAuth } from '@/lib/firebase/config';
import type { UserRole } from '@/lib/auth/roles';
import type { UserProfile } from '@/lib/supabase/mappers';

export type { UserProfile };

export function splitFullName(fullName?: string | null): {
  firstName: string;
  lastName: string;
} {
  const cleaned = (fullName || '').trim().replace(/\s+/g, ' ');
  if (!cleaned) return { firstName: '', lastName: '' };
  const parts = cleaned.split(' ');
  const firstName = parts[0] || '';
  const lastName = parts.slice(1).join(' ');
  return { firstName, lastName };
}

async function resolveClientIdToken(explicitToken?: string): Promise<string | null> {
  if (explicitToken) return explicitToken;
  const currentUser = getFirebaseAuth()?.currentUser;
  if (!currentUser) return null;
  return currentUser.getIdToken();
}

export interface UserSessionState {
  profile: UserProfile | null;
  isAdmin: boolean;
  role: UserRole;
}

export async function syncServerSessionCookie(
  idToken: string
): Promise<{ isAdmin: boolean; role: UserRole }> {
  const res = await fetch('/api/auth/session', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
    cache: 'no-store',
  });
  if (!res.ok) {
    return { isAdmin: false, role: 'customer' };
  }
  const data = (await res.json()) as { isAdmin?: boolean; role?: UserRole };
  return {
    isAdmin: Boolean(data.isAdmin),
    role: data.role === 'admin' ? 'admin' : 'customer',
  };
}

export async function clearServerSessionCookie(): Promise<void> {
  await fetch('/api/auth/session', {
    method: 'DELETE',
    cache: 'no-store',
  });
}

export async function fetchUserSessionState(
  idToken?: string
): Promise<UserSessionState> {
  const token = await resolveClientIdToken(idToken);
  if (!token) {
    return { profile: null, isAdmin: false, role: 'customer' };
  }

  const res = await fetch('/api/users/me', {
    headers: {
      Authorization: `Bearer ${token}`,
    },
    cache: 'no-store',
  });

  if (!res.ok) {
    return { profile: null, isAdmin: false, role: 'customer' };
  }

  const data = (await res.json()) as {
    ok?: boolean;
    profile?: UserProfile | null;
    isAdmin?: boolean;
    role?: UserRole;
  };
  return {
    profile: data.profile ?? null,
    isAdmin: Boolean(data.isAdmin),
    role: data.role === 'admin' ? 'admin' : 'customer',
  };
}

export async function getUserProfile(
  uid: string,
  idToken?: string
): Promise<UserProfile | null> {
  if (!uid) return null;
  const state = await fetchUserSessionState(idToken);
  return state.profile;
}

export async function saveUserProfile(
  profile: Omit<UserProfile, 'role'> & { role?: UserRole },
  idToken?: string
): Promise<UserProfile> {
  const token = await resolveClientIdToken(idToken);
  if (!token) {
    throw new Error('Authentication required before saving profile.');
  }

  const res = await fetch('/api/users/me', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      profile: {
        firstName: profile.firstName,
        lastName: profile.lastName,
        displayName: profile.displayName,
        phone: profile.phone ?? null,
        age: profile.age,
        authProviders: profile.authProviders,
        photoURL: profile.photoURL ?? null,
        profileCompleted: profile.profileCompleted,
      },
    }),
  });

  const data = (await res.json()) as {
    ok?: boolean;
    profile?: UserProfile;
    message?: string;
  };
  if (!res.ok || !data.ok || !data.profile) {
    throw new Error(data.message || 'Unable to save profile to Supabase.');
  }
  return data.profile;
}

export async function getAllUserProfiles(idToken?: string): Promise<UserProfile[]> {
  const token = await resolveClientIdToken(idToken);
  if (!token) {
    throw new Error('Admin authentication required to list users.');
  }

  const res = await fetch('/api/admin/users', {
    headers: {
      Authorization: `Bearer ${token}`,
    },
    cache: 'no-store',
  });

  const data = (await res.json()) as {
    ok?: boolean;
    users?: UserProfile[];
    message?: string;
  };
  if (!res.ok || !data.ok) {
    throw new Error(data.message || 'Unable to load users from Supabase.');
  }
  return data.users ?? [];
}
