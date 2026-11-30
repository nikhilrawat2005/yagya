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

export async function getUserProfile(
  uid: string,
  idToken?: string
): Promise<UserProfile | null> {
  if (!uid) return null;
  const token = await resolveClientIdToken(idToken);
  if (!token) return null;

  const res = await fetch('/api/users/me', {
    headers: {
      Authorization: `Bearer ${token}`,
    },
    cache: 'no-store',
  });

  if (res.status === 404) return null;
  if (!res.ok) return null;

  const data = (await res.json()) as { ok?: boolean; profile?: UserProfile | null };
  return data.profile ?? null;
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
    body: JSON.stringify({ profile }),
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
