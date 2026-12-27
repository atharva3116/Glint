import type { ComponentType } from 'react';

export type IconComponent = ComponentType<{
  size?: number | string;
  strokeWidth?: number;
  className?: string;
  'aria-hidden'?: boolean | 'true' | 'false';
}>;
