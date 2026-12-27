'use client';

import * as React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Link2,
  Linkedin,
  Mail,
  MessageSquare,
  ScanSearch,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { TextReveal } from '@/components/ui/text-reveal';
import { cn } from '@/lib/utils';

export interface FeatureItem {
  title: string;
  alt?: string;
  content: string | React.ReactNode;
}

function FeatureMedia({
  content,
  alt,
}: {
  content: string | React.ReactNode;
  alt?: string;
}) {
  if (typeof content !== 'string') {
    return <div className="h-full w-full">{content}</div>;
  }

  const isVideo = /\.(mp4|webm|ogg)$/i.test(content);
  const isImage =
    /\.(jpg|jpeg|png|webp|gif|avif|svg)$/i.test(content) ||
    /unsplash|images\./i.test(content);

  if (isVideo) {
    return (
      <video
        src={content}
        autoPlay
        muted
        loop
        playsInline
        className="h-full w-full object-cover"
      />
    );
  }

  if (isImage) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={content} alt={alt ?? ''} className="h-full w-full object-cover" />
    );
  }

  return (
    <div className="flex h-full w-full items-center justify-center p-8">
      <p className="text-sm leading-relaxed text-[#1d2f4f]/75">{content}</p>
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * Shared top bar matching Glint's Executive View (GlintScrollShowcase)
 * ------------------------------------------------------------------ */

function ExecutiveFrameHeader({
  section,
  meta,
}: {
  section: string;
  meta: string;
}) {
  return (
    <div className="flex h-11 shrink-0 items-center justify-between border-b border-[#0b1d3a]/10 bg-white px-4 sm:px-5">
      <div className="flex min-w-0 items-center gap-2 text-[13px]">
        <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#5b7cf0] text-[10.5px] font-semibold text-white">
          G
        </span>
        <span className="truncate font-medium tracking-[-0.01em] text-[#0b1d3a]">
          Glint Social Radar
        </span>
        <span className="text-[#0b1d3a]/30">/</span>
        <span className="truncate text-[#0b1d3a]/60">{section}</span>
      </div>
      <span className="hidden shrink-0 text-[11.5px] tabular-nums text-[#0b1d3a]/55 sm:inline">
        {meta}
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * Glint-specific preview panels matched to the Executive View palette
 * ------------------------------------------------------------------ */

function ScanIsolationPanel() {
  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#f6f8fc] text-[#0b1d3a]">
      <ExecutiveFrameHeader section="Thread Isolation" meta="Step 1 of 5" />

      <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
        <div className="my-auto grid grid-cols-12 gap-3">
          {/* Dimmed browser/app sidebar */}
          <div className="col-span-3 flex flex-col gap-2 rounded-lg border border-dashed border-[#0b1d3a]/12 bg-white/60 p-2.5 opacity-55">
            <div className="h-2 w-10 rounded bg-[#0b1d3a]/15" />
            <div className="h-1.5 w-full rounded bg-[#0b1d3a]/10" />
            <div className="h-1.5 w-4/5 rounded bg-[#0b1d3a]/10" />
            <div className="mt-2 h-1.5 w-3/4 rounded bg-[#0b1d3a]/10" />
            <div className="h-1.5 w-full rounded bg-[#0b1d3a]/10" />
            <span className="mt-auto text-[9.5px] font-medium uppercase tracking-[0.06em] text-[#0b1d3a]/45">
              Chrome ignored
            </span>
          </div>

          {/* Extracted thread card matching Executive View */}
          <div className="col-span-9 flex flex-col rounded-lg border border-[#5b7cf0]/40 bg-white p-4 shadow-[0_8px_24px_-14px_rgba(91,124,240,0.4)]">
            <div className="flex items-center justify-between gap-2 border-b border-[#0b1d3a]/8 pb-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="glint-avatar glint-av-1 h-8 w-8 shrink-0" />
                <div className="min-w-0">
                  <div className="truncate text-[13px] font-medium text-[#0b1d3a]">
                    Sarah Chen
                  </div>
                  <div className="truncate text-[11px] text-[#0b1d3a]/55">
                    University Recruiter · NVIDIA
                  </div>
                </div>
              </div>
              <Linkedin className="h-4 w-4 shrink-0 text-[#5b7cf0]" strokeWidth={1.8} />
            </div>

            <div className="mt-2.5 rounded-lg bg-[#eef3ff] px-3 py-2.5 text-[12px] leading-relaxed text-[#1d2f4f]">
              &ldquo;Hi! Our Systems team loved your GPU project. Are you free Thursday or Friday
              to schedule a 30-min SWE Intern screen?&rdquo;
            </div>

            <div className="mt-2.5 flex items-center gap-1.5 text-[11px] font-medium text-[#5b7cf0]">
              <ScanSearch className="h-3.5 w-3.5" strokeWidth={2} />
              Thread isolated cleanly from screenshot
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-[#0b1d3a]/8 pt-3 text-[11.5px] text-[#0b1d3a]/55">
          <span>Sidebars, browser tabs &amp; ads stripped</span>
          <span className="font-medium text-[#0b1d3a]">LinkedIn DM</span>
        </div>
      </div>
    </div>
  );
}

function UrgencyScoringPanel() {
  const rows = [
    {
      name: 'Sarah Chen',
      org: 'NVIDIA · Interview invite',
      score: 5,
      label: 'Critical',
      pct: '100%',
      bar: 'bg-[#b91c1c]',
      text: 'text-[#b91c1c]',
      active: true,
    },
    {
      name: 'Prof. David Okafor',
      org: 'Stanford AI Lab · Research',
      score: 4,
      label: 'High',
      pct: '82%',
      bar: 'bg-[#c2410c]',
      text: 'text-[#c2410c]',
      active: false,
    },
    {
      name: 'Maya Patel',
      org: 'TreeHacks · Team pitch',
      score: 3,
      label: 'Medium',
      pct: '60%',
      bar: 'bg-[#5b7cf0]',
      text: 'text-[#5b7cf0]',
      active: false,
    },
    {
      name: 'Campus Digest',
      org: 'Weekly newsletter',
      score: 1,
      label: 'Low',
      pct: '22%',
      bar: 'bg-[#94a3b8]',
      text: 'text-[#64748b]',
      active: false,
    },
  ];

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#f6f8fc] text-[#0b1d3a]">
      <ExecutiveFrameHeader section="Urgency Scoring" meta="1–5 Priority Scale" />

      <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between rounded-lg bg-[#0e1f3d] px-3.5 py-2 text-[11.5px] font-medium text-white">
          <span className="inline-flex items-center gap-2">
            <ShieldAlert className="h-3.5 w-3.5 text-[#2fe0d0]" strokeWidth={1.9} />
            Executive Action Flagged
          </span>
          <span className="tabular-nums text-[#8fe6f4]">2 signals at P4–5</span>
        </div>

        <div className="my-auto overflow-hidden rounded-lg border border-[#0b1d3a]/10 bg-white divide-y divide-[#0b1d3a]/6">
          {rows.map((row) => (
            <div
              key={row.name}
              className={cn('px-3.5 py-2.5', row.active && 'bg-[#eef3ff]')}
            >
              <div className="flex items-center justify-between gap-2 text-[12.5px]">
                <div className="min-w-0">
                  <span className="font-medium text-[#0b1d3a]">{row.name}</span>
                  <span className="ml-2 text-[11px] text-[#0b1d3a]/55">{row.org}</span>
                </div>
                <span className={cn('shrink-0 text-[11.5px] font-semibold tabular-nums', row.text)}>
                  P{row.score} · {row.label}
                </span>
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#0b1d3a]/8">
                <div
                  className={cn('h-full rounded-full', row.bar)}
                  style={{ width: row.pct }}
                />
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between border-t border-[#0b1d3a]/8 pt-3 text-[11.5px] text-[#0b1d3a]/55">
          <span>Urgent invites surface first automatically</span>
          <span className="tabular-nums font-medium text-[#0b1d3a]">Step 2 of 5</span>
        </div>
      </div>
    </div>
  );
}

function ShadowLinkPanel() {
  const routes = [
    {
      from: 'Sarah Chen · NVIDIA',
      Icon: Linkedin,
      target: 'sarah.chen@nvidia.com',
      kind: 'Extracted',
      active: true,
    },
    {
      from: 'Prof. David Okafor',
      Icon: Mail,
      target: 'd.okafor@stanford-lab.edu',
      kind: 'Inferred pattern',
      active: false,
    },
    {
      from: 'Maya Patel · TreeHacks',
      Icon: MessageSquare,
      target: '@maya.builds',
      kind: 'Handle',
      active: false,
    },
  ];

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#f6f8fc] text-[#0b1d3a]">
      <ExecutiveFrameHeader section="Shadow Links" meta="Step 3 of 5" />

      <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
        <div className="my-auto flex flex-col gap-2.5">
          {routes.map((route) => {
            const Icon = route.Icon;
            return (
              <div
                key={route.from}
                className={cn(
                  'rounded-lg border border-[#0b1d3a]/10 p-3.5',
                  route.active ? 'bg-[#eef3ff]/80 border-[#5b7cf0]/30' : 'bg-white'
                )}
              >
                <div className="flex items-center justify-between gap-2 text-[12px]">
                  <span className="inline-flex items-center gap-2 font-medium text-[#0b1d3a]">
                    <Icon className="h-3.5 w-3.5 text-[#5b7cf0]" strokeWidth={1.9} />
                    {route.from}
                  </span>
                  <span className="text-[11px] font-medium text-[#0b1d3a]/55">
                    {route.kind}
                  </span>
                </div>
                <div className="mt-2 flex items-center justify-between gap-2 rounded-md border border-[#0b1d3a]/10 bg-white px-3 py-2 font-mono text-[11.5px] font-medium text-[#0b1d3a]">
                  <span className="inline-flex min-w-0 items-center gap-2">
                    <Link2 className="h-3.5 w-3.5 shrink-0 text-[#5b7cf0]" strokeWidth={2} />
                    <span className="truncate">{route.target}</span>
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#0b1d3a]/35" strokeWidth={2} />
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-between border-t border-[#0b1d3a]/8 pt-3 text-[11.5px] text-[#0b1d3a]/55">
          <span>No dead ends or placeholder links</span>
          <span className="font-medium text-[#0b1d3a]">Cross-platform</span>
        </div>
      </div>
    </div>
  );
}

function ReplyDraftPanel() {
  const tones = ['Auto', 'Concise', 'Warm', 'Executive'];

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#f6f8fc] text-[#0b1d3a]">
      <ExecutiveFrameHeader section="Drafted Reply" meta="Step 4 of 5" />

      <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
        <div className="my-auto flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {tones.map((tone, idx) => (
                <span
                  key={tone}
                  className={cn(
                    'rounded-md px-2.5 py-1 text-[11px] font-medium',
                    idx === 2
                      ? 'bg-[#0b1d3a] text-white'
                      : 'border border-[#0b1d3a]/10 bg-white text-[#1d2f4f]/70'
                  )}
                >
                  {tone}
                </span>
              ))}
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#5b7cf0]">
              <Sparkles className="h-3.5 w-3.5" strokeWidth={2} />
              Matched to LinkedIn
            </span>
          </div>

          <div className="rounded-lg border border-[#0b1d3a]/10 bg-white p-4">
            <div className="mb-1.5 flex items-center justify-between text-[11.5px]">
              <span className="font-medium text-[#0b1d3a]/55">Drafted High-EQ Reply</span>
              <span className="inline-flex items-center gap-1 font-medium text-[#0b1d3a]">
                <Copy className="h-3 w-3 text-[#5b7cf0]" /> Ready
              </span>
            </div>
            <p className="m-0 text-[13px] leading-relaxed text-[#1d2f4f]">
              Hi Sarah — thank you so much for reaching out! I would love to speak about the
              Systems &amp; AI Infrastructure team. Thursday at 2:00 PM PT works great on my end.
              Looking forward to connecting!
            </p>
          </div>

          <div className="flex items-center gap-2 text-[11.5px] text-[#1d2f4f]/75">
            <Check className="h-3.5 w-3.5 shrink-0 text-[#5b7cf0]" strokeWidth={2.4} />
            <span>Formal &amp; warm for LinkedIn/Gmail · punchier for Discord</span>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-[#0b1d3a]/8 pt-3 text-[11.5px] text-[#0b1d3a]/55">
          <span>Editable before copying into any app</span>
          <span className="font-medium text-[#0b1d3a]">Ask Glint to refine</span>
        </div>
      </div>
    </div>
  );
}

function RadarQueuePanel() {
  const queue = [
    {
      name: 'Sarah Chen',
      meta: 'NVIDIA · LinkedIn',
      intent: 'Summer SWE Intern Interview Invite',
      p: 'P5',
      color: 'text-[#b91c1c]',
      avatar: 'glint-av-1',
      active: true,
      done: false,
    },
    {
      name: 'Prof. David Okafor',
      meta: 'Stanford AI Lab · Gmail',
      intent: 'Paid Undergraduate Research Assistantship',
      p: 'P4',
      color: 'text-[#c2410c]',
      avatar: 'glint-av-3',
      active: false,
      done: false,
    },
    {
      name: 'Maya Patel',
      meta: 'Cronda · Discord',
      intent: 'TreeHacks AI Track Backend Invite',
      p: 'P3',
      color: 'text-[#5b7cf0]',
      avatar: 'glint-av-4',
      active: false,
      done: true,
    },
  ];

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#f6f8fc] text-[#0b1d3a]">
      <ExecutiveFrameHeader section="Active Priority Feed" meta="3 signals · 2 Executive" />

      <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
        <div className="my-auto flex flex-col gap-2.5">
          <div className="flex items-center justify-between text-[11.5px] text-[#0b1d3a]/60">
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-[#0b1d3a] px-2.5 py-0.5 font-medium text-white">
                All
              </span>
              <span>LinkedIn</span>
              <span>Gmail</span>
              <span>Discord</span>
            </div>
            <span className="font-medium text-[#5b7cf0]">P4–5 Only</span>
          </div>

          <div className="overflow-hidden rounded-lg border border-[#0b1d3a]/10 bg-white divide-y divide-[#0b1d3a]/6">
            {queue.map((item) => (
              <div
                key={item.name}
                className={cn(
                  'px-4 py-3',
                  item.active && 'bg-[#eef3ff]',
                  item.done && 'opacity-60'
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className={cn('glint-avatar h-8 w-8 shrink-0', item.avatar)} />
                    <div className="min-w-0">
                      <div className="truncate text-[13px] font-medium text-[#0b1d3a]">
                        {item.name}
                      </div>
                      <div className="truncate text-[11px] text-[#0b1d3a]/55">{item.meta}</div>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className={cn('text-[11.5px] font-semibold tabular-nums', item.color)}>
                      {item.p}
                    </span>
                    <CheckCircle2
                      className={cn(
                        'h-4 w-4',
                        item.done ? 'text-[#5b7cf0]' : 'text-[#0b1d3a]/20'
                      )}
                      strokeWidth={2}
                    />
                  </div>
                </div>
                <div className="mt-1.5 truncate text-[12px] text-[#1d2f4f]/80">{item.intent}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-[#0b1d3a]/8 pt-3 text-[11.5px] text-[#0b1d3a]/55">
          <span>Cloud-synced when signed in</span>
          <span className="font-medium text-[#0b1d3a]">Step 5 of 5</span>
        </div>
      </div>
    </div>
  );
}

const DEFAULT_GLINT_ITEMS: FeatureItem[] = [
  {
    title: 'Scan messy screenshots, instantly.',
    alt: 'Drop a LinkedIn DM, Gmail thread, or Discord ping — Glint strips browser chrome and isolates the message that matters.',
    content: <ScanIsolationPanel />,
  },
  {
    title: 'Score urgency from 1 to 5.',
    alt: 'Separates critical interview deadlines (P5) and recruiter outreach (P4) from everyday student chatter.',
    content: <UrgencyScoringPanel />,
  },
  {
    title: 'Resolve hidden shadow links.',
    alt: 'Extracts visible emails and handles verbatim, or infers realistic cross-platform routing addresses.',
    content: <ShadowLinkPanel />,
  },
  {
    title: 'Draft high-EQ, platform-native replies.',
    alt: 'Formal and warm for LinkedIn and Gmail, punchy for Discord — refine tone anytime with Ask Glint.',
    content: <ReplyDraftPanel />,
  },
  {
    title: 'Sync every signal to your Radar Queue.',
    alt: 'Filter by platform or Executive Action (P4–5), mark replies resolved, and pick up seamlessly across devices.',
    content: <RadarQueuePanel />,
  },
];

export interface FeaturesWithPanelProps {
  id?: string;
  eyebrow?: string;
  heading?: string;
  description?: string;
  items?: FeatureItem[];
  className?: string;
}

export default function FeaturesWithPanel({
  id = 'features',
  eyebrow = 'How Glint works',
  heading = 'Everything buried in screenshots.',
  description = 'Five steps from a forgotten DM to a confident, timely follow-up.',
  items = DEFAULT_GLINT_ITEMS,
  className,
}: FeaturesWithPanelProps) {
  const [active, setActive] = React.useState(0);
  const safeActive = active < items.length ? active : 0;

  return (
    <section
      id={id}
      className={cn(
        'glint-surface-white relative w-full border-t border-[#0b1d3a]/8 py-20 md:py-24',
        className
      )}
    >
      <div className="mx-auto w-full px-[var(--gut)]">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-2 lg:items-start lg:gap-16">
          <div>
            <TextReveal
              as="span"
              className="mb-3 inline-block text-xs font-medium uppercase tracking-[0.12em] text-[#5b7cf0]"
              per="line"
              preset="slide"
            >
              {eyebrow}
            </TextReveal>

            <TextReveal
              as="h2"
              className="m-0 text-[clamp(30px,3.6vw,50px)] font-normal leading-[1.06] tracking-[-0.03em] text-[#0b1d3a]"
              per="line"
              preset="slide"
            >
              {heading}
            </TextReveal>

            <p className="mt-3 mb-9 max-w-md text-[16px] leading-relaxed text-[#1d2f4f]/75">
              {description}
            </p>

            <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
              {items.map((item, index) => {
                const isActive = safeActive === index;
                return (
                  <motion.li
                    key={item.title}
                    initial={{ opacity: 0, y: 12 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 'some' }}
                    transition={{
                      duration: 0.38,
                      delay: index * 0.04,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    onClick={() => setActive(index)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setActive(index);
                      }
                    }}
                    className={cn(
                      'flex cursor-pointer flex-col rounded-xl px-4 py-4 transition-[background-color,border-color,box-shadow] duration-150 lg:flex-row lg:items-start lg:gap-4',
                      isActive
                        ? 'bg-[#eef3ff] ring-1 ring-[#5b7cf0]/35'
                        : 'ring-1 ring-transparent hover:bg-[#f6f8fc]'
                    )}
                  >
                    <div className="flex w-full flex-row items-start gap-4 lg:contents">
                      <span
                        className={cn(
                          'mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums transition-colors duration-200',
                          isActive
                            ? 'bg-[#0b1d3a] text-[#2fe0d0]'
                            : 'bg-[#eef2f8] text-[#1d2f4f]/65'
                        )}
                      >
                        {index + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <span
                          className={cn(
                            'block text-[15px] font-medium leading-snug transition-colors duration-200',
                            isActive ? 'text-[#0b1d3a]' : 'text-[#1d2f4f]/70'
                          )}
                        >
                          {item.title}
                        </span>
                        {item.alt && (
                          <span
                            className={cn(
                              'mt-1 block text-[13px] leading-relaxed transition-colors duration-200',
                              isActive ? 'text-[#1d2f4f]/80' : 'text-[#1d2f4f]/50'
                            )}
                          >
                            {item.alt}
                          </span>
                        )}
                      </div>
                    </div>

                    <AnimatePresence initial={false}>
                      {isActive && (
                        <motion.div
                          initial={{ opacity: 0, y: -6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -6 }}
                          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                          className="w-full overflow-hidden transform-gpu will-change-transform lg:hidden"
                        >
                          <Card className="relative mt-4 aspect-4/3 w-full overflow-hidden border-[#0b1d3a]/10 bg-[#f6f8fc] p-0 shadow-sm">
                            <div className="absolute inset-0">
                              <FeatureMedia content={item.content} alt={item.alt} />
                            </div>
                          </Card>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.li>
                );
              })}
            </ul>
          </div>

          <div className="sticky top-24 hidden transform-gpu isolate [backface-visibility:hidden] lg:block">
            <Card className="relative aspect-4/3 w-full overflow-hidden border-[#0b1d3a]/10 bg-[#f6f8fc] p-0 shadow-[0_24px_56px_-26px_rgba(11,29,58,0.22)]">
              <AnimatePresence mode="wait">
                <motion.div
                  key={safeActive}
                  initial={{ opacity: 0, y: 12, scale: 0.985 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -8, scale: 0.985 }}
                  transition={{ duration: 0.32, ease: [0.4, 0, 0.2, 1] }}
                  className="absolute inset-0"
                >
                  <FeatureMedia
                    content={items[safeActive].content}
                    alt={items[safeActive].alt}
                  />
                </motion.div>
              </AnimatePresence>
            </Card>
          </div>
        </div>
      </div>
    </section>
  );
}
