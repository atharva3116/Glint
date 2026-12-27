import crypto from 'crypto';
import type { GatewaySourcePlatform, GlintStandardPayload } from '@/lib/gateway/normalize';

export interface StoredGatewayRecord {
  id: string;
  received_at: string;
  source_platform: GatewaySourcePlatform;
  subject?: string;
  raw_preview: string;
  fallback_used: boolean;
  data: GlintStandardPayload;
}

const MAX_RECORDS = 50;

const globalStore = globalThis as typeof globalThis & {
  __glintGatewayRecords?: StoredGatewayRecord[];
};

function getStore(): StoredGatewayRecord[] {
  if (!globalStore.__glintGatewayRecords) {
    globalStore.__glintGatewayRecords = [];
  }
  return globalStore.__glintGatewayRecords;
}

export function saveGatewayRecord(input: {
  source_platform: GatewaySourcePlatform;
  subject?: string;
  raw_preview: string;
  fallback_used: boolean;
  data: GlintStandardPayload;
}): StoredGatewayRecord {
  const record: StoredGatewayRecord = {
    id: `gw-${crypto.randomUUID().slice(0, 8)}`,
    received_at: new Date().toISOString(),
    source_platform: input.source_platform,
    subject: input.subject,
    raw_preview: input.raw_preview.slice(0, 280),
    fallback_used: input.fallback_used,
    data: input.data,
  };

  const store = getStore();
  store.unshift(record);
  if (store.length > MAX_RECORDS) {
    store.length = MAX_RECORDS;
  }
  return record;
}

export function listGatewayRecords(
  platform?: GatewaySourcePlatform,
  limit = 20
): StoredGatewayRecord[] {
  const store = getStore();
  const safeLimit = Math.min(MAX_RECORDS, Math.max(1, Math.round(limit)));
  const filtered = platform ? store.filter((r) => r.source_platform === platform) : store;
  return filtered.slice(0, safeLimit);
}

export function clearGatewayRecords(): void {
  globalStore.__glintGatewayRecords = [];
}
