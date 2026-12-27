'use client';

import React, { useEffect, useRef } from 'react';
import {
  ArrowUpRight,
  Gauge,
  Link2,
  Linkedin,
  Mail,
  MessageSquare,
  ScanSearch,
  Sparkles,
} from 'lucide-react';
import { TextReveal } from './ui/text-reveal';
import { GlowCard, type GlowColor } from './ui/spotlight-card';
import type { GlintUserProfile } from './ui/modern-stunning-sign-in';
import {
  Component as FloatingNavbar,
  type NavItem,
} from './ui/floating-glassmorphic-navbar-with-morphing-pill-indicator';
import { ThemeToggle, useTheme } from './ThemeProvider';

const NAV_ITEMS: NavItem[] = [
  { label: 'Overview', href: '#split' },
  { label: 'Agent', href: '#scanner' },
  { label: 'Radar', href: '#radar' },
  { label: 'Showcase', href: '#showcase' },
  { label: 'Solutions', href: '#use-cases' },
];

const OVERVIEW_CARDS: Array<{
  title: string;
  eyebrow: string;
  description: string;
  glowColor: GlowColor;
  Icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}> = [
  {
    title: 'Ingest screenshots',
    eyebrow: '01 · Scan',
    description: 'Reads LinkedIn DMs, Gmail threads, and Discord pings straight from your camera roll.',
    glowColor: 'blue',
    Icon: ScanSearch,
  },
  {
    title: 'Score urgency 1–5',
    eyebrow: '02 · Rank',
    description: 'Extracts sender, role, company, intent, and deadlines so critical invites rise first.',
    glowColor: 'cyan',
    Icon: Gauge,
  },
  {
    title: 'Resolve shadow links',
    eyebrow: '03 · Connect',
    description: 'Uncovers probable work emails and cross-platform handles buried behind screenshots.',
    glowColor: 'blue',
    Icon: Link2,
  },
  {
    title: 'Draft high-EQ replies',
    eyebrow: '04 · Reply',
    description: 'Writes concise, platform-native responses ready to copy straight into your inbox.',
    glowColor: 'purple',
    Icon: Sparkles,
  },
];

// Bowl glow scroll lookup table
const KEYS: Array<[number, number, number, number]> = [
  // [q, tip, half, soft]
  [0, 0.3, 0.34, 0.22],
  [0.03, 0.45, 0.38, 0.26],
  [0.08, 0.65, 0.38, 0.22],
  [0.18, 0.8, 0.38, 0.22],
  [0.4, 0.95, 0.38, 0.19],
  [0.66, 1.05, 0.46, 0.16],
  [0.87, 1.05, 0.66, 0.13],
  [1.15, 1.1, 0.9, 0.1],
  [1.43, 1.3, 1.6, 0.1],
  [1.8, 2.4, 3.0, 0.1],
];

const LIGHT_PALETTE = {
  core: [143, 213, 241], // #8fd5f1
  rim: [210, 218, 255], // #d2daff
  bg: [255, 255, 255], // #ffffff
  heroGhost: [47, 224, 208], // #2fe0d0 cyan pop
  heroAccent: [91, 124, 240], // #5b7cf0 periwinkle
  heroFinal: [11, 29, 58], // #0b1d3a navy
  hl: [91, 124, 240], // #5b7cf0
  glow: 'rgba(47, 224, 208, 0.48)',
};

const DARK_PALETTE = {
  core: [22, 46, 94], // deep periwinkle glow
  rim: [12, 26, 56], // midnight navy halo
  bg: [7, 13, 28], // #070d1c deep midnight navy
  heroGhost: [47, 224, 208], // #2fe0d0 cyan pop
  heroAccent: [91, 124, 240], // #5b7cf0 periwinkle
  heroFinal: [241, 245, 255], // #f1f5ff crisp ice white
  hl: [143, 213, 241], // #8fd5f1 soft cyan
  glow: 'rgba(47, 224, 208, 0.52)',
};

const DARK_GHOST = [92, 111, 146]; // #5c6f92
const DARK_ACCENT = [143, 230, 244]; // #8fe6f4
const DARK_FINAL = [255, 255, 255];

function clamp(v: number, min = 0, max = 1) {
  return v < min ? min : v > max ? max : v;
}

function smoothstep(t: number) {
  const c = clamp(t);
  return c * c * (3 - 2 * c);
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

function sampleKeys(q: number) {
  if (q <= KEYS[0][0]) return { tip: KEYS[0][1], half: KEYS[0][2], soft: KEYS[0][3] };
  for (let i = 0; i < KEYS.length - 1; i++) {
    const a = KEYS[i];
    const b = KEYS[i + 1];
    if (q <= b[0]) {
      const t = (q - a[0]) / (b[0] - a[0]);
      return {
        tip: lerp(a[1], b[1], t),
        half: lerp(a[2], b[2], t),
        soft: lerp(a[3], b[3], t),
      };
    }
  }
  const last = KEYS[KEYS.length - 1];
  return { tip: last[1], half: last[2], soft: last[3] };
}

interface CharEntry {
  el: HTMLSpanElement;
  isHl: boolean;
}

interface TextSegment {
  text: string;
  hl?: boolean;
  brAfter?: boolean;
}

function RevealLine({
  segments,
  registerChar,
}: {
  segments: TextSegment[];
  registerChar: (el: HTMLSpanElement | null, index: number, isHl: boolean) => void;
}) {
  let cursor = 0;

  return (
    <>
      {segments.map((seg, segIdx) => {
        const tokens = seg.text.split(/(\s+)/);
        return (
          <React.Fragment key={segIdx}>
            {tokens.map((tok, tokIdx) => {
              if (!tok) return null;
              if (/^\s+$/.test(tok)) {
                return <React.Fragment key={tokIdx}>{' '}</React.Fragment>;
              }
              return (
                <span key={tokIdx} className="halden-word">
                  {Array.from(tok).map((ch, chIdx) => {
                    const idx = cursor++;
                    const isHl = Boolean(seg.hl);
                    return (
                      <span
                        key={chIdx}
                        className="halden-ch"
                        ref={(el) => registerChar(el, idx, isHl)}
                      >
                        {ch}
                      </span>
                    );
                  })}
                </span>
              );
            })}
            {seg.brAfter && <br />}
          </React.Fragment>
        );
      })}
    </>
  );
}

const HERO_SEGMENTS: TextSegment[] = [
  { text: 'Meet ' },
  { text: 'Glint', hl: true },
  { text: ', your AI radar', brAfter: true },
  { text: 'for career signals' },
];

const STMT_SEGMENTS: TextSegment[] = [
  { text: 'Glint is an AI teammate', brAfter: true },
  { text: 'that reads LinkedIn, Discord, and Gmail,', brAfter: true },
  { text: 'scores urgency, uncovers shadow links, and drafts', brAfter: true },
  { text: 'high-EQ replies so no opportunity slips away' },
];

const H2_SEGMENTS: TextSegment[] = [
  { text: 'AI teammate that operates', brAfter: true },
  { text: 'like you network' },
];

function paintChars(
  chars: CharEntry[],
  p: number,
  spread: number,
  finalRgb: number[],
  accentRgb: number[],
  ghostRgb: number[],
  liftPx: number,
  minOpacity: number,
  maxBlur: number,
  glowColor = 'rgba(47, 224, 208, 0.48)',
  hlRgb = LIGHT_PALETTE.hl
) {
  const n = chars.length || 1;
  for (let i = 0; i < n; i++) {
    const entry = chars[i];
    if (!entry) continue;
    const { el, isHl } = entry;
    const raw = (p * (1 + spread) - i / n) / spread;
    const t = clamp(raw);
    const targetRgb = isHl ? hlRgb : finalRgb;

    let alpha = minOpacity;
    let r = ghostRgb[0];
    let g = ghostRgb[1];
    let b = ghostRgb[2];
    let blur = maxBlur;
    let y = liftPx;
    let glow = 0;

    if (t <= 0) {
      alpha = minOpacity;
      blur = maxBlur;
      y = liftPx;
      glow = 0;
    } else if (t < 0.35) {
      const u = smoothstep(t / 0.35);
      alpha = lerp(minOpacity, 1, u);
      r = ghostRgb[0];
      g = ghostRgb[1];
      b = ghostRgb[2];
      blur = lerp(maxBlur, maxBlur * 0.25, u);
      y = lerp(liftPx, liftPx * 0.32, u);
      glow = u;
    } else if (t < 0.72) {
      const u = smoothstep((t - 0.35) / 0.37);
      alpha = 1;
      r = lerp(ghostRgb[0], accentRgb[0], u);
      g = lerp(ghostRgb[1], accentRgb[1], u);
      b = lerp(ghostRgb[2], accentRgb[2], u);
      blur = lerp(maxBlur * 0.25, 0, u);
      y = lerp(liftPx * 0.32, 0, u);
      glow = 1 - u * 0.3;
    } else {
      const u = smoothstep((t - 0.72) / 0.28);
      alpha = 1;
      r = lerp(accentRgb[0], targetRgb[0], u);
      g = lerp(accentRgb[1], targetRgb[1], u);
      b = lerp(accentRgb[2], targetRgb[2], u);
      blur = 0;
      y = 0;
      glow = (1 - u) * 0.7;
    }

    el.style.color = `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
    el.style.opacity = alpha.toFixed(3);
    el.style.filter = blur > 0.08 ? `blur(${blur.toFixed(2)}px)` : 'none';
    el.style.transform = y > 0.1 ? `translate3d(0, ${y.toFixed(2)}px, 0)` : 'translate3d(0, 0, 0)';
    el.style.textShadow = glow > 0.08 ? `0 0 ${(20 * glow).toFixed(1)}px ${glowColor}` : 'none';
  }
}

// Point-to-segment distance squared
function distToSegSq(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  let t = lenSq === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / lenSq;
  t = clamp(t);
  const cx = ax + t * dx;
  const cy = ay + t * dy;
  const ex = px - cx;
  const ey = py - cy;
  return ex * ex + ey * ey;
}

function ChevronSvg() {
  return (
    <svg viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <path d="M4.5 2.5 8 6l-3.5 3.5" stroke="#0b1d3a" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export interface HaldenScrollExperienceProps {
  onScanClick: () => void;
  onOpenAuth: () => void;
  onOpenProfile?: () => void;
  userProfile: GlintUserProfile | null;
}

export default function HaldenScrollExperience({
  onScanClick,
  onOpenAuth,
  onOpenProfile,
  userProfile,
}: HaldenScrollExperienceProps) {
  const { isDark } = useTheme();
  const paletteRef = useRef(isDark ? DARK_PALETTE : LIGHT_PALETTE);
  useEffect(() => {
    paletteRef.current = isDark ? DARK_PALETTE : LIGHT_PALETTE;
  }, [isDark]);

  const bgRef = useRef<HTMLCanvasElement | null>(null);
  const stmtSectionRef = useRef<HTMLElement | null>(null);
  const stmtRef = useRef<HTMLParagraphElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const progressTrackRef = useRef<HTMLDivElement | null>(null);
  const splitRef = useRef<HTMLElement | null>(null);
  const rowRef = useRef<HTMLDivElement | null>(null);
  const shipRef = useRef<HTMLDivElement | null>(null);

  const h1CharsRef = useRef<CharEntry[]>([]);
  const stmtCharsRef = useRef<CharEntry[]>([]);
  const h2CharsRef = useRef<CharEntry[]>([]);

  const registerH1 = (el: HTMLSpanElement | null, idx: number, isHl: boolean) => {
    if (el) h1CharsRef.current[idx] = { el, isHl };
  };
  const registerStmt = (el: HTMLSpanElement | null, idx: number, isHl: boolean) => {
    if (el) stmtCharsRef.current[idx] = { el, isHl };
  };
  const registerH2 = (el: HTMLSpanElement | null, idx: number, isHl: boolean) => {
    if (el) h2CharsRef.current[idx] = { el, isHl };
  };

  const scrollToId = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  useEffect(() => {
    const canvas = bgRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const CW = 96;
    const CH = 60;
    const imgData = ctx.createImageData(CW, CH);
    const pixels = imgData.data;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const palInit = paletteRef.current;
    if (reduced) {
      paintChars(h1CharsRef.current, 1, 0.3, palInit.heroFinal, palInit.heroAccent, palInit.heroGhost, 0, 1, 0, palInit.glow, palInit.hl);
      paintChars(stmtCharsRef.current, 1, 0.22, palInit.heroFinal, palInit.heroAccent, palInit.heroGhost, 0, 1, 0, palInit.glow, palInit.hl);
      paintChars(h2CharsRef.current, 1, 0.32, DARK_FINAL, DARK_ACCENT, DARK_GHOST, 0, 1, 0, 'rgba(143, 230, 244, 0.58)', DARK_ACCENT);
      rowRef.current?.classList.add('on');
    } else {
      paintChars(h1CharsRef.current, 0, 0.35, palInit.heroFinal, palInit.heroAccent, palInit.heroGhost, 14, 0, 9, palInit.glow, palInit.hl);
      paintChars(stmtCharsRef.current, 0, 0.22, palInit.heroFinal, palInit.heroAccent, palInit.heroGhost, 18, 0.09, 7, palInit.glow, palInit.hl);
      paintChars(h2CharsRef.current, 0, 0.32, DARK_FINAL, DARK_ACCENT, DARK_GHOST, 14, 0.14, 6, 'rgba(143, 230, 244, 0.58)', DARK_ACCENT);
    }

    document.body.classList.add('ready');

    const cur = { tip: -0.3, half: 0.3, soft: 0.1 };
    let tgt = sampleKeys(0);
    const startTime = performance.now();
    let rafId = 0;

    const updateScrollState = () => {
      const vh = window.innerHeight || 800;
      const q = window.scrollY / vh;
      tgt = sampleKeys(q);

      // Statement rise & unmistakable per-letter scroll wave
      let pStmt = reduced ? 1 : 0;
      if (stmtSectionRef.current) {
        const rect = stmtSectionRef.current.getBoundingClientRect();
        const scrollable = Math.max(1, rect.height - vh);
        pStmt = reduced ? 1 : clamp((vh * 0.78 - rect.top) / (scrollable + vh * 0.25));

        const s = clamp((vh * 0.9 - rect.top) / (vh * 0.65));
        const yShift = 56 * (1 - s) * (1 - s);
        if (stmtRef.current) {
          stmtRef.current.style.transform = `translate3d(0, ${yShift.toFixed(1)}px, 0)`;
        }
      }

      const pal = paletteRef.current;
      paintChars(
        stmtCharsRef.current,
        pStmt,
        0.28,
        pal.heroFinal,
        pal.heroAccent,
        pal.heroGhost,
        20,
        0.14,
        7,
        pal.glow,
        pal.hl
      );

      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${pStmt.toFixed(4)})`;
      }
      if (progressTrackRef.current) {
        const trackOpacity = reduced ? 0 : pStmt > 0.02 && pStmt < 0.99 ? 1 : pStmt >= 0.99 ? 0.35 : 0;
        progressTrackRef.current.style.opacity = String(trackOpacity);
      }

      // Dark split headline, row fade, and ship zoom
      if (splitRef.current) {
        const splitTop = splitRef.current.getBoundingClientRect().top;
        const p2 = reduced ? 1 : clamp((0.92 - splitTop / vh) / 0.6);
        paintChars(
          h2CharsRef.current,
          p2,
          0.34,
          DARK_FINAL,
          DARK_ACCENT,
          DARK_GHOST,
          16,
          0.18,
          6,
          'rgba(143, 230, 244, 0.58)',
          DARK_ACCENT
        );

        if (rowRef.current) {
          if (p2 > 0.82 || reduced) rowRef.current.classList.add('on');
          else rowRef.current.classList.remove('on');
        }

        if (shipRef.current) {
          const shipScale = 1.09 - 0.09 * clamp(1 - splitTop / vh);
          shipRef.current.style.transform = `scale(${shipScale.toFixed(4)})`;
        }
      }
    };

    const drawBowl = (now: number) => {
      const aspect = (window.innerWidth || 1440) / (window.innerHeight || 900);
      const tip = cur.tip + (reduced ? 0 : Math.sin(now * 0.00033 + 1.3) * 0.02);
      const half = cur.half + (reduced ? 0 : Math.sin(now * 0.0005) * 0.015);
      const soft = Math.max(0.06, cur.soft);
      const RND = 0.25;

      const pal = paletteRef.current;
      // Short-circuit solid glow when completely flooded
      if (tip > 1.7 && half > 2.2) {
        for (let i = 0; i < pixels.length; i += 4) {
          pixels[i] = pal.core[0];
          pixels[i + 1] = pal.core[1];
          pixels[i + 2] = pal.core[2];
          pixels[i + 3] = 255;
        }
        ctx.putImageData(imgData, 0, 0);
        return;
      }

      // Build 48-point bowl edge curve
      const N = 48;
      const ex = new Float32Array(N);
      const ey = new Float32Array(N);
      const effTip = Math.max(0.05, tip);
      for (let i = 0; i < N; i++) {
        const yy = -0.3 + ((effTip + 0.3) * i) / (N - 1);
        const ratio = Math.max(0, 1 - yy / effTip);
        ex[i] = half * aspect * Math.pow(ratio, 0.72);
        ey[i] = yy;
      }

      for (let y = 0; y < CH; y++) {
        const py = (y + 0.5) / CH;
        for (let x = 0; x < CW; x++) {
          const px = Math.abs((x + 0.5) / CW - 0.5) * aspect;

          let minDistSq = 1e9;
          for (let i = 0; i < N - 1; i++) {
            const dsq = distToSegSq(px, py, ex[i], ey[i], ex[i + 1], ey[i + 1]);
            if (dsq < minDistSq) minDistSq = dsq;
          }
          let sd = Math.sqrt(minDistSq);

          const inside =
            tip > 0 &&
            py < effTip &&
            px < half * aspect * Math.pow(Math.max(0, 1 - py / effTip), 0.72);
          if (inside) sd = -sd;

          sd -= RND;
          const g = 1 - smoothstep((sd + soft) / (2 * soft));

          let r: number, gr: number, b: number;
          if (g < 0.38) {
            const u = smoothstep(g / 0.38);
            r = lerp(pal.bg[0], pal.rim[0], u);
            gr = lerp(pal.bg[1], pal.rim[1], u);
            b = lerp(pal.bg[2], pal.rim[2], u);
          } else {
            const u = smoothstep((g - 0.38) / 0.62);
            r = lerp(pal.rim[0], pal.core[0], u);
            gr = lerp(pal.rim[1], pal.core[1], u);
            b = lerp(pal.rim[2], pal.core[2], u);
          }

          const idx = (y * CW + x) * 4;
          pixels[idx] = Math.round(r);
          pixels[idx + 1] = Math.round(gr);
          pixels[idx + 2] = Math.round(b);
          pixels[idx + 3] = 255;
        }
      }

      ctx.putImageData(imgData, 0, 0);
    };

    let heroSettledFor: typeof LIGHT_PALETTE | null = null;

    const tick = (now: number) => {
      const elapsed = (now - startTime) / 1000;
      const pal = paletteRef.current;

      // Keep signature hero blur reveal synced with live theme, skip per-frame DOM thrash once settled.
      const heroProgress = reduced || elapsed > 1.55 ? 1 : clamp(elapsed / 1.2);
      if (heroProgress < 1 || heroSettledFor !== pal) {
        paintChars(
          h1CharsRef.current,
          heroProgress,
          0.35,
          pal.heroFinal,
          pal.heroAccent,
          pal.heroGhost,
          heroProgress === 1 ? 0 : 14,
          heroProgress === 1 ? 1 : 0,
          heroProgress === 1 ? 0 : 9,
          pal.glow,
          pal.hl
        );
        heroSettledFor = heroProgress === 1 ? pal : null;
      }

      // Bowl glow intro drop-in: 0.25s delay, 1.05s smoothstep to q=0
      if (!reduced && elapsed < 1.3 && window.scrollY < 10) {
        const u = smoothstep((elapsed - 0.25) / 1.05);
        cur.tip = lerp(-0.3, KEYS[0][1], u);
        cur.half = lerp(0.3, KEYS[0][2], u);
        cur.soft = lerp(0.1, KEYS[0][3], u);
      } else {
        cur.tip += (tgt.tip - cur.tip) * 0.12;
        cur.half += (tgt.half - cur.half) * 0.12;
        cur.soft += (tgt.soft - cur.soft) * 0.12;
      }

      // Only execute scroll layout reads when scroll/resize/theme changed
      if (scrollDirty || lastScrollPal !== pal) {
        scrollDirty = false;
        lastScrollPal = pal;
        updateScrollState();
      }
      drawBowl(now);
      rafId = window.requestAnimationFrame(tick);
    };

    let scrollDirty = true;
    let lastScrollPal: typeof LIGHT_PALETTE | null = null;
    const markScrollDirty = () => {
      scrollDirty = true;
    };

    updateScrollState();
    lastScrollPal = paletteRef.current;
    scrollDirty = false;
    rafId = window.requestAnimationFrame(tick);

    window.addEventListener('scroll', markScrollDirty, { passive: true });
    window.addEventListener('resize', markScrollDirty, { passive: true });

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', markScrollDirty);
      window.removeEventListener('resize', markScrollDirty);
      document.body.classList.remove('ready');
    };
  }, []);

  const userInitial = userProfile?.name?.trim()?.[0] || userProfile?.email?.trim()?.[0] || 'G';

  return (
    <>
      {/* Fixed bilinear-smoothed atmospheric bowl glow on an isolated GPU layer */}
      <div
        className="atmo pointer-events-none overflow-hidden transform-gpu will-change-transform [backface-visibility:hidden]"
        aria-hidden="true"
      >
        <canvas ref={bgRef} width={96} height={60} className="transform-gpu [backface-visibility:hidden]" />
      </div>

      {/* Floating Glassmorphic Pill Navbar with Morphing Indicator */}
      <FloatingNavbar
        brandName="Glint"
        brandHref="#top"
        brandIcon={
          <svg width="20" height="20" viewBox="0 0 22 22" fill="none" aria-hidden="true">
            <path
              d="M4 9.5c2.3-1.6 4.7-1.6 7 0s4.7 1.6 7 0"
              stroke="#fff"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              d="M4 13.5c2.3-1.6 4.7-1.6 7 0s4.7 1.6 7 0"
              stroke="#fff"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        }
        navItems={NAV_ITEMS}
        defaultActiveHref="#split"
        trackSections
        onNavigate={(href) => {
          if (href === '#top' || href === '#') {
            window.scrollTo({ top: 0, behavior: 'smooth' });
          } else if (href.startsWith('#')) {
            scrollToId(href.slice(1));
          }
        }}
        extraActions={<ThemeToggle />}
        ctaLabel={userProfile ? `${userProfile.connectedApps.length} active` : 'Sign in'}
        ctaTitle={userProfile ? 'Open Glint account & active platforms' : 'Sign in to Glint'}
        ctaContent={
          userProfile ? (
            <>
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#2fe0d0] text-xs font-semibold text-[#0b1d3a]">
                {userInitial.toUpperCase()}
              </span>
              <span className="text-sm font-medium">
                {userProfile.connectedApps.length} active
              </span>
            </>
          ) : undefined
        }
        onCtaClick={userProfile ? onOpenProfile || onOpenAuth : onOpenAuth}
      />

      {/* Scene 1: Hero */}
      <section className="halden-hero" id="top">
        <h1 className="halden-h1">
          <RevealLine segments={HERO_SEGMENTS} registerChar={registerH1} />
        </h1>

        <TextReveal
          as="p"
          className="halden-trust"
          delay={0.35}
          inView={false}
          per="line"
          preset="slide"
          speedSegment={1}
        >
          Students, founders &amp; teams trust Glint
        </TextReveal>

        <div className="halden-hero-cta fade-up" style={{ ['--d' as string]: '1.25s' }}>
          <button type="button" onClick={onScanClick} className="halden-btn lg">
            Scan a screenshot
            <span className="dot">
              <ChevronSvg />
            </span>
          </button>
          <a
            href="#sample-screenshots"
            onClick={(e) => {
              e.preventDefault();
              scrollToId('sample-screenshots');
            }}
            className="halden-hero-demo-link"
          >
            Try live demo
            <ArrowUpRight className="size-4" strokeWidth={2} />
          </a>
        </div>
      </section>

      {/* Scene 2: Pinned 4-line Statement */}
      <section ref={stmtSectionRef} className="halden-statement" id="statement">
        <div className="halden-pin">
          <p ref={stmtRef} className="halden-stmt">
            <RevealLine segments={STMT_SEGMENTS} registerChar={registerStmt} />
          </p>
          <div ref={progressTrackRef} className="halden-stmt-progress" style={{ opacity: 0, transition: 'opacity 0.35s ease' }}>
            <div ref={progressBarRef} className="halden-stmt-bar" />
          </div>
        </div>
      </section>

      {/* Scene 3: Dark Split with Aerial Container Ship in Fjord */}
      <section ref={splitRef} className="halden-split" id="split">
        <div className="halden-split-l">
          <h2 className="halden-h2">
            <RevealLine segments={H2_SEGMENTS} registerChar={registerH2} />
          </h2>

          <div ref={rowRef} className="halden-row !grid-cols-1">
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_1.15fr] gap-4 items-start">
              <div>
                <TextReveal as="h3" per="line" preset="slide">
                  Career intelligence
                </TextReveal>
                <div className="mt-1.5 text-[13px] leading-snug text-white/55 max-w-[26ch]">
                  Built for students juggling recruiting, research, and team pings.
                </div>
              </div>
              <p>
                <strong>Reply faster. Rank clearer. Stop losing DMs.</strong> Four automated steps
                turn messy inbox screenshots into prioritized interviews and replies.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 mt-2">
              {OVERVIEW_CARDS.map((card) => {
                const Icon = card.Icon;
                return (
                  <GlowCard
                    key={card.title}
                    customSize
                    glowColor={card.glowColor}
                    className="p-4 sm:p-5 h-full"
                  >
                    <div className="h-full flex flex-col justify-between gap-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-mono tracking-[0.08em] uppercase text-[#8fe6f4]/80">
                          {card.eyebrow}
                        </span>
                        <Icon className="size-4 text-[#2fe0d0] shrink-0" strokeWidth={1.8} />
                      </div>
                      <div>
                        <h4 className="m-0 text-[15.5px] font-medium tracking-[-0.015em] text-white leading-snug">
                          {card.title}
                        </h4>
                        <div className="mt-1.5 text-[12.5px] leading-relaxed text-white/62">
                          {card.description}
                        </div>
                      </div>
                    </div>
                  </GlowCard>
                );
              })}
            </div>
          </div>
        </div>

        <div className="halden-split-r flex items-center justify-center p-6 sm:p-10 lg:p-12">
          {/* Ambient radial glow pools & subtle radar rings */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 62% 34%, rgba(91, 124, 240, 0.24), transparent 52%), radial-gradient(circle at 30% 78%, rgba(47, 224, 208, 0.14), transparent 48%)',
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-1/2 size-[260px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/[0.07]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-1/2 size-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/[0.05]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-1/2 size-[580px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/[0.035]"
          />

          {/* Scroll-linked Glint Signal Stack */}
          <div
            ref={shipRef}
            className="relative z-10 w-full max-w-[390px] flex flex-col gap-3.5 will-change-transform"
          >
            {/* Primary P5 Critical Signal */}
            <GlowCard
              customSize
              glowColor="cyan"
              className="p-5 shadow-[0_24px_60px_rgba(0,0,0,0.42)]"
            >
              <div className="flex items-center justify-between gap-2 text-[11.5px]">
                <span className="inline-flex items-center gap-1.5 font-medium text-[#8fe6f4]">
                  <Linkedin className="size-3.5" strokeWidth={2} />
                  LinkedIn
                </span>
                <span className="inline-flex items-center gap-1.5 font-medium text-[#2fe0d0] tabular-nums">
                  <span className="size-2 rounded-full bg-[#2fe0d0] shadow-[0_0_8px_rgba(47,224,208,0.85)]" />
                  P5 · Critical
                </span>
              </div>

              <div className="mt-3.5 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <TextReveal
                    as="p"
                    className="m-0 text-[18px] font-medium tracking-[-0.02em] text-white leading-tight"
                    delay={0.08}
                    per="line"
                    preset="slide"
                  >
                    Maya Patel
                  </TextReveal>
                  <p className="m-0 mt-0.5 text-[12.5px] text-white/60">
                    Technical Recruiter · Stripe
                  </p>
                </div>
                <ArrowUpRight className="size-4 shrink-0 text-white/35 mt-1" strokeWidth={1.9} />
              </div>

              <TextReveal
                as="p"
                className="m-0 mt-3 text-[13px] leading-relaxed text-white/82"
                delay={0.14}
                per="line"
                preset="slide"
              >
                “Final round slot opened — please confirm before 5 PM today.”
              </TextReveal>

              <div className="mt-3.5 flex items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2">
                <span className="inline-flex items-center gap-1.5 text-[11.5px] font-mono text-[#8fe6f4] truncate">
                  <Link2 className="size-3.5 shrink-0 text-[#5b7cf0]" strokeWidth={2} />
                  maya.patel@stripe.com
                </span>
                <span className="text-[11px] font-medium text-white/55 shrink-0">
                  Draft ready
                </span>
              </div>
            </GlowCard>

            {/* Secondary P4 High Signal */}
            <GlowCard
              customSize
              glowColor="blue"
              className="ml-4 p-4 shadow-[0_18px_42px_rgba(0,0,0,0.3)]"
            >
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="inline-flex items-center gap-1.5 font-medium text-white/75">
                  <Mail className="size-3.5 text-[#5b7cf0]" strokeWidth={2} />
                  Gmail
                </span>
                <span className="font-medium text-[#8fe6f4] tabular-nums">P4 · High</span>
              </div>
              <p className="m-0 mt-2 text-[14.5px] font-medium tracking-[-0.015em] text-white">
                Dr. Kenji Sato · AI Systems Lab
              </p>
              <p className="m-0 mt-0.5 text-[12px] text-white/60">
                RA position interview invite for Fall semester
              </p>
            </GlowCard>

            {/* Tertiary P3 Medium Signal */}
            <GlowCard customSize glowColor="purple" className="ml-8 p-3.5">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="inline-flex items-center gap-1.5 font-medium text-white/65">
                  <MessageSquare className="size-3.5 text-[#2fe0d0]/80" strokeWidth={2} />
                  Discord
                </span>
                <span className="font-medium text-white/55 tabular-nums">P3 · Medium</span>
              </div>
              <p className="m-0 mt-1.5 text-[13.5px] font-medium tracking-[-0.015em] text-white/88">
                Devon Brooks · Hackathon Lead
              </p>
              <p className="m-0 mt-0.5 text-[11.5px] text-white/52">
                Demo slot &amp; final repo sync
              </p>
            </GlowCard>
          </div>
        </div>
      </section>
    </>
  );
}
