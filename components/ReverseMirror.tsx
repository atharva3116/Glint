'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Eye,
  FileJson,
  Flag,
  Loader2,
  ScanEye,
  Sparkles,
  Target,
  Upload,
} from 'lucide-react';
import {
  generateSampleProfileDataUrl,
  SAMPLE_PROFILE_SCENARIOS,
  type SampleProfileScenario,
} from '@/lib/sample-resumes';
import { LiquidButton } from '@/components/ui/liquid-glass-button';
import ScrollRevealHeading from '@/components/ScrollRevealHeading';
import { TextReveal } from '@/components/ui/text-reveal';
import type { ReverseMirrorAudit } from '@/lib/types';

function scoreTier(score: number) {
  if (score >= 82) return { label: 'Recruiter-ready', color: '#0f766e', bar: '#2fe0d0' };
  if (score >= 65) return { label: 'Competitive', color: '#3f7cff', bar: '#5b7cf0' };
  if (score >= 48) return { label: 'Needs polish', color: '#c2410c', bar: '#f97316' };
  return { label: 'Early draft', color: '#b91c1c', bar: '#ef4444' };
}

export default function ReverseMirror() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [targetRole, setTargetRole] = useState('Software Engineer Intern');
  const [previewUrl, setPreviewUrl] = useState('');
  const [sourceLabel, setSourceLabel] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [auditing, setAuditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [audit, setAudit] = useState<ReverseMirrorAudit | null>(null);
  const [editableAbout, setEditableAbout] = useState('');
  const [viewMode, setViewMode] = useState<'audit' | 'json'>('audit');
  const [copiedKey, setCopiedKey] = useState<'headline' | 'about' | 'json' | null>(null);

  const runAudit = async (
    dataUrl: string,
    mimeType: string,
    label: string,
    roleOverride?: string
  ) => {
    setError(null);
    setAuditing(true);
    setPreviewUrl(dataUrl);
    setSourceLabel(label);

    try {
      const res = await fetch('/api/reverse-mirror', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: dataUrl,
          mimeType,
          targetRole: (roleOverride ?? targetRole).trim(),
        }),
      });

      const payload = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(payload?.error || 'Could not complete Reverse Mirror audit.');
      }

      const data = payload as ReverseMirrorAudit;
      setAudit(data);
      setEditableAbout(data.about_section_draft);
      setViewMode('audit');
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Audit failed. Please try another screenshot.'
      );
    } finally {
      setAuditing(false);
    }
  };

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please select a PNG, JPG, WebP, or GIF screenshot.');
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      setError('Image is larger than 6 MB. Please crop or compress the screenshot.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        void runAudit(reader.result, file.type, file.name);
      }
    };
    reader.onerror = () => setError('Could not read the selected image.');
    reader.readAsDataURL(file);
  };

  const handleSample = (scenario: SampleProfileScenario) => {
    const dataUrl = generateSampleProfileDataUrl(scenario.id);
    if (!dataUrl) return;
    setTargetRole(scenario.defaultTargetRole);
    void runAudit(dataUrl, 'image/png', `${scenario.title} (sample)`, scenario.defaultTargetRole);
  };

  const handleCopy = async (key: 'headline' | 'about' | 'json', text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((curr) => (curr === key ? null : curr)), 1600);
    } catch {
      // Clipboard blocked
    }
  };

  const jsonOutput = useMemo(() => {
    if (!audit) return '';
    return JSON.stringify(
      {
        first_impression: audit.first_impression,
        red_flags: audit.red_flags,
        headline_rewrite: audit.headline_rewrite,
        about_section_draft: editableAbout,
        missing_skills: audit.missing_skills,
        confidence_score: audit.confidence_score,
      },
      null,
      2
    );
  }, [audit, editableAbout]);

  const tier = audit ? scoreTier(audit.confidence_score) : null;

  return (
    <section
      id="reverse-mirror"
      className="glint-surface-white py-14 md:py-16 px-[var(--gut)] border-t border-[#0b1d3a]/8"
    >
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-10 border-b border-[#0b1d3a]/10">
        <div>
          <TextReveal
            as="span"
            className="inline-block text-xs font-medium tracking-[0.12em] uppercase text-[#5b7cf0]"
            per="line"
            preset="slide"
          >
            Reverse Mirror
          </TextReveal>
          <ScrollRevealHeading
            lines={['See your profile', 'the way recruiters do.']}
            className="mt-2.5 text-[clamp(30px,3.6vw,50px)] font-normal leading-[1.06] tracking-[-0.035em] text-[#0b1d3a] m-0"
          />
        </div>
        <TextReveal
          as="p"
          className="m-0 text-[16px] leading-relaxed text-[#1d2f4f]/75 max-w-md"
          delay={0.06}
          per="line"
          preset="slide"
        >
          Upload your LinkedIn profile or resume screenshot for a tactical 6-second recruiter audit — headline rewrite, red flags, missing skills, and a calibrated appeal score.
        </TextReveal>
      </div>

      {/* Main Split Grid */}
      <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Target role + Upload + Samples */}
        <div className="lg:col-span-5 flex flex-col gap-5">
          <div className="rounded-2xl bg-white border border-[#0b1d3a]/10 p-5">
            <label
              htmlFor="reverse-mirror-role"
              className="flex items-center gap-1.5 text-xs font-medium text-[#1d2f4f]/70 mb-2"
            >
              <Target className="w-3.5 h-3.5 text-[#5b7cf0]" strokeWidth={2} />
              Target role (for missing-skills calibration)
            </label>
            <input
              id="reverse-mirror-role"
              type="text"
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              placeholder="e.g. Software Engineer Intern, Product Analyst"
              className="w-full rounded-xl border border-[#0b1d3a]/12 bg-[#f6f8fc] px-3.5 py-2.5 text-sm text-[#0b1d3a] placeholder:text-[#1d2f4f]/55 focus:outline-none focus:border-[#5b7cf0]"
            />
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              handleFile(e.dataTransfer.files?.[0]);
            }}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            data-dragging={isDragging ? 'true' : undefined}
            className={`glint-mirror-dropzone rounded-2xl border-2 border-dashed transition-colors cursor-pointer p-6 min-h-[240px] flex flex-col items-center justify-center text-center ${
              isDragging
                ? 'border-[#5b7cf0] bg-[#eef3ff]'
                : 'border-slate-300/95 bg-slate-50/80 hover:border-[#5b7cf0] hover:bg-blue-50/45'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="hidden"
              onChange={(e) => {
                handleFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />

            {previewUrl ? (
              <div className="w-full flex flex-col items-center gap-3">
                <div className="w-full aspect-video bg-white rounded-xl border border-[#0b1d3a]/10 overflow-hidden relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={previewUrl}
                    alt={sourceLabel || 'Uploaded profile or resume preview'}
                    className="w-full h-full object-contain bg-[#f8fafc]"
                  />
                  {auditing && (
                    <div className="absolute inset-0 bg-[#0e1f3d]/55 backdrop-blur-xs flex items-center justify-center">
                      <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white text-[#0b1d3a] text-sm font-medium">
                        <Loader2 className="w-4 h-4 animate-spin text-[#5b7cf0]" />
                        Running 6-second audit…
                      </span>
                    </div>
                  )}
                </div>
                <div className="w-full flex items-center justify-between gap-3 text-xs text-[#1d2f4f]/75">
                  <span className="truncate">{sourceLabel}</span>
                  <span className="font-medium text-[#5b7cf0] shrink-0">Replace image</span>
                </div>
              </div>
            ) : (
              <>
                <span className="glint-mirror-dropzone-icon w-12 h-12 rounded-full bg-white border border-[#0b1d3a]/10 grid place-items-center text-[#5b7cf0] mb-3 shadow-xs">
                  <Upload className="w-5 h-5" strokeWidth={1.8} />
                </span>
                <p className="glint-mirror-dropzone-title text-[15px] font-medium text-[#0b1d3a] m-0">
                  Drop a LinkedIn profile or resume screenshot
                </p>
                <p className="glint-mirror-dropzone-hint text-xs font-medium text-slate-500 mt-1.5 m-0">
                  PNG, JPG, WebP, or GIF up to 6 MB · Click to browse
                </p>
              </>
            )}
          </div>

          <div className="rounded-2xl bg-white border border-slate-200/90 p-5">
            <div className="text-xs font-medium text-slate-600 mb-3">
              Or audit a sample profile right now
            </div>
            <div className="grid grid-cols-1 gap-2">
              {SAMPLE_PROFILE_SCENARIOS.map((s) => (
                <LiquidButton
                  key={s.id}
                  type="button"
                  variant="default"
                  size="default"
                  disabled={auditing}
                  onClick={() => handleSample(s)}
                  className="h-auto w-full rounded-xl py-2.5 px-3.5 justify-start text-left"
                >
                  <span className="flex flex-col items-start min-w-0">
                    <span className="text-[13px] font-semibold text-slate-900 leading-snug whitespace-normal break-words">
                      {s.title}
                    </span>
                    <span className="text-[11.5px] text-slate-600 leading-snug whitespace-normal break-words font-normal">
                      {s.subtitle}
                    </span>
                  </span>
                </LiquidButton>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Structured Audit Output matching Executive View */}
        <div className="lg:col-span-7 rounded-2xl bg-[#f6f8fc] border border-[#0b1d3a]/10 overflow-hidden flex flex-col">
          {/* Top Executive Frame Header */}
          <div className="h-12 px-5 bg-white border-b border-[#0b1d3a]/10 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="w-5 h-5 rounded-full bg-[#5b7cf0] text-white text-[10.5px] font-semibold grid place-items-center shrink-0">
                G
              </span>
              <span className="font-medium text-[#0b1d3a] truncate">Glint Reverse Mirror</span>
              <span className="text-[#0b1d3a]/30">/</span>
              <span className="text-[#0b1d3a]/60 truncate">Recruiter Audit</span>
            </div>

            {audit && (
              <div className="flex items-center gap-1.5 shrink-0">
                <LiquidButton
                  type="button"
                  variant={viewMode === 'audit' ? 'dark' : 'subtle'}
                  size="xs"
                  onClick={() => setViewMode('audit')}
                >
                  Audit
                </LiquidButton>
                <LiquidButton
                  type="button"
                  variant={viewMode === 'json' ? 'dark' : 'subtle'}
                  size="xs"
                  onClick={() => setViewMode('json')}
                >
                  <FileJson className="w-3.5 h-3.5" strokeWidth={1.8} />
                  JSON
                </LiquidButton>
              </div>
            )}
          </div>

          <div className="p-5 sm:p-6 flex-1 flex flex-col">
            {error && (
              <div className="mb-4 p-3.5 rounded-xl bg-[#fef2f2] border border-[#fecaca] text-[#991b1b] text-xs flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={2} />
                <div className="min-w-0">
                  <div className="font-medium">Audit could not complete</div>
                  <div className="mt-0.5 opacity-90">{error}</div>
                </div>
              </div>
            )}

            {!audit && !auditing && (
              <div className="flex-1 flex flex-col items-center justify-center text-center py-16 px-4">
                <span className="w-12 h-12 rounded-full bg-white border border-slate-300/80 shadow-sm grid place-items-center text-[#5b7cf0] mb-4">
                  <ScanEye className="w-5 h-5" strokeWidth={1.8} />
                </span>
                <h3 className="text-xl font-semibold text-slate-900 m-0 tracking-[-0.02em]">
                  Ready for your 6-second check
                </h3>
                <p className="text-sm text-slate-600 max-w-md mt-2 mb-0 leading-relaxed">
                  Drop a LinkedIn profile or resume screenshot on the left — or run one of the sample audits — to get a blunt, encouraging recruiter teardown and copy-ready rewrites.
                </p>
              </div>
            )}

            {auditing && (
              <div className="flex-1 flex flex-col items-center justify-center text-center py-16 px-4">
                <Loader2 className="w-8 h-8 animate-spin text-[#5b7cf0] mb-4" strokeWidth={1.8} />
                <p className="text-base font-medium text-[#0b1d3a] m-0">
                  Scanning through a recruiter&apos;s eyes
                </p>
                <p className="text-xs text-[#1d2f4f]/60 mt-1.5 m-0">
                  Evaluating first impression, red flags, headline, and role fit…
                </p>
              </div>
            )}

            {audit && !auditing && viewMode === 'audit' && tier && (
              <div className="flex flex-col gap-4">
                {/* Confidence Score Banner */}
                <div className="rounded-xl bg-[#0e1f3d] p-4 text-white flex flex-col gap-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs font-medium">
                      <Eye className="w-4 h-4 text-[#2fe0d0]" strokeWidth={1.9} />
                      <span>Recruiter Appeal Confidence Score</span>
                    </div>
                    <div className="flex items-baseline gap-2 shrink-0">
                      <span className="text-[11px] text-[#8fe6f4]">{tier.label}</span>
                      <span className="text-xl font-semibold tabular-nums leading-none">
                        {audit.confidence_score}
                        <span className="text-xs font-normal text-white/55">/100</span>
                      </span>
                    </div>
                  </div>
                  <div className="h-2 w-full rounded-full bg-white/15 overflow-hidden">
                    <div
                      className="h-full w-full origin-left transform-gpu rounded-full transition-transform duration-300"
                      style={{
                        transform: `scaleX(${Math.max(0, Math.min(100, audit.confidence_score)) / 100})`,
                        backgroundColor: tier.bar,
                      }}
                    />
                  </div>
                </div>

                {/* First Impression */}
                <div className="rounded-xl bg-white border border-[#0b1d3a]/10 p-4">
                  <div className="text-xs font-medium text-[#0b1d3a]/55 mb-1.5">
                    6-Second First Impression
                  </div>
                  <p className="m-0 text-[13.5px] leading-relaxed text-[#0b1d3a]">
                    {audit.first_impression}
                  </p>
                </div>

                {/* Headline Rewrite */}
                <div className="rounded-xl bg-[#eef3ff] border border-[#5b7cf0]/25 p-4">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5b7cf0]">
                      <Sparkles className="w-3.5 h-3.5" strokeWidth={2} />
                      Polished Headline Rewrite
                    </span>
                    <LiquidButton
                      type="button"
                      variant={copiedKey === 'headline' ? 'success' : 'default'}
                      size="xs"
                      onClick={() => void handleCopy('headline', audit.headline_rewrite)}
                    >
                      {copiedKey === 'headline' ? (
                        <>
                          <Check className="w-3 h-3" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" /> Copy
                        </>
                      )}
                    </LiquidButton>
                  </div>
                  <p className="m-0 text-[14px] font-medium leading-snug text-[#0b1d3a]">
                    {audit.headline_rewrite}
                  </p>
                </div>

                {/* About Section Draft */}
                <div className="rounded-xl bg-white border border-[#0b1d3a]/10 p-4">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-medium text-[#0b1d3a]/55">
                      About Section Draft (Editable)
                    </span>
                    <LiquidButton
                      type="button"
                      variant={copiedKey === 'about' ? 'success' : 'dark'}
                      size="xs"
                      onClick={() => void handleCopy('about', editableAbout)}
                    >
                      {copiedKey === 'about' ? (
                        <>
                          <Check className="w-3 h-3" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" /> Copy Draft
                        </>
                      )}
                    </LiquidButton>
                  </div>
                  <textarea
                    value={editableAbout}
                    onChange={(e) => setEditableAbout(e.target.value)}
                    rows={4}
                    className="w-full resize-y rounded-lg border border-[#0b1d3a]/10 bg-[#f6f8fc] p-3 text-[13px] leading-relaxed text-[#1d2f4f] focus:outline-none focus:border-[#5b7cf0]"
                  />
                </div>

                {/* Red Flags & Missing Skills */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="rounded-xl bg-white border border-[#0b1d3a]/10 p-4">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-[#b91c1c] mb-2.5">
                      <Flag className="w-3.5 h-3.5" strokeWidth={2} />
                      Red Flags ({audit.red_flags.length})
                    </div>
                    <ul className="m-0 p-0 list-none flex flex-col gap-2">
                      {audit.red_flags.map((flag, i) => (
                        <li
                          key={i}
                          className="text-[12.5px] leading-snug text-[#1d2f4f]/85 flex items-start gap-2"
                        >
                          <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[#b91c1c] shrink-0" />
                          <span>{flag}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-xl bg-white border border-[#0b1d3a]/10 p-4">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-[#5b7cf0] mb-2.5">
                      <Target className="w-3.5 h-3.5" strokeWidth={2} />
                      Missing Skills ({audit.missing_skills.length})
                    </div>
                    <ul className="m-0 p-0 list-none flex flex-col gap-2">
                      {audit.missing_skills.map((skill, i) => (
                        <li
                          key={i}
                          className="text-[12.5px] leading-snug text-[#1d2f4f]/85 flex items-start gap-2"
                        >
                          <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[#5b7cf0] shrink-0" />
                          <span>{skill}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}

            {audit && !auditing && viewMode === 'json' && (
              <div className="flex-1 flex flex-col">
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-xs text-[#1d2f4f]/60">Strict Reverse Mirror Schema</span>
                  <LiquidButton
                    type="button"
                    variant={copiedKey === 'json' ? 'success' : 'default'}
                    size="xs"
                    onClick={() => void handleCopy('json', jsonOutput)}
                  >
                    {copiedKey === 'json' ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    {copiedKey === 'json' ? 'Copied JSON' : 'Copy JSON'}
                  </LiquidButton>
                </div>
                <pre className="m-0 flex-1 overflow-auto p-4 rounded-xl bg-[#0e1f3d] text-[#e2e8f0] text-xs leading-relaxed font-mono">
                  {jsonOutput}
                </pre>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
