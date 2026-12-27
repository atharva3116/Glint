'use client';

import React, { useEffect, useRef, type ReactNode } from 'react';

export type GlowColor = 'blue' | 'cyan' | 'purple' | 'green' | 'red' | 'orange';

export interface GlowCardProps {
  children?: ReactNode;
  className?: string;
  glowColor?: GlowColor;
  size?: 'sm' | 'md' | 'lg';
  width?: string | number;
  height?: string | number;
  customSize?: boolean;
}

const glowColorMap: Record<GlowColor, { base: number; spread: number }> = {
  blue: { base: 222, spread: 48 },
  cyan: { base: 174, spread: 36 },
  purple: { base: 268, spread: 64 },
  green: { base: 142, spread: 50 },
  red: { base: 0, spread: 40 },
  orange: { base: 28, spread: 40 },
};

const sizeMap: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'w-48 h-64',
  md: 'w-64 h-80',
  lg: 'w-80 h-96',
};

export function GlowCard({
  children,
  className = '',
  glowColor = 'blue',
  size = 'md',
  width,
  height,
  customSize = false,
}: GlowCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let rafId = 0;
    let lastX = 0;
    let lastY = 0;

    const flush = () => {
      rafId = 0;
      const card = cardRef.current;
      if (!card) return;
      const rect = card.getBoundingClientRect();
      const x = lastX - rect.left;
      const y = lastY - rect.top;
      card.style.setProperty('--x', x.toFixed(1));
      card.style.setProperty('--xp', (lastX / Math.max(1, window.innerWidth)).toFixed(3));
      card.style.setProperty('--y', y.toFixed(1));
      card.style.setProperty('--yp', (lastY / Math.max(1, window.innerHeight)).toFixed(3));
    };

    const syncPointer = (e: PointerEvent) => {
      lastX = e.clientX;
      lastY = e.clientY;
      if (rafId) return;
      rafId = window.requestAnimationFrame(flush);
    };

    document.addEventListener('pointermove', syncPointer, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      document.removeEventListener('pointermove', syncPointer);
    };
  }, []);

  const { base, spread } = glowColorMap[glowColor];

  const inlineStyles: React.CSSProperties & Record<string, string | number> = {
    '--base': base,
    '--spread': spread,
    '--radius': '16',
    '--border': '1.5',
    '--size': '260',
    '--outer': '1',
    '--saturation': '92',
    '--lightness': '64',
    '--bg-spot-opacity': '0.13',
    '--border-spot-opacity': '0.95',
    '--border-light-opacity': '0.55',
    '--backdrop': 'rgba(14, 31, 61, 0.72)',
    '--backup-border': 'rgba(255, 255, 255, 0.11)',
    '--border-size': 'calc(var(--border, 1.5) * 1px)',
    '--spotlight-size': 'calc(var(--size, 260) * 1px)',
    '--hue': 'calc(var(--base) + (var(--xp, 0) * var(--spread, 0)))',
    backgroundImage: `radial-gradient(
      var(--spotlight-size) var(--spotlight-size) at
      calc(var(--x, -999) * 1px)
      calc(var(--y, -999) * 1px),
      hsl(var(--hue, 222) calc(var(--saturation, 92) * 1%) calc(var(--lightness, 64) * 1%) / var(--bg-spot-opacity, 0.13)),
      transparent 72%
    )`,
    backgroundColor: 'var(--backdrop)',
    border: 'var(--border-size) solid var(--backup-border)',
    position: 'relative',
  };

  if (width !== undefined) {
    inlineStyles.width = typeof width === 'number' ? `${width}px` : width;
  }
  if (height !== undefined) {
    inlineStyles.height = typeof height === 'number' ? `${height}px` : height;
  }

  return (
    <div
      ref={cardRef}
      data-glow
      style={inlineStyles}
      className={`${customSize ? '' : `${sizeMap[size]} aspect-[3/4]`} rounded-2xl relative shadow-[0_18px_48px_-22px_rgba(0,0,0,0.55)] backdrop-blur-xl transform-gpu isolate [backface-visibility:hidden] ${className}`}
    >
      <div data-glow aria-hidden="true" />
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
}

export default GlowCard;
