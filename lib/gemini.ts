import { GoogleGenAI } from '@google/genai';

export const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

export const PRIMARY_MODEL = 'gemini-3.5-flash-lite';
export const FALLBACK_MODEL = 'gemini-helium';

const RATE_LIMIT_COOLDOWN_MS = 5 * 60 * 1000;
let primaryCooldownUntil = 0;

export function isRateLimitError(err: unknown): boolean {
  if (!err || typeof err !== 'object') {
    const text = String(err ?? '').toLowerCase();
    return (
      text.includes('429') ||
      text.includes('resource_exhausted') ||
      text.includes('rate limit') ||
      text.includes('quota') ||
      text.includes('too many requests')
    );
  }

  const record = err as {
    status?: unknown;
    code?: unknown;
    message?: unknown;
    error?: { code?: unknown; status?: unknown; message?: unknown };
  };

  if (
    record.status === 429 ||
    record.code === 429 ||
    record.error?.code === 429 ||
    String(record.status ?? '').toUpperCase() === 'RESOURCE_EXHAUSTED' ||
    String(record.error?.status ?? '').toUpperCase() === 'RESOURCE_EXHAUSTED'
  ) {
    return true;
  }

  const combined = `${String(record.message ?? '')} ${String(record.error?.message ?? '')}`.toLowerCase();
  return (
    combined.includes('429') ||
    combined.includes('resource_exhausted') ||
    combined.includes('rate limit') ||
    combined.includes('quota') ||
    combined.includes('too many requests')
  );
}

type RawCreateParams = Parameters<typeof ai.interactions.create>[0];

export type GlintInputPart =
  | { type: 'text'; text: string }
  | { type: 'image'; mime_type: string; data: string };

export interface GlintInteractionParams {
  input: string | GlintInputPart[];
  system_instruction?: string;
  response_format?: {
    type: 'text';
    mime_type: 'application/json';
    schema?: Record<string, unknown>;
  };
  generation_config?: {
    thinking_level?: 'minimal' | 'low' | 'medium' | 'high' | 'xhigh';
    max_output_tokens?: number;
    seed?: number;
  };
  store?: boolean;
}

export async function createInteractionWithFallback(params: GlintInteractionParams) {
  const now = Date.now();
  const skipPrimary = now < primaryCooldownUntil;

  if (!skipPrimary) {
    try {
      const interaction = await ai.interactions.create({
        ...params,
        model: PRIMARY_MODEL,
        stream: false,
      } as RawCreateParams);
      return { interaction, model: PRIMARY_MODEL };
    } catch (err) {
      if (!isRateLimitError(err)) {
        throw err;
      }
      primaryCooldownUntil = Date.now() + RATE_LIMIT_COOLDOWN_MS;
      console.warn(
        `[GLINT] ${PRIMARY_MODEL} rate-limited (429). Falling back to ${FALLBACK_MODEL} for 5 minutes.`
      );
    }
  }

  const fallbackParams: GlintInteractionParams = {
    ...params,
    generation_config: params.generation_config
      ? {
          ...params.generation_config,
          thinking_level:
            params.generation_config.thinking_level === 'xhigh'
              ? 'high'
              : params.generation_config.thinking_level,
        }
      : { thinking_level: 'minimal' },
  };

  const interaction = await ai.interactions.create({
    ...fallbackParams,
    model: FALLBACK_MODEL,
    stream: false,
  } as RawCreateParams);
  return { interaction, model: FALLBACK_MODEL };
}

export function extractInteractionText(interaction: unknown): string {
  if (!interaction || typeof interaction !== 'object') return '';

  const record = interaction as {
    output_text?: unknown;
    steps?: Array<{
      type?: unknown;
      content?: Array<{ type?: unknown; text?: unknown }>;
    }>;
  };

  if (typeof record.output_text === 'string' && record.output_text.trim()) {
    return record.output_text.trim();
  }

  if (!Array.isArray(record.steps)) return '';

  const chunks: string[] = [];
  for (let i = record.steps.length - 1; i >= 0; i -= 1) {
    const step = record.steps[i];
    if (!step || step.type !== 'model_output') {
      if (chunks.length > 0) break;
      continue;
    }
    if (Array.isArray(step.content)) {
      const stepText = step.content
        .filter((part) => part && part.type === 'text' && typeof part.text === 'string')
        .map((part) => String(part.text))
        .join('');
      if (stepText) chunks.unshift(stepText);
    }
  }

  return chunks.join('').trim();
}
