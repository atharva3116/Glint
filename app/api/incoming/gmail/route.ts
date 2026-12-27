import { NextRequest, NextResponse } from 'next/server';
import { analyzeGatewayInput, GatewayConfigError } from '@/lib/gateway/analyze-text';
import { listGatewayRecords, saveGatewayRecord } from '@/lib/gateway/mock-store';
import {
  parseForwardedEmail,
  verifyInboundSecret,
  type EmailRawInput,
} from '@/lib/gateway/normalize';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const limitParam = Number(searchParams.get('limit') ?? 20);
  const limit = Number.isFinite(limitParam) ? limitParam : 20;

  return NextResponse.json(
    {
      source_platform: 'gmail',
      storage: 'mock-in-memory',
      records: listGatewayRecords('gmail', limit),
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

export async function POST(req: NextRequest) {
  if (!verifyInboundSecret(req.headers.get('x-glint-webhook-secret'))) {
    return NextResponse.json({ error: 'Unauthorized webhook request.' }, { status: 401 });
  }

  try {
    const contentType = (req.headers.get('content-type') || '').toLowerCase();
    let emailRaw: EmailRawInput;

    if (contentType.includes('text/plain')) {
      const text = await req.text();
      emailRaw = { kind: 'gmail', rawEmail: text };
    } else {
      const body = await req.json().catch(() => null);
      if (!body || typeof body !== 'object') {
        return NextResponse.json(
          { error: 'Invalid Gmail forwarding payload. Expected JSON or text/plain.' },
          { status: 400 }
        );
      }

      const b = body as Record<string, unknown>;
      emailRaw = {
        kind: 'gmail',
        from: typeof b.from === 'string' ? b.from : typeof b.sender === 'string' ? b.sender : undefined,
        senderName: typeof b.senderName === 'string' ? b.senderName : undefined,
        senderEmail: typeof b.senderEmail === 'string' ? b.senderEmail : undefined,
        subject: typeof b.subject === 'string' ? b.subject : undefined,
        body:
          typeof b.body === 'string'
            ? b.body
            : typeof b.text === 'string'
              ? b.text
              : typeof b.plain === 'string'
                ? b.plain
                : undefined,
        html: typeof b.html === 'string' ? b.html : undefined,
        rawEmail: typeof b.rawEmail === 'string' ? b.rawEmail : typeof b.raw === 'string' ? b.raw : undefined,
      };
    }

    const parsed = parseForwardedEmail(emailRaw);
    const contextText = [
      `Sender Name: ${parsed.senderName || 'Unknown'}`,
      `Sender Email: ${parsed.senderEmail || 'Unknown'}`,
      `Subject: ${parsed.subject}`,
      '',
      'Email Body:',
      parsed.bodyText || '(Empty body)',
    ].join('\n');

    const analysis = await analyzeGatewayInput(emailRaw, contextText);

    const record = saveGatewayRecord({
      source_platform: 'gmail',
      subject: parsed.subject,
      raw_preview: parsed.bodyText || parsed.subject,
      fallback_used: analysis.fallback_used,
      data: analysis.payload,
    });

    return NextResponse.json(
      {
        status: analysis.fallback_used ? 'fallback' : 'stored',
        storage: 'mock-in-memory',
        record_id: record.id,
        received_at: record.received_at,
        parsed_email: {
          sender: parsed.senderName || parsed.senderEmail || 'Unknown',
          sender_email: parsed.senderEmail || null,
          subject: parsed.subject,
        },
        ...analysis.payload,
        reply_draft: analysis.payload.suggested_reply,
        fallback_used: analysis.fallback_used,
        ...(analysis.fallback_reason ? { fallback_reason: analysis.fallback_reason } : {}),
        ...(analysis.model ? { model: analysis.model } : {}),
      },
      { status: analysis.fallback_used ? 200 : 201 }
    );
  } catch (err: unknown) {
    if (err instanceof GatewayConfigError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unexpected Gmail gateway error.' },
      { status: 500 }
    );
  }
}
