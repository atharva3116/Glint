import { NextRequest, NextResponse } from 'next/server';
import {
  auth,
  getOtpProfile,
  sanitizeConnectedAppsList,
  upsertOtpProfile,
} from '@/auth';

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

export async function GET() {
  const session = await auth();
  if (!session?.user?.id || !session.user.email) {
    return NextResponse.json(
      { authenticated: false, profile: null },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const profile =
    getOtpProfile(session.user.id) ??
    upsertOtpProfile({
      uid: session.user.id,
      email: session.user.email,
      name: session.user.name ?? undefined,
      connectedApps: [],
      onboardingCompleted: false,
    });

  return NextResponse.json(
    { authenticated: true, profile },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) {
    return NextResponse.json(
      { error: 'Invalid request origin.' },
      { status: 403, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const session = await auth();
  if (!session?.user?.id || !session.user.email) {
    return NextResponse.json(
      { error: 'Please sign in first.' },
      { status: 401, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const body = await req.json().catch(() => null);
  const name = typeof body?.name === 'string' ? body.name : session.user.name ?? undefined;
  const connectedApps = sanitizeConnectedAppsList(body?.connectedApps);

  const profile = upsertOtpProfile({
    uid: session.user.id,
    email: session.user.email,
    name,
    connectedApps,
    onboardingCompleted: true,
  });

  return NextResponse.json(
    { ok: true, profile },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
