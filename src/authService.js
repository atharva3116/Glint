'use client';

import { isSupabaseConfigured, supabase } from './supabaseClient';

const MISSING_CONFIG_ERROR =
  'Supabase is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in Settings > Secrets.';

function formatSupabaseError(error, fallback) {
  if (!error) return null;
  const msg = typeof error.message === 'string' ? error.message.trim() : '';
  if (!msg) return fallback;

  const lower = msg.toLowerCase();
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return 'Too many attempts right now. Please wait a minute and try again.';
  }
  if (lower.includes('expired') || lower.includes('token has expired')) {
    return 'This 6-digit code has expired. Please request a new code.';
  }
  if (lower.includes('invalid') && lower.includes('token')) {
    return 'Invalid 6-digit code. Please double-check your email and try again.';
  }
  if (lower.includes('invalid email') || lower.includes('unable to validate email')) {
    return 'Please enter a valid email address.';
  }
  return msg;
}

/**
 * Send a 6-digit Email OTP verification code using Supabase Auth.
 */
export async function sendOtp(email, name) {
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const cleanName = typeof name === 'string' ? name.trim() : '';

  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { error: 'Please enter a valid email address.' };
  }
  if (!isSupabaseConfigured || !supabase) {
    return { error: MISSING_CONFIG_ERROR };
  }

  try {
    const emailRedirectTo =
      typeof window !== 'undefined' ? `${window.location.origin}/` : undefined;
    const { error } = await supabase.auth.signInWithOtp({
      email: cleanEmail,
      options: {
        shouldCreateUser: true,
        ...(emailRedirectTo ? { emailRedirectTo } : {}),
        ...(cleanName ? { data: { full_name: cleanName } } : {}),
      },
    });
    if (error) {
      return { error: formatSupabaseError(error, 'Could not send the OTP email. Please try again.') };
    }
    return { error: null };
  } catch (err) {
    return { error: formatSupabaseError(err, 'Could not send the OTP email. Please try again.') };
  }
}

/**
 * Verify a 6-digit Email OTP code using Supabase Auth.
 */
export async function verifyOtp(email, token) {
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const cleanToken = typeof token === 'string' ? token.replace(/\s+/g, '') : '';

  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { user: null, session: null, error: 'Please enter a valid email address.' };
  }
  if (!/^\d{6}$/.test(cleanToken)) {
    return { user: null, session: null, error: 'Please enter the full 6-digit verification code.' };
  }
  if (!isSupabaseConfigured || !supabase) {
    return { user: null, session: null, error: MISSING_CONFIG_ERROR };
  }

  try {
    const { data, error } = await supabase.auth.verifyOtp({
      email: cleanEmail,
      token: cleanToken,
      type: 'email',
    });
    if (error) {
      return {
        user: null,
        session: null,
        error: formatSupabaseError(error, 'Invalid or expired 6-digit code. Please try again.'),
      };
    }
    return { user: data?.user ?? null, session: data?.session ?? null, error: null };
  } catch (err) {
    return {
      user: null,
      session: null,
      error: formatSupabaseError(err, 'Could not verify the code right now. Please try again.'),
    };
  }
}

/**
 * Start Google OAuth sign-in via Supabase Auth.
 */
export async function signInWithGoogle() {
  if (!isSupabaseConfigured || !supabase) {
    return { error: MISSING_CONFIG_ERROR };
  }
  try {
    const redirectTo =
      typeof window !== 'undefined' ? `${window.location.origin}/` : undefined;
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        ...(redirectTo ? { redirectTo } : {}),
      },
    });
    if (error) {
      return { error: formatSupabaseError(error, 'Could not start Google sign-in.') };
    }
    return { error: null };
  } catch (err) {
    return { error: formatSupabaseError(err, 'Could not start Google sign-in.') };
  }
}

/**
 * Sign out the current Supabase user.
 */
export async function logOut() {
  if (!isSupabaseConfigured || !supabase) {
    return { error: null };
  }
  const { error } = await supabase.auth.signOut();
  return { error: formatSupabaseError(error, 'Could not sign out right now.') };
}

/**
 * Get the current authenticated Supabase session user.
 */
export async function getCurrentUser() {
  if (!isSupabaseConfigured || !supabase) {
    return null;
  }
  const { data } = await supabase.auth.getSession();
  return data?.session?.user ?? null;
}

/**
 * Listen for Supabase auth state changes and return the unsubscribe function.
 */
export function subscribeToAuth(callback) {
  if (!isSupabaseConfigured || !supabase) {
    callback('INITIAL_SESSION', null);
    return () => {};
  }
  const { data } = supabase.auth.onAuthStateChange((event, session) => {
    callback(event, session);
  });
  return () => {
    data.subscription.unsubscribe();
  };
}
