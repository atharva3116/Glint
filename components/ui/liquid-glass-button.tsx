'use client';

import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center cursor-pointer justify-center gap-2 whitespace-nowrap rounded-full text-sm font-medium transform-gpu transition-[transform,opacity,background-color,border-color,color,box-shadow] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5b7cf0]/50 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'bg-[#0b1d3a] text-white hover:bg-[#0b1d3a]/90',
        destructive: 'bg-[#DC2626] text-white hover:bg-[#DC2626]/90',
        outline: 'border border-[#0b1d3a]/15 bg-white/80 hover:bg-white text-[#0b1d3a]',
        secondary: 'bg-[#eef2f8] text-[#0b1d3a] hover:bg-[#e1e8f4]',
        ghost: 'hover:bg-[#eef2f8] text-[#0b1d3a]',
        link: 'text-[#5b7cf0] underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-9 px-4 py-2',
        sm: 'h-8 px-3 text-xs',
        lg: 'h-10 px-8',
        icon: 'h-9 w-9',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        data-btn-variant={variant ?? 'default'}
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';

const liquidbuttonVariants = cva(
  'inline-flex items-center justify-center cursor-pointer gap-2 whitespace-nowrap rounded-full font-medium transition-[transform,color,box-shadow,background-color] duration-200 ease-out disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none shrink-0 [&_svg]:shrink-0 outline-none focus-visible:ring-2 focus-visible:ring-[#5b7cf0]/50 hover:scale-[1.025] active:scale-[0.975]',
  {
    variants: {
      variant: {
        default: 'bg-white/80 hover:bg-white text-[#0b1d3a] backdrop-blur-md',
        light: 'bg-white/14 hover:bg-white/24 text-white backdrop-blur-md',
        solidWhite: 'bg-white/95 hover:bg-white text-[#0b1d3a] backdrop-blur-md',
        dark: 'bg-[#0b1d3a]/90 hover:bg-[#0b1d3a] text-white backdrop-blur-md',
        royal: 'bg-[#5b7cf0]/92 hover:bg-[#5b7cf0] text-white backdrop-blur-md',
        navy: 'bg-[#0e1f3d]/92 hover:bg-[#0e1f3d] text-white backdrop-blur-md',
        success: 'bg-[#0f766e]/92 hover:bg-[#0f766e] text-white backdrop-blur-md',
        subtle: 'bg-[#eef2f8]/80 hover:bg-white text-[#1d2f4f] backdrop-blur-sm',
        destructive: 'bg-[#dc2626]/90 hover:bg-[#dc2626] text-white backdrop-blur-md',
      },
      size: {
        xs: 'h-7 px-3 text-xs',
        sm: 'h-8 px-3.5 text-xs',
        default: 'h-9 px-4 text-[13px]',
        lg: 'h-11 px-6 text-sm',
        icon: 'h-8 w-8 p-0',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

function glassRimShadow(variant?: string | null) {
  switch (variant) {
    case 'light':
      return 'shadow-[0_4px_14px_rgba(11,29,58,0.22),inset_1.5px_1.5px_1px_-0.5px_rgba(255,255,255,0.65),inset_-1.5px_-1.5px_1px_-0.5px_rgba(255,255,255,0.3)]';
    case 'solidWhite':
      return 'shadow-[0_4px_16px_rgba(11,29,58,0.18),inset_2px_2px_1px_-1px_rgba(255,255,255,1),inset_-1.5px_-1.5px_1px_-0.5px_rgba(11,29,58,0.12)]';
    case 'dark':
    case 'navy':
    case 'royal':
    case 'success':
    case 'destructive':
      return 'shadow-[0_6px_16px_rgba(11,29,58,0.22),inset_1.5px_1.5px_1px_-0.5px_rgba(255,255,255,0.36),inset_-1.5px_-1.5px_1px_-0.5px_rgba(0,0,0,0.22)]';
    default:
      return 'shadow-[0_2px_8px_rgba(11,29,58,0.06),inset_1.5px_1.5px_1px_-0.5px_rgba(255,255,255,0.95),inset_-1px_-1px_1px_-0.5px_rgba(11,29,58,0.12)]';
  }
}

function LiquidButton({
  className,
  variant = 'default',
  size = 'default',
  asChild = false,
  children,
  ...props
}: React.ComponentProps<'button'> &
  VariantProps<typeof liquidbuttonVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot : 'button';
  const isLightSurface = variant === 'default' || variant === 'subtle' || variant === 'solidWhite';

  const glassLayers = (
    <>
      <span
        aria-hidden="true"
        className={cn(
          'liquid-glass-rim pointer-events-none absolute inset-0 z-0 rounded-full',
          glassRimShadow(variant)
        )}
      />
      <span
        aria-hidden="true"
        className="liquid-glass-sheen pointer-events-none absolute inset-x-[14%] top-[1px] h-[42%] rounded-full bg-gradient-to-b from-white/30 to-transparent z-0"
      />
    </>
  );

  const mergedClassName = cn(
    'relative overflow-hidden border',
    isLightSurface ? 'border-[#0b1d3a]/10' : 'border-white/18',
    liquidbuttonVariants({ variant, size, className })
  );

  if (asChild && React.isValidElement<{ children?: React.ReactNode }>(children)) {
    const slottedChild = React.cloneElement(
      children,
      undefined,
      <>
        {glassLayers}
        <span className="pointer-events-none relative z-10 inline-flex items-center justify-center gap-1.5">
          {children.props.children}
        </span>
      </>
    );

    return (
      <Slot
        data-slot="button"
        data-liquid-variant={variant ?? 'default'}
        className={mergedClassName}
        {...props}
      >
        {slottedChild}
      </Slot>
    );
  }

  return (
    <Comp
      data-slot="button"
      data-liquid-variant={variant ?? 'default'}
      className={mergedClassName}
      {...props}
    >
      {glassLayers}
      <span className="pointer-events-none relative z-10 inline-flex items-center justify-center gap-1.5">
        {children}
      </span>
    </Comp>
  );
}

export { Button, buttonVariants, LiquidButton, liquidbuttonVariants };
