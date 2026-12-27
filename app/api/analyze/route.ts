import { NextRequest, NextResponse } from 'next/server';
import {
  createInteractionWithFallback,
  extractInteractionText,
  isRateLimitError,
} from '@/lib/gemini';
import {
  DEFAULT_FALLBACK_ANALYSIS,
  type GlintAnalysis,
  type GlintPlatform,
  type InterviewPrepPayload,
} from '@/lib/types';
import { buildTeleportUrl, computeGhostRisk } from '@/lib/ghost-risk';

export const maxDuration = 60;

const ALLOWED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
]);

const MAX_BASE64_BYTES = 8 * 1024 * 1024; // ~6MB raw image

const GLINT_SYSTEM_INSTRUCTION = `You are GLINT Agent, an autonomous social radar and career intelligence engine for university students.
Your job is to analyze uploaded screenshots of missed messages (LinkedIn, Discord, Gmail),
extract key entities, score urgency from 1 to 5, classify strict intent booleans, uncover shadow contact links, and draft a high-EQ follow-up reply.

Ignore website chrome (sidebars, navigation bars, browser tabs, ads) and focus strictly on the conversational thread or notification card.

Strict Role & Entity Extraction (Anti-Hallucination Rule):
- NEVER hallucinate corporate job titles (such as "Server Admin", "Hiring Manager", or "Executive") for Discord moderators, community members, or event hosts unless that exact title is explicitly written in the screenshot.
- If the sender's title or role is not explicitly stated in the screenshot, output "Not stated" (or a strictly visible descriptor like "Event Host" or "Moderator" ONLY if shown).

Strict Intent Classification Rules:
- is_interview_related (boolean):
  - true ONLY if the screenshot explicitly mentions an interview, interview scheduling, technical/HR round, recruiter/hiring-manager outreach for a job/internship, or screening call.
  - false for hackathons, Discord event announcements, casual chats, newsletters, or generic community updates.
- is_financial_or_career_lead (boolean):
  - true ONLY for job/internship opportunities, interviews, client/freelance leads, or business deals with real monetary/career upside.
  - false for casual chats, event announcements, hackathon announcements, newsletters, and non-opportunity updates.

Ghost / Value at Risk Rule:
- If is_financial_or_career_lead is false (or if the message is a non-lead update even if mentioned casually), set estimated_value_at_risk strictly to 0.
- NEVER invent or calculate priority * $15,000 (or any non-zero figure) for community announcements, hackathon updates, newsletters, or casual messages.
- Only assign a realistic non-zero USD integer when is_financial_or_career_lead is true.

Urgency Scoring Rubric (1–5):
- Level 5 (Critical): Direct interview requests, time-sensitive deadlines, VIP network replies.
- Level 4 (High): Recruiter reach-outs, professor research inquiries, referral offers, serious client leads.
- Level 3 (Medium): General networking questions, peer project invites, coffee chats.
- Level 1–2 (Low): Automated newsletters, Discord event/hackathon announcements, cold group chats, promotional digests, or casual non-career messages.

Shadow Link & Cross-Platform Resolution:
- If a direct email, URL, or handle is visible in the screenshot, extract it verbatim.
- Otherwise infer a probable routing string (e.g. firstname.lastname@nvidia.com) or note the cross-platform handle format (@firstnamelastname on Discord).
- Never output placeholder domains like example.com, company.com, domain.com, or N/A.

High-EQ Reply Tone:
- LinkedIn / Gmail: formal, warm, concise, career-focused, referencing the sender's specific ask.
- Discord: slightly more casual, concise, community-driven, action-oriented.

You must always return strictly valid JSON matching the schema.`;

const ANALYSIS_SCHEMA = {
  type: 'object',
  properties: {
    person: { type: 'string', description: 'Full name or visible handle of the sender.' },
    role: {
      type: 'string',
      description:
        'Explicitly visible job title or role ONLY. Never hallucinate titles like "Server Admin" for Discord moderators/event hosts. If not explicitly stated in the screenshot, return "Not stated".',
    },
    company: { type: 'string', description: 'Organization, lab, server, or company name.' },
    platform: {
      type: 'string',
      enum: ['linkedin', 'discord', 'gmail'],
      description: 'Source messaging app detected in the screenshot.',
    },
    intent: { type: 'string', description: 'Core objective of the message.' },
    priority: {
      type: 'integer',
      minimum: 1,
      maximum: 5,
      description: 'Urgency score from 1 (low) to 5 (critical).',
    },
    is_interview_related: {
      type: 'boolean',
      description:
        'True ONLY if the screenshot explicitly mentions an interview, interview scheduling, technical/HR round, recruiter/hiring-manager outreach for a job/internship, or screening call. False for hackathons, Discord event announcements, casual chats, newsletters, or generic community updates.',
    },
    is_financial_or_career_lead: {
      type: 'boolean',
      description:
        'True ONLY for job/internship opportunities, interviews, client/freelance leads, or business deals with real monetary/career upside. False for casual chats, event announcements, hackathon announcements, and non-opportunity updates.',
    },
    estimated_value_at_risk: {
      type: 'number',
      minimum: 0,
      description:
        'Strictly 0 when is_financial_or_career_lead is false (never invent priority * 15000 or non-zero estimates for community announcements, hackathons, or casual chats).',
    },
    shadow_link: {
      type: 'string',
      description:
        'Never leave blank or write N/A/None/Unknown. Return the visible email, URL, or @handle verbatim; if none is visible, infer a realistic routing string such as firstname.lastname@company.com (LinkedIn/Gmail) or @firstnamelastname (Discord).',
    },
    reply: {
      type: 'string',
      description: 'Ready-to-copy high-EQ follow-up reply tailored to the platform and message.',
    },
  },
  required: [
    'person',
    'role',
    'company',
    'platform',
    'intent',
    'priority',
    'is_interview_related',
    'is_financial_or_career_lead',
    'estimated_value_at_risk',
    'shadow_link',
    'reply',
  ],
};

function clampPriority(val: unknown): 1 | 2 | 3 | 4 | 5 {
  const num = Number(val);
  if (!Number.isFinite(num)) return 1;
  const rounded = Math.round(num);
  if (rounded < 1) return 1;
  if (rounded > 5) return 5;
  return rounded as 1 | 2 | 3 | 4 | 5;
}

function normalizePlatform(val: unknown): GlintPlatform {
  const s = String(val || '').toLowerCase().trim();
  if (s.includes('discord')) return 'discord';
  if (s.includes('gmail') || s.includes('mail') || s.includes('email')) return 'gmail';
  return 'linkedin';
}

const PLACEHOLDER_SHADOW_LINK_RE =
  /^(?:n\/?a|none|null|unknown|not\s+(?:detected|found|available|visible|provided|specified|applicable)|no\s+routing\s+link.*|unable\s+to\s+infer.*|unavailable|-+)$/i;

const DUMMY_DOMAIN_RE =
  /\b(?:example\.(?:com|org|net)|company\.com|domain\.com|placeholder\.com|email\.com|test\.com|yoursite\.com|website\.com)\b/i;

const KNOWN_COMPANY_DOMAINS: Record<string, string> = {
  google: 'google.com',
  alphabet: 'google.com',
  meta: 'meta.com',
  facebook: 'meta.com',
  nvidia: 'nvidia.com',
  stripe: 'stripe.com',
  openai: 'openai.com',
  anthropic: 'anthropic.com',
  apple: 'apple.com',
  microsoft: 'microsoft.com',
  amazon: 'amazon.com',
  aws: 'amazon.com',
  netflix: 'netflix.com',
  airbnb: 'airbnb.com',
  uber: 'uber.com',
  databricks: 'databricks.com',
  scale: 'scale.com',
  vercel: 'vercel.com',
  stanford: 'stanford.edu',
  mit: 'mit.edu',
  berkeley: 'berkeley.edu',
  cmu: 'cmu.edu',
  harvard: 'harvard.edu',
};

function resolveCompanyDomain(company: string): string | null {
  const cleaned = company.trim();
  if (!cleaned || /^(not detected|unknown|n\/a|none)$/i.test(cleaned)) return null;

  const lower = cleaned.toLowerCase();
  if (/^[a-z0-9-]+(?:\.[a-z]{2,})+$/.test(lower) && !DUMMY_DOMAIN_RE.test(lower)) {
    return lower;
  }

  for (const [key, domain] of Object.entries(KNOWN_COMPANY_DOMAINS)) {
    if (lower.includes(key)) return domain;
  }

  const isEdu = /\b(university|college|institute|school|lab|academy)\b/i.test(cleaned);
  const stripped = lower
    .replace(/\b(inc|llc|ltd|corp|corporation|company|co|ai|labs|lab|research|team|group|university|of|the)\b/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .trim();
  const slug = stripped.split(/\s+/).slice(0, 2).join('');
  if (slug.length < 2) return null;
  const derived = `${slug}.${isEdu ? 'edu' : 'com'}`;
  return DUMMY_DOMAIN_RE.test(derived) ? null : derived;
}

function resolveShadowLink(
  rawShadowLink: unknown,
  person: string,
  company: string,
  platform: GlintPlatform
): { value: string; source: 'verified' | 'inferred' } {
  const candidate = String(rawShadowLink ?? '').trim().replace(/^["'`]+|["'`]+$/g, '');

  if (
    candidate &&
    !PLACEHOLDER_SHADOW_LINK_RE.test(candidate) &&
    !DUMMY_DOMAIN_RE.test(candidate)
  ) {
    const emailMatch = candidate.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
    if (emailMatch) {
      return { value: emailMatch[0].toLowerCase(), source: 'verified' };
    }

    const urlMatch = candidate.match(/https?:\/\/[^\s<>")]+/i);
    if (urlMatch) {
      return { value: urlMatch[0], source: 'verified' };
    }

    if (/^(?:www\.)?(?:linkedin\.com|github\.com|x\.com|twitter\.com|discord\.gg)\/[^\s]+/i.test(candidate)) {
      return { value: candidate.replace(/^www\./i, ''), source: 'verified' };
    }

    const handleMatch = candidate.match(/@[a-zA-Z0-9._-]{2,}/);
    if (handleMatch) {
      return { value: handleMatch[0], source: 'verified' };
    }

    if (candidate.length >= 3 && !/\b(unable|unknown|none|not found|not detected|no link)\b/i.test(candidate)) {
      return { value: candidate, source: 'inferred' };
    }
  }

  const nameTokens = person
    .replace(/^(dr|prof|professor|mr|ms|mrs)\.?\s+/i, '')
    .toLowerCase()
    .replace(/[^a-z\s'-]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  const isKnownPerson =
    nameTokens.length > 0 && !/^(unknown|sender|user|contact)$/i.test(nameTokens[0]);

  if (isKnownPerson) {
    const first = nameTokens[0].replace(/[^a-z]/g, '');
    const last = (nameTokens.length > 1 ? nameTokens[nameTokens.length - 1] : '').replace(/[^a-z]/g, '');

    if (platform === 'discord') {
      const handle = last ? `@${first}${last}` : `@${first}`;
      return { value: handle, source: 'inferred' };
    }

    const domain = resolveCompanyDomain(company);
    if (domain && first) {
      return {
        value: last ? `${first}.${last}@${domain}` : `${first}@${domain}`,
        source: 'inferred',
      };
    }

    if (platform === 'linkedin' && first) {
      return {
        value: last ? `linkedin.com/in/${first}-${last}` : `linkedin.com/in/${first}`,
        source: 'inferred',
      };
    }
  }

  return { value: 'Unable to infer routing handle from image', source: 'inferred' };
}

const INTERVIEW_PREP_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: {
    interview_likely_questions: {
      type: 'array',
      items: { type: 'string' },
      description: 'Exactly 5 interview questions tailored to the detected company and role.',
    },
    star_frameworks: {
      type: 'array',
      items: { type: 'string' },
      description:
        'Exactly 5 concise STAR-method answer skeletons (S/T/A/R), aligned 1-to-1 with interview_likely_questions.',
    },
    company_research_cheatsheet: {
      type: 'string',
      description: '3 sharp bullet points (newline-separated, starting with "• ") on what to research before the call.',
    },
    questions_to_ask_recruiter: {
      type: 'array',
      items: { type: 'string' },
      description: 'Exactly 3 smart, tactical questions the student can ask back.',
    },
  },
  required: [
    'interview_likely_questions',
    'star_frameworks',
    'company_research_cheatsheet',
    'questions_to_ask_recruiter',
  ],
};

function sanitizeList(val: unknown, max: number): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .map((item) => (typeof item === 'string' ? item.trim() : String(item ?? '').trim()))
    .filter(Boolean)
    .slice(0, max);
}

function normalizeCheatsheet(val: unknown): string {
  const raw = typeof val === 'string' ? val.trim() : '';
  if (!raw) return '';
  const lines = raw
    .split(/\n+/)
    .map((l) => l.trim().replace(/^[-*•]\s*/, ''))
    .filter(Boolean)
    .slice(0, 3);
  return lines.map((l) => `• ${l}`).join('\n');
}

async function generateInterviewPrep(ctx: {
  person: string;
  role: string;
  company: string;
  platform: GlintPlatform;
  intent: string;
}): Promise<InterviewPrepPayload | undefined> {
  try {
    const { interaction } = await createInteractionWithFallback({
      system_instruction: `You are GLINT Interview Coach — an instant, tactical interview coach for university students.
Given a detected interview message, generate a laser-focused, copy-ready prep pack tailored to the exact company, sender role, and opportunity.
Keep STAR skeletons concise and practical (format each as: "S: ... | T: ... | A: ... | R: ...").
Keep the cheatsheet to exactly 3 punchy bullet lines starting with "• ".
Return strictly valid JSON matching the schema.`,
      input: JSON.stringify(ctx),
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: INTERVIEW_PREP_SCHEMA,
      },
      generation_config: {
        thinking_level: 'minimal',
      },
      store: false,
    });

    const text = extractInteractionText(interaction);
    if (!text) return undefined;
    const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
    const parsed = JSON.parse(cleaned) as Partial<InterviewPrepPayload>;

    const questions = sanitizeList(parsed.interview_likely_questions, 5);
    const stars = sanitizeList(parsed.star_frameworks, 5);
    const cheatsheet = normalizeCheatsheet(parsed.company_research_cheatsheet);
    const askBack = sanitizeList(parsed.questions_to_ask_recruiter, 3);

    if (questions.length === 0 && !cheatsheet && askBack.length === 0) {
      return undefined;
    }

    return {
      interview_likely_questions: questions,
      star_frameworks: stars,
      company_research_cheatsheet: cheatsheet,
      questions_to_ask_recruiter: askBack,
    };
  } catch (err) {
    console.warn('[GLINT] Interview prep generation skipped:', err);
    return undefined;
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid JSON request payload.' }, { status: 400 });
    }

    const rawData = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
    const rawMime = typeof body.mimeType === 'string' ? body.mimeType.toLowerCase().trim() : 'image/png';
    const toneHint = typeof body.tone === 'string' ? body.tone.trim().slice(0, 80) : '';

    if (!rawData) {
      return NextResponse.json({ error: 'No screenshot image was provided.' }, { status: 400 });
    }

    const normalizedMime = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
    if (!ALLOWED_MIME_TYPES.has(normalizedMime)) {
      return NextResponse.json(
        { error: 'Unsupported image format. Please upload a PNG, JPG, WebP, or GIF screenshot.' },
        { status: 400 }
      );
    }

    // Strip optional data URL prefix if client sent one
    const base64Clean = rawData.replace(/^data:image\/[a-zA-Z+]+;base64,/, '').replace(/\s+/g, '');
    if (!base64Clean || base64Clean.length > MAX_BASE64_BYTES) {
      return NextResponse.json(
        { error: 'Image is empty or exceeds the 6 MB upload limit.' },
        { status: 400 }
      );
    }

    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json(
        { error: 'Gemini API key is not configured. Check Settings > Secrets to attach GEMINI_API_KEY.' },
        { status: 500 }
      );
    }

    const promptText = toneHint
      ? `Analyze this screenshot using the GLINT 5-step pipeline and return the structured JSON. Adjust the reply tone subtly to: ${toneHint}.`
      : 'Analyze this screenshot using the GLINT 5-step pipeline and return the structured JSON.';

    const { interaction } = await createInteractionWithFallback({
      system_instruction: GLINT_SYSTEM_INSTRUCTION,
      input: [
        {
          type: 'image',
          mime_type: normalizedMime,
          data: base64Clean,
        },
        {
          type: 'text',
          text: promptText,
        },
      ],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: ANALYSIS_SCHEMA,
      },
      generation_config: {
        thinking_level: 'low',
      },
      store: false,
    });

    const rawText = extractInteractionText(interaction);

    // Graceful degradation only for unparseable / non-career image outputs
    try {
      const cleaned = rawText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
      const parsed = JSON.parse(cleaned) as Partial<GlintAnalysis>;

      if (!parsed || typeof parsed !== 'object' || (!parsed.person && !parsed.intent && !parsed.reply)) {
        return NextResponse.json(DEFAULT_FALLBACK_ANALYSIS);
      }

      const person = String(parsed.person || 'Unknown Sender').trim();
      const role = String(parsed.role || 'Not stated').trim();
      const company = String(parsed.company || 'Not Detected').trim();
      const platform = normalizePlatform(parsed.platform);
      const resolvedLink = resolveShadowLink(parsed.shadow_link, person, company, platform);

      const intent = String(parsed.intent || 'General Networking').trim();
      const priority = clampPriority(parsed.priority);
      const reply = String(parsed.reply || DEFAULT_FALLBACK_ANALYSIS.reply).trim();

      const isInterviewRelated = parsed.is_interview_related === true;
      const isFinancialOrCareerLead = parsed.is_financial_or_career_lead === true;

      const interview_prep = isInterviewRelated
        ? await generateInterviewPrep({ person, role, company, platform, intent })
        : undefined;

      const ghostRisk = computeGhostRisk(priority, {
        role,
        company,
        intent,
        platform,
        is_interview_related: isInterviewRelated,
        is_financial_or_career_lead: isFinancialOrCareerLead,
      });

      const estimatedValueAtRisk = isFinancialOrCareerLead ? ghostRisk.amount : 0;
      const ghostRiskFormatted = estimatedValueAtRisk === 0 ? '$0' : ghostRisk.formatted;

      const teleportUrl = buildTeleportUrl({
        shadowLink: resolvedLink.value,
        company,
        intent,
        reply,
      });

      const result: GlintAnalysis = {
        person,
        role,
        company,
        platform,
        intent,
        priority,
        shadow_link: resolvedLink.value,
        shadow_link_source: resolvedLink.source,
        is_interview_related: isInterviewRelated,
        is_financial_or_career_lead: isFinancialOrCareerLead,
        estimated_value_at_risk: estimatedValueAtRisk,
        ghost_risk_amount: estimatedValueAtRisk,
        ghost_risk_value: ghostRiskFormatted,
        ...(teleportUrl ? { teleport_url: teleportUrl } : {}),
        reply,
        ...(interview_prep ? { interview_prep } : {}),
        fallback_used: false,
      };

      return NextResponse.json(result);
    } catch {
      return NextResponse.json({
        ...DEFAULT_FALLBACK_ANALYSIS,
        fallback_reason:
          'The vision model returned an unstructured response (often caused by blurry or non-career screenshots). Returned safe default schema.',
      });
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unexpected server error while analyzing screenshot.';
    const lower = message.toLowerCase();

    if (lower.includes('api_key') || lower.includes('permission_denied') || lower.includes('403') || lower.includes('401')) {
      return NextResponse.json(
        { error: 'API key check failed. Please verify your Gemini API key in Settings > Secrets.' },
        { status: 403 }
      );
    }
    if (isRateLimitError(err)) {
      return NextResponse.json(
        { error: 'Rate limit or quota reached for Gemini API. Please retry shortly or check Settings > Secrets.' },
        { status: 429 }
      );
    }

    return NextResponse.json({ error: message }, { status: 500 });
  }
}
