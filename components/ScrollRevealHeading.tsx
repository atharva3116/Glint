'use client';

import React from 'react';
import { motion } from 'motion/react';

export interface ScrollRevealHeadingProps {
  lines: string[];
  className?: string;
  as?: 'h1' | 'h2' | 'h3' | 'p';
  tone?: 'light' | 'dark';
  spread?: number;
  startAt?: number;
  endAt?: number;
}

const CRISP_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export default function ScrollRevealHeading({
  lines,
  className = '',
  as = 'h2',
}: ScrollRevealHeadingProps) {
  const MotionTag =
    as === 'h1'
      ? motion.h1
      : as === 'h3'
        ? motion.h3
        : as === 'p'
          ? motion.p
          : motion.h2;

  return (
    <MotionTag
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 'some' }}
      transition={{ duration: 0.42, ease: CRISP_EASE }}
      className={`${className} will-change-transform`}
    >
      {lines.map((line, lineIdx) => (
        <React.Fragment key={lineIdx}>
          {line}
          {lineIdx < lines.length - 1 && <br />}
        </React.Fragment>
      ))}
    </MotionTag>
  );
}
