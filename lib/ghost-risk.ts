export const GHOST_RISK_UNIT_USD = 15_000;
const MAX_MAILTO_LENGTH = 1900;
const EMAIL_RE = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;

export interface GhostRiskContext {
  role?: string;
  company?: string;
  intent?: string;
  platform?: string;
  analyzedAt?: string;
  replied?: boolean;
  is_interview_related?: boolean;
  is_financial_or_career_lead?: boolean;
  estimated_value_at_risk?: number;
}

export interface GhostRiskEstimate {
  amount: number;
  formatted: string;
  tierLabel: string;
  baseAmount: number;
  urgencyMultiplier: number;
  urgencyLabel: string;
  decayMultiplier: number;
  decayLabel: string;
}

const TIER_1_RE =
  /\b(?:nvidia|google|openai|anthropic|stripe|meta|apple|microsoft|amazon|deepmind|tesla|netflix|uber|databricks|snowflake|palantir|figma|vercel|linear|recruiter|talent|hiring\s+manager|final\s+round|onsite|offer|staff\s+engineer|principal|director|vp|ceo|cto|head\s+of|swe|ml\s+engineer|software\s+engineer|internship)\b/i;

const TIER_2_RE =
  /\b(?:research|lab|professor|dr\.|faculty|phd|ra|fellowship|grant|startup|seed|founder|co-?founder|partner|investor|vc|advisor|interview|freelance|client|contract|consulting)\b/i;

const TIER_3_RE =
  /\b(?:collab|collaboration|project\s+lead|paid|bounty|sponsor|partnership)\b/i;

const NON_LEAD_RE =
  /\b(?:hackathon\s+announcement|event\s+announcement|community\s+update|newsletter|digest|promo|promotional|casual\s+chat|server\s+announcement|workshop\s+reminder|general\s+chat|meme|giveaway|club\s+update|rsvp|reminder)\b/i;

const URGENCY_TABLE: Record<1 | 2 | 3 | 4 | 5, { mult: number; label: string }> = {
  5: { mult: 1.25, label: 'P5 · Critical' },
  4: { mult: 1.0, label: 'P4 · High' },
  3: { mult: 0.72, label: 'P3 · Medium' },
  2: { mult: 0.45, label: 'P2 · Low' },
  1: { mult: 0.28, label: 'P1 · Minimal' },
};

export function clampGhostPriority(priority: number): 1 | 2 | 3 | 4 | 5 {
  const num = Number(priority);
  if (!Number.isFinite(num)) return 1;
  return Math.min(5, Math.max(1, Math.round(num))) as 1 | 2 | 3 | 4 | 5;
}

function resolveOpportunityTier(context?: GhostRiskContext): { baseAmount: number; tierLabel: string } {
  const haystack = `${context?.role ?? ''} ${context?.company ?? ''} ${context?.intent ?? ''}`.trim();
  if (!haystack) {
    return { baseAmount: 3_500, tierLabel: 'Baseline · Career message' };
  }
  if (TIER_1_RE.test(haystack)) {
    return { baseAmount: 12_000, tierLabel: 'Tier 1 · Technical recruiting / leadership' };
  }
  if (TIER_2_RE.test(haystack)) {
    return { baseAmount: 5_500, tierLabel: 'Tier 2 · Research / early-stage / client lead' };
  }
  if (TIER_3_RE.test(haystack)) {
    return { baseAmount: 2_200, tierLabel: 'Tier 3 · Project / partnership opportunity' };
  }
  return { baseAmount: 1_500, tierLabel: 'Standard · Career networking lead' };
}

function resolveDelayDecay(context?: GhostRiskContext): { mult: number; label: string } {
  if (context?.replied) {
    return { mult: 0.15, label: 'Replied · residual follow-up risk' };
  }
  if (!context?.analyzedAt) {
    return { mult: 1.0, label: 'Fresh (< 2h window) · peak odds' };
  }
  const parsed = Date.parse(context.analyzedAt);
  if (!Number.isFinite(parsed)) {
    return { mult: 1.0, label: 'Fresh (< 2h window) · peak odds' };
  }
  const elapsedHours = Math.max(0, (Date.now() - parsed) / 3_600_000);
  if (elapsedHours < 2) {
    return { mult: 1.0, label: 'Fresh (< 2h window) · peak odds' };
  }
  if (elapsedHours < 24) {
    return { mult: 0.88, label: `${Math.round(elapsedHours)}h elapsed · mild decay` };
  }
  if (elapsedHours < 72) {
    const days = Math.max(1, Math.round(elapsedHours / 24));
    return { mult: 0.68, label: `${days}d elapsed · cooling window` };
  }
  const days = Math.round(elapsedHours / 24);
  return { mult: 0.42, label: `${days}d elapsed · steep drop-off` };
}

/**
 * Calculates a transparent USD opportunity-cost heuristic ("Est. Value at Risk")
 * using already-extracted fields (zero extra API calls):
 * Opportunity tier base * Urgency multiplier * Reply-delay decay.
 *
 * Strictly returns $0 when the message is not classified as a financial or career lead.
 */
export function computeGhostRisk(priority: number, context?: GhostRiskContext): GhostRiskEstimate {
  const clamped = clampGhostPriority(priority);
  const { mult: urgencyMultiplier, label: urgencyLabel } = URGENCY_TABLE[clamped];

  const haystack = `${context?.role ?? ''} ${context?.company ?? ''} ${context?.intent ?? ''}`.trim();
  const explicitlyNotLead =
    context?.is_financial_or_career_lead === false ||
    context?.estimated_value_at_risk === 0 ||
    (context?.is_financial_or_career_lead === undefined &&
      context?.is_interview_related !== true &&
      NON_LEAD_RE.test(haystack));

  if (explicitlyNotLead) {
    return {
      amount: 0,
      formatted: '$0',
      tierLabel: 'No career/ghost risk detected',
      baseAmount: 0,
      urgencyMultiplier: 0,
      urgencyLabel,
      decayMultiplier: 0,
      decayLabel: 'No career/ghost risk detected',
    };
  }

  const { baseAmount, tierLabel } = resolveOpportunityTier(context);
  const { mult: decayMultiplier, label: decayLabel } = resolveDelayDecay(context);

  const raw = baseAmount * urgencyMultiplier * decayMultiplier;
  const amount = Math.max(300, Math.round(raw / 100) * 100);

  return {
    amount,
    formatted: `~$${amount.toLocaleString('en-US')}`,
    tierLabel,
    baseAmount,
    urgencyMultiplier,
    urgencyLabel,
    decayMultiplier,
    decayLabel,
  };
}

/**
 * Extracts a single clean email address from a shadow link or routing string.
 */
export function extractEmailFromShadowLink(raw: string): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const match = EMAIL_RE.exec(raw.trim());
  if (!match) return null;
  const email = match[0].toLowerCase();
  if (/^(?:example|domain|placeholder|test)\./.test(email.split('@')[1] || '')) {
    return null;
  }
  return email;
}

function buildSafeSubject(company?: string, intent?: string): string {
  const cleanCompany = (company || '').replace(/[\r\n]+/g, ' ').trim();
  const cleanIntent = (intent || '').replace(/[\r\n]+/g, ' ').trim();

  if (cleanCompany && !/^(not detected|unknown|n\/a|none)$/i.test(cleanCompany)) {
    return `Following up — ${cleanCompany}`.slice(0, 90);
  }
  if (cleanIntent && !/^(general networking|need more context)$/i.test(cleanIntent)) {
    return `Re: ${cleanIntent}`.slice(0, 90);
  }
  return 'Following up on your message';
}

/**
 * Builds a safe, URL-encoded mailto: Teleport URL with recipient, subject, and reply body.
 * Returns null if no valid email address is available in shadowLink.
 */
export function buildTeleportUrl(params: {
  shadowLink: string;
  company?: string;
  intent?: string;
  reply: string;
}): string | null {
  const email = extractEmailFromShadowLink(params.shadowLink);
  if (!email) return null;

  const subject = buildSafeSubject(params.company, params.intent);
  const cleanReply = (params.reply || '').replace(/\r\n/g, '\n').trim();
  const prefix = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=`;
  const remainingBudget = Math.max(0, MAX_MAILTO_LENGTH - prefix.length);

  let bodyText = cleanReply;
  let encodedBody = encodeURIComponent(bodyText);
  while (encodedBody.length > remainingBudget && bodyText.length > 0) {
    bodyText = bodyText.slice(0, Math.max(0, bodyText.length - 20)).trimEnd();
    encodedBody = encodeURIComponent(`${bodyText}…`);
  }

  return `${prefix}${encodedBody}`;
}
