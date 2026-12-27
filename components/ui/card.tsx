import * as React from 'react';
import { cn } from '@/lib/utils';

const Card = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        'rounded-2xl border border-[#0b1d3a]/10 bg-white text-[#0b1d3a] shadow-[0_12px_36px_-18px_rgba(11,29,58,0.16)]',
        className
      )}
      {...props}
    />
  )
);
Card.displayName = 'Card';

export { Card };
