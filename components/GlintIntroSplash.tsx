'use client';

import React, { useCallback, useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { GlassRevealGlint } from '@/components/ui/liquid-glass-logo-reveal';

interface GlintIntroSplashProps {
  onComplete: () => void;
}

export default function GlintIntroSplash({ onComplete }: GlintIntroSplashProps) {
  const finishedRef = useRef(false);
  const startedRef = useRef(false);

  const finishOnce = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onComplete();
  }, [onComplete]);

  const handleStart = useCallback(() => {
    startedRef.current = true;
  }, []);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') finishOnce();
    };
    window.addEventListener('keydown', onKeyDown);

    // If WebGL2 never starts rendering (unsupported browser), fall back smoothly
    const startGuard = window.setTimeout(() => {
      if (!startedRef.current) finishOnce();
    }, 3500);

    // Very generous background-tab safety cap so a live animation is never cut short
    const safetyCap = window.setTimeout(finishOnce, 22000);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
      window.clearTimeout(startGuard);
      window.clearTimeout(safetyCap);
    };
  }, [finishOnce]);

  return (
    <motion.div
      key="glint-intro-splash"
      initial={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 1.03 }}
      transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
      role="dialog"
      aria-modal="true"
      aria-label="Glint intro animation"
      className="fixed inset-0 z-[120] flex flex-col items-center justify-center bg-[#f4f6fb]"
    >
      <GlassRevealGlint
        loop={false}
        replayOnClick={false}
        alwaysAnimate
        speed={0.68}
        tileSize={268}
        logoScale={0.64}
        finalScale={0.82}
        finishHoldMs={950}
        tuning={{
          present: 2.6,
          glide: 2.4,
          dispersion: 1.95,
          colorBleed: 1.4,
          sheen: 1.15,
        }}
        onStart={handleStart}
        onComplete={finishOnce}
        className="h-full w-full cursor-default"
      />

      <motion.span
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -6 }}
        transition={{ duration: 0.85, delay: 1.0, ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-none absolute bottom-[max(18vh,56px)] left-1/2 -translate-x-1/2 text-[22px] font-medium tracking-[-0.03em] text-[#0b1d3a]"
      >
        Glint
      </motion.span>
    </motion.div>
  );
}
