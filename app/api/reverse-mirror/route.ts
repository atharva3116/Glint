import { NextRequest, NextResponse } from 'next/server';
import {
  createInteractionWithFallback,
  extractInteractionText,
  isRateLimitError,
} from '@/lib/gemini';
import type { ReverseMirrorAudit } from '@/lib/types';

export const maxDuration = 60;

const ALLOWED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
]);

const MAX_BASE64_BYTES = 8 * 1024 * 1024;

const REVERSE_MIRROR_INSTRUCTION = `You are GLINT Reverse Mirror — a sharp, tactical, encouraging recruiter-side self-brand auditor for university students and early-career builders.
Analyze the uploaded LinkedIn profile or resume screenshot exactly as a technical recruiter or hiring manager skims it during a 6-second initial scan.

Tone: direct, encouraging, tactical. Never vague or generic. Reference specific headlines, bullets, formatting issues, buzzwords, or missing proof visible in the screenshot.

Guidelines for each JSON field:
- "first_impression": 1-2 crisp sentences describing what a recruiter genuinely notices in the first 6 seconds (visual hierarchy, signal strength, positioning clarity).
- "red_flags": 3-5 concrete, specific weaknesses holding the profile back (e.g., passive verbs, missing metrics, unfocused "open to anything" headline, missing links, thin projects).
- "headline_rewrite": One polished, high-signal, copy-ready LinkedIn/resume headline under 140 characters grounded in the candidate's visible background and target role.
- "about_section_draft": A polished 3-4 sentence high-EQ summary blending technical focus, concrete momentum, and clear role intent. Avoid cliché buzzwords like "hardworking team player" or "passionate about tech".
- "missing_skills": 4-6 specific technical, product, or execution skills implied by the candidate's target roles that are not clearly visible in the screenshot.
- "confidence_score": Integer from 0 to 100 reflecting realistic recruiter-side appeal as currently presented (be honest and calibrated — typical unpolished student profiles land between 42 and 74).

Return strictly valid JSON matching the required schema.`;

const REVERSE_MIRROR_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: {
    first_impression: {
      type: 'string',
      description: 'What a recruiter notices in the first 6 seconds.',
    },
    red_flags: {
      type: 'array',
      items: { type: 'string' },
      description: 'Specific weaknesses visible in the profile or resume screenshot.',
    },
    headline_rewrite: {
      type: 'string',
      description: 'Polished one-line professional headline.',
    },
    about_section_draft: {
      type: 'string',
      description: '3-4 sentence high-EQ professional summary.',
    },
    missing_skills: {
      type: 'array',
      items: { type: 'string' },
      description: 'Skills implied by target roles that are not visible.',
    },
    confidence_score: {
      type: 'integer',
      minimum: 0,
      maximum: 100,
      description: 'Integer 0-100 representing recruiter-side appeal.',
    },
  },
  required: [
    'first_impression',
    'red_flags',
    'headline_rewrite',
    'about_section_draft',
    'missing_skills',
    'confidence_score',
  ],
};

function sanitizeStringArray(val: unknown, maxItems = 8): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .map((item) => (typeof item === 'string' ? item.trim() : String(item ?? '').trim()))
    .filter((s) => s.length > 0)
    .slice(0, maxItems);
}

function clampScore(val: unknown): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return 0;
  return Math.min(100, Math.max(0, Math.round(num)));
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid JSON request payload.' }, { status: 400 });
    }

    const rawData = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
    const rawMime =
      typeof body.mimeType === 'string' ? body.mimeType.toLowerCase().trim() : 'image/png';
    const targetRole =
      typeof body.targetRole === 'string' ? body.targetRole.trim().slice(0, 120) : '';

    if (!rawData) {
      return NextResponse.json(
        { error: 'Please upload a LinkedIn profile or resume screenshot.' },
        { status: 400 }
      );
    }

    const normalizedMime = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
    if (!ALLOWED_MIME_TYPES.has(normalizedMime)) {
      return NextResponse.json(
        { error: 'Unsupported image format. Please upload a PNG, JPG, WebP, or GIF screenshot.' },
        { status: 400 }
      );
    }

    const base64Clean = rawData.replace(/^data:image\/[a-zA-Z+]+;base64,/, '').replace(/\s+/g, '');
    if (!base64Clean || base64Clean.length > MAX_BASE64_BYTES) {
      return NextResponse.json(
        { error: 'Image is empty or exceeds the 6 MB upload limit.' },
        { status: 400 }
      );
    }

    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json(
        {
          error:
            'Gemini API key is not configured on the server. Check Settings > Secrets to attach GEMINI_API_KEY.',
        },
        { status: 500 }
      );
    }

    const promptText = targetRole
      ? `Audit this LinkedIn profile or resume screenshot for a candidate targeting: "${targetRole}". Return the structured JSON audit.`
      : 'Audit this LinkedIn profile or resume screenshot from a recruiter perspective and return the structured JSON audit.';

    const { interaction } = await createInteractionWithFallback({
      system_instruction: REVERSE_MIRROR_INSTRUCTION,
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
        schema: REVERSE_MIRROR_SCHEMA,
      },
      generation_config: {
        thinking_level: 'low',
      },
      store: false,
    });

    const rawText = extractInteractionText(interaction);
    if (!rawText) {
      return NextResponse.json(
        { error: 'Reverse Mirror returned an empty response. Please try another screenshot.' },
        { status: 502 }
      );
    }

    const cleaned = rawText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
    let parsed: Partial<ReverseMirrorAudit>;
    try {
      parsed = JSON.parse(cleaned) as Partial<ReverseMirrorAudit>;
    } catch {
      return NextResponse.json(
        { error: 'Could not parse structured audit JSON from the vision model. Please retry.' },
        { status: 502 }
      );
    }

    if (
      !parsed ||
      typeof parsed !== 'object' ||
      (!parsed.first_impression && !parsed.headline_rewrite && !parsed.about_section_draft)
    ) {
      return NextResponse.json(
        {
          error:
            'Screenshot did not look like a readable LinkedIn profile or resume. Try a clearer crop.',
        },
        { status: 422 }
      );
    }

    const audit: ReverseMirrorAudit = {
      first_impression: String(parsed.first_impression || '').trim(),
      red_flags: sanitizeStringArray(parsed.red_flags, 6),
      headline_rewrite: String(parsed.headline_rewrite || '').trim(),
      about_section_draft: String(parsed.about_section_draft || '').trim(),
      missing_skills: sanitizeStringArray(parsed.missing_skills, 8),
      confidence_score: clampScore(parsed.confidence_score),
    };

    return NextResponse.json(audit);
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : 'Unexpected server error during Reverse Mirror audit.';
    const lower = message.toLowerCase();

    if (
      lower.includes('api_key') ||
      lower.includes('permission_denied') ||
      lower.includes('403') ||
      lower.includes('401')
    ) {
      return NextResponse.json(
        { error: 'API key check failed. Please verify your Gemini API key in Settings > Secrets.' },
        { status: 403 }
      );
    }
    if (isRateLimitError(err)) {
      return NextResponse.json(
        {
          error:
            'Rate limit or quota reached for Gemini API. Please retry shortly or check Settings > Secrets.',
        },
        { status: 429 }
      );
    }

    return NextResponse.json({ error: message }, { status: 500 });
  }
}
