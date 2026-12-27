'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';

/* ==========================================================================
   Types
   ========================================================================== */

export interface NavItem {
  label: string;
  href: string;
}

export interface ComponentProps {
  brandName: string;
  /** Shown inside the brand badge before the brand name. Without it, the first letter of the name is used. */
  brandIcon?: ReactNode;
  navItems: NavItem[];
  ctaLabel: string;
  /** Optional custom content shown inside the CTA pill (e.g., user avatar dot + active count). */
  ctaContent?: ReactNode;
  /** Optional actions displayed next to the CTA button (e.g., theme toggle). */
  extraActions?: ReactNode;
  onCtaClick: () => void;
  /** Accessible title for the CTA button. */
  ctaTitle?: string;
  /** Where the brand links to. Default "#", which scrolls to the top. */
  brandHref?: string;
  /** Marks a link as the current page. Leave it out and the navbar keeps track itself. */
  activeHref?: string;
  /** Which link starts as the current one when the navbar keeps track itself. Default is the first. */
  defaultActiveHref?: string;
  /** Called when a link is clicked. */
  onNavigate?: (href: string) => void;
  /** For links like "#features": highlight the one whose section is on screen as you scroll. */
  trackSections?: boolean;
  /** How the navbar sits on the page. Default "fixed". */
  position?: 'fixed' | 'sticky' | 'absolute' | 'static';
  className?: string;
}

interface NavLinksProps {
  items: NavItem[];
  active: string;
  hovered: string | null;
  layoutId: string;
  vertical?: boolean;
  reduceMotion: boolean;
  onHover: (href: string | null) => void;
  onSelect: (href: string) => void;
}

/* ==========================================================================
   Constants and helpers
   ========================================================================== */

const POSITION: Record<NonNullable<ComponentProps['position']>, string> = {
  fixed: 'fixed inset-x-0 top-3 sm:top-4',
  sticky: 'sticky top-3 sm:top-4',
  absolute: 'absolute inset-x-0 top-3 sm:top-4',
  static: 'relative mt-3',
};

const SPRING = { type: 'spring', stiffness: 340, damping: 32, mass: 0.85 } as const;

function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

/* ==========================================================================
   NavLinks: morphing periwinkle glass pill indicator with cyan active dot
   ========================================================================== */

function NavLinks({
  items,
  active,
  hovered,
  layoutId,
  vertical = false,
  reduceMotion,
  onHover,
  onSelect,
}: NavLinksProps) {
  const highlighted = hovered ?? active;

  return (
    <ul role="list" className={cn('m-0 flex list-none p-0', vertical ? 'flex-col gap-1' : 'items-center gap-0.5')}>
      {items.map((item) => {
        const isActive = item.href === active;
        const isHighlighted = item.href === highlighted;

        return (
          <li key={item.href}>
            <a
              href={item.href}
              aria-current={isActive ? 'page' : undefined}
              onClick={(e) => {
                if (item.href.startsWith('#')) e.preventDefault();
                onSelect(item.href);
              }}
              onPointerEnter={(e) => e.pointerType === 'mouse' && onHover(item.href)}
              onPointerLeave={() => onHover(null)}
              onFocus={() => onHover(item.href)}
              onBlur={() => onHover(null)}
              className={cn(
                'relative isolate flex items-center rounded-full px-4 py-2 text-sm font-medium outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-[var(--glint-accent)]',
                vertical && 'py-3',
                isHighlighted
                  ? 'text-[var(--glint-text)]'
                  : 'text-[var(--glint-text-soft)] hover:text-[var(--glint-text)]'
              )}
            >
              {isHighlighted && (
                <motion.span
                  layoutId={layoutId}
                  aria-hidden="true"
                  transition={reduceMotion ? { duration: 0 } : SPRING}
                  className="absolute inset-0 -z-10 rounded-full bg-[var(--glint-nav-pill)] ring-1 ring-[var(--glint-nav-pill-ring)]"
                />
              )}
              {item.label}
              {isActive && (
                <span
                  aria-hidden="true"
                  className="ml-2 h-1.5 w-1.5 rounded-full bg-[var(--glint-accent-secondary)] shadow-[0_0_0_2px_var(--glint-sparkle)]"
                />
              )}
            </a>
          </li>
        );
      })}
    </ul>
  );
}

/* ==========================================================================
   Component
   ========================================================================== */

export function Component({
  brandName,
  brandIcon,
  navItems,
  ctaLabel,
  ctaContent,
  extraActions,
  onCtaClick,
  ctaTitle,
  brandHref = '#',
  activeHref,
  defaultActiveHref,
  onNavigate,
  trackSections = false,
  position = 'fixed',
  className,
}: ComponentProps) {
  const [internalActive, setInternalActive] = useState(defaultActiveHref ?? navItems[0]?.href ?? '');
  const [hovered, setHovered] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const desktopId = useId();
  const mobileId = useId();
  const panelId = useId();

  const reduceMotion = useReducedMotion() ?? false;
  const active = activeHref ?? internalActive;

  const handleSelect = useCallback(
    (href: string) => {
      setInternalActive(href);
      setOpen(false);
      if (onNavigate) {
        onNavigate(href);
      } else if (href.startsWith('#') && href.length > 1) {
        const el = document.getElementById(href.slice(1));
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else if (href === '#') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [onNavigate]
  );

  // Stronger glass surface and elevation once the page scrolls
  useEffect(() => {
    let rafId = 0;
    const sync = () => {
      rafId = 0;
      const next = window.scrollY > 8;
      setScrolled((prev) => (prev === next ? prev : next));
    };
    const onScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(sync);
    };
    sync();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  // Track visible section in exact sequential page order so the pill glides smoothly start to end
  useEffect(() => {
    if (!trackSections) return;

    const tracked = navItems
      .map((item) => item.href)
      .filter((href) => href.startsWith('#') && href.length > 1)
      .map((href) => ({ href, id: href.slice(1) }));
    if (tracked.length === 0) return;

    let rafId = 0;
    const updateActive = () => {
      rafId = 0;
      const triggerY = (window.innerHeight || 800) * 0.38;
      const doc = document.documentElement;
      const atBottom =
        window.scrollY > 0 &&
        window.innerHeight + window.scrollY >= Math.max(doc.scrollHeight, document.body.scrollHeight) - 24;

      if (atBottom) {
        setInternalActive(tracked[tracked.length - 1].href);
        return;
      }

      let current = tracked[0].href;
      for (const entry of tracked) {
        const el = document.getElementById(entry.id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= triggerY) {
          current = entry.href;
        } else {
          break;
        }
      }
      setInternalActive(current);
    };

    const scheduleUpdate = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(updateActive);
    };

    updateActive();
    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', scheduleUpdate);
    };
  }, [trackSections, navItems]);

  // Small-screen menu: close on Escape, outside pointer click, or breakpoint expansion
  useEffect(() => {
    if (!open) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        toggleRef.current?.focus();
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const wide = window.matchMedia('(min-width: 768px)');
    const onResize = (e: MediaQueryListEvent) => e.matches && setOpen(false);

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    wide.addEventListener('change', onResize);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
      wide.removeEventListener('change', onResize);
    };
  }, [open]);

  const ctaClasses =
    'inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[var(--glint-cta-bg)] px-5 text-sm font-medium text-[var(--glint-cta-text)] shadow-[var(--glint-shadow)] outline-none transform-gpu transition-[transform,opacity,background-color,box-shadow] duration-150 hover:bg-[var(--glint-cta-hover)] focus-visible:ring-2 focus-visible:ring-[var(--glint-accent)] focus-visible:ring-offset-2 active:scale-[0.97] cursor-pointer border-0';

  return (
    <header className={cn('pointer-events-none z-50 flex justify-center px-3', POSITION[position], className)}>
      <motion.div
        ref={rootRef}
        initial={reduceMotion ? false : { y: -24, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 260, damping: 26, delay: 0.08 }}
        className="pointer-events-auto relative w-full max-w-md md:w-auto md:max-w-none"
      >
        <nav
          aria-label="Main"
          className={cn(
            'relative flex items-center justify-between gap-2 rounded-full border border-[var(--glint-border)] px-2 py-2 backdrop-blur-xl backdrop-saturate-150 transform-gpu will-change-transform isolate [backface-visibility:hidden] transition-[background-color,box-shadow,border-color] duration-300 md:gap-4',
            scrolled
              ? 'bg-[var(--glint-nav-bg-scrolled)] shadow-[var(--glint-shadow-strong)]'
              : 'bg-[var(--glint-nav-bg)] shadow-[var(--glint-shadow)]'
          )}
        >
          {/* Specular top edge highlight */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-[var(--glint-accent)]/45 to-transparent"
          />

          {/* Brand */}
          <a
            href={brandHref}
            onClick={(e) => {
              if (brandHref === '#' || brandHref === '#top') {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }
            }}
            className="flex items-center gap-2.5 rounded-full py-1 pl-1 pr-3 text-[15px] font-semibold tracking-[-0.02em] text-[var(--glint-text)] outline-none transition-opacity hover:opacity-80 focus-visible:ring-2 focus-visible:ring-[var(--glint-accent)]"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--glint-accent)] text-white shadow-[0_6px_16px_-6px_rgba(91,124,240,0.65)]">
              {brandIcon ?? <span aria-hidden="true">{brandName.charAt(0).toUpperCase()}</span>}
            </span>
            {brandName}
          </a>

          {/* Desktop links */}
          <div className="hidden md:block">
            <NavLinks
              items={navItems}
              active={active}
              hovered={hovered}
              layoutId={`nav-pill-${desktopId}`}
              reduceMotion={reduceMotion}
              onHover={setHovered}
              onSelect={handleSelect}
            />
          </div>

          {/* Desktop extra actions (Sun/Moon toggle) + CTA / Account Pill */}
          <div className="hidden items-center gap-2 md:flex">
            {extraActions}
            <button
              type="button"
              title={ctaTitle}
              onClick={onCtaClick}
              className={cn(ctaClasses, ctaContent ? 'pl-1.5 pr-4' : '')}
            >
              {ctaContent ?? ctaLabel}
            </button>
          </div>

          {/* Mobile actions: Theme toggle + menu button */}
          <div className="flex items-center gap-1.5 md:hidden">
            {extraActions}
            <button
              ref={toggleRef}
              type="button"
              onClick={() => setOpen((o) => !o)}
              aria-expanded={open}
              aria-controls={panelId}
              aria-label={open ? 'Close menu' : 'Open menu'}
              className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--glint-text)] outline-none transition-colors hover:bg-[var(--glint-nav-pill)] focus-visible:ring-2 focus-visible:ring-[var(--glint-accent)] cursor-pointer border-0 bg-transparent"
            >
            <span aria-hidden="true" className="relative block h-3.5 w-5">
              <span
                className={cn(
                  'absolute left-0 top-1.5 block h-0.5 w-5 rounded-full bg-current transform-gpu transition-[transform,opacity] duration-200 motion-reduce:transition-none',
                  open ? 'rotate-45' : '-translate-y-1.5'
                )}
              />
              <span
                className={cn(
                  'absolute left-0 top-1.5 block h-0.5 w-5 rounded-full bg-current transform-gpu transition-[transform,opacity] duration-150 motion-reduce:transition-none',
                  open ? 'scale-x-0 opacity-0' : 'opacity-100'
                )}
              />
              <span
                className={cn(
                  'absolute left-0 top-1.5 block h-0.5 w-5 rounded-full bg-current transform-gpu transition-[transform,opacity] duration-200 motion-reduce:transition-none',
                  open ? '-rotate-45' : 'translate-y-1.5'
                )}
              />
            </span>
            </button>
          </div>
        </nav>

        {/* Mobile menu panel */}
        <AnimatePresence>
          {open && (
            <motion.div
              id={panelId}
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -10, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.97 }}
              transition={reduceMotion ? { duration: 0.1 } : SPRING}
              style={{ transformOrigin: 'top center' }}
              className="absolute inset-x-0 top-full mt-2 rounded-3xl border border-[var(--glint-border)] bg-[var(--glint-nav-bg-scrolled)] p-2 shadow-[var(--glint-shadow-strong)] backdrop-blur-xl backdrop-saturate-150 transform-gpu will-change-transform isolate [backface-visibility:hidden] md:hidden"
            >
              <NavLinks
                items={navItems}
                active={active}
                hovered={hovered}
                layoutId={`nav-pill-${mobileId}`}
                vertical
                reduceMotion={reduceMotion}
                onHover={setHovered}
                onSelect={handleSelect}
              />

              <div className="mt-2 border-t border-[var(--glint-border)] p-1 pt-3">
                <button
                  type="button"
                  title={ctaTitle}
                  onClick={() => {
                    setOpen(false);
                    onCtaClick();
                  }}
                  className={cn(ctaClasses, 'h-12 w-full')}
                >
                  {ctaContent ?? ctaLabel}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </header>
  );
}

export default Component;
