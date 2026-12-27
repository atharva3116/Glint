'use client';

import React, { useState } from 'react';
import { Check, Copy, Link2, Mail, MessageSquare, ShieldAlert } from 'lucide-react';
import { ContainerScroll } from '@/components/ui/container-scroll-animation';
import { LiquidButton } from '@/components/ui/liquid-glass-button';
import ScrollRevealHeading from '@/components/ScrollRevealHeading';
import { TextReveal } from '@/components/ui/text-reveal';

interface PreviewItem {
  id: string;
  person: string;
  role: string;
  company: string;
  platform: 'LinkedIn' | 'Gmail' | 'Discord';
  priority: number;
  intent: string;
  shadowLink: string;
  reply: string;
  avatarClass: string;
}

const PREVIEW_SIGNALS: PreviewItem[] = [
  {
    id: 'sarah',
    person: 'Sarah Chen',
    role: 'University Recruiter',
    company: 'NVIDIA',
    platform: 'LinkedIn',
    priority: 5,
    intent: 'Summer SWE Intern Interview Invite',
    shadowLink: 'sarah.chen@nvidia.com',
    reply:
      'Hi Sarah — thank you so much for reaching out! I would love to speak about the Systems & AI Infrastructure team. Thursday at 2:00 PM PT works great on my end. Looking forward to connecting!',
    avatarClass: 'glint-av-1',
  },
  {
    id: 'david',
    person: 'Prof. David Okafor',
    role: 'Associate Professor',
    company: 'Stanford AI Lab',
    platform: 'Gmail',
    priority: 4,
    intent: 'Paid Undergraduate Research Assistantship',
    shadowLink: 'd.okafor@stanford-lab.edu',
    reply:
      'Dear Prof. Okafor, thank you for reading my quantization write-up. I am very interested in joining the Fall Vision Lab and contributing to the ICML workshop submission. I will send my CV before Friday morning.',
    avatarClass: 'glint-av-3',
  },
  {
    id: 'maya',
    person: 'Maya Patel',
    role: 'Product Engineer',
    company: 'Cronda',
    platform: 'Discord',
    priority: 3,
    intent: 'TreeHacks AI Track Backend Invite',
    shadowLink: '@maya.builds',
    reply:
      'Hey Maya! Thanks for the invite — definitely down to help wire the FastAPI + vision pipeline this weekend. Drop the repo/server link whenever you are ready!',
    avatarClass: 'glint-av-4',
  },
];

export function GlintScrollShowcase() {
  const [selectedId, setSelectedId] = useState<string>(PREVIEW_SIGNALS[0].id);
  const [copied, setCopied] = useState(false);

  const selected = PREVIEW_SIGNALS.find((s) => s.id === selectedId) || PREVIEW_SIGNALS[0];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(selected.reply);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <section id="showcase" className="glint-surface-white border-t border-[#0b1d3a]/8">
      <ContainerScroll
        titleComponent={
          <div className="flex flex-col items-center">
            <TextReveal
              as="span"
              className="inline-block text-xs font-medium tracking-[0.12em] uppercase text-[#5b7cf0] mb-3"
              per="line"
              preset="slide"
            >
              Executive View
            </TextReveal>
            <ScrollRevealHeading
              lines={['Every missed signal,', 'ranked in one frame']}
              className="text-[clamp(30px,3.6vw,52px)] font-normal leading-[1.06] tracking-[-0.035em] text-[#0b1d3a] m-0"
            />
            <TextReveal
              as="p"
              className="text-[16px] text-[#1d2f4f]/75 max-w-xl mt-4 mb-0 leading-relaxed"
              delay={0.06}
              per="line"
              preset="slide"
            >
              Click any sender inside the command view to inspect extracted urgency, shadow links, and platform-native replies.
            </TextReveal>
          </div>
        }
      >
        <div className="h-full w-full flex flex-col bg-[#f6f8fc] text-[#0b1d3a] overflow-hidden">
          <div className="h-12 px-5 bg-white border-b border-[#0b1d3a]/10 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2.5 text-sm">
              <span className="w-5 h-5 rounded-full bg-[#5b7cf0] text-white text-[11px] font-semibold grid place-items-center">
                G
              </span>
              <span className="font-medium tracking-[-0.01em]">Glint Social Radar</span>
              <span className="text-[#0b1d3a]/30">/</span>
              <span className="text-[#0b1d3a]/60">Active Priority Feed</span>
            </div>
            <div className="text-xs text-[#0b1d3a]/55 tabular-nums hidden sm:block">
              3 signals queued · 2 Executive Action
            </div>
          </div>

          <div className="flex-1 grid grid-cols-1 md:grid-cols-12 min-h-0">
            <div className="md:col-span-5 border-r border-[#0b1d3a]/10 bg-white overflow-y-auto divide-y divide-[#0b1d3a]/6">
              {PREVIEW_SIGNALS.map((item) => {
                const active = item.id === selectedId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(item.id);
                      setCopied(false);
                    }}
                    className={`w-full text-left px-5 py-4 border-0 cursor-pointer transition-colors ${
                      active ? 'bg-[#eef3ff]' : 'bg-white hover:bg-[#f6f8fc]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className={`glint-avatar ${item.avatarClass} w-9 h-9`} />
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-[#0b1d3a] truncate">{item.person}</div>
                          <div className="text-xs text-[#0b1d3a]/55 truncate">
                            {item.company} · {item.platform}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`text-xs font-semibold tabular-nums shrink-0 ${
                          item.priority >= 5
                            ? 'text-[#b91c1c]'
                            : item.priority === 4
                              ? 'text-[#c2410c]'
                              : 'text-[#5b7cf0]'
                        }`}
                      >
                        P{item.priority}
                      </span>
                    </div>
                    <div className="mt-2 text-[13px] text-[#1d2f4f]/85 truncate">{item.intent}</div>
                  </button>
                );
              })}
            </div>

            <div className="md:col-span-7 p-6 flex flex-col justify-between bg-[#f6f8fc] overflow-y-auto">
              <div>
                {selected.priority >= 4 && (
                  <div className="mb-4 px-3.5 py-2.5 bg-[#0e1f3d] text-white text-xs font-medium flex items-center justify-between rounded-lg">
                    <span className="inline-flex items-center gap-2">
                      <ShieldAlert className="w-4 h-4 text-[#2fe0d0]" strokeWidth={1.9} />
                      Executive Action Flagged
                    </span>
                    <span className="tabular-nums text-[#8fe6f4]">Urgency {selected.priority} / 5</span>
                  </div>
                )}

                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="text-xs text-[#0b1d3a]/55">
                      {selected.platform} · {selected.company}
                    </div>
                    <h3 className="m-0 mt-1 text-2xl font-medium tracking-[-0.02em] text-[#0b1d3a]">
                      {selected.person}
                    </h3>
                    <div className="text-sm text-[#1d2f4f]/75">{selected.role}</div>
                  </div>
                  <span className="w-9 h-9 rounded-full bg-white border border-[#0b1d3a]/10 grid place-items-center text-[#5b7cf0] shrink-0">
                    {selected.platform === 'Gmail' ? (
                      <Mail className="w-4 h-4" strokeWidth={1.8} />
                    ) : (
                      <MessageSquare className="w-4 h-4" strokeWidth={1.8} />
                    )}
                  </span>
                </div>

                <div className="mt-4 px-3.5 py-3 bg-white border border-[#0b1d3a]/10 rounded-lg flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 text-xs text-[#0b1d3a]/60">
                    <Link2 className="w-3.5 h-3.5 text-[#5b7cf0]" strokeWidth={2} />
                    Shadow Link
                  </span>
                  <span className="font-mono text-xs font-medium text-[#0b1d3a] truncate">
                    {selected.shadowLink}
                  </span>
                </div>

                <div className="mt-3.5 p-4 bg-white border border-[#0b1d3a]/10 rounded-lg">
                  <div className="text-xs font-medium text-[#0b1d3a]/55 mb-1.5">
                    Drafted High-EQ Reply
                  </div>
                  <p className="m-0 text-[13.5px] leading-relaxed text-[#1d2f4f]">{selected.reply}</p>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between gap-3">
                <span className="text-xs text-[#0b1d3a]/55">
                  Matched to {selected.platform} etiquette
                </span>
                <LiquidButton
                  type="button"
                  variant={copied ? 'success' : 'dark'}
                  size="sm"
                  onClick={() => void handleCopy()}
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5" strokeWidth={2.3} /> Copied Reply
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" strokeWidth={1.9} /> Copy Reply
                    </>
                  )}
                </LiquidButton>
              </div>
            </div>
          </div>
        </div>
      </ContainerScroll>
    </section>
  );
}
