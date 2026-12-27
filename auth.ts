import crypto from 'crypto';
import NextAuth, { type NextAuthConfig } from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import nodemailer from 'nodemailer';

export type OtpConnectedAppId = 'linkedin' | 'gmail' | 'discord';

export interface OtpUserProfile {
  uid: string;
  email: string;
  name: string;
  provider: 'email';
  connectedApps: OtpConnectedAppId[];
  onboardingCompleted: boolean;
  signedInAt: string;
}

interface OtpRecord {
  email: string;
  name: string;
  codeHash: string;
  expiresAt: number;
  attempts: number;
}

interface SendRateRecord {
  lastSentAt: number;
  windowStart: number;
  count: number;
}

const globalForAuth = globalThis as typeof globalThis & {
  __glintOtpStore?: Map<string, OtpRecord>;
  __glintOtpRateStore?: Map<string, SendRateRecord>;
  __glintOtpProfiles?: Map<string, OtpUserProfile>;
  __glintEphemeralAuthSecret?: string;
};

// Keep a single process-local random secret when AUTH_SECRET is unset in dev/demo
function resolveAuthSecret(): string {
  const configured = process.env.AUTH_SECRET?.trim();
  if (configured) return configured;
  if (!globalForAuth.__glintEphemeralAuthSecret) {
    globalForAuth.__glintEphemeralAuthSecret = crypto.randomBytes(32).toString('hex');
  }
  return globalForAuth.__glintEphemeralAuthSecret;
}

const otpStore = globalForAuth.__glintOtpStore ?? new Map<string, OtpRecord>();
globalForAuth.__glintOtpStore = otpStore;

const otpRateStore =
  globalForAuth.__glintOtpRateStore ?? new Map<string, SendRateRecord>();
globalForAuth.__glintOtpRateStore = otpRateStore;

const otpProfileStore =
  globalForAuth.__glintOtpProfiles ?? new Map<string, OtpUserProfile>();
globalForAuth.__glintOtpProfiles = otpProfileStore;

const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const OTP_MAX_ATTEMPTS = 5;
const SEND_COOLDOWN_MS = 30 * 1000; // 30 seconds between resends
const SEND_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const SEND_MAX_PER_WINDOW = 5;
const MAX_STORE_ENTRIES = 500;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const OTP_RE = /^\d{6}$/;
const VALID_CONNECTED_APPS: OtpConnectedAppId[] = ['linkedin', 'gmail', 'discord'];

function hashOtpCode(email: string, code: string): string {
  return crypto
    .createHmac('sha256', resolveAuthSecret())
    .update(`${email}:${code}`)
    .digest('hex');
}

export function deriveOtpUserId(email: string): string {
  return crypto.createHash('sha256').update(email.trim().toLowerCase()).digest('hex').slice(0, 16);
}

function sanitizeDisplayName(rawName: string | undefined, email: string): string {
  const cleaned = (rawName ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim()
    .slice(0, 100);
  if (cleaned) return cleaned;
  return email
    .split('@')[0]
    .replace(/[._-]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function sanitizeConnectedAppsList(input: unknown): OtpConnectedAppId[] {
  if (!Array.isArray(input)) return [];
  const unique = new Set<OtpConnectedAppId>();
  for (const item of input) {
    if (typeof item === 'string' && VALID_CONNECTED_APPS.includes(item as OtpConnectedAppId)) {
      unique.add(item as OtpConnectedAppId);
    }
  }
  return Array.from(unique).slice(0, 3);
}

function pruneExpiredRecords(now: number): void {
  if (otpStore.size > MAX_STORE_ENTRIES) {
    for (const [key, record] of otpStore) {
      if (now > record.expiresAt) otpStore.delete(key);
    }
  }
  if (otpRateStore.size > MAX_STORE_ENTRIES) {
    for (const [key, record] of otpRateStore) {
      if (now - record.windowStart > SEND_WINDOW_MS) otpRateStore.delete(key);
    }
  }
}

export function getOtpProfile(userId: string): OtpUserProfile | null {
  return otpProfileStore.get(userId) ?? null;
}

export function upsertOtpProfile(params: {
  uid: string;
  email: string;
  name?: string;
  connectedApps?: unknown;
  onboardingCompleted?: boolean;
}): OtpUserProfile {
  const existing = otpProfileStore.get(params.uid);
  const safeEmail = params.email.trim().toLowerCase();
  const safeName = sanitizeDisplayName(params.name ?? existing?.name, safeEmail);
  const safeApps =
    params.connectedApps !== undefined
      ? sanitizeConnectedAppsList(params.connectedApps)
      : existing?.connectedApps ?? [];

  const profile: OtpUserProfile = {
    uid: params.uid,
    email: safeEmail,
    name: safeName,
    provider: 'email',
    connectedApps: safeApps,
    onboardingCompleted:
      params.onboardingCompleted ?? existing?.onboardingCompleted ?? false,
    signedInAt: new Date().toISOString(),
  };

  otpProfileStore.set(params.uid, profile);
  return profile;
}

export class OtpError extends Error {
  status: number;
  retryAfterSeconds?: number;

  constructor(message: string, status = 400, retryAfterSeconds?: number) {
    super(message);
    this.status = status;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export interface SendOtpResult {
  email: string;
  name: string;
  expiresAt: string;
  delivery: 'email';
  resendAfterSeconds: number;
}

function buildOtpEmailContent(name: string, code: string) {
  const subject = `${code} is your GLINT verification code`;
  const text = `Hi ${name},\n\nYour GLINT verification code is ${code}.\n\nThis one-time code expires in 10 minutes. If you did not request it, you can ignore this email.`;
  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #0b1d3a; max-width: 460px; margin: 0 auto; padding: 32px 24px; border: 1px solid #e5eaf4; border-radius: 16px;">
      <p style="font-size: 13px; letter-spacing: 0.04em; text-transform: uppercase; color: #5b7cf0; font-weight: 600; margin: 0 0 8px;">GLINT</p>
      <h1 style="font-size: 22px; font-weight: 600; margin: 0 0 12px;">Your verification code</h1>
      <p style="font-size: 14px; color: #1d2f4f; line-height: 1.5; margin: 0 0 24px;">Enter this 6-digit code in Glint to verify your email and finish signing in. It expires in 10 minutes and can only be used once.</p>
      <div style="font-size: 32px; font-weight: 700; letter-spacing: 0.24em; text-align: center; padding: 18px 16px; background: #eef3ff; border-radius: 12px; color: #0b1d3a; font-variant-numeric: tabular-nums;">${code}</div>
      <p style="font-size: 12px; color: #64748b; margin: 24px 0 0;">If you did not request this code, you can safely ignore this email.</p>
    </div>
  `;
  return { subject, text, html };
}

/**
 * Generates a CSPRNG 6-digit OTP bound to the normalized email and name,
 * stores only its HMAC-SHA256 hash, and delivers it to the user's real inbox
 * via Resend (RESEND_API_KEY) or SMTP/Gmail (SMTP_USER + SMTP_PASS).
 */
export async function sendEmailOtp(
  rawEmail: string,
  rawName?: string
): Promise<SendOtpResult> {
  const email = rawEmail.trim().toLowerCase();
  if (!email || email.length > 254 || !EMAIL_RE.test(email)) {
    throw new OtpError('Please enter a valid email address.', 400);
  }

  const resendApiKey = process.env.RESEND_API_KEY?.trim();
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.trim();
  const hasSmtp = Boolean(smtpUser && smtpPass);

  if (!resendApiKey && !hasSmtp) {
    throw new OtpError(
      'Real email delivery is not configured yet. Add SMTP_USER and SMTP_PASS (Gmail App Password) or RESEND_API_KEY in Settings > Secrets.',
      503
    );
  }

  const now = Date.now();
  pruneExpiredRecords(now);

  // Per-email cooldown & window rate limit
  const rate = otpRateStore.get(email);
  if (rate) {
    const elapsedSinceLast = now - rate.lastSentAt;
    if (elapsedSinceLast < SEND_COOLDOWN_MS) {
      const waitSec = Math.ceil((SEND_COOLDOWN_MS - elapsedSinceLast) / 1000);
      throw new OtpError(
        `Please wait ${waitSec}s before requesting another code.`,
        429,
        waitSec
      );
    }
    if (now - rate.windowStart < SEND_WINDOW_MS && rate.count >= SEND_MAX_PER_WINDOW) {
      const waitSec = Math.ceil((SEND_WINDOW_MS - (now - rate.windowStart)) / 1000);
      throw new OtpError(
        'Too many verification codes requested. Please try again in a few minutes.',
        429,
        waitSec
      );
    }
  }

  const existingProfile = otpProfileStore.get(deriveOtpUserId(email));
  const cleanedIncomingName = (rawName ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim();
  const name = sanitizeDisplayName(
    cleanedIncomingName || existingProfile?.name,
    email
  );

  const code = crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');
  const codeHash = hashOtpCode(email, code);
  const expiresAtMs = now + OTP_TTL_MS;
  const expiresAt = new Date(expiresAtMs).toISOString();
  const { subject, text, html } = buildOtpEmailContent(name, code);

  if (resendApiKey) {
    const fromAddress = process.env.EMAIL_FROM?.trim() || 'GLINT <onboarding@resend.dev>';
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromAddress,
        to: [email],
        subject,
        text,
        html,
      }),
    });

    if (!res.ok) {
      throw new OtpError(
        'Could not send the OTP email via Resend. Check RESEND_API_KEY, EMAIL_FROM, and domain verification.',
        502
      );
    }
  } else {
    const smtpHost = process.env.SMTP_HOST?.trim() || 'smtp.gmail.com';
    const rawPort = Number(process.env.SMTP_PORT?.trim() || '465');
    const smtpPort = Number.isInteger(rawPort) && rawPort > 0 && rawPort <= 65535 ? rawPort : 465;
    const fromAddress = process.env.EMAIL_FROM?.trim() || `GLINT <${smtpUser}>`;

    try {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
      });

      await transporter.sendMail({
        from: fromAddress,
        to: email,
        subject,
        text,
        html,
      });
    } catch {
      throw new OtpError(
        'Could not send the OTP email via SMTP. Double-check SMTP_USER, SMTP_PASS (use a Gmail App Password), and SMTP_HOST.',
        502
      );
    }
  }

  otpStore.set(email, {
    email,
    name,
    codeHash,
    expiresAt: expiresAtMs,
    attempts: 0,
  });

  if (!rate || now - rate.windowStart >= SEND_WINDOW_MS) {
    otpRateStore.set(email, { lastSentAt: now, windowStart: now, count: 1 });
  } else {
    otpRateStore.set(email, {
      lastSentAt: now,
      windowStart: rate.windowStart,
      count: rate.count + 1,
    });
  }

  return {
    email,
    name,
    expiresAt,
    delivery: 'email',
    resendAfterSeconds: Math.round(SEND_COOLDOWN_MS / 1000),
  };
}

/**
 * Single-use constant-time verification for a 6-digit email OTP.
 * Enforces expiration and maximum failed attempts per code.
 */
function consumeEmailOtp(rawEmail: string, rawCode: string): OtpRecord | null {
  const email = rawEmail.trim().toLowerCase();
  const code = rawCode.replace(/\s+/g, '');

  if (!EMAIL_RE.test(email) || !OTP_RE.test(code)) return null;

  const record = otpStore.get(email);
  if (!record) return null;

  if (Date.now() > record.expiresAt) {
    otpStore.delete(email);
    return null;
  }

  if (record.attempts >= OTP_MAX_ATTEMPTS) {
    otpStore.delete(email);
    return null;
  }

  const expected = Buffer.from(record.codeHash, 'hex');
  const provided = Buffer.from(hashOtpCode(email, code), 'hex');
  const matches =
    expected.length === provided.length && crypto.timingSafeEqual(expected, provided);

  if (!matches) {
    record.attempts += 1;
    if (record.attempts >= OTP_MAX_ATTEMPTS) {
      otpStore.delete(email);
    } else {
      otpStore.set(email, record);
    }
    return null;
  }

  otpStore.delete(email);
  return record;
}

const useCrossSiteCookies = Boolean(process.env.APP_URL?.startsWith('https://'));

/**
 * NextAuth.js v5 configuration object for GLINT.
 */
export const authOptions: NextAuthConfig = {
  secret: resolveAuthSecret(),
  trustHost: true,
  session: {
    strategy: 'jwt',
    maxAge: 7 * 24 * 60 * 60, // 7 days
  },
  ...(useCrossSiteCookies
    ? {
        cookies: {
          sessionToken: {
            name: '__Secure-authjs.session-token',
            options: {
              httpOnly: true,
              sameSite: 'none' as const,
              path: '/',
              secure: true,
              partitioned: true,
            },
          },
          csrfToken: {
            name: '__Host-authjs.csrf-token',
            options: {
              httpOnly: true,
              sameSite: 'none' as const,
              path: '/',
              secure: true,
              partitioned: true,
            },
          },
          callbackUrl: {
            name: '__Secure-authjs.callback-url',
            options: {
              httpOnly: true,
              sameSite: 'none' as const,
              path: '/',
              secure: true,
              partitioned: true,
            },
          },
        },
      }
    : {}),

  pages: {
    signIn: '/?auth=1',
    error: '/?auth=1',
    newUser: '/',
  },

  providers: [
    Credentials({
      id: 'glint-email-otp',
      name: 'GLINT Email OTP',
      credentials: {
        email: { label: 'Email', type: 'email', placeholder: 'you@university.edu' },
        code: { label: 'Verification Code', type: 'text' },
      },
      async authorize(credentials) {
        const email =
          typeof credentials?.email === 'string' ? credentials.email.trim().toLowerCase() : '';
        const code =
          typeof credentials?.code === 'string' ? credentials.code.replace(/\s+/g, '') : '';

        const verified = consumeEmailOtp(email, code);
        if (!verified) return null;

        const userId = deriveOtpUserId(verified.email);
        const existing = getOtpProfile(userId);
        const profile = upsertOtpProfile({
          uid: userId,
          email: verified.email,
          name: verified.name,
          connectedApps: existing?.connectedApps ?? [],
          onboardingCompleted: existing?.onboardingCompleted ?? false,
        });

        return {
          id: profile.uid,
          name: profile.name,
          email: profile.email,
          image: null,
        };
      },
    }),
  ],

  callbacks: {
    async redirect({ url, baseUrl }) {
      if (url.startsWith('/') && !url.startsWith('//')) {
        return `${baseUrl}${url === '/login' ? '/' : url}`;
      }
      try {
        const parsed = new URL(url);
        if (parsed.origin === baseUrl) return parsed.toString();
      } catch {
        // Invalid URL falls back safely to /
      }
      return baseUrl;
    },

    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.name = user.name;
        token.email = user.email;
        token.picture = user.image ?? null;
      }
      return token;
    },

    async session({ session, token }) {
      if (session.user) {
        session.user.id = String(token.id ?? token.sub ?? '');
        session.user.name = typeof token.name === 'string' ? token.name : null;
        session.user.email = typeof token.email === 'string' ? token.email : '';
        session.user.image = typeof token.picture === 'string' ? token.picture : null;
      }
      return session;
    },
  },
};

export const { handlers, auth, signIn, signOut } = NextAuth(authOptions);
