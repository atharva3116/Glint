import type { AuthChangeEvent, Session, SupabaseClient, User } from '@supabase/supabase-js';

declare module '@/src/supabaseClient' {
  export const isSupabaseConfigured: boolean;
  export const supabase: SupabaseClient | null;
}

declare module '@/src/authService' {
  export function sendOtp(email: string, name?: string): Promise<{ error: string | null }>;
  export function verifyOtp(
    email: string,
    token: string
  ): Promise<{ user: User | null; session: Session | null; error: string | null }>;
  export function signInWithGoogle(): Promise<{ error: string | null }>;
  export function logOut(): Promise<{ error: string | null }>;
  export function getCurrentUser(): Promise<User | null>;
  export function subscribeToAuth(
    callback: (event: AuthChangeEvent, session: Session | null) => void
  ): () => void;
}
