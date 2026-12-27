export type GlintPlatform = 'linkedin' | 'discord' | 'gmail';

export interface InterviewPrepPayload {
  interview_likely_questions: string[];
  star_frameworks: string[];
  company_research_cheatsheet: string;
  questions_to_ask_recruiter: string[];
}

export interface GlintAnalysis {
  person: string;
  role: string;
  company: string;
  platform: GlintPlatform;
  intent: string;
  priority: 1 | 2 | 3 | 4 | 5;
  shadow_link: string;
  shadow_link_source?: 'verified' | 'inferred';
  is_interview_related?: boolean;
  is_financial_or_career_lead?: boolean;
  estimated_value_at_risk?: number;
  ghost_risk_amount?: number;
  ghost_risk_value?: string;
  teleport_url?: string;
  reply: string;
  interview_prep?: InterviewPrepPayload;
  fallback_used?: boolean;
  fallback_reason?: string;
}

export interface RadarRecord extends GlintAnalysis {
  id: string;
  analyzedAt: string;
  resolved: boolean;
  replied?: boolean;
  remind_at?: string | null;
  sourceLabel: string;
}

export interface ReverseMirrorAudit {
  first_impression: string;
  red_flags: string[];
  headline_rewrite: string;
  about_section_draft: string;
  missing_skills: string[];
  confidence_score: number;
}

export type NetworkPulseEventType = 'sent' | 'viewed' | 'replied';

export interface NetworkPulseEvent {
  id: string;
  event_type: NetworkPulseEventType;
  platform: GlintPlatform;
  contact_name: string;
  timestamp: string;
  priority: 1 | 2 | 3 | 4 | 5;
  pulse_weight: number;
  pulse_label: string;
}

export interface NetworkPulseResponse {
  mode: 'seed' | 'tick';
  window_hours: number;
  live_interval_range_ms: { min: number; max: number };
  next_poll_ms: number;
  generated_at: string;
  events: NetworkPulseEvent[];
}

export const DEFAULT_FALLBACK_ANALYSIS: GlintAnalysis = {
  person: 'Unknown Sender',
  role: 'Not stated',
  company: 'Not Detected',
  platform: 'linkedin',
  intent: 'General Networking',
  priority: 1,
  shadow_link: 'Unable to infer routing handle from image',
  is_interview_related: false,
  is_financial_or_career_lead: false,
  estimated_value_at_risk: 0,
  ghost_risk_amount: 0,
  ghost_risk_value: '$0',
  reply:
    'Hi there — thanks for reaching out! I wanted to make sure I followed up properly. Could you share a quick note on what you had in mind and the best time to connect?',
  fallback_used: true,
  fallback_reason: 'Image could not be parsed as a clear professional message thread.',
};
