'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  Bell,
  BellRing,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Compass,
  Copy,
  ExternalLink,
  FileJson,
  GraduationCap,
  HelpCircle,
  Layers,
  Link2,
  Loader2,
  Mail,
  MessageSquare,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { generateSampleScreenshotDataUrl, SAMPLE_SCENARIOS, type SampleScenario } from '@/lib/sample-screenshots';
import { LiquidButton } from '@/components/ui/liquid-glass-button';
import ScrollRevealHeading from '@/components/ScrollRevealHeading';
import { TextReveal } from '@/components/ui/text-reveal';
import type { ActiveScanContext } from '@/components/GlintAssistant';
import { useAuth } from '@/components/AuthProvider';
import { useTheme } from '@/components/ThemeProvider';
import type { GlintAnalysis, GlintPlatform, RadarRecord } from '@/lib/types';
import { buildTeleportUrl, computeGhostRisk } from '@/lib/ghost-risk';
import {
  VAPID_PUBLIC_KEY,
  computeRemindAtIso,
  formatReminderLabel,
  savePushSubscription,
  updateAnalysisReminder,
  updateAnalysisReplied,
  urlBase64ToUint8Array,
  type RemindOption,
} from '@/lib/push-notifications';

const STORAGE_KEY = 'glint_radar_records_v1';

const BENTO_SPRING = { type: 'spring', stiffness: 420, damping: 32, mass: 0.8 } as const;
const CARD_HOVER_SPRING = { type: 'spring', stiffness: 420, damping: 32, mass: 0.8 } as const;
const SNAPPY_EASE = [0.22, 1, 0.36, 1] as const;
const SAMPLE_PRIORITY: Record<SampleScenario['id'], number> = {
  linkedin: 5,
  gmail: 4,
  discord: 3,
};

const PIPELINE_STEPS = [
  { id: 1, title: 'Multimodal Vision Ingestion', detail: 'Reading thread pixels & stripping chrome' },
  { id: 2, title: 'Entity & Intent Extraction', detail: 'Structured sender, role, company & ask' },
  { id: 3, title: 'Urgency Scoring Engine', detail: 'Calibrating 1–5 priority scale' },
  { id: 4, title: 'Shadow Link Resolution', detail: 'Extracting handle or routing address' },
  { id: 5, title: 'High-EQ Reply Generator', detail: 'Drafting platform-native follow-up' },
];

function priorityMeta(priority: number, isDark = false) {
  if (isDark) {
    if (priority >= 5) {
      return { label: 'Critical', bg: 'rgba(239, 68, 68, 0.16)', text: '#fca5a5', border: 'rgba(248, 113, 113, 0.36)' };
    }
    if (priority === 4) {
      return { label: 'High', bg: 'rgba(249, 115, 22, 0.16)', text: '#fdba74', border: 'rgba(251, 146, 60, 0.36)' };
    }
    if (priority === 3) {
      return { label: 'Medium', bg: 'rgba(91, 124, 240, 0.2)', text: '#a5b4fc', border: 'rgba(129, 140, 248, 0.38)' };
    }
    return { label: 'Low', bg: 'rgba(148, 163, 184, 0.14)', text: '#cbd5e1', border: 'rgba(148, 163, 184, 0.28)' };
  }
  if (priority >= 5) return { label: 'Critical', bg: '#fef2f2', text: '#b91c1c', border: '#fecaca' };
  if (priority === 4) return { label: 'High', bg: '#fff7ed', text: '#c2410c', border: '#fed7aa' };
  if (priority === 3) return { label: 'Medium', bg: '#eef3ff', text: '#3f7cff', border: '#c7d7fe' };
  return { label: 'Low', bg: '#f1f5f9', text: '#475569', border: '#e2e8f0' };
}

function platformLabel(p: GlintPlatform) {
  if (p === 'discord') return 'Discord';
  if (p === 'gmail') return 'Gmail';
  return 'LinkedIn';
}

function getShadowLinkHref(raw: string): { href: string; kind: 'email' | 'url' } | null {
  const val = raw.trim();
  if (!val) return null;
  if (/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(val)) {
    return { href: `mailto:${val}`, kind: 'email' };
  }
  if (/^https?:\/\/[^\s]+$/i.test(val)) {
    return { href: val, kind: 'url' };
  }
  if (/^(?:www\.)?(?:linkedin\.com|github\.com|x\.com|twitter\.com|discord\.gg)\/[^\s]+$/i.test(val)) {
    return { href: `https://${val.replace(/^www\./i, '')}`, kind: 'url' };
  }
  return null;
}

function createRecordId(count: number) {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `glint-${count + 1}-${Date.now()}`;
}

function normalizeField(value?: string) {
  return (value || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function recordDedupeKey(rec: Pick<RadarRecord, 'person' | 'company' | 'platform' | 'intent'>) {
  return [rec.person, rec.company, rec.platform, rec.intent].map(normalizeField).join('|');
}

function personCompanyPlatformKey(rec: Pick<RadarRecord, 'person' | 'company' | 'platform'>) {
  const person = normalizeField(rec.person);
  const company = normalizeField(rec.company);
  if (!person || person === 'unknown sender') return '';
  return `${person}|${company}|${normalizeField(rec.platform)}`;
}

function personCompanyIntentKey(rec: Pick<RadarRecord, 'person' | 'company' | 'intent'>) {
  const person = normalizeField(rec.person);
  const company = normalizeField(rec.company);
  if (!person || person === 'unknown sender') return '';
  return `${person}|${company}|${normalizeField(rec.intent)}`;
}

function dedupeRadarRecords(list: RadarRecord[]): RadarRecord[] {
  const seenIds = new Set<string>();
  const seenKeys = new Set<string>();
  const seenPersonPlat = new Set<string>();
  const seenPersonIntent = new Set<string>();
  const out: RadarRecord[] = [];
  for (const rec of list) {
    if (!rec || typeof rec !== 'object') continue;
    const id = String(rec.id || '').trim();
    const key = recordDedupeKey(rec);
    const pcp = personCompanyPlatformKey(rec);
    const pci = personCompanyIntentKey(rec);
    if (
      (id && seenIds.has(id)) ||
      (key && seenKeys.has(key)) ||
      (pcp && seenPersonPlat.has(pcp)) ||
      (pci && seenPersonIntent.has(pci))
    ) {
      continue;
    }
    if (id) seenIds.add(id);
    if (key) seenKeys.add(key);
    if (pcp) seenPersonPlat.add(pcp);
    if (pci) seenPersonIntent.add(pci);
    out.push(rec);
  }
  return out;
}

interface GlintScannerProps {
  onActiveContextChange?: (ctx: ActiveScanContext | null) => void;
  externalDraft?: { text: string; version: number } | null;
  onOpenAssistant?: (seedPrompt?: string) => void;
}

export default function GlintScanner({
  onActiveContextChange,
  externalDraft,
  onOpenAssistant,
}: GlintScannerProps = {}) {
  const { user, setRadarStats } = useAuth();
  const { isDark } = useTheme();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const timerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const lastDraftVersionRef = useRef<number>(0);

  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [sourceLabel, setSourceLabel] = useState<string>('');
  const [isDragging, setIsDragging] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [activeStep, setActiveStep] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<GlintAnalysis | null>(null);
  const [editableReply, setEditableReply] = useState<string>('');
  const [viewMode, setViewMode] = useState<'dossier' | 'json'>('dossier');
  const [copiedKey, setCopiedKey] = useState<'link' | 'reply' | 'json' | 'prep' | 'askback' | null>(null);
  const [openQuestionIdx, setOpenQuestionIdx] = useState<number>(0);
  const [showRiskBreakdown, setShowRiskBreakdown] = useState<boolean>(false);
  const [selectedTone, setSelectedTone] = useState<'default' | 'concise' | 'warm' | 'executive'>('default');

  const [records, setRecords] = useState<RadarRecord[]>([]);
  const [activeRecordId, setActiveRecordId] = useState<string | null>(null);
  const [platformFilter, setPlatformFilter] = useState<'all' | GlintPlatform>('all');
  const [executiveOnly, setExecutiveOnly] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'info' | 'error' } | null>(null);

  useEffect(() => {
    const hydrate = window.setTimeout(() => {
      try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) {
            const unique = dedupeRadarRecords(parsed);
            setRecords(unique);
            if (unique.length !== parsed.length) {
              window.localStorage.setItem(STORAGE_KEY, JSON.stringify(unique.slice(0, 30)));
            }
          }
        }
        if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
          setPushEnabled(true);
        }
      } catch {
        // Ignore storage errors
      }
    }, 0);
    return () => {
      window.clearTimeout(hydrate);
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const highPriority = records.filter((r) => r.priority >= 4).length;
    setRadarStats({ total: records.length, highPriority });
  }, [records, setRadarStats]);

  useEffect(() => {
    if (!onActiveContextChange) return;
    if (!result) {
      onActiveContextChange(null);
      return;
    }
    onActiveContextChange({
      person: result.person,
      role: result.role,
      company: result.company,
      platform: result.platform,
      intent: result.intent,
      priority: result.priority,
      shadow_link: result.shadow_link,
      reply: editableReply,
    });
  }, [result, editableReply, onActiveContextChange]);

  useEffect(() => {
    if (!externalDraft || externalDraft.version === lastDraftVersionRef.current) return;
    lastDraftVersionRef.current = externalDraft.version;
    const t = window.setTimeout(() => {
      setEditableReply(externalDraft.text);
    }, 0);
    return () => window.clearTimeout(t);
  }, [externalDraft]);

  const showToast = (message: string, tone: 'success' | 'info' | 'error' = 'success') => {
    setToast({ message, tone });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3400);
  };

  const persistRecords = (next: RadarRecord[]) => {
    const unique = dedupeRadarRecords(next).slice(0, 30);
    setRecords(unique);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(unique));
    } catch {
      // Ignore storage quota issues
    }
  };

  const runAnalysis = async (dataUrl: string, mimeType: string, label: string, toneOverride?: string) => {
    setError(null);
    setAnalyzing(true);
    setActiveStep(1);
    setPreviewUrl(dataUrl);
    setSourceLabel(label);

    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = window.setInterval(() => {
      setActiveStep((prev) => (prev < 4 ? prev + 1 : prev));
    }, 650);

    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: dataUrl,
          mimeType,
          tone: toneOverride && toneOverride !== 'default' ? toneOverride : undefined,
        }),
      });

      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload?.error || 'Could not analyze screenshot.');
      }

      const data = payload as GlintAnalysis;
      setActiveStep(5);
      setResult(data);
      setEditableReply(data.reply);
      setOpenQuestionIdx(0);
      setShowRiskBreakdown(false);
      setViewMode('dossier');

      const newId = createRecordId(records.length);
      const record: RadarRecord = {
        ...data,
        id: newId,
        analyzedAt: new Date().toISOString(),
        resolved: false,
        replied: false,
        remind_at: null,
        sourceLabel: label,
      };
      setActiveRecordId(newId);
      persistRecords([record, ...records].slice(0, 30));
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Analysis failed. Please try another screenshot.';
      setError(message);
      showToast(message, 'error');
      setActiveStep(0);
    } finally {
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      setAnalyzing(false);
    }
  };

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      const msg = 'Please select a PNG, JPG, WebP, or GIF image file.';
      setError(msg);
      showToast(msg, 'error');
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      const msg = 'Image is larger than 6 MB. Please crop or compress the screenshot.';
      setError(msg);
      showToast(msg, 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        void runAnalysis(reader.result, file.type, file.name || 'Pasted screenshot');
      }
    };
    reader.onerror = () => {
      const msg = 'Could not read the selected image.';
      setError(msg);
      showToast(msg, 'error');
    };
    reader.readAsDataURL(file);
  };

  const handleFileRef = useRef(handleFile);
  useEffect(() => {
    handleFileRef.current = handleFile;
  });

  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      const items = event.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i += 1) {
        const item = items[i];
        if (item.type.startsWith('image/')) {
          const pastedFile = item.getAsFile();
          if (pastedFile) {
            event.preventDefault();
            showToast('Screenshot pasted — analyzing…', 'info');
            handleFileRef.current(pastedFile);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, []);

  const handleSample = (scenario: SampleScenario) => {
    setSelectedTone('default');
    window.requestAnimationFrame(() => {
      const dataUrl = generateSampleScreenshotDataUrl(scenario.id);
      if (!dataUrl) return;
      void runAnalysis(dataUrl, 'image/png', `${scenario.title} (sample)`);
    });
  };

  const handleToneRegenerate = (tone: 'default' | 'concise' | 'warm' | 'executive') => {
    setSelectedTone(tone);
    if (!previewUrl || analyzing) return;
    const match = /^data:(image\/[a-zA-Z+]+);base64,/.exec(previewUrl);
    const mime = match ? match[1] : 'image/png';
    void runAnalysis(previewUrl, mime, sourceLabel || 'Uploaded screenshot', tone);
  };

  const handleCopy = async (key: 'link' | 'reply' | 'json' | 'prep' | 'askback', text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      const labelMap: Record<'link' | 'reply' | 'json' | 'prep' | 'askback', string> = {
        link: 'Shadow link copied!',
        reply: 'Reply copied!',
        json: 'JSON copied!',
        prep: 'Interview prep copied!',
        askback: 'Questions copied!',
      };
      showToast(labelMap[key], 'success');
      window.setTimeout(() => setCopiedKey((curr) => (curr === key ? null : curr)), 1600);
    } catch {
      showToast('Clipboard access was blocked by the browser.', 'error');
    }
  };

  const filteredRecords = useMemo(() => {
    return dedupeRadarRecords(records).filter((rec) => {
      if (platformFilter !== 'all' && rec.platform !== platformFilter) return false;
      if (executiveOnly && rec.priority < 4) return false;
      return true;
    });
  }, [records, platformFilter, executiveOnly]);

  const ghostRisk = useMemo(() => {
    if (!result) return null;
    const matched = activeRecordId
      ? records.find((r) => r.id === activeRecordId) ?? null
      : null;
    return computeGhostRisk(result.priority, {
      role: result.role,
      company: result.company,
      intent: result.intent,
      platform: result.platform,
      analyzedAt: matched?.analyzedAt,
      replied: matched?.replied,
      is_interview_related: result.is_interview_related,
      is_financial_or_career_lead: result.is_financial_or_career_lead,
      estimated_value_at_risk: result.estimated_value_at_risk,
    });
  }, [result, activeRecordId, records]);

  const teleportUrl = useMemo(() => {
    if (!result) return null;
    return buildTeleportUrl({
      shadowLink: result.shadow_link,
      company: result.company,
      intent: result.intent,
      reply: editableReply,
    });
  }, [result, editableReply]);

  const jsonOutput = useMemo(() => {
    if (!result) return '';
    const isInterview = result.is_interview_related === true;
    const isLead = result.is_financial_or_career_lead === true;
    const estimatedRisk =
      typeof result.estimated_value_at_risk === 'number'
        ? result.estimated_value_at_risk
        : ghostRisk?.amount ?? 0;
    return JSON.stringify(
      {
        person: result.person,
        role: result.role,
        company: result.company,
        platform: result.platform,
        intent: result.intent,
        priority: result.priority,
        is_interview_related: isInterview,
        is_financial_or_career_lead: isLead,
        estimated_value_at_risk: estimatedRisk,
        shadow_link: result.shadow_link,
        ...(result.shadow_link_source ? { shadow_link_source: result.shadow_link_source } : {}),
        ghost_risk_value: estimatedRisk === 0 ? '$0' : ghostRisk?.formatted ?? result.ghost_risk_value,
        ...(teleportUrl ? { teleport_url: teleportUrl } : {}),
        reply: editableReply,
        ...(isInterview && result.interview_prep ? { interview_prep: result.interview_prep } : {}),
      },
      null,
      2
    );
  }, [result, editableReply, ghostRisk, teleportUrl]);

  const interviewPrepText = useMemo(() => {
    const prep = result?.interview_prep;
    if (!result || !prep) return '';
    const qaBlock = prep.interview_likely_questions
      .map((q, i) => `${i + 1}. ${q}\n   ${prep.star_frameworks[i] || ''}`.trimEnd())
      .join('\n\n');
    const askBlock = prep.questions_to_ask_recruiter.map((q, i) => `${i + 1}. ${q}`).join('\n');
    return [
      `INTERVIEW PREP — ${result.company} (${result.role})`,
      '',
      'LIKELY QUESTIONS & STAR FRAMEWORKS',
      qaBlock,
      '',
      'COMPANY RESEARCH CHEATSHEET',
      prep.company_research_cheatsheet,
      '',
      'QUESTIONS TO ASK BACK',
      askBlock,
    ].join('\n');
  }, [result]);

  const cheatsheetBullets = useMemo(() => {
    const raw = result?.interview_prep?.company_research_cheatsheet;
    if (!raw) return [];
    return raw
      .split(/\n+/)
      .map((line) => line.trim().replace(/^[-*•]\s*/, ''))
      .filter(Boolean)
      .slice(0, 3);
  }, [result]);

  const handleEnablePushReminders = async () => {
    if (pushBusy) return;
    if (typeof window === 'undefined' || !('Notification' in window) || !('serviceWorker' in navigator)) {
      showToast('Browser notifications are not supported in this browser.', 'error');
      return;
    }

    setPushBusy(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        showToast('Notification permission was declined.', 'info');
        return;
      }

      const registration = await navigator.serviceWorker.register('/sw.js');
      const readyRegistration = await navigator.serviceWorker.ready;

      let subscription: PushSubscription | null = null;
      if ('PushManager' in window && (readyRegistration.pushManager || registration.pushManager)) {
        const pushManager = readyRegistration.pushManager || registration.pushManager;
        subscription =
          (await pushManager.getSubscription()) ||
          (await pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
          }));
      }

      setPushEnabled(true);

      if (subscription) {
        const { saved, error: saveError } = await savePushSubscription(user?.id, subscription);
        if (!saved && saveError && user?.id) {
          showToast('Reminders enabled! (Subscription sync pending table setup.)', 'info');
          return;
        }
      }

      showToast('Reminders enabled!', 'success');
    } catch (err) {
      console.error('Enable push reminders failed:', err);
      showToast(
        err instanceof Error ? err.message : 'Could not enable push reminders right now.',
        'error'
      );
    } finally {
      setPushBusy(false);
    }
  };

  const handleTestAlert = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      showToast('Browser notifications are not supported in this browser.', 'error');
      return;
    }

    const title = 'Glint Alert Test';
    const body = 'Delayed-reply & ghost-risk alerts are active!';
    const options: NotificationOptions = {
      body,
      icon: '/favicon.ico',
      tag: 'glint-alert-test',
    };

    try {
      let permission = Notification.permission;
      if (permission === 'default') {
        permission = await Notification.requestPermission();
      }

      if (permission === 'denied') {
        showToast(
          'Notifications are blocked. Enable notifications for this site in your browser settings and try again.',
          'error'
        );
        return;
      }

      if (permission !== 'granted') {
        showToast('Notification permission was not granted. Please allow alerts to test.', 'error');
        return;
      }

      let delivered = false;
      let lastError: unknown = null;

      // 1. Prefer an already-active Service Worker registration (supports desktop, mobile & PWA).
      if ('serviceWorker' in navigator) {
        try {
          const existingReg =
            (await navigator.serviceWorker.getRegistration('/sw.js')) ||
            (await navigator.serviceWorker.getRegistration());

          if (existingReg && existingReg.active && typeof existingReg.showNotification === 'function') {
            await existingReg.showNotification(title, {
              ...options,
              data: { url: '/' },
            });
            delivered = true;
          }
        } catch (swErr) {
          lastError = swErr;
        }
      }

      // 2. Otherwise trigger a real native browser notification directly.
      if (!delivered) {
        try {
          const notification = new Notification(title, options);
          notification.onclick = () => {
            window.focus();
            notification.close();
          };
          delivered = true;
        } catch (nativeErr) {
          lastError = nativeErr;
        }
      }

      // 3. Fallback for browsers (e.g., Chrome Android) that disallow `new Notification()` without a SW.
      if (!delivered && 'serviceWorker' in navigator) {
        try {
          const registered = await navigator.serviceWorker.register('/sw.js');
          const activeReg = await Promise.race([
            navigator.serviceWorker.ready,
            new Promise<ServiceWorkerRegistration>((_, reject) =>
              window.setTimeout(
                () => reject(new Error('Service worker activation timed out.')),
                4000
              )
            ),
          ]);
          const targetReg = activeReg || registered;
          if (targetReg && typeof targetReg.showNotification === 'function') {
            await targetReg.showNotification(title, {
              ...options,
              data: { url: '/' },
            });
            delivered = true;
          }
        } catch (fallbackSwErr) {
          lastError = fallbackSwErr;
        }
      }

      if (!delivered) {
        throw lastError instanceof Error
          ? lastError
          : new Error('The browser blocked or could not display the notification.');
      }

      setPushEnabled(true);
      showToast('Test alert sent!', 'success');
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? `Could not send test notification: ${err.message}`
          : 'Could not send test notification. Check your browser notification permissions.';
      showToast(message, 'error');
    }
  };

  const handleSetReminder = async (recordId: string, option: RemindOption) => {
    const remindAtIso = computeRemindAtIso(option);
    persistRecords(
      records.map((r) => (r.id === recordId ? { ...r, remind_at: remindAtIso } : r))
    );
    const label = option === '15m' ? '15 min' : option === '1h' ? '1 hour' : 'Tomorrow';
    const { ok, error: dbErr } = await updateAnalysisReminder(recordId, remindAtIso);
    if (!ok && dbErr) {
      showToast(`Reminder set for ${label} (saved locally).`, 'info');
    } else {
      showToast(`Reminder set for ${label}!`, 'success');
    }
  };

  const handleMarkReplied = async (recordId: string, nextReplied: boolean) => {
    persistRecords(
      records.map((r) =>
        r.id === recordId ? { ...r, replied: nextReplied, resolved: nextReplied } : r
      )
    );
    const { ok, error: dbErr } = await updateAnalysisReplied(recordId, nextReplied);
    if (nextReplied) {
      showToast(
        !ok && dbErr ? 'Marked replied (saved locally).' : 'Marked as replied!',
        !ok && dbErr ? 'info' : 'success'
      );
    }
  };

  const activeRecord = activeRecordId
    ? records.find((r) => r.id === activeRecordId) ?? null
    : null;
  const pm = result ? priorityMeta(result.priority, isDark) : null;
  const shadowLinkAction = result ? getShadowLinkHref(result.shadow_link) : null;

  return (
    <section
      id="scanner"
      className="glint-surface-white scroll-mt-20 py-14 md:py-16 px-[var(--gut)] border-b border-[#0b1d3a]/8"
    >
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-10 border-b border-slate-200/80">
        <div>
          <TextReveal
            as="span"
            className="inline-block text-xs font-medium tracking-[0.12em] uppercase text-[#5b7cf0]"
            per="line"
            preset="slide"
          >
            Live AI Agent
          </TextReveal>
          <ScrollRevealHeading
            lines={['Drop a screenshot.', 'Get the signal out.']}
            className="mt-2.5 text-[clamp(30px,3.6vw,50px)] font-normal leading-[1.06] tracking-[-0.035em] text-[#0b1d3a] m-0"
          />
        </div>
        <div className="flex flex-col md:items-end gap-4 max-w-md">
          <TextReveal
            as="p"
            className="m-0 text-[16px] leading-relaxed text-slate-600 md:text-right"
            delay={0.06}
            per="line"
            preset="slide"
          >
            Upload any LinkedIn DM, Discord ping, or Gmail thread to extract contacts, score urgency, resolve shadow links, and draft a tailored reply.
          </TextReveal>

          <div className="flex flex-wrap items-center gap-2">
            <motion.div whileTap={{ scale: 0.97 }} transition={{ duration: 0.15 }} className="inline-flex">
              <LiquidButton
                type="button"
                variant={pushEnabled ? 'success' : 'royal'}
                size="sm"
                disabled={pushBusy}
                onClick={() => void handleEnablePushReminders()}
              >
                {pushBusy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : pushEnabled ? (
                  <BellRing className="w-3.5 h-3.5" strokeWidth={2} />
                ) : (
                  <Bell className="w-3.5 h-3.5" strokeWidth={2} />
                )}
                {pushEnabled ? 'Reminders Enabled' : 'Enable Push Reminders'}
              </LiquidButton>
            </motion.div>
            <motion.div whileTap={{ scale: 0.97 }} transition={{ duration: 0.15 }} className="inline-flex">
              <LiquidButton
                type="button"
                variant="default"
                size="sm"
                onClick={() => void handleTestAlert()}
              >
                <Bell className="w-3.5 h-3.5 text-[#5b7cf0]" strokeWidth={2} />
                Test Alert
              </LiquidButton>
            </motion.div>
          </div>
        </div>
      </div>

      {/* Main Split Grid */}
      <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Zone 1 (Lens) + Zone 2 (Trace / 5-Step Pipeline) */}
        <div className="lg:col-span-5 flex flex-col gap-5">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ scale: isDragging ? 1.015 : 1, y: isDragging ? -2 : 0 }}
            whileInView={{ opacity: 1, y: 0, transition: { ...BENTO_SPRING, delay: 0 } }}
            viewport={{ once: true, amount: 'some' }}
            whileHover={{ y: -2 }}
            transition={CARD_HOVER_SPRING}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              handleFile(e.dataTransfer.files?.[0]);
            }}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            className={`transform-gpu will-change-transform isolate [backface-visibility:hidden] rounded-2xl border-2 border-dashed transition-colors cursor-pointer p-6 min-h-[220px] flex flex-col items-center justify-center text-center shadow-[0_1px_3px_rgba(15,23,42,0.05),0_8px_24px_rgba(15,23,42,0.04)] ${
              isDragging
                ? 'border-blue-500 bg-blue-50/75'
                : 'border-slate-300/95 bg-slate-50/80 hover:border-blue-400 hover:bg-blue-50/45'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="hidden"
              onChange={(e) => {
                handleFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />

            {previewUrl ? (
              <div className="w-full flex flex-col items-center gap-3">
                <div className="w-full aspect-video bg-white rounded-xl border border-[#0b1d3a]/10 overflow-hidden relative">
                  <img
                    src={previewUrl}
                    alt={sourceLabel || 'Uploaded screenshot preview'}
                    className="w-full h-full object-contain bg-[#f8fafc]"
                  />
                  {analyzing && (
                    <div className="absolute inset-0 bg-[#0e1f3d]/55 backdrop-blur-xs flex items-center justify-center">
                      <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white text-[#0b1d3a] text-sm font-medium">
                        <Loader2 className="w-4 h-4 animate-spin text-[#5b7cf0]" />
                        Running Glint Agent…
                      </span>
                    </div>
                  )}
                </div>
                <div className="w-full flex items-center justify-between gap-3 text-xs text-slate-600">
                  <span className="truncate">{sourceLabel}</span>
                  <span className="font-medium text-blue-600 shrink-0">Replace image</span>
                </div>
              </div>
            ) : (
              <>
                <span className="w-12 h-12 rounded-full bg-blue-50 border border-blue-200 grid place-items-center text-blue-600 mb-3 shadow-sm">
                  <Upload className="w-5 h-5" strokeWidth={1.8} />
                </span>
                <p className="text-[15px] font-semibold text-slate-900 m-0">
                  Drop a LinkedIn, Discord, or Gmail screenshot
                </p>
                <p className="text-xs text-slate-500 mt-1.5 m-0">
                  PNG, JPG, WebP, or GIF up to 6 MB · Click to browse
                </p>
              </>
            )}
          </motion.div>

          {/* Instant Sample Scenarios */}
          <motion.div
            id="sample-screenshots"
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0, transition: { ...BENTO_SPRING, delay: 0.04 } }}
            viewport={{ once: true, amount: 'some' }}
            whileHover={{ y: -2 }}
            transition={CARD_HOVER_SPRING}
            className="scroll-mt-24 transform-gpu will-change-transform isolate [backface-visibility:hidden] rounded-2xl bg-white border border-slate-200/90 shadow-[0_1px_3px_rgba(15,23,42,0.05),0_8px_24px_rgba(15,23,42,0.04)] p-5"
          >
            <div className="text-xs font-medium text-slate-600 mb-3">
              Or test with a sample screenshot
            </div>
            <div className="grid grid-cols-1 gap-2">
              {SAMPLE_SCENARIOS.map((s) => {
                const sampleP = SAMPLE_PRIORITY[s.id];
                const sampleMeta = priorityMeta(sampleP, isDark);
                const dotClass =
                  s.id === 'linkedin'
                    ? 'bg-rose-500 ring-2 ring-rose-500/20'
                    : s.id === 'gmail'
                      ? 'bg-blue-500 ring-2 ring-blue-500/20'
                      : 'bg-emerald-500 ring-2 ring-emerald-500/20';
                return (
                  <motion.button
                    key={s.id}
                    type="button"
                    disabled={analyzing}
                    whileHover={analyzing ? undefined : { y: -2 }}
                    whileTap={analyzing ? undefined : { scale: 0.98 }}
                    transition={CARD_HOVER_SPRING}
                    onClick={() => handleSample(s)}
                    className="glint-sample-btn h-auto w-full rounded-xl py-3 px-3.5 flex items-center justify-between gap-3 text-left bg-slate-50 hover:bg-white border border-slate-200 hover:border-blue-300 hover:shadow-sm transition-[box-shadow,border-color,background-color] duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <span className="flex items-start gap-2.5 min-w-0 flex-1">
                      <span className={`w-2 h-2 rounded-full shrink-0 mt-1.5 ${dotClass}`} aria-hidden="true" />
                      <span className="flex flex-col items-start min-w-0">
                        <span className="text-[13px] font-semibold text-slate-900 leading-snug whitespace-normal break-words">
                          {s.title}
                        </span>
                        <span className="text-[11.5px] text-slate-600 leading-snug font-normal whitespace-normal break-words">
                          {s.subtitle}
                        </span>
                      </span>
                    </span>
                    <span
                      className="shrink-0 rounded-md border px-2 py-1 text-[10.5px] font-semibold leading-none tabular-nums"
                      style={{
                        backgroundColor: sampleMeta.bg,
                        borderColor: sampleMeta.border,
                        color: sampleMeta.text,
                      }}
                    >
                      P{sampleP}
                    </span>
                  </motion.button>
                );
              })}
            </div>
          </motion.div>

          {/* Zone 2: 5-Step Pipeline */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0, transition: { ...BENTO_SPRING, delay: 0.08 } }}
            viewport={{ once: true, amount: 'some' }}
            whileHover={{ y: -2 }}
            transition={CARD_HOVER_SPRING}
            className="transform-gpu will-change-transform isolate [backface-visibility:hidden] rounded-2xl bg-white border border-slate-200/90 shadow-[0_1px_3px_rgba(15,23,42,0.05),0_8px_24px_rgba(15,23,42,0.04)] p-5"
          >
            <div className="flex items-center justify-between mb-3.5">
              <span className="text-sm font-semibold text-slate-900">5-Step Agent Pipeline</span>
              <span className="text-xs font-medium text-slate-500 tabular-nums">
                {analyzing ? `Step ${activeStep} of 5` : result ? '5 / 5 complete' : 'Ready'}
              </span>
            </div>
            <ol className="m-0 p-0 list-none flex flex-col divide-y divide-slate-100">
              {PIPELINE_STEPS.map((step) => {
                const done = (!analyzing && result !== null) || activeStep > step.id;
                const current = analyzing && activeStep === step.id;
                return (
                  <motion.li
                    key={step.id}
                    animate={{
                      opacity: current || done ? 1 : 0.78,
                      x: current ? 4 : 0,
                    }}
                    transition={{ duration: 0.18, ease: SNAPPY_EASE }}
                    className="transform-gpu flex items-start gap-3 py-2.5"
                  >
                    <motion.span
                      animate={{ scale: current ? 1.08 : 1 }}
                      transition={BENTO_SPRING}
                      className={`relative w-6 h-6 rounded-full grid place-items-center text-[11px] font-semibold shrink-0 mt-0.5 tabular-nums transform-gpu ${
                        done
                          ? isDark
                            ? 'bg-[#0b1630] text-[#2fe0d0] border border-[#2fe0d0]/40'
                            : 'bg-[#0e1f3d] text-[#2fe0d0]'
                          : current
                            ? 'bg-[#5b7cf0] text-white'
                            : isDark
                              ? 'bg-white/10 text-[#cbd5e1] border border-[#8fd5f1]/20'
                              : 'bg-slate-100 border border-slate-200/80 text-slate-600'
                      }`}
                    >
                      {current && (
                        <motion.span
                          aria-hidden="true"
                          className="absolute inset-0 rounded-full bg-[#5b7cf0]"
                          animate={{ scale: [1, 1.55], opacity: [0.45, 0] }}
                          transition={{ duration: 0.9, repeat: Infinity, ease: 'easeOut' }}
                        />
                      )}
                      <AnimatePresence mode="wait" initial={false}>
                        {done ? (
                          <motion.span
                            key="done"
                            initial={{ scale: 0.5, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.5, opacity: 0 }}
                            transition={{ duration: 0.15, ease: SNAPPY_EASE }}
                            className="relative grid place-items-center"
                          >
                            <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
                          </motion.span>
                        ) : (
                          <motion.span
                            key="num"
                            initial={{ scale: 0.8, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.8, opacity: 0 }}
                            transition={{ duration: 0.15, ease: SNAPPY_EASE }}
                            className="relative"
                          >
                            {step.id}
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </motion.span>
                    <div className="min-w-0">
                      <div className="text-[13px] font-medium text-slate-900 leading-snug">
                        {step.title}
                      </div>
                      <div className="text-[11.5px] text-slate-500">{step.detail}</div>
                    </div>
                  </motion.li>
                );
              })}
            </ol>
          </motion.div>
        </div>

        {/* Right: Zone 3 (Action / Intelligence Dossier) */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0, transition: { ...BENTO_SPRING, delay: 0.12 } }}
          viewport={{ once: true, amount: 'some' }}
          whileHover={{ y: -2 }}
          transition={CARD_HOVER_SPRING}
          className="lg:col-span-7 transform-gpu will-change-transform isolate [backface-visibility:hidden] rounded-2xl bg-white border border-slate-200/90 shadow-[0_1px_3px_rgba(15,23,42,0.05),0_8px_24px_rgba(15,23,42,0.04)] overflow-hidden flex flex-col"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-slate-200/80">
            <div className="flex items-center gap-2.5">
              <Layers className="w-4 h-4 text-[#5b7cf0]" strokeWidth={2} />
              <span className="text-[15px] font-semibold text-slate-900">Intelligence Dossier</span>
            </div>

            {result && (
              <div className="flex items-center gap-1.5">
                <LiquidButton
                  type="button"
                  variant={viewMode === 'dossier' ? 'dark' : 'subtle'}
                  size="xs"
                  onClick={() => setViewMode('dossier')}
                >
                  Dossier
                </LiquidButton>
                <LiquidButton
                  type="button"
                  variant={viewMode === 'json' ? 'dark' : 'subtle'}
                  size="xs"
                  onClick={() => setViewMode('json')}
                >
                  <FileJson className="w-3.5 h-3.5" strokeWidth={1.8} />
                  JSON
                </LiquidButton>
              </div>
            )}
          </div>

          {error && (
            <div className="mx-6 mt-4 p-3.5 rounded-xl bg-[#fef2f2] border border-[#fecaca] text-[#991b1b] text-xs flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={2} />
              <div className="min-w-0">
                <div className="font-medium">Analysis could not complete</div>
                <div className="mt-0.5 opacity-90">{error}</div>
              </div>
            </div>
          )}

          <AnimatePresence mode="wait" initial={false}>
            {!result && !analyzing && (
              <motion.div
                key="dossier-empty"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22, ease: SNAPPY_EASE }}
                className="glint-dossier-dots flex-1 flex flex-col items-center justify-center text-center py-16 px-6 bg-[radial-gradient(#e2e8f0_1px,transparent_1px)] [background-size:20px_20px]"
              >
                <span className="w-12 h-12 rounded-full bg-white border border-slate-300/80 shadow-sm grid place-items-center text-slate-600 mb-4">
                  <Mail className="w-5 h-5" strokeWidth={1.8} />
                </span>
                <TextReveal
                  as="h3"
                  className="text-xl font-semibold text-slate-900 m-0 tracking-[-0.02em]"
                  per="line"
                  preset="slide"
                >
                  Waiting for your first signal
                </TextReveal>
                <TextReveal
                  as="p"
                  className="text-sm text-slate-600 max-w-md mt-2 mb-0 leading-relaxed"
                  delay={0.06}
                  per="line"
                  preset="slide"
                >
                  Upload a screenshot on the left or click one of the three sample threads to run live entity extraction, urgency scoring, shadow link resolution, and reply drafting.
                </TextReveal>
              </motion.div>
            )}

            {analyzing && (
              <motion.div
                key="dossier-analyzing"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22, ease: SNAPPY_EASE }}
                className="flex-1 flex flex-col items-center justify-center text-center py-16 px-6"
              >
                <Loader2 className="w-8 h-8 animate-spin text-[#5b7cf0] mb-4" strokeWidth={1.8} />
                <p className="text-base font-medium text-slate-900 m-0">
                  {PIPELINE_STEPS[Math.max(0, activeStep - 1)]?.title || 'Analyzing screenshot'}
                </p>
                <p className="text-xs text-slate-500 mt-1.5 m-0">
                  {PIPELINE_STEPS[Math.max(0, activeStep - 1)]?.detail}
                </p>
              </motion.div>
            )}

            {result && !analyzing && viewMode === 'dossier' && pm && (
              <motion.div
                key={`dossier-result-${result.person}-${result.company}-${result.priority}`}
                layout
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.28, ease: SNAPPY_EASE }}
                className="flex-1 flex flex-col gap-5 px-6 pb-6 pt-5"
              >
                {result.fallback_used && (
                  <div className="p-3 rounded-xl bg-[#fffbeb] border border-[#fde68a] text-[#92400e] text-xs flex items-start gap-2">
                    <RotateCcw className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{result.fallback_reason || 'Returned graceful default schema.'}</span>
                  </div>
                )}

                <AnimatePresence initial={false}>
                  {result.priority >= 4 && (
                    <motion.div
                      key="exec-action-banner"
                      layout
                      initial={{ opacity: 0, y: -10, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -8, scale: 0.98 }}
                      transition={{ duration: 0.24, ease: SNAPPY_EASE }}
                      whileHover={{ y: -2 }}
                      className="transform-gpu will-change-transform px-4 py-3 rounded-xl bg-[#0e1f3d] text-white flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2 text-xs font-medium min-w-0">
                        <ShieldAlert className="w-4 h-4 text-[#2fe0d0] shrink-0" strokeWidth={1.9} />
                        <span className="truncate">Executive Action Flagged — Respond promptly</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {activeRecord && (
                          <>
                            <select
                              aria-label="Remind me"
                              defaultValue=""
                              onChange={(e) => {
                                const val = e.target.value as RemindOption | '';
                                if (val) {
                                  void handleSetReminder(activeRecord.id, val);
                                  e.target.value = '';
                                }
                              }}
                              className="h-7 rounded-lg border border-white/20 bg-white/10 px-2 text-[11px] font-medium text-white outline-none cursor-pointer hover:bg-white/18"
                            >
                              <option value="" disabled className="text-[#0b1d3a]">
                                Remind me
                              </option>
                              <option value="15m" className="text-[#0b1d3a]">15 min</option>
                              <option value="1h" className="text-[#0b1d3a]">1 hour</option>
                              <option value="tomorrow" className="text-[#0b1d3a]">Tomorrow</option>
                            </select>

                            <button
                              type="button"
                              onClick={() =>
                                void handleMarkReplied(activeRecord.id, !activeRecord.replied)
                              }
                              className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer ${
                                activeRecord.replied
                                  ? 'bg-[#2fe0d0] border-[#2fe0d0] text-[#0e1f3d]'
                                  : 'bg-white/10 border-white/20 text-white hover:bg-white/18'
                              }`}
                            >
                              <Check className="w-3 h-3" strokeWidth={2.5} />
                              {activeRecord.replied ? 'Replied' : 'Mark Replied'}
                            </button>
                          </>
                        )}
                        <span className="text-xs text-[#8fe6f4] tabular-nums whitespace-nowrap">
                          Priority {result.priority} / 5
                        </span>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-xs text-slate-500 mb-1">
                    {platformLabel(result.platform)} <span className="mx-1">·</span> {result.company}
                  </div>
                  <h3 className="text-3xl font-medium tracking-[-0.03em] leading-none text-slate-900 m-0">
                    {result.person}
                  </h3>
                  <p className="text-sm text-slate-600 mt-1.5 m-0">{result.role}</p>
                </div>

                <div className="flex flex-wrap items-stretch gap-2.5 shrink-0">
                  {ghostRisk && (
                    <div className="px-4 py-2.5 rounded-xl border border-slate-200/90 bg-slate-50 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <span className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-slate-500 whitespace-nowrap">
                          Est. Value at Risk
                        </span>
                        {ghostRisk.amount > 0 && (
                          <button
                            type="button"
                            onClick={() => setShowRiskBreakdown((prev) => !prev)}
                            aria-expanded={showRiskBreakdown}
                            aria-controls="ghost-risk-breakdown"
                            className="inline-flex items-center gap-0.5 text-[10.5px] font-medium text-[#5b7cf0] hover:opacity-80 transition-opacity cursor-pointer whitespace-nowrap"
                          >
                            Why this value?
                            <ChevronDown
                              className={`w-3 h-3 transition-transform duration-150 ${
                                showRiskBreakdown ? 'rotate-180' : ''
                              }`}
                              strokeWidth={2.2}
                            />
                          </button>
                        )}
                      </div>
                      <div
                        className={`text-xl font-semibold leading-tight tracking-[-0.02em] tabular-nums mt-0.5 ${
                          ghostRisk.amount === 0 ? 'text-slate-600' : 'text-slate-900'
                        }`}
                      >
                        {ghostRisk.amount === 0 ? '$0' : ghostRisk.formatted}
                      </div>
                      {ghostRisk.amount === 0 && (
                        <div className="text-[10.5px] text-slate-500 mt-0.5 whitespace-nowrap">
                          No career/ghost risk detected
                        </div>
                      )}
                    </div>
                  )}

                  <div
                    className="px-4 py-2.5 rounded-xl border text-right shrink-0"
                    style={{ background: pm.bg, borderColor: pm.border, color: pm.text }}
                  >
                    <div className="text-[10.5px] font-semibold uppercase tracking-[0.06em]">Urgency</div>
                    <div className="text-xl font-semibold leading-tight tracking-[-0.02em] tabular-nums">
                      {result.priority} / 5 · {pm.label}
                    </div>
                  </div>
                </div>
              </div>

              <AnimatePresence initial={false}>
                {ghostRisk && ghostRisk.amount > 0 && showRiskBreakdown && (
                  <motion.div
                    id="ghost-risk-breakdown"
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.18, ease: SNAPPY_EASE }}
                    className="transform-gpu rounded-xl border border-slate-200/90 bg-slate-50 px-4 py-3 text-xs text-slate-600"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div className="min-w-0">
                        <div className="text-[10.5px] font-semibold uppercase tracking-[0.05em] text-slate-500">
                          Opportunity tier
                        </div>
                        <div className="mt-0.5 font-medium text-slate-900 leading-snug">
                          {ghostRisk.tierLabel}
                        </div>
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          ${ghostRisk.baseAmount.toLocaleString('en-US')} base
                        </div>
                      </div>

                      <div className="min-w-0">
                        <div className="text-[10.5px] font-semibold uppercase tracking-[0.05em] text-slate-500">
                          Urgency multiplier
                        </div>
                        <div className="mt-0.5 font-medium text-slate-900 leading-snug tabular-nums">
                          {ghostRisk.urgencyLabel}
                        </div>
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          ×{ghostRisk.urgencyMultiplier.toFixed(2)} priority weight
                        </div>
                      </div>

                      <div className="min-w-0">
                        <div className="text-[10.5px] font-semibold uppercase tracking-[0.05em] text-slate-500">
                          Reply-delay decay
                        </div>
                        <div className="mt-0.5 font-medium text-slate-900 leading-snug">
                          {ghostRisk.decayLabel}
                        </div>
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          ×{ghostRisk.decayMultiplier.toFixed(2)} timing factor
                        </div>
                      </div>
                    </div>
                    <p className="m-0 mt-2.5 pt-2 border-t border-slate-200/80 text-[11px] text-slate-500">
                      Estimated USD opportunity-cost heuristic from extracted fields — not a guaranteed dollar loss.
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <motion.div
                  whileHover={{ y: -2 }}
                  transition={CARD_HOVER_SPRING}
                  className="p-4 rounded-xl bg-slate-50 border border-slate-200/80"
                >
                  <div className="text-xs font-medium text-slate-500 mb-1">Detected Intent</div>
                  <div className="text-sm font-medium text-slate-900 leading-snug">{result.intent}</div>
                </motion.div>

                <motion.div
                  whileHover={{ y: -2 }}
                  transition={CARD_HOVER_SPRING}
                  className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 flex flex-col justify-between gap-2"
                >
                  <div className="text-xs font-medium text-slate-500 flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5">
                      <Link2 className="w-3.5 h-3.5 text-[#5b7cf0]" strokeWidth={2} />
                      Shadow Link / Routing Address
                    </span>
                    {result.shadow_link_source && (
                      <span className="text-[10.5px] font-medium text-slate-500">
                        {result.shadow_link_source === 'verified' ? 'Extracted' : 'Inferred pattern'}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#0b1d3a] truncate font-mono" title={result.shadow_link}>
                      {result.shadow_link}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {shadowLinkAction && (
                        <a
                          href={shadowLinkAction.href}
                          target={shadowLinkAction.kind === 'url' ? '_blank' : undefined}
                          rel={shadowLinkAction.kind === 'url' ? 'noopener noreferrer' : undefined}
                          title={shadowLinkAction.kind === 'email' ? 'Draft email' : 'Open link'}
                          aria-label={shadowLinkAction.kind === 'email' ? 'Draft email' : 'Open link'}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#0b1d3a]/12 bg-white text-[#1d2f4f]/75 transition-colors hover:border-[#5b7cf0] hover:text-[#5b7cf0]"
                        >
                          {shadowLinkAction.kind === 'email' ? (
                            <Mail className="w-3.5 h-3.5" strokeWidth={1.9} />
                          ) : (
                            <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.9} />
                          )}
                        </a>
                      )}
                      <motion.div
                        whileTap={{ scale: 0.97 }}
                        transition={{ duration: 0.15 }}
                        className="inline-flex"
                      >
                        <LiquidButton
                          type="button"
                          variant={copiedKey === 'link' ? 'success' : 'default'}
                          size="xs"
                          aria-label="Copy Shadow Link"
                          title="Copy Shadow Link"
                          onClick={() => void handleCopy('link', result.shadow_link)}
                        >
                          {copiedKey === 'link' ? (
                            <>
                              <Check className="w-3 h-3" /> Copied
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" /> Copy Link
                            </>
                          )}
                        </LiquidButton>
                      </motion.div>
                    </div>
                  </div>
                </motion.div>
              </div>

              <motion.div
                whileHover={{ y: -2 }}
                transition={CARD_HOVER_SPRING}
                className="flex-1 flex flex-col rounded-xl border border-[#0b1d3a]/10 p-4 bg-white"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2 text-xs font-medium text-[#0b1d3a]">
                    <MessageSquare className="w-4 h-4 text-[#5b7cf0]" strokeWidth={1.9} />
                    High-EQ Follow-Up Reply
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {(['default', 'concise', 'warm', 'executive'] as const).map((tone) => (
                      <LiquidButton
                        key={tone}
                        type="button"
                        variant={selectedTone === tone ? 'dark' : 'subtle'}
                        size="xs"
                        onClick={() => handleToneRegenerate(tone)}
                        className="capitalize"
                      >
                        {tone === 'default' ? 'Auto' : tone}
                      </LiquidButton>
                    ))}
                  </div>
                </div>

                <textarea
                  value={editableReply}
                  onChange={(e) => setEditableReply(e.target.value)}
                  rows={5}
                  className="w-full flex-1 resize-y p-3 rounded-lg border border-[#0b1d3a]/12 bg-[#f8fafc] text-sm leading-relaxed text-[#0b1d3a] focus:outline-none focus:border-[#5b7cf0]"
                />

                <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-slate-500">
                    Tuned for {platformLabel(result.platform)} norms · Editable before sending
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {onOpenAssistant && (
                      <motion.div whileTap={{ scale: 0.97 }} transition={{ duration: 0.15 }} className="inline-flex">
                        <LiquidButton
                          type="button"
                          variant="subtle"
                          size="sm"
                          onClick={() => onOpenAssistant()}
                        >
                          <Sparkles className="w-3.5 h-3.5 text-[#5b7cf0]" strokeWidth={1.9} />
                          Ask Glint
                        </LiquidButton>
                      </motion.div>
                    )}
                    <motion.div whileTap={{ scale: 0.97 }} transition={{ duration: 0.15 }} className="inline-flex">
                      <LiquidButton
                        type="button"
                        variant="default"
                        size="sm"
                        onClick={() => handleToneRegenerate(selectedTone)}
                      >
                        <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.9} />
                        Regenerate
                      </LiquidButton>
                    </motion.div>
                    {teleportUrl && (
                      <motion.div
                        whileTap={{ scale: 0.97 }}
                        transition={{ duration: 0.15 }}
                        className="inline-flex"
                      >
                        <LiquidButton asChild variant="default" size="sm">
                          <a
                            href={teleportUrl}
                            title={`Teleport to Gmail (${result.shadow_link})`}
                          >
                            <Mail className="w-3.5 h-3.5 text-[#5b7cf0]" strokeWidth={1.9} />
                            Teleport to Gmail
                          </a>
                        </LiquidButton>
                      </motion.div>
                    )}
                    <motion.div
                      whileTap={{ scale: 0.97 }}
                      transition={{ duration: 0.15 }}
                      className="inline-flex"
                    >
                      <LiquidButton
                        type="button"
                        variant={copiedKey === 'reply' ? 'success' : 'royal'}
                        size="sm"
                        onClick={() => void handleCopy('reply', editableReply)}
                      >
                        {copiedKey === 'reply' ? (
                          <>
                            <Check className="w-3.5 h-3.5" strokeWidth={2.3} /> Reply Copied
                          </>
                        ) : (
                          <>
                            <Send className="w-3.5 h-3.5" strokeWidth={1.9} /> Copy Reply
                          </>
                        )}
                      </LiquidButton>
                    </motion.div>
                  </div>
                </div>
              </motion.div>

              {result.is_interview_related === true && result.interview_prep && (
                <div className="rounded-xl border border-[#0b1d3a]/12 overflow-hidden bg-[#f6f8fc]">
                  {/* Navy Executive Banner */}
                  <div className="px-4 py-3 bg-[#0e1f3d] text-white flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <GraduationCap className="w-4 h-4 text-[#2fe0d0] shrink-0" strokeWidth={2} />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold tracking-[-0.01em] text-white">
                          Instant Interview Coach Activated
                        </div>
                        <div className="text-[11px] text-[#cbd5e1] truncate">
                          Tailored prep pack · {result.company} · {result.role}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleCopy('prep', interviewPrepText)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-white/15 bg-white/10 hover:bg-white/18 text-[11.5px] font-medium text-white transition-colors shrink-0 cursor-pointer"
                    >
                      {copiedKey === 'prep' ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#2fe0d0]" strokeWidth={2.3} />
                          Prep Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5 text-[#8fe6f4]" strokeWidth={1.9} />
                          Copy Full Prep
                        </>
                      )}
                    </button>
                  </div>

                  <div className="p-4 flex flex-col gap-4">
                    {/* 5 Likely Questions + STAR Frameworks Accordion */}
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#1d2f4f]/65">
                          5 Likely Questions &amp; STAR Frameworks
                        </span>
                        <span className="text-[11px] font-medium text-slate-600">
                          Click to toggle skeleton
                        </span>
                      </div>

                      <div className="flex flex-col gap-2">
                        {result.interview_prep.interview_likely_questions.map((question, idx) => {
                          const isOpen = openQuestionIdx === idx;
                          const star = result.interview_prep?.star_frameworks[idx];
                          const segments = star
                            ? star.split(/\s*\|\s*/).map((s) => s.trim()).filter(Boolean)
                            : [];
                          return (
                            <div
                              key={idx}
                              style={
                                !isOpen
                                  ? { contentVisibility: 'auto', containIntrinsicSize: 'auto 52px' }
                                  : { contain: 'layout style' }
                              }
                              className={`rounded-lg border transition-colors ${
                                isOpen
                                  ? 'bg-[#eef3ff]/75 border-[#5b7cf0]/45'
                                  : 'bg-white border-[#0b1d3a]/10 hover:border-[#0b1d3a]/22'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => setOpenQuestionIdx(isOpen ? -1 : idx)}
                                aria-expanded={isOpen}
                                className="w-full px-3 py-2.5 flex items-start justify-between gap-2.5 text-left cursor-pointer"
                              >
                                <div className="flex items-start gap-2.5 min-w-0">
                                  <span
                                    className={`w-5 h-5 rounded-md grid place-items-center text-[10.5px] font-semibold shrink-0 mt-0.5 tabular-nums ${
                                      isOpen
                                        ? 'bg-[#0e1f3d] text-[#2fe0d0]'
                                        : 'bg-[#f1f5f9] text-[#1d2f4f]/70'
                                    }`}
                                  >
                                    {idx + 1}
                                  </span>
                                  <span className="text-[12.5px] font-medium text-[#0b1d3a] leading-snug">
                                    {question}
                                  </span>
                                </div>
                                <ChevronDown
                                  className={`w-4 h-4 text-slate-500 shrink-0 mt-0.5 transition-transform duration-200 ${
                                    isOpen ? 'rotate-180 text-[#5b7cf0]' : ''
                                  }`}
                                  strokeWidth={2}
                                />
                              </button>

                              {isOpen && star && (
                                <div className="px-3 pb-3 pt-0.5 pl-[42px]">
                                  {segments.length > 1 ? (
                                    <div className="grid grid-cols-1 gap-1.5 rounded-lg bg-white border border-[#0b1d3a]/8 p-2.5">
                                      {segments.map((seg, sIdx) => {
                                        const match = /^([STAR]):\s*(.*)$/i.exec(seg);
                                        return (
                                          <div key={sIdx} className="text-[12px] leading-relaxed text-[#1d2f4f]/85">
                                            {match ? (
                                              <>
                                                <span className="font-semibold text-[#3f7cff] mr-1">
                                                  {match[1].toUpperCase()}:
                                                </span>
                                                {match[2]}
                                              </>
                                            ) : (
                                              seg
                                            )}
                                          </div>
                                        );
                                      })}
                                    </div>
                                  ) : (
                                    <div className="rounded-lg bg-white border border-[#0b1d3a]/8 p-2.5 text-[12px] leading-relaxed text-[#1d2f4f]/85">
                                      {star}
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Cheatsheet & Smart Questions Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      <div className="rounded-lg bg-white border border-[#0b1d3a]/10 p-3.5">
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#1d2f4f]/65 mb-2.5">
                          <Compass className="w-3.5 h-3.5 text-[#5b7cf0]" strokeWidth={2} />
                          Company Research Cheatsheet
                        </div>
                        <ul className="m-0 p-0 list-none flex flex-col gap-2">
                          {cheatsheetBullets.map((bullet, idx) => (
                            <li
                              key={idx}
                              className="flex items-start gap-2 text-[12px] leading-relaxed text-[#1d2f4f]/85"
                            >
                              <span className="w-1.5 h-1.5 rounded-full bg-[#5b7cf0] shrink-0 mt-1.5" />
                              <span>{bullet}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="rounded-lg bg-white border border-[#0b1d3a]/10 p-3.5 flex flex-col">
                        <div className="flex items-center justify-between gap-2 mb-2.5">
                          <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#1d2f4f]/65">
                            <HelpCircle className="w-3.5 h-3.5 text-[#5b7cf0]" strokeWidth={2} />
                            Questions to Ask Back
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              void handleCopy(
                                'askback',
                                result.interview_prep?.questions_to_ask_recruiter
                                  .map((q, i) => `${i + 1}. ${q}`)
                                  .join('\n') || ''
                              )
                            }
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#5b7cf0] hover:text-[#0b1d3a] transition-colors cursor-pointer"
                          >
                            {copiedKey === 'askback' ? (
                              <>
                                <Check className="w-3 h-3" strokeWidth={2.4} /> Copied
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" strokeWidth={2} /> Copy
                              </>
                            )}
                          </button>
                        </div>
                        <ol className="m-0 p-0 list-none flex flex-col gap-2">
                          {result.interview_prep.questions_to_ask_recruiter.map((q, idx) => (
                            <li
                              key={idx}
                              className="flex items-start gap-2 text-[12px] leading-relaxed text-[#1d2f4f]/85"
                            >
                              <span className="text-[11px] font-semibold text-[#5b7cf0] tabular-nums shrink-0 mt-0.5">
                                {idx + 1}.
                              </span>
                              <span>{q}</span>
                            </li>
                          ))}
                        </ol>
                      </div>
                    </div>
                  </div>
                </div>
              )}
              </motion.div>
            )}

            {result && !analyzing && viewMode === 'json' && (
              <motion.div
                key="dossier-json"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22, ease: SNAPPY_EASE }}
                className="flex-1 flex flex-col px-6 pb-6 pt-4"
              >
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-xs text-slate-500">Strict GLINT Schema Output</span>
                  <motion.div
                    whileTap={{ scale: 0.97 }}
                    transition={{ duration: 0.15 }}
                    className="inline-flex"
                  >
                    <LiquidButton
                      type="button"
                      variant={copiedKey === 'json' ? 'success' : 'default'}
                      size="xs"
                      onClick={() => void handleCopy('json', jsonOutput)}
                    >
                      {copiedKey === 'json' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedKey === 'json' ? 'Copied JSON' : 'Copy JSON'}
                    </LiquidButton>
                  </motion.div>
                </div>
                <pre className="m-0 flex-1 overflow-auto p-4 rounded-xl bg-[#0e1f3d] text-[#e2e8f0] text-xs leading-relaxed font-mono">
                  {jsonOutput}
                </pre>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>

      {/* Zone 4: Radar Queue (Executive Action Cards) */}
      <motion.div
        id="radar"
        initial={{ opacity: 0, y: 14 }}
        whileInView={{ opacity: 1, y: 0, transition: { ...BENTO_SPRING, delay: 0.16 } }}
        viewport={{ once: true, amount: 'some' }}
        whileHover={{ y: -2 }}
        transition={CARD_HOVER_SPRING}
        className="mt-8 transform-gpu will-change-transform isolate [backface-visibility:hidden] rounded-2xl bg-white border border-slate-200/90 shadow-[0_1px_3px_rgba(15,23,42,0.05),0_8px_24px_rgba(15,23,42,0.04)] overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-4">
          <div>
            <TextReveal
              as="h3"
              className="text-lg font-semibold text-slate-900 m-0 tracking-[-0.02em]"
              per="line"
              preset="slide"
            >
              Radar Queue
            </TextReveal>
            <p className="text-xs text-slate-500 mt-0.5 m-0 tabular-nums">
              {records.length} saved scan{records.length === 1 ? '' : 's'} ·{' '}
              Saved in this browser
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(['all', 'linkedin', 'gmail', 'discord'] as const).map((plat) => (
              <LiquidButton
                key={plat}
                type="button"
                variant={platformFilter === plat ? 'dark' : 'subtle'}
                size="xs"
                onClick={() => setPlatformFilter(plat)}
                className="capitalize"
              >
                {plat === 'all' ? 'All' : plat}
              </LiquidButton>
            ))}

            <LiquidButton
              type="button"
              variant={executiveOnly ? 'navy' : 'default'}
              size="xs"
              onClick={() => setExecutiveOnly((v) => !v)}
            >
              Executive Action (P4–5)
            </LiquidButton>
          </div>
        </div>

        {filteredRecords.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-500">
            {records.length === 0
              ? 'Your scanned signals will appear here for quick follow-up and filtering.'
              : 'No saved signals match the active filter.'}
          </div>
        ) : (
          <div
            className="overflow-x-auto"
            style={{ contentVisibility: 'auto', containIntrinsicSize: 'auto 240px' }}
          >
            <table className="w-full min-w-[820px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200/80 bg-slate-50 text-xs font-medium text-slate-600">
                  <th className="py-3 px-6">Contact</th>
                  <th className="py-3 px-4">Platform</th>
                  <th className="py-3 px-4">Intent</th>
                  <th className="py-3 px-4">Priority</th>
                  <th className="py-3 px-4">Shadow Link</th>
                  <th className="py-3 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                <AnimatePresence initial={false}>
                  {filteredRecords.map((rec) => {
                    const meta = priorityMeta(rec.priority, isDark);
                    return (
                      <motion.tr
                        key={rec.id}
                        layout
                        initial={{ opacity: 0, y: -12, scale: 0.99 }}
                        animate={{ opacity: rec.resolved ? 0.55 : 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 8, scale: 0.98 }}
                        transition={{ duration: 0.24, ease: SNAPPY_EASE }}
                        whileHover={{ y: -2 }}
                        style={{ contain: 'style' }}
                        onClick={() => {
                          setActiveRecordId(rec.id);
                          setResult(rec);
                          setEditableReply(rec.reply);
                          setOpenQuestionIdx(0);
                          setShowRiskBreakdown(false);
                          setViewMode('dossier');
                        }}
                        className="transform-gpu will-change-transform [backface-visibility:hidden] border-b border-[#0b1d3a]/6 last:border-b-0 cursor-pointer hover:bg-[#f6f8fc] transition-colors"
                      >
                        <td className="py-3.5 px-6">
                          <div className="text-sm font-medium text-[#0b1d3a]">{rec.person}</div>
                          <div className="text-xs text-[#1d2f4f]/60">
                            {rec.role} · {rec.company}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-[#1d2f4f]/80">
                          {platformLabel(rec.platform)}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-[#1d2f4f]/85 max-w-[240px]">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="truncate">{rec.intent}</span>
                            {rec.is_interview_related === true && rec.interview_prep && (
                              <GraduationCap
                                className="w-3.5 h-3.5 text-[#5b7cf0] shrink-0"
                                strokeWidth={2}
                                aria-label="Includes Interview Prep"
                              />
                            )}
                          </div>
                          {rec.remind_at && (
                            <div className="mt-1 inline-flex items-center gap-1 text-[10.5px] font-medium text-[#5b7cf0]">
                              <Clock className="w-3 h-3 shrink-0" strokeWidth={2} />
                              <span>{formatReminderLabel(rec.remind_at)}</span>
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-xs font-semibold tabular-nums" style={{ color: meta.text }}>
                          <div>P{rec.priority} · {meta.label}</div>
                          {(() => {
                            const rowRisk = computeGhostRisk(rec.priority, {
                              role: rec.role,
                              company: rec.company,
                              intent: rec.intent,
                              platform: rec.platform,
                              analyzedAt: rec.analyzedAt,
                              replied: rec.replied,
                              is_interview_related: rec.is_interview_related,
                              is_financial_or_career_lead: rec.is_financial_or_career_lead,
                              estimated_value_at_risk: rec.estimated_value_at_risk,
                            });
                            return (
                              <div className="text-[11px] font-medium text-[#1d2f4f]/70 mt-0.5 tabular-nums">
                                {rowRisk.amount === 0
                                  ? '$0 · No risk detected'
                                  : `${rowRisk.formatted} est. risk`}
                              </div>
                            );
                          })()}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-[#1d2f4f]/75 font-mono max-w-[220px] truncate">
                          {rec.shadow_link}
                        </td>
                        <td
                          className="py-3.5 px-6 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1.5">
                            <select
                              aria-label={`Remind me about ${rec.person}`}
                              defaultValue=""
                              onChange={(e) => {
                                const val = e.target.value as RemindOption | '';
                                if (val) {
                                  void handleSetReminder(rec.id, val);
                                  e.target.value = '';
                                }
                              }}
                              className="h-8 rounded-full border border-[#0b1d3a]/12 bg-[#f6f8fc] px-2.5 text-[11px] font-medium text-[#0b1d3a] outline-none cursor-pointer hover:border-[#5b7cf0]/50"
                            >
                              <option value="" disabled>
                                Remind me
                              </option>
                              <option value="15m">15 min</option>
                              <option value="1h">1 hour</option>
                              <option value="tomorrow">Tomorrow</option>
                            </select>

                            <motion.div whileTap={{ scale: 0.97 }} transition={{ duration: 0.15 }} className="inline-flex">
                              <LiquidButton
                                type="button"
                                variant="subtle"
                                size="icon"
                                title="Copy Reply"
                                aria-label={`Copy reply for ${rec.person}`}
                                onClick={() => void handleCopy('reply', rec.reply)}
                              >
                                <MessageSquare className="w-3.5 h-3.5" strokeWidth={1.9} />
                              </LiquidButton>
                            </motion.div>

                            <motion.div whileTap={{ scale: 0.97 }} transition={{ duration: 0.15 }} className="inline-flex">
                              <LiquidButton
                                type="button"
                                variant="subtle"
                                size="icon"
                                title="Copy Shadow Link"
                                aria-label={`Copy shadow link for ${rec.person}`}
                                onClick={() => void handleCopy('link', rec.shadow_link)}
                              >
                                <Link2 className="w-3.5 h-3.5" strokeWidth={1.9} />
                              </LiquidButton>
                            </motion.div>

                            {(() => {
                              const rowTeleportUrl = buildTeleportUrl({
                                shadowLink: rec.shadow_link,
                                company: rec.company,
                                intent: rec.intent,
                                reply: rec.reply,
                              });
                              if (!rowTeleportUrl) return null;
                              return (
                                <motion.div whileTap={{ scale: 0.97 }} transition={{ duration: 0.15 }} className="inline-flex">
                                  <LiquidButton asChild variant="subtle" size="icon">
                                    <a
                                      href={rowTeleportUrl}
                                      title="Teleport to Gmail"
                                      aria-label={`Teleport ${rec.person} to Gmail`}
                                    >
                                      <Mail className="w-3.5 h-3.5" strokeWidth={1.9} />
                                    </a>
                                  </LiquidButton>
                                </motion.div>
                              );
                            })()}

                            <motion.div whileTap={{ scale: 0.97 }} transition={{ duration: 0.15 }} className="inline-flex">
                              <LiquidButton
                                type="button"
                                variant={rec.replied ? 'success' : 'default'}
                                size="xs"
                                title={rec.replied ? 'Replied' : 'Mark Replied'}
                                onClick={() => void handleMarkReplied(rec.id, !rec.replied)}
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.9} />
                                {rec.replied ? 'Replied' : 'Mark Replied'}
                              </LiquidButton>
                            </motion.div>

                            <motion.div whileTap={{ scale: 0.97 }} transition={{ duration: 0.15 }} className="inline-flex">
                              <LiquidButton
                                type="button"
                                variant="subtle"
                                size="icon"
                                title="Delete record"
                                onClick={() => {
                                  if (activeRecordId === rec.id) setActiveRecordId(null);
                                  persistRecords(records.filter((r) => r.id !== rec.id));
                                }}
                                className="hover:text-[#b91c1c]"
                              >
                                <Trash2 className="w-3.5 h-3.5" strokeWidth={1.9} />
                              </LiquidButton>
                            </motion.div>
                          </div>
                        </td>
                      </motion.tr>
                    );
                  })}
                </AnimatePresence>
              </tbody>
            </table>
          </div>
        )}
      </motion.div>

      {/* Push Notification & Action Toast (portaled above Ask Glint & navbar stacking contexts) */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {toast && (
              <motion.div
                key="glint-toast"
                role="status"
                aria-live="polite"
                initial={{ opacity: 0, y: -14, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -10, scale: 0.96 }}
                transition={{ duration: 0.22, ease: SNAPPY_EASE }}
                className={`fixed top-24 left-5 right-5 sm:left-auto sm:right-6 z-[120] flex items-center gap-2.5 rounded-2xl border px-4 py-3 text-sm font-medium shadow-xl max-w-sm sm:ml-auto will-change-transform ${
                  toast.tone === 'error'
                    ? 'bg-[#fef2f2]/95 border-[#fecaca] text-[#991b1b]'
                    : toast.tone === 'info'
                      ? 'bg-[#0e1f3d]/95 border-[#8fd5f1]/30 text-[#f1f5ff]'
                      : 'bg-[#0e1f3d]/95 border-[#2fe0d0]/45 text-white'
                }`}
              >
                <BellRing
                  className={`w-4 h-4 shrink-0 ${
                    toast.tone === 'error' ? 'text-[#dc2626]' : 'text-[#2fe0d0]'
                  }`}
                  strokeWidth={2}
                />
                <span>{toast.message}</span>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </section>
  );
}
