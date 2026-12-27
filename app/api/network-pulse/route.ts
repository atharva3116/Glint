import { NextRequest, NextResponse } from 'next/server';
import {
  LIVE_MAX_INTERVAL_MS,
  LIVE_MIN_INTERVAL_MS,
  PULSE_WINDOW_HOURS,
  generateLivePulseEvent,
  generatePulseSeedFeed,
  getNextLiveIntervalMs,
} from '@/lib/network-pulse';
import type {
  GlintPlatform,
  NetworkPulseEventType,
  NetworkPulseResponse,
} from '@/lib/types';

export const dynamic = 'force-dynamic';

const VALID_PLATFORMS = new Set<GlintPlatform>(['linkedin', 'gmail', 'discord']);
const VALID_EVENT_TYPES = new Set<NetworkPulseEventType>(['sent', 'viewed', 'replied']);

function noStoreJson<T>(data: T, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: {
      'Cache-Control': 'no-store, no-cache, must-revalidate',
    },
  });
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const modeParam = (searchParams.get('mode') || 'seed').toLowerCase().trim();
  const countParam = searchParams.get('count');

  const isTick = modeParam === 'tick' || modeParam === 'live';

  if (isTick) {
    const event = generateLivePulseEvent();
    const payload: NetworkPulseResponse = {
      mode: 'tick',
      window_hours: PULSE_WINDOW_HOURS,
      live_interval_range_ms: {
        min: LIVE_MIN_INTERVAL_MS,
        max: LIVE_MAX_INTERVAL_MS,
      },
      next_poll_ms: getNextLiveIntervalMs(),
      generated_at: new Date().toISOString(),
      events: [event],
    };
    return noStoreJson(payload);
  }

  const parsedCount = countParam !== null ? Number(countParam) : undefined;
  const events = generatePulseSeedFeed(parsedCount);

  const payload: NetworkPulseResponse = {
    mode: 'seed',
    window_hours: PULSE_WINDOW_HOURS,
    live_interval_range_ms: {
      min: LIVE_MIN_INTERVAL_MS,
      max: LIVE_MAX_INTERVAL_MS,
    },
    next_poll_ms: getNextLiveIntervalMs(),
    generated_at: new Date().toISOString(),
    events,
  };

  return noStoreJson(payload);
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const rawPlatform = typeof body?.platform === 'string' ? body.platform.toLowerCase().trim() : '';
  const rawEventType =
    typeof body?.event_type === 'string' ? body.event_type.toLowerCase().trim() : '';
  const rawPriority = body?.priority;
  const rawContact = typeof body?.contact_name === 'string' ? body.contact_name.slice(0, 80) : '';

  const event = generateLivePulseEvent({
    platform: VALID_PLATFORMS.has(rawPlatform as GlintPlatform)
      ? (rawPlatform as GlintPlatform)
      : undefined,
    event_type: VALID_EVENT_TYPES.has(rawEventType as NetworkPulseEventType)
      ? (rawEventType as NetworkPulseEventType)
      : undefined,
    priority:
      rawPriority !== undefined && Number.isFinite(Number(rawPriority))
        ? Number(rawPriority)
        : undefined,
    contact_name: rawContact || undefined,
  });

  const payload: NetworkPulseResponse = {
    mode: 'tick',
    window_hours: PULSE_WINDOW_HOURS,
    live_interval_range_ms: {
      min: LIVE_MIN_INTERVAL_MS,
      max: LIVE_MAX_INTERVAL_MS,
    },
    next_poll_ms: getNextLiveIntervalMs(),
    generated_at: new Date().toISOString(),
    events: [event],
  };

  return noStoreJson(payload, 201);
}
