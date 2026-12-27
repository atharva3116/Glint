import { createClient } from '@supabase/supabase-js';

function readEnv(viteKey, nextKey) {
  try {
    if (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env[viteKey]) {
      return String(import.meta.env[viteKey]).trim();
    }
  } catch {
    // Ignore when import.meta.env is unavailable outside Vite
  }
  if (typeof process !== 'undefined' && process.env) {
    if (process.env[nextKey]) return String(process.env[nextKey]).trim();
    if (process.env[viteKey]) return String(process.env[viteKey]).trim();
  }
  return '';
}

const FALLBACK_SUPABASE_URL = 'https://epipinhhbrgnznfyfebv.supabase.co';
const FALLBACK_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_MzPMNcdQwtF9wA2xToS88g_kXuDJMpd';

const supabaseUrl =
  readEnv('VITE_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL') ||
  FALLBACK_SUPABASE_URL;

const supabasePublishableKey =
  readEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY') ||
  FALLBACK_SUPABASE_PUBLISHABLE_KEY;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabasePublishableKey);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;
