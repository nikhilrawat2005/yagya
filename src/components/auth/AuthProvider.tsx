'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  onAuthStateChanged,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import { getFirebaseAuth, isFirebaseConfigured } from '@/lib/firebase/config';
import {
  clearServerSessionCookie,
  fetchUserSessionState,
  syncServerSessionCookie,
  type UserProfile,
} from '@/lib/supabase/users';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  configured: boolean;
  isAdmin: boolean;
  sessionSynced: boolean;
  sessionError: string | null;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  profile: null,
  loading: true,
  configured: isFirebaseConfigured,
  isAdmin: false,
  sessionSynced: false,
  sessionError: null,
  refreshProfile: async () => {},
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [sessionSynced, setSessionSynced] = useState<boolean>(false);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(isFirebaseConfigured);

  const loadProfile = useCallback(async (firebaseUser: User | null) => {
    if (!firebaseUser) {
      setProfile(null);
      setIsAdmin(false);
      setSessionSynced(false);
      setSessionError(null);
      return;
    }
    try {
      const idToken = await firebaseUser.getIdToken();
      const [sessionState, sessionSync] = await Promise.all([
        fetchUserSessionState(idToken),
        syncServerSessionCookie(idToken),
      ]);
      setProfile(sessionState.profile);
      setIsAdmin(sessionState.isAdmin || sessionSync.isAdmin);
      setSessionSynced(sessionSync.ok);
      setSessionError(sessionSync.ok ? null : sessionSync.message || 'Unable to establish server session.');
    } catch {
      // Gracefully keep auth session even if Supabase DB schema is not initialized yet
      setProfile(null);
      setIsAdmin(false);
      setSessionSynced(false);
      setSessionError('Unable to verify server session.');
    }
  }, []);

  useEffect(() => {
    const auth = getFirebaseAuth();
    if (!auth) {
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      await loadProfile(nextUser);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [loadProfile]);

  const refreshProfile = useCallback(async () => {
    const auth = getFirebaseAuth();
    const current = auth?.currentUser ?? user;
    if (current) {
      setUser(current);
      await loadProfile(current);
    }
  }, [loadProfile, user]);

  const signOut = useCallback(async () => {
    const auth = getFirebaseAuth();
    if (!auth) return;
    await clearServerSessionCookie().catch(() => {});
    await firebaseSignOut(auth);
    setUser(null);
    setProfile(null);
    setIsAdmin(false);
    setSessionSynced(false);
    setSessionError(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      profile,
      loading,
      configured: isFirebaseConfigured,
      isAdmin,
      sessionSynced,
      sessionError,
      refreshProfile,
      signOut,
    }),
    [user, profile, loading, isAdmin, sessionSynced, sessionError, refreshProfile, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
