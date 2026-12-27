'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import type { ConnectedAppId, GlintUserProfile } from '@/components/ui/modern-stunning-sign-in';
import { getCurrentUser, logOut as supabaseLogOut, subscribeToAuth } from '@/src/authService';

const PROFILE_STORAGE_PREFIX = 'glint_supabase_profile_v1_';

export interface RadarStats {
  total: number;
  highPriority: number;
}

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  userProfile: GlintUserProfile | null;
  profileLoading: boolean;
  needsAppSetup: boolean;
  radarStats: RadarStats;
  setRadarStats: (stats: RadarStats) => void;
  refreshProfile: () => Promise<void>;
  persistProfile: (params: {
    uid: string;
    email: string;
    name: string;
    provider: 'google' | 'email';
    connectedApps: ConnectedAppId[];
  }) => Promise<GlintUserProfile>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function readStoredProfile(uid: string): GlintUserProfile | null {
  try {
    const raw = window.localStorage.getItem(`${PROFILE_STORAGE_PREFIX}${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GlintUserProfile>;
    if (!parsed || typeof parsed.email !== 'string') return null;
    return {
      uid,
      email: parsed.email,
      name: typeof parsed.name === 'string' && parsed.name.trim() ? parsed.name : 'Glint Member',
      provider: parsed.provider === 'google' ? 'google' : 'email',
      connectedApps: Array.isArray(parsed.connectedApps)
        ? (parsed.connectedApps.filter((a) =>
            ['linkedin', 'gmail', 'discord'].includes(String(a))
          ) as ConnectedAppId[])
        : [],
      signedInAt:
        typeof parsed.signedInAt === 'string' ? parsed.signedInAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

function writeStoredProfile(profile: GlintUserProfile): void {
  if (!profile.uid) return;
  try {
    window.localStorage.setItem(
      `${PROFILE_STORAGE_PREFIX}${profile.uid}`,
      JSON.stringify(profile)
    );
  } catch {
    // Ignore storage quota errors
  }
}

function resolveProvider(nextUser: User): 'google' | 'email' {
  const appProvider = nextUser.app_metadata?.provider;
  if (appProvider === 'google') return 'google';
  return 'email';
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [userProfile, setUserProfile] = useState<GlintUserProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [needsAppSetup, setNeedsAppSetup] = useState(false);
  const [radarStats, setRadarStatsState] = useState<RadarStats>({ total: 0, highPriority: 0 });

  const setRadarStats = useCallback((stats: RadarStats) => {
    setRadarStatsState((prev) =>
      prev.total === stats.total && prev.highPriority === stats.highPriority ? prev : stats
    );
  }, []);

  const syncUserState = useCallback((nextUser: User | null) => {
    setUser(nextUser);
    if (!nextUser) {
      setUserProfile(null);
      setNeedsAppSetup(false);
      setProfileLoading(false);
      setAuthReady(true);
      return;
    }

    const existing = readStoredProfile(nextUser.id);
    if (existing) {
      setUserProfile(existing);
      setNeedsAppSetup(false);
    } else {
      const displayName =
        (typeof nextUser.user_metadata?.full_name === 'string'
          ? nextUser.user_metadata.full_name
          : '') ||
        (typeof nextUser.user_metadata?.name === 'string' ? nextUser.user_metadata.name : '') ||
        (nextUser.email || 'Glint').split('@')[0];

      setUserProfile({
        uid: nextUser.id,
        email: nextUser.email || '',
        name: displayName,
        provider: resolveProvider(nextUser),
        connectedApps: ['linkedin', 'gmail'],
        signedInAt: new Date().toISOString(),
      });
      setNeedsAppSetup(true);
    }
    setProfileLoading(false);
    setAuthReady(true);
  }, []);

  useEffect(() => {
    let active = true;

    void getCurrentUser().then((initialUser) => {
      if (!active) return;
      syncUserState(initialUser);
    });

    const unsubscribe = subscribeToAuth((_event, session) => {
      if (!active) return;
      syncUserState(session?.user ?? null);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [syncUserState]);

  const refreshProfile = async () => {
    setProfileLoading(true);
    try {
      const current = await getCurrentUser();
      syncUserState(current);
    } finally {
      setProfileLoading(false);
    }
  };

  const persistProfile: AuthContextValue['persistProfile'] = async (params) => {
    const saved: GlintUserProfile = {
      uid: params.uid,
      email: params.email.trim(),
      name: params.name.trim() || params.email.split('@')[0] || 'Glint Member',
      provider: params.provider,
      connectedApps: Array.from(new Set(params.connectedApps)).slice(0, 3),
      signedInAt: new Date().toISOString(),
    };
    writeStoredProfile(saved);
    setUserProfile(saved);
    setNeedsAppSetup(false);
    return saved;
  };

  const signOut = async () => {
    await supabaseLogOut();
    setUser(null);
    setUserProfile(null);
    setNeedsAppSetup(false);
    setRadarStatsState({ total: 0, highPriority: 0 });
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        userProfile,
        profileLoading,
        needsAppSetup,
        radarStats,
        setRadarStats,
        refreshProfile,
        persistProfile,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}
