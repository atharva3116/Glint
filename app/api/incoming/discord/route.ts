import { NextRequest, NextResponse } from 'next/server';
import { analyzeGatewayInput, GatewayConfigError } from '@/lib/gateway/analyze-text';
import { listGatewayRecords, saveGatewayRecord } from '@/lib/gateway/mock-store';
import {
  isAllowedDiscordCdnUrl,
  normalizeInput,
  verifyInboundSecret,
  type DiscordRawInput,
} from '@/lib/gateway/normalize';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const ALLOWED_IMAGE_MIME = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
]);
const MAX_IMAGE_BYTES = 6 * 1024 * 1024;

function resolveAnalyzeEndpoint(req: NextRequest): string {
  const configured = process.env.GLINT_API_BASE_URL?.trim();
  if (configured) {
    return `${configured.replace(/\/+$/, '')}/api/analyze`;
  }
  const appUrl = process.env.APP_URL?.trim();
  if (appUrl) {
    return `${appUrl.replace(/\/+$/, '')}/api/analyze`;
  }
  const url = new URL(req.url);
  return `${url.origin}/api/analyze`;
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const limitParam = Number(searchParams.get('limit') ?? 20);
  const limit = Number.isFinite(limitParam) ? limitParam : 20;

  return NextResponse.json(
    {
      source_platform: 'discord',
      storage: 'mock-in-memory',
      records: listGatewayRecords('discord', limit),
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

export async function POST(req: NextRequest) {
  if (!verifyInboundSecret(req.headers.get('x-glint-webhook-secret'))) {
    return NextResponse.json({ error: 'Unauthorized webhook request.' }, { status: 401 });
  }

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid Discord payload.' }, { status: 400 });
    }

    const b = body as Record<string, unknown>;
    const content = typeof b.content === 'string' ? b.content.trim() : '';
    const authorName = typeof b.authorName === 'string' ? b.authorName.trim() : undefined;
    const channelName = typeof b.channelName === 'string' ? b.channelName.trim() : undefined;
    const attachmentUrl = typeof b.attachmentUrl === 'string' ? b.attachmentUrl.trim() : undefined;
    const attachmentMimeType =
      typeof b.attachmentMimeType === 'string' ? b.attachmentMimeType.toLowerCase().trim() : undefined;

    const rawInput: DiscordRawInput = {
      kind: 'discord',
      content,
      authorName,
      channelName,
      attachmentUrl,
      attachmentMimeType,
    };

    // If a Discord CDN screenshot URL is provided, download safely (allowlist + size cap) and forward to /api/analyze
    if (attachmentUrl) {
      if (!isAllowedDiscordCdnUrl(attachmentUrl)) {
        return NextResponse.json(
          { error: 'Attachment URL must use an HTTPS Discord CDN host (cdn.discordapp.com or media.discordapp.com).' },
          { status: 400 }
        );
      }

      const imgRes = await fetch(attachmentUrl);
      if (!imgRes.ok) {
        return NextResponse.json(
          { error: 'Could not fetch Discord attachment image.' },
          { status: 502 }
        );
      }

      const mime = (attachmentMimeType || imgRes.headers.get('content-type') || 'image/png')
        .split(';')[0]
        .trim()
        .toLowerCase();

      if (!ALLOWED_IMAGE_MIME.has(mime)) {
        return NextResponse.json(
          { error: 'Unsupported Discord attachment format. Please upload PNG, JPG, WebP, or GIF.' },
          { status: 400 }
        );
      }

      const arrayBuf = await imgRes.arrayBuffer();
      if (arrayBuf.byteLength === 0 || arrayBuf.byteLength > MAX_IMAGE_BYTES) {
        return NextResponse.json(
          { error: 'Attachment image is empty or exceeds the 6 MB limit.' },
          { status: 400 }
        );
      }

      const dataUrl = `data:${mime};base64,${Buffer.from(arrayBuf).toString('base64')}`;
      const analyzeRes = await fetch(resolveAnalyzeEndpoint(req), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: dataUrl,
          mimeType: mime,
        }),
      });

      const analyzePayload = await analyzeRes.json().catch(() => null);
      if (!analyzeRes.ok) {
        return NextResponse.json(
          { error: (analyzePayload as { error?: string } | null)?.error || 'Vision analysis failed.' },
          { status: analyzeRes.status }
        );
      }

      const normalized = normalizeInput(rawInput, analyzePayload);
      const fallbackUsed = normalized.intent.toLowerCase().includes('need more context');

      const record = saveGatewayRecord({
        source_platform: 'discord',
        subject: channelName ? `#${channelName}` : 'Discord DM',
        raw_preview: content || 'Screenshot attachment',
        fallback_used: fallbackUsed,
        data: normalized,
      });

      return NextResponse.json(
        {
          status: fallbackUsed ? 'fallback' : 'stored',
          storage: 'mock-in-memory',
          record_id: record.id,
          received_at: record.received_at,
          ...normalized,
          fallback_used: fallbackUsed,
        },
        { status: fallbackUsed ? 200 : 201 }
      );
    }

    // Text-only Discord message path
    const contextText = [
      authorName ? `Author: ${authorName}` : '',
      channelName ? `Channel: #${channelName}` : 'Channel: DM',
      '',
      content,
    ]
      .filter(Boolean)
      .join('\n');

    const analysis = await analyzeGatewayInput(rawInput, contextText);
    const record = saveGatewayRecord({
      source_platform: 'discord',
      subject: channelName ? `#${channelName}` : 'Discord DM',
      raw_preview: content,
      fallback_used: analysis.fallback_used,
      data: analysis.payload,
    });

    return NextResponse.json(
      {
        status: analysis.fallback_used ? 'fallback' : 'stored',
        storage: 'mock-in-memory',
        record_id: record.id,
        received_at: record.received_at,
        ...analysis.payload,
        fallback_used: analysis.fallback_used,
        ...(analysis.fallback_reason ? { fallback_reason: analysis.fallback_reason } : {}),
      },
      { status: analysis.fallback_used ? 200 : 201 }
    );
  } catch (err: unknown) {
    if (err instanceof GatewayConfigError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unexpected Discord gateway error.' },
      { status: 500 }
    );
  }
}
