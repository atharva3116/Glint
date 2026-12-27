'use client';

import { isSupabaseConfigured, supabase } from '@/src/supabaseClient';

export const VAPID_PUBLIC_KEY =
  'BDwbMuOHG5666L7i1YiNyj8Gh2zQm9U-4HQ2yYeh65ue7J9cTAhkxzIS_gM18WxzCSN6M4kiybBgf-RrVOhfJ0U';

export type RemindOption = '15m' | '1h' | 'tomorrow';

/**
 * Convert a URL-safe base64 VAPID public key string into a Uint8Array
 * suitable for PushManager.subscribe({ applicationServerKey }).
 */
export function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function computeRemindAtIso(option: RemindOption): string {
  const now = Date.now();
  if (option === '15m') {
    return new Date(now + 15 * 60 * 1000).toISOString();
  }
  if (option === '1h') {
    return new Date(now + 60 * 60 * 1000).toISOString();
  }
  const tomorrow = new Date(now + 24 * 60 * 60 * 1000);
  tomorrow.setHours(9, 0, 0, 0);
  if (tomorrow.getTime() <= now) {
    tomorrow.setTime(now + 24 * 60 * 60 * 1000);
  }
  return tomorrow.toISOString();
}

export function formatReminderLabel(iso?: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export async function savePushSubscription(
  userId: string | undefined | null,
  subscription: PushSubscription
): Promise<{ saved: boolean; error: string | null }> {
  if (!userId) {
    return { saved: false, error: 'Sign in to sync push reminders across devices.' };
  }
  if (!isSupabaseConfigured || !supabase) {
    return { saved: false, error: 'Supabase is not configured.' };
  }

  try {
    const subscriptionJson = subscription.toJSON();
    const { error } = await supabase.from('push_subscriptions').insert({
      user_id: userId,
      subscription: subscriptionJson,
    });
    if (error) {
      return { saved: false, error: error.message };
    }
    return { saved: true, error: null };
  } catch (err) {
    return {
      saved: false,
      error: err instanceof Error ? err.message : 'Could not save push subscription.',
    };
  }
}

export async function updateAnalysisReminder(
  recordId: string,
  remindAtIso: string
): Promise<{ ok: boolean; error: string | null }> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, error: null };
  }
  try {
    const { error } = await supabase
      .from('analyses')
      .update({ remind_at: remindAtIso })
      .eq('id', recordId);
    if (error) {
      return { ok: false, error: error.message };
    }
    return { ok: true, error: null };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Could not update reminder.',
    };
  }
}

export async function updateAnalysisReplied(
  recordId: string,
  replied: boolean
): Promise<{ ok: boolean; error: string | null }> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, error: null };
  }
  try {
    const { error } = await supabase
      .from('analyses')
      .update({ replied })
      .eq('id', recordId);
    if (error) {
      return { ok: false, error: error.message };
    }
    return { ok: true, error: null };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Could not update replied status.',
    };
  }
}
