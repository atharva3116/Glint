'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  Check,
  Copy,
  FileInput,
  Loader2,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { AgentDock } from '@/components/ui/agent-dock';
import type { GlintAnalysis } from '@/lib/types';

export interface ActiveScanContext {
  person: GlintAnalysis['person'];
  role: GlintAnalysis['role'];
  company: GlintAnalysis['company'];
  platform: GlintAnalysis['platform'];
  intent: GlintAnalysis['intent'];
  priority: GlintAnalysis['priority'];
  shadow_link: GlintAnalysis['shadow_link'];
  reply: string;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

interface GlintAssistantProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contextData: ActiveScanContext | null;
  onApplyDraft?: (text: string) => void;
  seedPrompt?: { text: string; version: number } | null;
}

const FAQ_PROMPTS = [
  'What problem does GLINT solve?',
  'How does the 5-step AI pipeline work?',
  'What is a Shadow Link?',
  'Why was the UI designed this way?',
];

const CONTEXT_PROMPTS = [
  'Make this reply shorter and more casual for Discord',
  'Make my draft sound warmer and more confident',
  'They have not replied in 3 days — should I double message?',
];

function makeId(prefix: string) {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Renders simple **bold**, `inline code`, bullet lists, and paragraphs
 * using safe React elements only (no raw HTML injection).
 */
function renderInlineTokens(text: string, keyPrefix: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null = regex.exec(text);
  let idx = 0;

  while (match !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={`${keyPrefix}-b-${idx}`} className="font-semibold text-white">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code
          key={`${keyPrefix}-c-${idx}`}
          className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[11.5px] text-[#8fe6f4]"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    lastIndex = match.index + token.length;
    idx += 1;
    match = regex.exec(text);
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

function FormattedMessage({ text }: { text: string }) {
  const blocks = text.split(/\n{2,}/).filter((b) => b.trim().length > 0);
  return (
    <div className="flex flex-col gap-2 text-[13px] leading-relaxed text-neutral-200">
      {blocks.map((block, bIdx) => {
        const lines = block.split('\n').filter((l) => l.trim().length > 0);
        const isBulletList = lines.length > 0 && lines.every((l) => /^\s*([-*]|\d+\.)\s+/.test(l));

        if (isBulletList) {
          return (
            <ul key={`bl-${bIdx}`} className="m-0 flex list-disc flex-col gap-1 pl-4">
              {lines.map((line, lIdx) => {
                const cleaned = line.replace(/^\s*([-*]|\d+\.)\s+/, '');
                return (
                  <li key={`li-${bIdx}-${lIdx}`}>
                    {renderInlineTokens(cleaned, `li-${bIdx}-${lIdx}`)}
                  </li>
                );
              })}
            </ul>
          );
        }

        return (
          <p key={`p-${bIdx}`} className="m-0 whitespace-pre-wrap">
            {renderInlineTokens(block.trim(), `p-${bIdx}`)}
          </p>
        );
      })}
    </div>
  );
}

/**
 * Extracts a clean draft snippet if the user wants to push an assistant response
 * into the GlintScanner reply box. Strips outer quotes when present.
 */
function extractDraftCandidate(text: string): string {
  const quoted = text.match(/["“]([^"”]{25,})["”]/);
  if (quoted && quoted[1]) return quoted[1].trim();
  const paragraphs = text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (paragraphs.length > 1) {
    return paragraphs[paragraphs.length - 1].replace(/^["“]|["”]$/g, '').trim();
  }
  return text.trim();
}

export default function GlintAssistant({
  open,
  onOpenChange,
  contextData,
  onApplyDraft,
  seedPrompt,
}: GlintAssistantProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [appliedId, setAppliedId] = useState<string | null>(null);

  const listEndRef = useRef<HTMLDivElement | null>(null);
  const lastSeedVersionRef = useRef<number>(0);

  useEffect(() => {
    if (!open || messages.length === 0) return;
    const id = window.requestAnimationFrame(() => {
      listEndRef.current?.scrollIntoView({ behavior: 'auto', block: 'end' });
    });
    return () => window.cancelAnimationFrame(id);
  }, [open, messages.length, busy, error]);

  useEffect(() => {
    if (!seedPrompt || seedPrompt.version === lastSeedVersionRef.current) return;
    lastSeedVersionRef.current = seedPrompt.version;
    const t = window.setTimeout(() => {
      setInput(seedPrompt.text);
      onOpenChange(true);
    }, 0);
    return () => window.clearTimeout(t);
  }, [seedPrompt, onOpenChange]);

  const sendMessage = async (rawText: string, baseHistory?: ChatMessage[]) => {
    const clean = rawText.trim();
    if (!clean || busy) return;

    const userMsg: ChatMessage = { id: makeId('u'), role: 'user', content: clean };
    const nextHistory = [...(baseHistory ?? messages), userMsg];
    setMessages(nextHistory);
    setInput('');
    setError(null);
    setBusy(true);
    if (!open) onOpenChange(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextHistory.map((m) => ({ role: m.role, content: m.content })),
          contextData,
        }),
      });

      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          typeof payload?.error === 'string' && payload.error
            ? payload.error
            : 'Could not reach GLINT right now.'
        );
      }

      const replyText = typeof payload?.reply === 'string' ? payload.reply.trim() : '';
      if (!replyText) {
        throw new Error('GLINT returned an empty reply. Please try again.');
      }

      setMessages((prev) => [...prev, { id: makeId('a'), role: 'assistant', content: replyText }]);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please retry.');
    } finally {
      setBusy(false);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1500);
    } catch {
      // Clipboard blocked
    }
  };

  const handleApply = (id: string, text: string) => {
    if (!onApplyDraft) return;
    onApplyDraft(extractDraftCandidate(text));
    setAppliedId(id);
    window.setTimeout(() => setAppliedId((curr) => (curr === id ? null : curr)), 1600);
  };

  const handleRetry = () => {
    if (busy) return;
    let lastIdx = -1;
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].role === 'user') {
        lastIdx = i;
        break;
      }
    }
    if (lastIdx < 0) return;
    const lastUser = messages[lastIdx];
    const baseHistory = messages.slice(0, lastIdx);
    void sendMessage(lastUser.content, baseHistory);
  };

  const prompts = contextData ? [...CONTEXT_PROMPTS, ...FAQ_PROMPTS.slice(0, 2)] : FAQ_PROMPTS;

  const idleStatus = contextData
    ? `Linked · ${contextData.person}`
    : 'Your social radar';

  const avatarEmblem = (
    <div
      aria-hidden="true"
      className="relative flex size-9 shrink-0 items-center justify-center rounded-full"
    >
      <svg
        width="36"
        height="36"
        viewBox="0 0 22 22"
        fill="none"
        className="size-9 shrink-0"
        aria-hidden="true"
      >
        <circle cx="11" cy="11" r="11" fill="#5b7cf0" />
        <path
          d="M4 9.5c2.3-1.6 4.7-1.6 7 0s4.7 1.6 7 0"
          stroke="#fff"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <path
          d="M4 13.5c2.3-1.6 4.7-1.6 7 0s4.7 1.6 7 0"
          stroke="#fff"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
      <span
        className={`absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full border-2 border-[#0b1d3a] ${
          busy ? 'bg-[#5b7cf0] animate-pulse' : 'bg-[#2fe0d0] shadow-[0_0_8px_rgba(47,224,208,0.7)]'
        }`}
      />
    </div>
  );

  const conversationContent = (
    <div className="flex max-h-[min(390px,54vh)] flex-col">
      {/* Slim header / context row */}
      <div className="flex items-center justify-between gap-2 px-2 pb-2 pt-1 text-[11.5px] text-neutral-400">
        <span className="truncate">
          {contextData ? (
            <>
              <span className="font-medium capitalize text-[#8fe6f4]">
                {contextData.platform}
              </span>{' '}
              · P{contextData.priority} · {contextData.intent}
            </>
          ) : (
            'Career copilot & pitch FAQ'
          )}
        </span>

        {messages.length > 0 && (
          <button
            aria-label="Clear conversation"
            className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md border-0 bg-transparent px-1.5 py-0.5 text-[11px] text-neutral-400 transition-colors hover:bg-white/10 hover:text-white"
            onClick={() => {
              setMessages([]);
              setError(null);
            }}
            title="Clear conversation"
            type="button"
          >
            <Trash2 className="size-3" strokeWidth={2} />
            Clear
          </button>
        )}
      </div>

      {/* Scrollable thread */}
      <div className="flex flex-1 flex-col gap-2.5 overflow-y-auto px-1.5 pb-1.5 pt-1">
        {messages.length === 0 ? (
          <div className="flex flex-col gap-1.5 py-1">
            {prompts.map((prompt) => (
              <button
                key={prompt}
                className="w-full cursor-pointer rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-left text-[12.5px] text-neutral-200 transition-colors hover:border-[#2fe0d0]/40 hover:bg-white/[0.09] hover:text-white"
                onClick={() => void sendMessage(prompt)}
                type="button"
              >
                {prompt}
              </button>
            ))}
          </div>
        ) : (
          messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <motion.div
                key={msg.id}
                animate={{ opacity: 1, y: 0 }}
                className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                initial={{ opacity: 0, y: 6 }}
                transition={{ duration: 0.16 }}
              >
                <div
                  className={`max-w-[90%] rounded-2xl px-3 py-2 ${
                    isUser
                      ? 'rounded-br-sm bg-[#5b7cf0] text-[13px] leading-relaxed text-white'
                      : 'rounded-bl-sm border border-white/10 bg-white/[0.06] text-neutral-100'
                  }`}
                >
                  {isUser ? (
                    <p className="m-0 whitespace-pre-wrap">{msg.content}</p>
                  ) : (
                    <FormattedMessage text={msg.content} />
                  )}
                </div>

                {!isUser && (
                  <div className="mt-1 flex items-center gap-3 px-1">
                    <button
                      className="inline-flex cursor-pointer items-center gap-1 border-0 bg-transparent p-0 text-[11px] text-neutral-400 transition-colors hover:text-white"
                      onClick={() => void handleCopy(msg.id, msg.content)}
                      type="button"
                    >
                      {copiedId === msg.id ? (
                        <>
                          <Check className="size-3 text-[#2fe0d0]" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="size-3" /> Copy
                        </>
                      )}
                    </button>

                    {contextData && onApplyDraft && (
                      <button
                        className="inline-flex cursor-pointer items-center gap-1 border-0 bg-transparent p-0 text-[11px] font-medium text-[#8fe6f4] transition-colors hover:text-[#2fe0d0]"
                        onClick={() => handleApply(msg.id, msg.content)}
                        type="button"
                      >
                        {appliedId === msg.id ? (
                          <>
                            <Check className="size-3 text-[#2fe0d0]" /> Applied to draft
                          </>
                        ) : (
                          <>
                            <FileInput className="size-3" /> Use as draft
                          </>
                        )}
                      </button>
                    )}
                  </div>
                )}
              </motion.div>
            );
          })
        )}

        {busy && (
          <div className="inline-flex items-center gap-2 self-start rounded-2xl rounded-bl-sm border border-white/10 bg-white/[0.06] px-3 py-2 text-[12px] text-neutral-300">
            <Loader2 className="size-3.5 animate-spin text-[#2fe0d0]" />
            <span>Thinking…</span>
          </div>
        )}

        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-red-400/30 bg-red-500/10 p-2.5 text-[12px] text-red-200">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-red-300" strokeWidth={2} />
            <div className="min-w-0 flex-1">
              <div>{error}</div>
              <button
                className="mt-1 inline-flex cursor-pointer items-center gap-1 border-0 bg-transparent p-0 text-[11.5px] font-medium text-red-200 underline hover:text-white"
                onClick={handleRetry}
                type="button"
              >
                <RotateCcw className="size-3" /> Retry
              </button>
            </div>
          </div>
        )}

        <div ref={listEndRef} />
      </div>
    </div>
  );

  return (
    <div className="fixed bottom-4 left-4 right-4 z-[75] flex justify-end pointer-events-none sm:left-auto sm:right-5 sm:bottom-5">
      <AgentDock
        agentName="Ask Glint"
        avatar={avatarEmblem}
        className="pointer-events-auto relative w-fit"
        compactCollapsed
        expandedAgentName="Glint"
        expandedContent={conversationContent}
        idleStatus={idleStatus}
        isWorking={busy}
        onMessageSubmit={(msg) => sendMessage(msg)}
        onOpenChange={onOpenChange}
        onValueChange={setInput}
        open={open}
        placeholder={
          contextData
            ? 'Ask to shorten, shift tone, or strategize…'
            : 'Ask anything about Glint…'
        }
        showVoice={false}
        value={input}
        workingStatus="Thinking…"
      />
    </div>
  );
}
