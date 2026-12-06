import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
} from 'firebase/firestore';
import { getFirebaseDb } from '@/lib/firebase/config';
import type { UserRole } from '@/lib/auth/roles';

export interface UserProfile {
  uid: string;
  email: string;
  firstName: string;
  lastName: string;
  displayName: string;
  phone?: string | null;
  age: number;
  role: UserRole;
  authProviders: string[];
  photoURL?: string | null;
  profileCompleted: boolean;
  createdAt: string;
  updatedAt: string;
}

const USERS_COLLECTION = 'users';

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

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const db = getFirebaseDb();
  if (!db) return null;

  const snap = await getDoc(doc(db, USERS_COLLECTION, uid));
  if (!snap.exists()) return null;

  const data = snap.data() as UserProfile;
  return {
    ...data,
    uid: snap.id,
    role: (data.role === 'admin' ? 'admin' : 'customer') as UserRole,
  };
}

export async function saveUserProfile(
  profile: Omit<UserProfile, 'role'> & { role?: UserRole }
): Promise<UserProfile> {
  const db = getFirebaseDb();
  if (!db) {
    throw new Error('Firebase Firestore is not configured yet.');
  }

  const normalizedEmail = profile.email.trim().toLowerCase();
  const payload: UserProfile = {
    ...profile,
    email: normalizedEmail,
    phone: profile.phone?.trim() || null,
    photoURL: profile.photoURL || null,
    role: (profile.role === 'admin' ? 'admin' : 'customer') as UserRole,
  };

  const sanitized = Object.fromEntries(
    Object.entries(payload).filter(([, value]) => value !== undefined)
  );

  await setDoc(doc(db, USERS_COLLECTION, profile.uid), sanitized, { merge: true });
  return payload;
}

export async function getAllUserProfiles(): Promise<UserProfile[]> {
  const db = getFirebaseDb();
  if (!db) {
    throw new Error('Firebase Firestore is not configured yet.');
  }

  const snapshot = await getDocs(collection(db, USERS_COLLECTION));
  return snapshot.docs
    .map((d) => {
      const data = d.data() as UserProfile;
      return {
        ...data,
        uid: d.id,
        role: (data.role === 'admin' ? 'admin' : 'customer') as UserRole,
      };
    })
    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
}
