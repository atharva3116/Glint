import * as React from 'react';
import { cn } from './cn';

export interface TextProps {
  as?: 'h1' | 'h2' | 'h3' | 'h4' | 'p' | 'span' | 'div';
  size?: 'heading' | 'stat' | 'body' | 'label' | 'caption';
  weight?: 'normal' | 'medium' | 'semibold' | 'bold';
  tone?: 'default' | 'soft' | 'faint';
  leading?: 'tight' | 'snug' | 'normal';
  truncate?: boolean;
  tabular?: boolean;
  className?: string;
  children: React.ReactNode;
}

const SIZE_CLASSES: Record<NonNullable<TextProps['size']>, string> = {
  heading: 'text-xl font-semibold tracking-[-0.02em] leading-tight',
  stat: 'text-lg font-semibold tracking-[-0.02em] leading-none',
  body: 'text-sm font-medium leading-snug',
  label: 'text-xs font-medium leading-snug',
  caption: 'text-[11.5px] font-medium leading-snug',
};

const WEIGHT_CLASSES: Record<NonNullable<TextProps['weight']>, string> = {
  normal: 'font-normal',
  medium: 'font-medium',
  semibold: 'font-semibold',
  bold: 'font-bold',
};

const TONE_CLASSES: Record<NonNullable<TextProps['tone']>, string> = {
  default: 'text-[var(--color-ink)]',
  soft: 'text-[var(--color-ink-soft)]',
  faint: 'text-[var(--color-ink-faint)]',
};

const LEADING_CLASSES: Record<NonNullable<TextProps['leading']>, string> = {
  tight: 'leading-tight',
  snug: 'leading-snug',
  normal: 'leading-relaxed',
};

export function Text({
  as = 'p',
  size = 'body',
  weight,
  tone = 'default',
  leading,
  truncate,
  tabular,
  className,
  children,
}: TextProps) {
  const Tag = as;
  return (
    <Tag
      className={cn(
        'm-0',
        SIZE_CLASSES[size],
        weight && WEIGHT_CLASSES[weight],
        TONE_CLASSES[tone],
        leading && LEADING_CLASSES[leading],
        truncate && 'truncate',
        tabular && 'tabular-nums',
        className
      )}
    >
      {children}
    </Tag>
  );
}
