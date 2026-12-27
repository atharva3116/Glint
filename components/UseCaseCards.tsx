'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  CircleDollarSign,
  Link2,
  MousePointer2,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import { LiquidButton } from '@/components/ui/liquid-glass-button';
import ScrollRevealHeading from '@/components/ScrollRevealHeading';
import { TextReveal } from '@/components/ui/text-reveal';

/* ---------- Card 1: Shadow Link Engine (Responsive Two-Disc Physics + Live Pairing Readout) ---------- */
const LINK_PAIRS = [
  { source: 'in/sarah-chen', target: 'sarah.chen@nvidia.com', method: 'Pattern + Domain', conf: '94%' },
  { source: '@maya.builds', target: 'maya.patel@cronda.dev', method: 'Cross-Platform Graph', conf: '91%' },
  { source: 'Stanford AI Thread', target: 'd.okafor@stanford-lab.edu', method: 'Header Extraction', conf: '99%' },
];

function ShadowLinkPhysicsToy() {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const discARef = useRef<HTMLDivElement | null>(null);
  const discBRef = useRef<HTMLDivElement | null>(null);
  const rodRef = useRef<HTMLDivElement | null>(null);
  const [pairIdx, setPairIdx] = useState(0);
  const [tension, setTension] = useState(0);

  const pair = LINK_PAIRS[pairIdx];

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;

    let w = box.clientWidth || 380;
    let h = box.clientHeight || 190;

    const getHomes = () => ({
      ax: w * 0.32,
      ay: h * 0.42,
      bx: w * 0.68,
      by: h * 0.6,
      rodLen: Math.max(96, Math.min(155, Math.hypot(w * 0.36, h * 0.18))),
      rA: Math.max(32, Math.min(44, w * 0.105)),
      rB: Math.max(27, Math.min(36, w * 0.086)),
    });

    let cfg = getHomes();
    const a = { x: cfg.ax, y: cfg.ay, vx: 0, vy: 0 };
    const b = { x: cfg.bx, y: cfg.by, vx: 0, vy: 0 };
    let pointer = { x: 0, y: 0, active: false };
    let grabbed: 'a' | 'b' | null = null;
    let raf = 0;
    let lastEmit = 0;

    const ro = new ResizeObserver(() => {
      w = box.clientWidth || 380;
      h = box.clientHeight || 190;
      cfg = getHomes();
      if (!grabbed) {
        a.x = cfg.ax;
        a.y = cfg.ay;
        b.x = cfg.bx;
        b.y = cfg.by;
      }
    });
    ro.observe(box);

    const onMove = (e: PointerEvent) => {
      const rect = box.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      pointer.active = true;
      if (grabbed === 'a') {
        a.vx = (pointer.x - a.x) * 0.4;
        a.vy = (pointer.y - a.y) * 0.4;
        a.x = Math.max(cfg.rA, Math.min(w - cfg.rA, pointer.x));
        a.y = Math.max(cfg.rA, Math.min(h - cfg.rA, pointer.y));
      } else if (grabbed === 'b') {
        b.vx = (pointer.x - b.x) * 0.4;
        b.vy = (pointer.y - b.y) * 0.4;
        b.x = Math.max(cfg.rB, Math.min(w - cfg.rB, pointer.x));
        b.y = Math.max(cfg.rB, Math.min(h - cfg.rB, pointer.y));
      }
    };
    const onLeave = () => {
      pointer.active = false;
    };
    const onUp = () => {
      grabbed = null;
    };
    const onDownA = (e: PointerEvent) => {
      e.stopPropagation();
      grabbed = 'a';
      discARef.current?.setPointerCapture(e.pointerId);
    };
    const onDownB = (e: PointerEvent) => {
      e.stopPropagation();
      grabbed = 'b';
      discBRef.current?.setPointerCapture(e.pointerId);
    };

    const dA = discARef.current;
    const dB = discBRef.current;
    dA?.addEventListener('pointerdown', onDownA);
    dB?.addEventListener('pointerdown', onDownB);
    box.addEventListener('pointermove', onMove);
    box.addEventListener('pointerleave', onLeave);
    window.addEventListener('pointerup', onUp);

    const step = (now: number) => {
      const kHome = 0.045;
      const damp = 0.87;
      const attractR = Math.max(110, w * 0.4);

      if (grabbed !== 'a') {
        a.vx += (cfg.ax - a.x) * kHome;
        a.vy += (cfg.ay - a.y) * kHome;
        if (pointer.active) {
          const dx = pointer.x - a.x;
          const dy = pointer.y - a.y;
          const dist = Math.hypot(dx, dy);
          if (dist < attractR && dist > 4) {
            const pull = (1 - dist / attractR) * 1.3;
            a.vx += (dx / dist) * pull;
            a.vy += (dy / dist) * pull;
          }
        }
        a.vx *= damp;
        a.vy *= damp;
        a.x = Math.max(cfg.rA, Math.min(w - cfg.rA, a.x + a.vx));
        a.y = Math.max(cfg.rA, Math.min(h - cfg.rA, a.y + a.vy));
      }

      if (grabbed !== 'b') {
        b.vx += (cfg.bx - b.x) * kHome;
        b.vy += (cfg.by - b.y) * kHome;
        if (pointer.active) {
          const dx = pointer.x - b.x;
          const dy = pointer.y - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist < attractR && dist > 4) {
            const pull = (1 - dist / attractR) * 1.3;
            b.vx += (dx / dist) * pull;
            b.vy += (dy / dist) * pull;
          }
        }
        b.vx *= damp;
        b.vy *= damp;
        b.x = Math.max(cfg.rB, Math.min(w - cfg.rB, b.x + b.vx));
        b.y = Math.max(cfg.rB, Math.min(h - cfg.rB, b.y + b.vy));
      }

      for (let i = 0; i < 4; i++) {
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 0.001;
        const diff = (dist - cfg.rodLen) / dist;
        if (grabbed === 'a') {
          b.x = Math.max(cfg.rB, Math.min(w - cfg.rB, b.x - dx * diff));
          b.y = Math.max(cfg.rB, Math.min(h - cfg.rB, b.y - dy * diff));
        } else if (grabbed === 'b') {
          a.x = Math.max(cfg.rA, Math.min(w - cfg.rA, a.x + dx * diff));
          a.y = Math.max(cfg.rA, Math.min(h - cfg.rA, a.y + dy * diff));
        } else {
          a.x += dx * diff * 0.44;
          a.y += dy * diff * 0.44;
          b.x -= dx * diff * 0.56;
          b.y -= dy * diff * 0.56;
        }
      }

      const disp = Math.hypot(a.x - cfg.ax, a.y - cfg.ay) + Math.hypot(b.x - cfg.bx, b.y - cfg.by);
      if (now - lastEmit > 120) {
        lastEmit = now;
        setTension(Math.min(100, Math.round(disp * 0.9)));
      }

      if (discARef.current) {
        discARef.current.style.width = `${cfg.rA * 2}px`;
        discARef.current.style.height = `${cfg.rA * 2}px`;
        discARef.current.style.transform = `translate3d(${(a.x - cfg.rA).toFixed(1)}px, ${(a.y - cfg.rA).toFixed(1)}px, 0)`;
      }
      if (discBRef.current) {
        discBRef.current.style.width = `${cfg.rB * 2}px`;
        discBRef.current.style.height = `${cfg.rB * 2}px`;
        discBRef.current.style.transform = `translate3d(${(b.x - cfg.rB).toFixed(1)}px, ${(b.y - cfg.rB).toFixed(1)}px, 0)`;
      }
      if (rodRef.current) {
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const len = Math.hypot(dx, dy);
        const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
        rodRef.current.style.width = `${len.toFixed(1)}px`;
        rodRef.current.style.transform = `translate3d(${a.x.toFixed(1)}px, ${(a.y - 4.5).toFixed(1)}px, 0) rotate(${angle.toFixed(2)}deg)`;
      }

      raf = window.requestAnimationFrame(step);
    };

    raf = window.requestAnimationFrame(step);

    return () => {
      window.cancelAnimationFrame(raf);
      ro.disconnect();
      dA?.removeEventListener('pointerdown', onDownA);
      dB?.removeEventListener('pointerdown', onDownB);
      box.removeEventListener('pointermove', onMove);
      box.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('pointerup', onUp);
    };
  }, []);

  return (
    <div className="w-full flex flex-col gap-4 mt-4">
      <div ref={boxRef} className="relative w-full h-[195px] touch-none select-none">
        <div
          ref={rodRef}
          className="absolute left-0 top-0 h-[9px] rounded-full bg-gradient-to-r from-[#8fe6f4] to-white origin-[0_50%] shadow-[0_6px_16px_rgba(0,0,0,0.3)]"
        />
        <div
          ref={discARef}
          title="Drag me"
          className="absolute left-0 top-0 rounded-full bg-white grid place-items-center text-[#0b1d3a] cursor-grab active:cursor-grabbing shadow-[0_12px_28px_rgba(0,0,0,0.35)]"
        >
          <Briefcase className="w-[38%] h-[38%]" strokeWidth={1.7} />
        </div>
        <div
          ref={discBRef}
          title="Drag me"
          className="absolute left-0 top-0 rounded-full bg-[#2fe0d0] flex items-center justify-center text-[#0b1d3a] cursor-grab active:cursor-grabbing shadow-[0_12px_28px_rgba(47,224,208,0.3)]"
        >
          <CircleDollarSign className="w-[36%] h-[36%] -mr-[10%]" strokeWidth={1.9} />
          <CircleDollarSign className="w-[36%] h-[36%]" strokeWidth={1.9} />
        </div>
        <span className="pointer-events-none absolute top-0 right-0 text-[11px] text-white/60 tabular-nums">
          {tension > 12 ? 'Resolving…' : 'Drag either node'}
        </span>
      </div>

      <div className="rounded-xl bg-white/8 backdrop-blur-md transform-gpu isolate [backface-visibility:hidden] border border-white/15 p-3.5 text-left">
        <div className="flex items-center justify-between gap-2 text-xs text-white/80 mb-1.5">
          <span className="inline-flex items-center gap-1.5 font-medium text-white">
            <Link2 className="w-3.5 h-3.5 text-[#2fe0d0]" strokeWidth={2} />
            {pair.method}
          </span>
          <span className="text-[#2fe0d0] font-semibold tabular-nums">{pair.conf} match</span>
        </div>

        <div className="flex items-center justify-between gap-2 font-mono text-[11.5px]">
          <span className="text-white/75 truncate">{pair.source}</span>
          <span className="text-white/40 shrink-0">→</span>
          <span className="text-white font-semibold truncate">{pair.target}</span>
        </div>

        <div className="mt-3 flex items-center gap-1.5">
          {LINK_PAIRS.map((p, idx) => (
            <LiquidButton
              key={p.source}
              type="button"
              variant={pairIdx === idx ? 'solidWhite' : 'light'}
              size="xs"
              onClick={() => setPairIdx(idx)}
            >
              {idx === 0 ? 'LinkedIn' : idx === 1 ? 'Discord' : 'Gmail'}
            </LiquidButton>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------- Card 2: Fully Visible Autonomous Agent Pipeline ---------- */
const PIPELINE_STEPS = [
  {
    id: 0,
    num: '01',
    header: 'Trigger',
    body: 'Screenshot ingested',
    metric: 'OCR & chrome strip',
    cursorLabel: 'parsed',
    avatar: 'glint-av-2',
    tags: ['linkedin', 'gmail', 'discord'],
    outputSnippet: '{ source: "linkedin", thread_detected: true, noise_removed: 84% }',
    Icon: Zap,
  },
  {
    id: 1,
    num: '02',
    header: 'Extract & Score',
    body: 'Entities & urgency 1–5',
    metric: 'Structured JSON output',
    cursorLabel: 'scored',
    avatar: 'glint-av-4',
    tags: ['person', 'role', 'intent', 'P5'],
    outputSnippet: '{ person: "Sarah Chen", company: "NVIDIA", priority: 5, action: "Executive" }',
    Icon: Sparkles,
  },
  {
    id: 2,
    num: '03',
    header: 'Resolve & Draft',
    body: 'Shadow link + reply',
    metric: 'Platform-native tone',
    cursorLabel: 'approved',
    avatar: 'glint-av-5',
    tags: ['email', 'handle', 'high-eq'],
    outputSnippet: '{ shadow_link: "sarah.chen@nvidia.com", reply_status: "ready_to_copy" }',
    Icon: ShieldCheck,
  },
];

function AgentPipelineScene() {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const cursorRef = useRef<HTMLDivElement | null>(null);
  const [activeStep, setActiveStep] = useState<number>(1);
  const [pulseLine, setPulseLine] = useState<number>(0);
  const [pulseTick, setPulseTick] = useState<number>(0);
  const targetRef = useRef({ x: 50, y: 20 });
  const posRef = useRef({ x: 50, y: 20 });
  const [inside, setInside] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => {
      setPulseLine((p) => (p === 0 ? 1 : 0));
      setPulseTick((t) => t + 1);
    }, 1500);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    let raf = 0;
    const tick = () => {
      posRef.current.x += (targetRef.current.x - posRef.current.x) * 0.14;
      posRef.current.y += (targetRef.current.y - posRef.current.y) * 0.14;
      if (cursorRef.current) {
        cursorRef.current.style.transform = `translate3d(${posRef.current.x.toFixed(1)}px, ${posRef.current.y.toFixed(1)}px, 0)`;
      }
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, []);

  const current = PIPELINE_STEPS[activeStep];

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const rect = wrap.getBoundingClientRect();
    setInside(true);
    targetRef.current = {
      x: Math.max(8, Math.min(rect.width - 110, e.clientX - rect.left + 12)),
      y: Math.max(8, Math.min(rect.height - 52, e.clientY - rect.top + 10)),
    };
  };

  return (
    <div
      ref={wrapRef}
      onPointerMove={onMove}
      onPointerLeave={() => setInside(false)}
      className="relative w-full mt-6 flex flex-col gap-4"
    >
      <div className="grid grid-cols-1 md:grid-cols-[1fr_2.6rem_1fr_2.6rem_1fr] items-stretch gap-y-3">
        {PIPELINE_STEPS.map((card, idx) => {
          const isActive = activeStep === idx;
          const Icon = card.Icon;
          return (
            <React.Fragment key={card.id}>
              <div
                role="button"
                tabIndex={0}
                onPointerEnter={() => {
                  setActiveStep(idx);
                  setPulseLine(Math.max(0, idx - 1));
                  setPulseTick((t) => t + 1);
                }}
                onClick={() => setActiveStep(idx)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setActiveStep(idx);
                  }
                }}
                className={`rounded-xl flex flex-col justify-between p-4 border transform-gpu isolate [backface-visibility:hidden] transition-[transform,background-color,border-color,box-shadow] duration-150 cursor-pointer backdrop-blur-md text-left ${
                  isActive
                    ? 'bg-white/18 border-[#8fe6f4]/75 -translate-y-0.5 shadow-[0_12px_28px_rgba(0,0,0,0.28)]'
                    : 'bg-white/8 border-white/18 hover:bg-white/14'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between text-xs text-white/90 pb-2.5 border-b border-white/15">
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <Icon className="w-3.5 h-3.5 text-[#8fe6f4]" strokeWidth={1.9} />
                      {card.header}
                    </span>
                    <span className="text-[11px] font-mono text-white/55">{card.num}</span>
                  </div>
                  <div className="pt-3 text-[15px] font-medium text-white leading-snug">{card.body}</div>
                  <div className="mt-1 text-xs text-white/65">{card.metric}</div>
                </div>

                <div className="mt-3.5 flex items-center flex-wrap gap-1.5">
                  {card.tags.map((tag) => (
                    <span
                      key={tag}
                      className="px-2 py-0.5 rounded bg-[#09152a] text-[#8fe6f4] text-[10.5px] font-medium"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>

              {idx < PIPELINE_STEPS.length - 1 && (
                <div className="hidden md:flex items-center justify-center relative">
                  <div className="w-full h-[2px] bg-white/30 relative overflow-hidden">
                    {pulseLine === idx && (
                      <span
                        key={pulseTick}
                        className="glint-pulse-dot absolute left-0 -top-[2.5px] w-[7px] h-[7px] rounded-full bg-[#2fe0d0] shadow-[0_0_10px_#2fe0d0]"
                      />
                    )}
                  </div>
                </div>
              )}
            </React.Fragment>
          );
        })}
      </div>

      <div className="rounded-xl bg-[#09152a]/80 backdrop-blur-md transform-gpu isolate [backface-visibility:hidden] border border-white/14 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2 shrink-0 text-xs font-medium text-white">
          <CheckCircle2 className="w-4 h-4 text-[#2fe0d0]" strokeWidth={2} />
          <span>
            Step {current.num} · {current.header}
          </span>
        </div>
        <code className="text-[11.5px] text-[#8fe6f4] font-mono truncate">{current.outputSnippet}</code>
      </div>

      <div
        ref={cursorRef}
        className={`pointer-events-none hidden md:flex absolute left-0 top-0 z-20 flex-col items-start gap-0.5 transition-opacity duration-200 ${
          inside ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <MousePointer2 className="w-4 h-4 text-white fill-[#0b1d3a]" strokeWidth={1.8} />
        <div className="inline-flex items-center gap-1.5 h-6 pl-0.5 pr-2.5 rounded-full bg-[#0b1d3a] border border-white/25 text-white text-[11px] font-medium shadow-lg">
          <span className={`glint-avatar ${current.avatar} w-5 h-5`} />
          <span>{current.cursorLabel}</span>
        </div>
      </div>
    </div>
  );
}

/* ---------- Card 3: Urgency & Reply Radar Dual-Series Chart ---------- */
type RangeKey = '7d' | '30d' | 'term';

const RADAR_DATASETS: Record<
  RangeKey,
  {
    label: string;
    labels: string[];
    signals: number[];
    replies: number[];
    maxY: number;
    defaultIdx: number;
    execRate: string;
    medianReply: string;
  }
> = {
  '7d': {
    label: 'Last 7 Days',
    labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    signals: [14, 22, 19, 34, 41, 28, 46],
    replies: [6, 11, 10, 19, 24, 15, 29],
    maxY: 60,
    defaultIdx: 4,
    execRate: '38%',
    medianReply: '1.4h',
  },
  '30d': {
    label: 'Last 30 Days',
    labels: ['W1', 'W2', 'W3', 'W4', 'W5', 'W6', 'W7', 'W8'],
    signals: [38, 62, 74, 96, 124, 168, 214, 260],
    replies: [14, 26, 33, 46, 63, 89, 118, 148],
    maxY: 300,
    defaultIdx: 4,
    execRate: '44%',
    medianReply: '1.1h',
  },
  term: {
    label: 'Full Semester',
    labels: ['Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb'],
    signals: [45, 92, 138, 184, 232, 285],
    replies: [18, 41, 68, 96, 126, 162],
    maxY: 320,
    defaultIdx: 3,
    execRate: '51%',
    medianReply: '52m',
  },
};

function ResponseRadarChart() {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [range, setRange] = useState<RangeKey>('30d');
  const ds = RADAR_DATASETS[range];
  const [activeIdx, setActiveIdx] = useState<number>(ds.defaultIdx);
  const safeIdx = Math.min(ds.signals.length - 1, Math.max(0, activeIdx));

  const W = 640;
  const H = 240;
  const PAD_L = 44;
  const PAD_R = 24;
  const PAD_T = 26;
  const PAD_B = 34;
  const plotW = W - PAD_L - PAD_R;
  const plotH = H - PAD_T - PAD_B;

  const { signalPts, replyPts, sigPath, sigArea, repPath } = useMemo(() => {
    const n = ds.signals.length;
    const xOf = (i: number) => PAD_L + (n === 1 ? plotW / 2 : (i / (n - 1)) * plotW);
    const yOf = (v: number) => PAD_T + plotH - (v / ds.maxY) * plotH;

    const sPts = ds.signals.map((v, i) => ({ x: xOf(i), y: yOf(v), v, label: ds.labels[i] }));
    const rPts = ds.replies.map((v, i) => ({ x: xOf(i), y: yOf(v), v, label: ds.labels[i] }));

    const sPath = sPts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    const sArea = `${sPath} L ${sPts[sPts.length - 1].x.toFixed(1)} ${(PAD_T + plotH).toFixed(1)} L ${sPts[0].x.toFixed(1)} ${(PAD_T + plotH).toFixed(1)} Z`;
    const rPath = rPts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');

    return { signalPts: sPts, replyPts: rPts, sigPath: sPath, sigArea: sArea, repPath: rPath };
  }, [ds, plotH, plotW]);

  const activeSig = signalPts[safeIdx];
  const activeRep = replyPts[safeIdx];
  const convPct = Math.round((activeRep.v / Math.max(1, activeSig.v)) * 100);
  const yTicks = [0, 0.33, 0.66, 1].map((frac) => Math.round(ds.maxY * frac));

  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const xSvg = ((e.clientX - rect.left) / rect.width) * W;
    const ratio = Math.max(0, Math.min(1, (xSvg - PAD_L) / plotW));
    setActiveIdx(Math.round(ratio * (ds.signals.length - 1)));
  };

  const alignRight = activeSig.x > W * 0.72;

  return (
    <div className="w-full flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-xs text-white/65">Lead &amp; Career Signal Trend · {ds.label}</div>
          <div className="mt-1 flex flex-wrap items-baseline gap-3 tabular-nums">
            <span className="text-3xl font-medium text-[#2fe0d0] leading-none">+{convPct}%</span>
            <span className="text-sm text-white/80">
              Reply Conversion ({activeRep.v} of {activeSig.v} signals)
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {(['7d', '30d', 'term'] as const).map((k) => (
            <LiquidButton
              key={k}
              type="button"
              variant={range === k ? 'solidWhite' : 'light'}
              size="xs"
              onClick={() => {
                setRange(k);
                setActiveIdx(RADAR_DATASETS[k].defaultIdx);
              }}
            >
              {k === '7d' ? '7D' : k === '30d' ? '30D' : 'Semester'}
            </LiquidButton>
          ))}
        </div>
      </div>

      <div className="relative w-full h-[230px] md:h-[260px] rounded-xl bg-[#09152a]/70 border border-white/14 p-2">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          onPointerMove={onPointerMove}
          onPointerDown={onPointerMove}
          className="w-full h-full cursor-crosshair select-none"
        >
          <defs>
            <linearGradient id="haldenRadarArea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="rgba(143,213,241,0.34)" />
              <stop offset="100%" stopColor="rgba(143,213,241,0.02)" />
            </linearGradient>
          </defs>

          {yTicks.map((tick) => {
            const y = PAD_T + plotH - (tick / ds.maxY) * plotH;
            return (
              <g key={tick}>
                <line
                  x1={PAD_L}
                  y1={y}
                  x2={W - PAD_R}
                  y2={y}
                  stroke="rgba(255,255,255,0.12)"
                  strokeWidth="1"
                  strokeDasharray={tick === 0 ? undefined : '4 4'}
                />
                <text
                  x={PAD_L - 8}
                  y={y + 4}
                  textAnchor="end"
                  fill="rgba(255,255,255,0.62)"
                  fontSize="11"
                  fontFamily="Inter Tight, sans-serif"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {signalPts.map((p, i) => (
            <text
              key={p.label}
              x={p.x}
              y={H - 10}
              textAnchor="middle"
              fill={i === safeIdx ? '#FFFFFF' : 'rgba(255,255,255,0.58)'}
              fontWeight={i === safeIdx ? '600' : '400'}
              fontSize="11.5"
              fontFamily="Inter Tight, sans-serif"
            >
              {p.label}
            </text>
          ))}

          <path d={sigArea} fill="url(#haldenRadarArea)" />
          <path d={sigPath} fill="none" stroke="#8fe6f4" strokeWidth="2.5" />
          <path d={repPath} fill="none" stroke="#2fe0d0" strokeWidth="2" strokeDasharray="5 4" />

          <line
            x1={activeSig.x}
            y1={PAD_T}
            x2={activeSig.x}
            y2={PAD_T + plotH}
            stroke="rgba(255,255,255,0.45)"
            strokeWidth="1.2"
            strokeDasharray="4 4"
          />

          <circle cx={activeRep.x} cy={activeRep.y} r="4.5" fill="#2fe0d0" stroke="#09152a" strokeWidth="1.8" />
          <circle cx={activeSig.x} cy={activeSig.y} r="10.5" fill="rgba(143,230,244,0.22)" />
          <circle cx={activeSig.x} cy={activeSig.y} r="5.2" fill="#ffffff" stroke="#0e1f3d" strokeWidth="2" />

          <g
            transform={`translate(${alignRight ? activeSig.x - 126 : activeSig.x + 12}, ${Math.max(
              PAD_T,
              Math.min(activeSig.y - 26, PAD_T + plotH - 54)
            )})`}
          >
            <rect width="114" height="48" rx="8" fill="#FFFFFF" fillOpacity="0.96" />
            <text x="10" y="18" fill="#0b1d3a" fontSize="11.5" fontWeight="600" fontFamily="Inter Tight, sans-serif">
              {activeSig.label}: {activeSig.v} signals
            </text>
            <text x="10" y="36" fill="#0f766e" fontSize="11" fontWeight="600" fontFamily="Inter Tight, sans-serif">
              {activeRep.v} replied ({convPct}%)
            </text>
          </g>
        </svg>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-white/80">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-2">
            <span className="w-4 h-[2.5px] bg-[#8fe6f4] inline-block" />
            Signals Captured
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="w-4 h-0 border-t-2 border-dashed border-[#2fe0d0] inline-block" />
            High-EQ Replies Sent
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-5 tabular-nums">
          <span>
            Executive Action (P4–5): <strong className="text-white font-semibold">{ds.execRate}</strong>
          </span>
          <span>
            Median Reply Time: <strong className="text-[#2fe0d0] font-semibold">{ds.medianReply}</strong>
          </span>
        </div>
      </div>
    </div>
  );
}

/* ---------- Main Use Cases Section ---------- */
export default function UseCaseCards() {
  return (
    <section
      id="use-cases"
      className="glint-surface-white py-20 md:py-24 px-[var(--gut)] border-t border-[#0b1d3a]/8"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-10">
        <div>
          <TextReveal
            as="span"
            className="inline-block text-xs font-medium tracking-[0.12em] uppercase text-[#5b7cf0]"
            per="line"
            preset="slide"
          >
            Use Cases
          </TextReveal>
          <ScrollRevealHeading
            lines={['Intelligence for', 'every inbox']}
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
          Explore the three interactive modules behind Glint: cross-platform link resolution, autonomous extraction, and conversion tracking.
        </TextReveal>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Card 1 */}
        <article className="glint-navy-card lg:col-span-5 rounded-2xl p-6 md:p-7 flex flex-col justify-between text-center">
          <div>
            <TextReveal as="h3" className="m-0 text-2xl font-medium tracking-[-0.02em]" per="line" preset="slide">
              Shadow Link Engine
            </TextReveal>
            <TextReveal
              as="p"
              className="m-0 mt-2 text-sm text-white/75 leading-relaxed max-w-xs mx-auto"
              delay={0.06}
              per="line"
              preset="slide"
            >
              Resolving cross-platform handles and probable routing addresses automatically.
            </TextReveal>
          </div>
          <ShadowLinkPhysicsToy />
        </article>

        {/* Card 2 */}
        <article className="glint-navy-card lg:col-span-7 rounded-2xl p-6 md:p-7 flex flex-col justify-between">
          <div>
            <TextReveal as="h3" className="m-0 text-2xl font-medium tracking-[-0.02em]" per="line" preset="slide">
              Autonomous Agent Pipeline
            </TextReveal>
            <TextReveal
              as="p"
              className="m-0 mt-2 text-sm text-white/75 leading-relaxed max-w-lg"
              delay={0.06}
              per="line"
              preset="slide"
            >
              Hover or click any stage to inspect how screenshots transform into structured JSON, 1–5 urgency scores, and high-EQ outreach.
            </TextReveal>
          </div>
          <AgentPipelineScene />
        </article>

        {/* Card 3 */}
        <article className="glint-navy-card lg:col-span-12 rounded-2xl p-6 md:p-8 flex flex-col lg:flex-row items-stretch justify-between gap-8">
          <div className="lg:w-[32%] flex flex-col justify-between gap-6">
            <div>
              <TextReveal
                as="h3"
                className="m-0 text-2xl md:text-[28px] font-medium tracking-[-0.02em]"
                per="line"
                preset="slide"
              >
                Urgency &amp; Reply Radar
              </TextReveal>
              <TextReveal
                as="p"
                className="m-0 mt-2.5 text-sm text-white/75 leading-relaxed max-w-sm"
                delay={0.06}
                per="line"
                preset="slide"
              >
                Track every career signal captured across LinkedIn, Discord, and Gmail against actual replies sent. Slide across the chart or switch timeframes to inspect conversion.
              </TextReveal>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-xl bg-white/8 border border-white/14 p-4 tabular-nums">
              <div>
                <div className="text-[11px] text-white/65">Avg Response Lift</div>
                <div className="text-2xl font-semibold text-[#2fe0d0] mt-0.5">+18%</div>
              </div>
              <div>
                <div className="text-[11px] text-white/65">Signals Triaged</div>
                <div className="text-2xl font-semibold text-white mt-0.5">260</div>
              </div>
            </div>
          </div>

          <div className="lg:w-[66%] min-w-0">
            <ResponseRadarChart />
          </div>
        </article>
      </div>
    </section>
  );
}
