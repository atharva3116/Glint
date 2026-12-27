import {
  createInteractionWithFallback,
  extractInteractionText,
  isRateLimitError,
} from '@/lib/gemini';
import {
  createNeedMoreContextFallback,
  normalizeInput,
  type GatewayRawInput,
  type GlintStandardPayload,
  type PartialAiExtraction,
} from '@/lib/gateway/normalize';

const GATEWAY_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: {
    person: { type: 'string', description: 'Full name of the sender or contact.' },
    role: { type: 'string', description: 'Job title, academic role, or relationship.' },
    company: { type: 'string', description: 'Company, university lab, or organization.' },
    intent: { type: 'string', description: 'Concise 1-sentence summary of the ask or intent.' },
    priority: {
      type: 'integer',
      minimum: 1,
      maximum: 5,
      description: 'Urgency from 1 (low/newsletter) to 5 (interview/time-sensitive deadline).',
    },
    suggested_reply: {
      type: 'string',
      description: 'High-EQ, ready-to-send reply draft matching the platform tone.',
    },
  },
  required: ['person', 'role', 'company', 'intent', 'priority', 'suggested_reply'],
};

export interface GatewayAnalysisResult {
  payload: GlintStandardPayload;
  fallback_used: boolean;
  fallback_reason?: string;
  model?: string;
}

export class GatewayConfigError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

/**
 * Summarizes an inbound Discord message or forwarded Gmail email using
 * @google/genai (Interactions API via our shared fallback helper) and
 * returns a standardized GlintStandardPayload.
 *
 * Configuration / quota errors propagate with proper HTTP status codes;
 * unparseable or insufficient message outputs gracefully return the
 * "Need more context" fallback without crashing.
 */
export async function analyzeGatewayInput(
  raw: GatewayRawInput,
  formattedContext: string
): Promise<GatewayAnalysisResult> {
  if (!formattedContext || formattedContext.trim().length < 12) {
    return {
      payload: createNeedMoreContextFallback(raw.kind),
      fallback_used: true,
      fallback_reason: 'Need more context: message body was too short to analyze.',
    };
  }

  if (!process.env.GEMINI_API_KEY) {
    throw new GatewayConfigError(
      'Gemini API key is not configured. Check Settings > Secrets to attach GEMINI_API_KEY.',
      500
    );
  }

  try {
    const platformTone =
      raw.kind === 'discord'
        ? 'concise, warm, and community-native for Discord'
        : 'polite, clear, and career-focused for Gmail';

    const { interaction, model } = await createInteractionWithFallback({
      system_instruction: `You are GLINT Unified Input Gateway, an AI career intelligence normalizer for university students.
Extract structured metadata from the incoming ${raw.kind} message and return strictly valid JSON.
If the message lacks enough concrete context to identify a real networking opportunity, set intent to "Need more context" and priority to 1.
Draft suggested_reply so it is ${platformTone}.`,
      input: formattedContext.slice(0, 16_000),
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: GATEWAY_SCHEMA,
      },
      generation_config: {
        thinking_level: 'minimal',
      },
      store: false,
    });

    const text = extractInteractionText(interaction);
    if (!text) {
      return {
        payload: normalizeInput(raw, null),
        fallback_used: true,
        fallback_reason: 'Need more context: AI returned an empty response.',
        model,
      };
    }

    const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
    const parsed = JSON.parse(cleaned) as PartialAiExtraction;
    const normalized = normalizeInput(raw, parsed);
    const isFallback = normalized.intent.toLowerCase().includes('need more context');

    return {
      payload: normalized,
      fallback_used: isFallback,
      fallback_reason: isFallback ? 'Need more context' : undefined,
      model,
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    const lower = msg.toLowerCase();

    if (lower.includes('api_key') || lower.includes('permission_denied') || lower.includes('403') || lower.includes('401')) {
      throw new GatewayConfigError(
        'API key check failed. Please verify your Gemini API key in Settings > Secrets.',
        403
      );
    }
    if (isRateLimitError(err)) {
      throw new GatewayConfigError(
        'Rate limit or quota reached for Gemini API. Please retry shortly or check Settings > Secrets.',
        429
      );
    }

    console.warn('[GLINT Gateway] Falling back to Need more context:', msg);
    return {
      payload: createNeedMoreContextFallback(raw.kind),
      fallback_used: true,
      fallback_reason: 'Need more context: could not parse incoming message reliably.',
    };
  }
}
