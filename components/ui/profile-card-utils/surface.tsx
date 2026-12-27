import * as React from 'react';
import { cn } from './cn';

export interface SurfaceProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'card' | 'muted' | 'plain';
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

const VARIANT_CLASSES: Record<NonNullable<SurfaceProps['variant']>, string> = {
  card: 'rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] shadow-[0_24px_60px_-24px_rgba(11,29,58,0.28)]',
  muted: 'rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface-muted)]',
  plain: 'bg-transparent',
};

const PADDING_CLASSES: Record<NonNullable<SurfaceProps['padding']>, string> = {
  none: 'p-0',
  sm: 'p-3',
  md: 'p-4',
  lg: 'p-6',
};

export function Surface({
  variant = 'card',
  padding = 'none',
  className,
  ...props
}: SurfaceProps) {
  return (
    <div
      className={cn('flex flex-col', VARIANT_CLASSES[variant], PADDING_CLASSES[padding], className)}
      {...props}
    />
  );
}
