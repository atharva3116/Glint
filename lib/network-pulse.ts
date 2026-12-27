import type {
  GlintPlatform,
  NetworkPulseEvent,
  NetworkPulseEventType,
} from '@/lib/types';

export const PULSE_WINDOW_HOURS = 72;
export const LIVE_MIN_INTERVAL_MS = 15_000;
export const LIVE_MAX_INTERVAL_MS = 30_000;

interface ContactTemplate {
  contact_name: string;
  platform: GlintPlatform;
  basePriority: 1 | 2 | 3 | 4 | 5;
  weight: number;
}

const CONTACT_POOL: ContactTemplate[] = [
  { contact_name: 'Sarah Chen', platform: 'linkedin', basePriority: 5, weight: 5 },
  { contact_name: 'Marcus Alvarez', platform: 'gmail', basePriority: 5, weight: 5 },
  { contact_name: 'Dr. Priya Nair', platform: 'gmail', basePriority: 4, weight: 4 },
  { contact_name: 'Elena Rostova', platform: 'linkedin', basePriority: 4, weight: 4 },
  { contact_name: 'Devon Brooks', platform: 'linkedin', basePriority: 4, weight: 4 },
  { contact_name: 'Prof. David Okafor', platform: 'gmail', basePriority: 4, weight: 3 },
  { contact_name: 'Maya Patel', platform: 'discord', basePriority: 3, weight: 3 },
  { contact_name: 'Liam O’Connor', platform: 'discord', basePriority: 3, weight: 3 },
  { contact_name: 'Hannah Kim', platform: 'linkedin', basePriority: 3, weight: 2 },
  { contact_name: 'Jordan Reyes', platform: 'gmail', basePriority: 2, weight: 2 },
  { contact_name: 'Alex Tan', platform: 'discord', basePriority: 2, weight: 1 },
  { contact_name: 'Campus Career Digest', platform: 'gmail', basePriority: 1, weight: 1 },
];

const EVENT_TYPE_WEIGHTS: Record<NetworkPulseEventType, number> = {
  replied: 1.35,
  viewed: 1.0,
  sent: 0.72,
};

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pickWeighted<T extends { weight: number }>(items: T[]): T {
  const total = items.reduce((sum, item) => sum + item.weight, 0);
  let threshold = Math.random() * total;
  for (const item of items) {
    threshold -= item.weight;
    if (threshold <= 0) return item;
  }
  return items[items.length - 1];
}

function pickEventType(priority: number): NetworkPulseEventType {
  // Higher-priority threads are weighted toward urgent replies and active views
  const roll = Math.random();
  if (priority >= 5) {
    if (roll < 0.58) return 'replied';
    if (roll < 0.88) return 'viewed';
    return 'sent';
  }
  if (priority === 4) {
    if (roll < 0.42) return 'replied';
    if (roll < 0.8) return 'viewed';
    return 'sent';
  }
  if (priority === 3) {
    if (roll < 0.28) return 'replied';
    if (roll < 0.65) return 'viewed';
    return 'sent';
  }
  if (roll < 0.15) return 'replied';
  if (roll < 0.45) return 'viewed';
  return 'sent';
}

function computePulseWeight(
  priority: 1 | 2 | 3 | 4 | 5,
  eventType: NetworkPulseEventType
): number {
  const raw = priority * EVENT_TYPE_WEIGHTS[eventType];
  return Math.min(5, Math.max(1, Number(raw.toFixed(2))));
}

function computePulseLabel(priority: 1 | 2 | 3 | 4 | 5, eventType: NetworkPulseEventType): string {
  if (priority >= 5 && eventType === 'replied') return 'Immediate pulse';
  if (priority >= 5) return 'Critical pulse';
  if (priority === 4 && eventType !== 'sent') return 'Urgent pulse';
  if (priority === 4) return 'High pulse';
  if (priority === 3) return 'Active pulse';
  return 'Steady';
}

function makeEventId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `pulse-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `pulse-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function clampPriority(val: unknown): 1 | 2 | 3 | 4 | 5 {
  const n = Math.round(Number(val));
  if (!Number.isFinite(n) || n < 1) return 1;
  if (n > 5) return 5;
  return n as 1 | 2 | 3 | 4 | 5;
}

export function getNextLiveIntervalMs(): number {
  return randomInt(LIVE_MIN_INTERVAL_MS, LIVE_MAX_INTERVAL_MS);
}

/**
 * Generates an initial feed of 6–8 time-stamped events spanning the last 72 hours.
 * High-priority items are weighted toward more recent timestamps and stronger pulse weights.
 */
export function generatePulseSeedFeed(requestedCount?: number): NetworkPulseEvent[] {
  const count =
    typeof requestedCount === 'number' && Number.isFinite(requestedCount)
      ? Math.min(8, Math.max(6, Math.round(requestedCount)))
      : randomInt(6, 8);

  const nowMs = Date.now();
  const windowMs = PULSE_WINDOW_HOURS * 60 * 60 * 1000;
  const available = [...CONTACT_POOL];
  const selectedContacts: ContactTemplate[] = [];

  // Ensure every platform appears at least once in the seed feed
  const requiredPlatforms: GlintPlatform[] = ['linkedin', 'gmail', 'discord'];
  for (const plat of requiredPlatforms) {
    const candidates = available.filter((c) => c.platform === plat);
    const chosen = pickWeighted(candidates);
    selectedContacts.push(chosen);
    const idx = available.indexOf(chosen);
    if (idx !== -1) available.splice(idx, 1);
  }

  while (selectedContacts.length < count && available.length > 0) {
    const chosen = pickWeighted(available);
    selectedContacts.push(chosen);
    const idx = available.indexOf(chosen);
    if (idx !== -1) available.splice(idx, 1);
  }

  // Ensure every event_type appears at least once for a rich demo
  const guaranteedTypes: NetworkPulseEventType[] = ['replied', 'viewed', 'sent'];

  const events: NetworkPulseEvent[] = selectedContacts.map((contact, idx) => {
    const priority = contact.basePriority;
    const eventType =
      idx < guaranteedTypes.length ? guaranteedTypes[idx] : pickEventType(priority);

    // Weight recency by priority: P5 clusters within 0.25–12h, P4 within 2–30h, P1–3 across 8–72h
    let ageMs: number;
    if (idx === 0) {
      // Always anchor the freshest item near "just now" so the top card feels alive
      ageMs = randomInt(4, 28) * 60 * 1000;
    } else if (idx === selectedContacts.length - 1) {
      // Anchor one event close to the 72h boundary so the feed genuinely spans the last 72h
      ageMs = windowMs - randomInt(40, 260) * 60 * 1000;
    } else if (priority >= 5) {
      ageMs = randomInt(18, 12 * 60) * 60 * 1000;
    } else if (priority === 4) {
      ageMs = randomInt(2 * 60, 28 * 60) * 60 * 1000;
    } else if (priority === 3) {
      ageMs = randomInt(10 * 60, 52 * 60) * 60 * 1000;
    } else {
      ageMs = randomInt(24 * 60, PULSE_WINDOW_HOURS * 60 - 45) * 60 * 1000;
    }

    return {
      id: makeEventId(),
      event_type: eventType,
      platform: contact.platform,
      contact_name: contact.contact_name,
      timestamp: new Date(nowMs - Math.min(ageMs, windowMs)).toISOString(),
      priority,
      pulse_weight: computePulseWeight(priority, eventType),
      pulse_label: computePulseLabel(priority, eventType),
    };
  });

  return events.sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );
}

/**
 * Generates a single live event stamped right now, weighted toward urgent P3–P5 demo activity.
 */
export function generateLivePulseEvent(overrides?: {
  platform?: GlintPlatform;
  event_type?: NetworkPulseEventType;
  priority?: number;
  contact_name?: string;
}): NetworkPulseEvent {
  const filteredPool = overrides?.platform
    ? CONTACT_POOL.filter((c) => c.platform === overrides.platform)
    : CONTACT_POOL;

  const chosen = pickWeighted(filteredPool.length > 0 ? filteredPool : CONTACT_POOL);
  const priority =
    overrides?.priority !== undefined
      ? clampPriority(overrides.priority)
      : chosen.basePriority;

  const eventType: NetworkPulseEventType =
    overrides?.event_type === 'sent' ||
    overrides?.event_type === 'viewed' ||
    overrides?.event_type === 'replied'
      ? overrides.event_type
      : pickEventType(priority);

  const platform: GlintPlatform =
    overrides?.platform === 'linkedin' ||
    overrides?.platform === 'gmail' ||
    overrides?.platform === 'discord'
      ? overrides.platform
      : chosen.platform;

  const contactName = overrides?.contact_name?.trim() || chosen.contact_name;

  return {
    id: makeEventId(),
    event_type: eventType,
    platform,
    contact_name: contactName,
    timestamp: new Date().toISOString(),
    priority,
    pulse_weight: computePulseWeight(priority, eventType),
    pulse_label: computePulseLabel(priority, eventType),
  };
}
