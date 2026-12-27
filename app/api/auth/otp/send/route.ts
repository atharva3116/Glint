import { NextRequest, NextResponse } from 'next/server';
import { OtpError, sendEmailOtp } from '@/auth';

export const dynamic = 'force-dynamic';

function isSameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return true;
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host');
  if (!host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) {
    return NextResponse.json(
      { error: 'Invalid request origin.' },
      { status: 403, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  try {
    const body = await req.json().catch(() => null);
    const email = typeof body?.email === 'string' ? body.email : '';
    const name = typeof body?.name === 'string' ? body.name : undefined;

    const result = await sendEmailOtp(email, name);

    return NextResponse.json(
      {
        ok: true,
        email: result.email,
        name: result.name,
        delivery: 'email',
        expiresAt: result.expiresAt,
        resendAfterSeconds: result.resendAfterSeconds,
        message: `We sent a 6-digit verification code to ${result.email}. Check your inbox (and spam folder).`,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    if (err instanceof OtpError) {
      return NextResponse.json(
        {
          error: err.message,
          ...(err.retryAfterSeconds ? { retryAfterSeconds: err.retryAfterSeconds } : {}),
        },
        {
          status: err.status,
          headers: {
            'Cache-Control': 'no-store',
            ...(err.retryAfterSeconds
              ? { 'Retry-After': String(err.retryAfterSeconds) }
              : {}),
          },
        }
      );
    }

    return NextResponse.json(
      { error: 'Could not send verification code. Please try again.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
