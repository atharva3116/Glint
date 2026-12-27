'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  Check,
  Copy,
  Eye,
  FileJson,
  Linkedin,
  Loader2,
  Mail,
  MessageSquare,
  Radio,
  RefreshCw,
  Reply,
  Send,
  Zap,
} from 'lucide-react';
import ScrollRevealHeading from '@/components/ScrollRevealHeading';
import { TextReveal } from '@/components/ui/text-reveal';
import { LiquidButton } from '@/components/ui/liquid-glass-button';
import { useTheme } from '@/components/ThemeProvider';
import type {
  GlintPlatform,
  NetworkPulseEvent,
  NetworkPulseEventType,
  NetworkPulseResponse,
} from '@/lib/types';

function priorityStyle(priority: number, isDark = false) {
  if (priority >= 5) {
    return {
      label: 'Critical',
      bg: isDark ? 'rgba(239, 68, 68, 0.16)' : '#fef2f2',
      text: isDark ? '#fca5a5' : '#b91c1c',
      border: isDark ? 'rgba(248, 113, 113, 0.36)' : '#fecaca',
      dot: '#ef4444',
      pulseDuration: 0.9,
      pulseScale: 2.4,
    };
  }
  if (priority === 4) {
    return {
      label: 'High',
      bg: isDark ? 'rgba(249, 115, 22, 0.16)' : '#fff7ed',
      text: isDark ? '#fdba74' : '#c2410c',
      border: isDark ? 'rgba(251, 146, 60, 0.36)' : '#fed7aa',
      dot: '#f97316',
      pulseDuration: 1.4,
      pulseScale: 2.15,
    };
  }
  if (priority === 3) {
    return {
      label: 'Medium',
      bg: isDark ? 'rgba(91, 124, 240, 0.2)' : '#eef3ff',
      text: isDark ? '#a5b4fc' : '#3f7cff',
      border: isDark ? 'rgba(129, 140, 248, 0.38)' : '#c7d7fe',
      dot: '#5b7cf0',
      pulseDuration: 2.4,
      pulseScale: 1.85,
    };
  }
  return {
    label: 'Low',
    bg: isDark ? 'rgba(148, 163, 184, 0.14)' : '#f1f5f9',
    text: isDark ? '#cbd5e1' : '#475569',
    border: isDark ? 'rgba(148, 163, 184, 0.28)' : '#e2e8f0',
    dot: '#94a3b8',
    pulseDuration: 0,
    pulseScale: 1,
  };
}

function platformMeta(platform: GlintPlatform) {
  if (platform === 'discord') {
    return { label: 'Discord', Icon: MessageSquare, accent: '#5865f2' };
  }
  if (platform === 'gmail') {
    return { label: 'Gmail', Icon: Mail, accent: '#dc2626' };
  }
  return { label: 'LinkedIn', Icon: Linkedin, accent: '#0a66c2' };
}

function eventTypeMeta(eventType: NetworkPulseEventType, isDark = false) {
  if (eventType === 'replied') {
    return { label: 'Replied', verb: 'replied on', Icon: Reply, color: isDark ? '#2fe0d0' : '#0f766e' };
  }
  if (eventType === 'viewed') {
    return { label: 'Viewed', verb: 'viewed your message on', Icon: Eye, color: isDark ? '#8fd5f1' : '#3f7cff' };
  }
  return { label: 'Sent', verb: 'received your note on', Icon: Send, color: isDark ? '#cbd5e1' : '#475569' };
}

function formatRelativeTime(iso: string, nowMs: number): string {
  const ts = new Date(iso).getTime();
  if (!Number.isFinite(ts)) return '—';
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 10) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ${diffHr % 24}h ago`;
}

function formatClock(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export default function NetworkPulse() {
  const { isDark } = useTheme();
  const [events, setEvents] = useState<NetworkPulseEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [pulsingNow, setPulsingNow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [liveEnabled, setLiveEnabled] = useState(false);
  const [secondsToNext, setSecondsToNext] = useState<number>(20);
  const [viewMode, setViewMode] = useState<'feed' | 'json'>('feed');
  const [platformFilter, setPlatformFilter] = useState<'all' | GlintPlatform>('all');
  const [copiedJson, setCopiedJson] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [freshId, setFreshId] = useState<string | null>(null);

  const nextTickRef = useRef<number | null>(null);
  const tickTimerRef = useRef<number | null>(null);
  const countdownRef = useRef<number | null>(null);
  const freshClearRef = useRef<number | null>(null);

  const markFresh = useCallback((id: string) => {
    setFreshId(id);
    if (freshClearRef.current) window.clearTimeout(freshClearRef.current);
    freshClearRef.current = window.setTimeout(() => {
      setFreshId((curr) => (curr === id ? null : curr));
    }, 3200);
  }, []);

  const fetchSeedFeed = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/network-pulse?mode=seed', { cache: 'no-store' });
      const data = (await res.json()) as NetworkPulseResponse;
      if (!res.ok || !Array.isArray(data?.events)) {
        throw new Error('Could not load Network Pulse feed.');
      }
      setEvents(data.events);
      setNowMs(Date.now());
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Network Pulse request failed.');
    } finally {
      setLoading(false);
    }
  }, []);

  const triggerLiveTick = useCallback(
    async (method: 'GET' | 'POST' = 'GET'): Promise<number | null> => {
      try {
        const res =
          method === 'POST'
            ? await fetch('/api/network-pulse', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({}),
                cache: 'no-store',
              })
            : await fetch('/api/network-pulse?mode=tick', { cache: 'no-store' });

        const data = (await res.json()) as NetworkPulseResponse;
        if (!res.ok || !data?.events?.length) {
          throw new Error('Live pulse event failed.');
        }

        const incoming = data.events[0];
        setNowMs(Date.now());
        setEvents((prev) => [incoming, ...prev.filter((e) => e.id !== incoming.id)].slice(0, 20));
        markFresh(incoming.id);
        setError(null);
        return data.next_poll_ms;
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Could not fetch live pulse event.');
        return null;
      }
    },
    [markFresh]
  );

  // Initial seed load
  useEffect(() => {
    let cancelled = false;
    fetch('/api/network-pulse?mode=seed', { cache: 'no-store' })
      .then(async (res) => {
        const data = (await res.json()) as NetworkPulseResponse;
        if (!res.ok || !Array.isArray(data?.events)) {
          throw new Error('Could not load Network Pulse feed.');
        }
        if (!cancelled) {
          setEvents(data.events);
          setNowMs(Date.now());
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Network Pulse request failed.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Keep relative timestamps gently updated
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 10_000);
    return () => window.clearInterval(id);
  }, []);

  // Cleanup highlight timer on unmount
  useEffect(() => {
    return () => {
      if (freshClearRef.current) window.clearTimeout(freshClearRef.current);
    };
  }, []);

  // Live 15–30s demo scheduler
  useEffect(() => {
    const clearTimers = () => {
      if (tickTimerRef.current) {
        window.clearTimeout(tickTimerRef.current);
        tickTimerRef.current = null;
      }
      if (countdownRef.current) {
        window.clearInterval(countdownRef.current);
        countdownRef.current = null;
      }
      nextTickRef.current = null;
    };

    if (!liveEnabled) {
      clearTimers();
      return;
    }

    let cancelled = false;

    const scheduleNext = (delayMs: number) => {
      if (cancelled) return;
      const clampedMs = Math.min(30_000, Math.max(15_000, delayMs));
      nextTickRef.current = Date.now() + clampedMs;
      setSecondsToNext(Math.ceil(clampedMs / 1000));

      tickTimerRef.current = window.setTimeout(async () => {
        if (cancelled) return;
        const nextDelay = await triggerLiveTick('GET');
        if (!cancelled) {
          scheduleNext(nextDelay ?? 15_000 + Math.floor(Math.random() * 15_000));
        }
      }, clampedMs);
    };

    const initialDelay = 15_000 + Math.floor(Math.random() * 15_000);
    const boot = window.setTimeout(() => {
      scheduleNext(initialDelay);
    }, 0);

    countdownRef.current = window.setInterval(() => {
      if (nextTickRef.current) {
        const remain = Math.max(0, Math.ceil((nextTickRef.current - Date.now()) / 1000));
        setSecondsToNext(remain);
      }
    }, 500);

    return () => {
      cancelled = true;
      window.clearTimeout(boot);
      clearTimers();
    };
  }, [liveEnabled, triggerLiveTick]);

  const handleManualPulse = async () => {
    if (pulsingNow) return;
    setPulsingNow(true);
    await triggerLiveTick('POST');
    setPulsingNow(false);
  };

  const filteredEvents = useMemo(() => {
    if (platformFilter === 'all') return events;
    return events.filter((e) => e.platform === platformFilter);
  }, [events, platformFilter]);

  const summary = useMemo(() => {
    const urgentCount = events.filter((e) => e.priority >= 4).length;
    const repliedCount = events.filter((e) => e.event_type === 'replied').length;
    return { total: events.length, urgentCount, repliedCount };
  }, [events]);

  const strictJson = useMemo(() => {
    const clean = filteredEvents.map((ev) => ({
      event_type: ev.event_type,
      platform: ev.platform,
      contact_name: ev.contact_name,
      timestamp: ev.timestamp,
      priority: ev.priority,
    }));
    return JSON.stringify(clean, null, 2);
  }, [filteredEvents]);

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(strictJson);
      setCopiedJson(true);
      window.setTimeout(() => setCopiedJson(false), 1600);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <section
      id="network-pulse"
      className="glint-surface-white py-14 md:py-16 px-[var(--gut)] border-b border-[#0b1d3a]/8"
    >
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-10 border-b border-[#0b1d3a]/10">
        <div>
          <TextReveal
            as="span"
            className="inline-block text-xs font-medium tracking-[0.12em] uppercase text-[#5b7cf0]"
            per="line"
            preset="slide"
          >
            Simulation Engine
          </TextReveal>
          <ScrollRevealHeading
            lines={['Network Pulse.', 'Weighted by urgency.']}
            className="mt-2.5 text-[clamp(30px,3.6vw,50px)] font-normal leading-[1.06] tracking-[-0.035em] text-[#0b1d3a] m-0"
          />
        </div>
        <TextReveal
          as="p"
          className="m-0 text-[16px] leading-relaxed text-[#1d2f4f]/75 max-w-md"
          delay={0.06}
          per="line"
          preset="slide"
        >
          A 72-hour demo activity engine spanning LinkedIn, Gmail, and Discord. High-priority signals cluster closer to now and pulse faster during live presentations.
        </TextReveal>
      </div>

      {/* Executive Console Frame */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 'some' }}
        transition={{ type: 'spring', stiffness: 420, damping: 32, mass: 0.8 }}
        className="mt-10 transform-gpu will-change-transform isolate [backface-visibility:hidden] rounded-2xl border border-slate-200/90 shadow-[0_1px_3px_rgba(15,23,42,0.05),0_8px_24px_rgba(15,23,42,0.04)] overflow-hidden bg-[#f6f8fc]"
      >
        {/* Navy Control Strip */}
        <div className="px-5 py-3.5 bg-[#0e1f3d] text-white flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="relative flex h-3 w-3 shrink-0 items-center justify-center">
              {liveEnabled && (
                <motion.span
                  aria-hidden="true"
                  className="absolute inset-0 rounded-full bg-[#2fe0d0]"
                  animate={{ scale: [1, 2.3], opacity: [0.7, 0] }}
                  transition={{ duration: 1.3, repeat: Infinity, ease: 'easeOut' }}
                />
              )}
              <span
                className="relative h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: liveEnabled ? '#2fe0d0' : '#64748b' }}
              />
            </span>
            <div className="min-w-0">
              <div className="text-[13px] font-medium tracking-[-0.01em] flex items-center gap-2">
                <span>Glint Social Radar · Network Pulse</span>
              </div>
              <div className="text-[11px] text-[#cbd5e1]/80 tabular-nums">
                {liveEnabled
                  ? `Live mode active · Next simulated event in ${secondsToNext}s (15–30s cycle)`
                  : `72h window · ${summary.total} events · ${summary.urgentCount} high-priority · ${summary.repliedCount} replied`}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Live Toggle Button */}
            <motion.button
              type="button"
              role="switch"
              aria-checked={liveEnabled}
              whileTap={{ scale: 0.97 }}
              transition={{ duration: 0.14 }}
              onClick={() => setLiveEnabled((prev) => !prev)}
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                liveEnabled
                  ? 'bg-[#2fe0d0] border-[#2fe0d0] text-[#0e1f3d]'
                  : 'bg-white/10 border-white/20 text-white hover:bg-white/18'
              }`}
            >
              <Radio className="w-3.5 h-3.5" strokeWidth={2.2} />
              {liveEnabled ? 'Live On' : 'Live Off'}
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              transition={{ duration: 0.14 }}
              onClick={() => void handleManualPulse()}
              disabled={pulsingNow}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/18 bg-white/10 hover:bg-white/18 disabled:opacity-60 text-xs font-medium text-white transition-colors cursor-pointer"
            >
              {pulsingNow ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#8fe6f4]" />
              ) : (
                <Zap className="w-3.5 h-3.5 text-[#8fe6f4]" strokeWidth={2} />
              )}
              Pulse Now
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              transition={{ duration: 0.14 }}
              onClick={() => void fetchSeedFeed()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/18 bg-white/5 hover:bg-white/14 disabled:opacity-60 text-xs font-medium text-[#e2e8f0] transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} strokeWidth={1.9} />
              Reset 72h
            </motion.button>
          </div>
        </div>

        {/* 72-Hour Weighted Timeline Strip */}
        <div className="px-5 py-4 bg-white border-b border-[#0b1d3a]/8">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#1d2f4f]/60 flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-[#5b7cf0]" strokeWidth={2} />
              72-Hour Pulse Cadence
            </span>
            <div className="flex items-center gap-3 text-[11px] font-medium text-[#1d2f4f]/70">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#ef4444]" /> P5 Fast
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#f97316]" /> P4 Elevated
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#5b7cf0]" /> P3 Active
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#94a3b8]" /> P1–2 Steady
              </span>
            </div>
          </div>

          <div className="relative h-9 flex items-center">
            <div className="w-full h-px bg-[#0b1d3a]/12" />
            {events.map((ev) => {
              const style = priorityStyle(ev.priority, isDark);
              const ageHours = Math.max(
                0,
                Math.min(72, (nowMs - new Date(ev.timestamp).getTime()) / (1000 * 60 * 60))
              );
              // Map 72h ago -> 2%, now -> 98%
              const leftPct = 2 + ((72 - ageHours) / 72) * 96;
              return (
                <div
                  key={ev.id}
                  className="absolute -translate-x-1/2 flex items-center justify-center"
                  style={{ left: `${leftPct}%` }}
                  title={`${ev.contact_name} · ${ev.event_type} · P${ev.priority} (${formatRelativeTime(ev.timestamp, nowMs)})`}
                >
                  {style.pulseDuration > 0 && (
                    <motion.span
                      aria-hidden="true"
                      className="absolute rounded-full"
                      style={{
                        width: ev.priority >= 5 ? 12 : ev.priority === 4 ? 10 : 8,
                        height: ev.priority >= 5 ? 12 : ev.priority === 4 ? 10 : 8,
                        backgroundColor: style.dot,
                      }}
                      animate={{ scale: [1, style.pulseScale], opacity: [0.55, 0] }}
                      transition={{
                        duration: style.pulseDuration,
                        repeat: Infinity,
                        ease: 'easeOut',
                      }}
                    />
                  )}
                  <span
                    className={`relative rounded-full ring-2 ${isDark ? 'ring-[#0b1630]' : 'ring-white'}`}
                    style={{
                      width: ev.priority >= 5 ? 11 : ev.priority === 4 ? 9 : 8,
                      height: ev.priority >= 5 ? 11 : ev.priority === 4 ? 9 : 8,
                      backgroundColor: style.dot,
                    }}
                  />
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between text-[10.5px] font-medium text-[#1d2f4f]/68 tabular-nums mt-0.5">
            <span>-72h</span>
            <span>-48h</span>
            <span>-24h</span>
            <span className="font-medium text-[#0b1d3a]">Now</span>
          </div>
        </div>

        {/* Filter & View Bar */}
        <div className="px-5 py-3 border-b border-[#0b1d3a]/8 flex flex-wrap items-center justify-between gap-3 bg-[#f6f8fc]">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['all', 'linkedin', 'gmail', 'discord'] as const).map((plat) => (
              <LiquidButton
                key={plat}
                type="button"
                variant={platformFilter === plat ? 'dark' : 'subtle'}
                size="xs"
                onClick={() => setPlatformFilter(plat)}
                className="capitalize"
              >
                {plat === 'all' ? 'All Platforms' : plat}
              </LiquidButton>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <LiquidButton
              type="button"
              variant={viewMode === 'feed' ? 'dark' : 'subtle'}
              size="xs"
              onClick={() => setViewMode('feed')}
            >
              Feed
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
        </div>

        {error && (
          <div className="mx-5 mt-4 p-3 rounded-xl bg-[#fef2f2] border border-[#fecaca] text-xs text-[#991b1b]">
            {error}
          </div>
        )}

        {/* Body */}
        <div className="p-5">
          {loading && events.length === 0 ? (
            <div className="py-12 flex flex-col items-center justify-center text-sm text-[#1d2f4f]/60 gap-2.5">
              <Loader2 className="w-6 h-6 animate-spin text-[#5b7cf0]" />
              <span>Seeding 72-hour Network Pulse…</span>
            </div>
          ) : viewMode === 'json' ? (
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs text-[#1d2f4f]/60">
                  Normalized Activity Schema ({filteredEvents.length} events)
                </span>
                <LiquidButton
                  type="button"
                  variant={copiedJson ? 'success' : 'default'}
                  size="xs"
                  onClick={() => void handleCopyJson()}
                >
                  {copiedJson ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedJson ? 'Copied JSON' : 'Copy JSON'}
                </LiquidButton>
              </div>
              <pre className="m-0 max-h-[420px] overflow-auto p-4 rounded-xl bg-[#0e1f3d] text-[#e2e8f0] text-xs leading-relaxed font-mono">
                {strictJson}
              </pre>
            </div>
          ) : filteredEvents.length === 0 ? (
            <div className="py-10 text-center text-sm text-[#1d2f4f]/60">
              No events match this platform filter yet.
            </div>
          ) : (
            <ul className="m-0 p-0 list-none flex flex-col gap-2.5">
              <AnimatePresence initial={false}>
                {filteredEvents.map((ev) => {
                  const pStyle = priorityStyle(ev.priority, isDark);
                  const plat = platformMeta(ev.platform);
                  const evMeta = eventTypeMeta(ev.event_type, isDark);
                  const PlatformIcon = plat.Icon;
                  const EventIcon = evMeta.Icon;
                  const isFresh = freshId === ev.id;

                  return (
                    <motion.li
                      key={ev.id}
                      layout
                      initial={{ opacity: 0, y: -12, scale: 0.99 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -6, scale: 0.98 }}
                      whileHover={{ y: -2 }}
                      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                      className={`transform-gpu will-change-transform rounded-xl border px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                        isFresh
                          ? 'bg-[#eef3ff] border-[#5b7cf0]/55'
                          : 'bg-white border-[#0b1d3a]/10 hover:border-[#0b1d3a]/20'
                      }`}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        {/* Priority-weighted pulse dot */}
                        <div className="relative w-5 h-5 flex items-center justify-center shrink-0">
                          {pStyle.pulseDuration > 0 && (
                            <motion.span
                              aria-hidden="true"
                              className="absolute w-3 h-3 rounded-full"
                              style={{ backgroundColor: pStyle.dot }}
                              animate={{ scale: [1, pStyle.pulseScale], opacity: [0.55, 0] }}
                              transition={{
                                duration: pStyle.pulseDuration,
                                repeat: Infinity,
                                ease: 'easeOut',
                              }}
                            />
                          )}
                          <span
                            className="relative w-2.5 h-2.5 rounded-full"
                            style={{ backgroundColor: pStyle.dot }}
                          />
                        </div>

                        {/* Platform icon tile */}
                        <span className="w-9 h-9 rounded-lg bg-[#f6f8fc] border border-[#0b1d3a]/8 grid place-items-center shrink-0">
                          <PlatformIcon className="w-4 h-4" strokeWidth={1.9} />
                        </span>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[14px] text-[#0b1d3a]">
                            <span className="font-medium truncate">{ev.contact_name}</span>
                            <span className="text-[12.5px] text-[#1d2f4f]/65">{evMeta.verb}</span>
                            <span className="text-[12.5px] font-medium text-[#0b1d3a]">
                              {plat.label}
                            </span>
                            {isFresh && (
                              <span className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#3f7cff]">
                                New
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11.5px] font-medium text-[#1d2f4f]/70 tabular-nums">
                            <span className="inline-flex items-center gap-1 font-medium" style={{ color: evMeta.color }}>
                              <EventIcon className="w-3 h-3" strokeWidth={2} />
                              {evMeta.label}
                            </span>
                            <span>·</span>
                            <span>{formatRelativeTime(ev.timestamp, nowMs)}</span>
                            <span className="hidden sm:inline">·</span>
                            <span className="hidden sm:inline">{formatClock(ev.timestamp)}</span>
                            <span className="hidden md:inline">·</span>
                            <span className="hidden md:inline">{ev.pulse_label}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-3 pl-8 sm:pl-0 shrink-0">
                        <span
                          className="px-2.5 py-1 rounded-lg border text-[11.5px] font-semibold tabular-nums whitespace-nowrap"
                          style={{
                            backgroundColor: pStyle.bg,
                            borderColor: pStyle.border,
                            color: pStyle.text,
                          }}
                        >
                          P{ev.priority} · {pStyle.label}
                        </span>
                      </div>
                    </motion.li>
                  );
                })}
              </AnimatePresence>
            </ul>
          )}
        </div>
      </motion.div>
    </section>
  );
}
