import crypto from 'crypto';

export type GatewaySourcePlatform = 'gmail' | 'discord';

export interface GlintStandardPayload {
  person: string;
  role: string;
  company: string;
  intent: string;
  priority: 1 | 2 | 3 | 4 | 5;
  suggested_reply: string;
  source_platform: GatewaySourcePlatform;
}

export interface ParsedEmailInput {
  senderName: string;
  senderEmail: string;
  subject: string;
  bodyText: string;
}

export interface DiscordRawInput {
  kind: 'discord';
  content: string;
  authorName?: string;
  channelName?: string;
  attachmentUrl?: string;
  attachmentMimeType?: string;
}

export interface EmailRawInput {
  kind: 'gmail';
  from?: string;
  senderName?: string;
  senderEmail?: string;
  subject?: string;
  body?: string;
  html?: string;
  rawEmail?: string;
}

export type GatewayRawInput = DiscordRawInput | EmailRawInput;

export interface PartialAiExtraction {
  person?: unknown;
  role?: unknown;
  company?: unknown;
  intent?: unknown;
  priority?: unknown;
  suggested_reply?: unknown;
  reply_draft?: unknown;
  reply?: unknown;
  shadow_link?: unknown;
}

export const NEED_MORE_CONTEXT_MESSAGE =
  'Need more context — please share the full message thread, sender details, or a clearer screenshot so GLINT can score urgency and draft a tailored reply.';

const DISCORD_CDN_HOSTS = new Set(['cdn.discordapp.com', 'media.discordapp.com']);
const MAX_FIELD_LEN = 240;
const MAX_REPLY_LEN = 1500;
const MAX_BODY_LEN = 20_000;

function cleanString(value: unknown, maxLen = MAX_FIELD_LEN): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\r\n/g, '\n').replace(/\u0000/g, '').trim().slice(0, maxLen);
}

function clampPriority(value: unknown): 1 | 2 | 3 | 4 | 5 {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n) || n < 1) return 1;
  if (n > 5) return 5;
  return n as 1 | 2 | 3 | 4 | 5;
}

/**
 * Safely strips HTML markup from forwarded email bodies without DOM execution.
 */
export function stripHtmlToText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|tr|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, MAX_BODY_LEN);
}

/**
 * Extracts display name and email address from a header like:
 * "Sarah Chen <sarah.chen@nvidia.com>"
 */
export function parseSenderHeader(rawFrom: string): { name: string; email: string } {
  const trimmed = cleanString(rawFrom, 320);
  if (!trimmed) return { name: '', email: '' };

  const angleMatch = /^"?([^"<]+?)"?\s*<([^>]+)>$/.exec(trimmed);
  if (angleMatch) {
    return {
      name: cleanString(angleMatch[1], 120),
      email: cleanString(angleMatch[2], 180).toLowerCase(),
    };
  }

  const emailOnly = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.exec(trimmed);
  if (emailOnly) {
    const email = emailOnly[0].toLowerCase();
    const localPart = email.split('@')[0].replace(/[._-]+/g, ' ').trim();
    const derivedName = localPart
      ? localPart.replace(/\b\w/g, (ch) => ch.toUpperCase())
      : '';
    return { name: derivedName, email };
  }

  return { name: trimmed, email: '' };
}

/**
 * Parses a forwarded Gmail payload (structured JSON fields or raw forwarded email text)
 * into clean sender, subject, and body fields.
 */
export function parseForwardedEmail(input: Omit<EmailRawInput, 'kind'>): ParsedEmailInput {
  let rawFrom = cleanString(input.from, 320);
  let subject = cleanString(input.subject, 300);
  let bodyText = cleanString(input.body, MAX_BODY_LEN);

  if (!bodyText && input.html) {
    bodyText = stripHtmlToText(input.html);
  }

  const rawEmail = cleanString(input.rawEmail, MAX_BODY_LEN);
  if (rawEmail) {
    // Support Gmail's forwarded block header: "---------- Forwarded message ---------"
    const forwardedSplit = rawEmail.split(/-{5,}\s*Forwarded message\s*-{5,}/i);
    const segment = forwardedSplit.length > 1 ? forwardedSplit[forwardedSplit.length - 1] : rawEmail;

    const lines = segment.split('\n');
    const bodyStartLines: string[] = [];
    let readingHeaders = true;

    for (const line of lines) {
      const trimmedLine = line.trim();
      if (readingHeaders) {
        if (!trimmedLine) {
          if (rawFrom || subject || bodyStartLines.length > 0) {
            readingHeaders = false;
          }
          continue;
        }
        const fromMatch = /^from:\s*(.+)$/i.exec(trimmedLine);
        if (fromMatch && !rawFrom) {
          rawFrom = cleanString(fromMatch[1], 320);
          continue;
        }
        const subjMatch = /^subject:\s*(.+)$/i.exec(trimmedLine);
        if (subjMatch && !subject) {
          subject = cleanString(subjMatch[1], 300);
          continue;
        }
        if (/^(date|to|cc|reply-to|message-id):/i.test(trimmedLine)) {
          continue;
        }
        readingHeaders = false;
      }
      bodyStartLines.push(line);
    }

    if (!bodyText) {
      bodyText = bodyStartLines.join('\n').trim().slice(0, MAX_BODY_LEN);
    }
  }

  const parsedSender = parseSenderHeader(rawFrom);
  return {
    senderName: cleanString(input.senderName, 120) || parsedSender.name,
    senderEmail: cleanString(input.senderEmail, 180).toLowerCase() || parsedSender.email,
    subject: subject || '(No subject)',
    bodyText,
  };
}

/**
 * Generates a standardized safe fallback record when input or AI output lacks context.
 */
export function createNeedMoreContextFallback(
  sourcePlatform: GatewaySourcePlatform,
  hints?: { person?: string; role?: string; company?: string }
): GlintStandardPayload {
  return {
    person: cleanString(hints?.person, 120) || 'Unknown Sender',
    role: cleanString(hints?.role, 120) || 'Unverified Contact',
    company: cleanString(hints?.company, 120) || 'Not Detected',
    intent: 'Need more context',
    priority: 1,
    suggested_reply: NEED_MORE_CONTEXT_MESSAGE,
    source_platform: sourcePlatform,
  };
}

function inferCompanyFromEmail(email: string): string {
  const match = /@([a-zA-Z0-9.-]+)$/.exec(email);
  if (!match) return '';
  const domain = match[1].toLowerCase();
  if (/^(gmail|yahoo|outlook|hotmail|icloud|proton\.me)\./.test(domain) || domain === 'gmail.com') {
    return '';
  }
  const stem = domain.split('.')[0];
  if (!stem || stem.length < 2) return '';
  return stem.charAt(0).toUpperCase() + stem.slice(1);
}

/**
 * Shared Standardization Middleware:
 * Takes raw input from either a Discord message or a forwarded Gmail email,
 * plus optional structured AI output, and maps it to the canonical GLINT JSON schema.
 */
export function normalizeInput(
  raw: GatewayRawInput,
  aiOutput?: PartialAiExtraction | null
): GlintStandardPayload {
  const sourcePlatform: GatewaySourcePlatform = raw.kind;

  let fallbackPerson = '';
  let fallbackCompany = '';

  if (raw.kind === 'gmail') {
    const parsedEmail = parseForwardedEmail(raw);
    fallbackPerson = parsedEmail.senderName || parsedEmail.senderEmail;
    fallbackCompany = inferCompanyFromEmail(parsedEmail.senderEmail);
  } else {
    fallbackPerson = cleanString(raw.authorName, 120);
  }

  if (!aiOutput || typeof aiOutput !== 'object') {
    return createNeedMoreContextFallback(sourcePlatform, {
      person: fallbackPerson,
      company: fallbackCompany,
    });
  }

  const intent = cleanString(aiOutput.intent, MAX_FIELD_LEN);
  const suggestedReply =
    cleanString(aiOutput.suggested_reply, MAX_REPLY_LEN) ||
    cleanString(aiOutput.reply_draft, MAX_REPLY_LEN) ||
    cleanString(aiOutput.reply, MAX_REPLY_LEN);

  // If the AI returned no meaningful intent or reply, emit the safe fallback
  if (!intent && !suggestedReply) {
    return createNeedMoreContextFallback(sourcePlatform, {
      person: cleanString(aiOutput.person, 120) || fallbackPerson,
      role: cleanString(aiOutput.role, 120),
      company: cleanString(aiOutput.company, 120) || fallbackCompany,
    });
  }

  return {
    person: cleanString(aiOutput.person, 120) || fallbackPerson || 'Unknown Sender',
    role: cleanString(aiOutput.role, 120) || 'Professional Contact',
    company: cleanString(aiOutput.company, 120) || fallbackCompany || 'Not Detected',
    intent: intent || 'Need more context',
    priority: clampPriority(aiOutput.priority),
    suggested_reply: suggestedReply || NEED_MORE_CONTEXT_MESSAGE,
    source_platform: sourcePlatform,
  };
}

/**
 * Validates that an external attachment URL belongs strictly to Discord's HTTPS CDN hosts.
 */
export function isAllowedDiscordCdnUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    return DISCORD_CDN_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

/**
 * Optional webhook secret check using constant-time comparison when
 * GLINT_INBOUND_SECRET is configured on the server.
 */
export function verifyInboundSecret(providedHeader: string | null): boolean {
  const expected = process.env.GLINT_INBOUND_SECRET;
  if (!expected) return true; // Open in local/demo environments until a secret is set
  if (!providedHeader) return false;
  const a = Buffer.from(providedHeader);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
