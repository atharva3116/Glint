'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  CheckCircle2,
  KeyRound,
  Linkedin,
  Loader2,
  LogOut,
  Mail,
  MessageSquare,
  Radar,
  RotateCw,
  Settings2,
  ShieldCheck,
  X,
} from 'lucide-react';
import HaldenScrollExperience from './HaldenScrollExperience';
import GlintIntroSplash from './GlintIntroSplash';
import GlintScanner from './GlintScanner';
import NetworkPulse from './NetworkPulse';
import GlintAssistant, { type ActiveScanContext } from './GlintAssistant';
import { GlintScrollShowcase } from './ui/container-scroll-demo';
import AgentScanCarousel from './ui/agent-scan-carousel';
import FeaturesWithPanel from './ui/features-with-panel';
import ReverseMirror from './ReverseMirror';
import UseCaseCards from './UseCaseCards';
import ScrollGradientReveal from './ui/scroll-gradient-reveal';
import { WordmarkFooter } from './ui/wordmark-footer';
import type { ConnectedAppId, GlintUserProfile } from './ui/modern-stunning-sign-in';
import { SignInPage } from './ui/sign-in';
import { ProfileCard } from './ui/profile-card';
import { LiquidButton } from './ui/liquid-glass-button';
import { AuthProvider, useAuth } from './AuthProvider';
import { useTheme } from './ThemeProvider';
import { AppErrorBoundary } from './AppErrorBoundary';
import { sendOtp, signInWithGoogle, verifyOtp } from '@/src/authService';

const SIGNIN_HERO_IMAGE = '/images/glint-signin-hero.jpg';
const PROFILE_STORAGE_PREFIX = 'glint_supabase_profile_v1_';

const APP_ROWS: Array<{
  id: ConnectedAppId;
  name: string;
  desc: string;
  badge: string;
  Icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}> = [
  { id: 'linkedin', name: 'LinkedIn', desc: 'Recruiter DMs & InMails', badge: 'Tone Preset Ready', Icon: Linkedin },
  { id: 'gmail', name: 'Gmail', desc: 'Professor & referral threads', badge: 'Tone Preset Ready', Icon: Mail },
  { id: 'discord', name: 'Discord', desc: 'Hackathon & team pings', badge: 'Tone Preset Ready', Icon: MessageSquare },
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EMPTY_OTP = ['', '', '', '', '', ''];

function getUserDisplayName(
  metadata: Record<string, unknown> | undefined,
  fallbackEmail: string
): string {
  const fullName = typeof metadata?.full_name === 'string' ? metadata.full_name.trim() : '';
  const name = typeof metadata?.name === 'string' ? metadata.name.trim() : '';
  return fullName || name || fallbackEmail.split('@')[0] || 'Glint Member';
}

function GlintLandingInner() {
  const { user, userProfile, needsAppSetup, radarStats, persistProfile, signOut } = useAuth();
  const { isDark } = useTheme();
  const [authOpen, setAuthOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [togglingApp, setTogglingApp] = useState<ConnectedAppId | null>(null);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [activeScanContext, setActiveScanContext] = useState<ActiveScanContext | null>(null);
  const [externalDraft, setExternalDraft] = useState<{ text: string; version: number } | null>(null);
  const [assistantSeed, setAssistantSeed] = useState<{ text: string; version: number } | null>(null);

  const handleActiveContextChange = useCallback((ctx: ActiveScanContext | null) => {
    setActiveScanContext(ctx);
  }, []);

  const handleApplyDraft = useCallback((text: string) => {
    setExternalDraft((prev) => ({ text, version: (prev?.version ?? 0) + 1 }));
  }, []);

  const handleOpenAssistant = useCallback((seedPrompt?: string) => {
    if (seedPrompt) {
      setAssistantSeed((prev) => ({ text: seedPrompt, version: (prev?.version ?? 0) + 1 }));
    }
    setAssistantOpen(true);
  }, []);

  // Split Sign-In / Sign-Up (Supabase 6-Digit Email OTP or Google) + Connected Apps onboarding
  const [authStep, setAuthStep] = useState<'auth' | 'otp' | 'connect'>('auth');
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signup');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [otpDigits, setOtpDigits] = useState<string[]>(EMPTY_OTP);
  const [resendIn, setResendIn] = useState(0);
  const [authError, setAuthError] = useState('');
  const [authNotice, setAuthNotice] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authProvider, setAuthProvider] = useState<'google' | 'email'>('email');
  const [selectedApps, setSelectedApps] = useState<ConnectedAppId[]>(['linkedin', 'gmail']);
  const otpRefs = useRef<Array<HTMLInputElement | null>>([]);
  const handledRedirectRef = useRef(false);

  // Detect ?auth=1 redirect
  useEffect(() => {
    if (handledRedirectRef.current) return;
    handledRedirectRef.current = true;

    const params = new URLSearchParams(window.location.search);
    if (params.get('auth') === '1') {
      const t = window.setTimeout(() => {
        setAuthStep('auth');
        setAuthOpen(true);
        params.delete('auth');
        const nextQuery = params.toString();
        const nextUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ''}${window.location.hash}`;
        window.history.replaceState({}, '', nextUrl);
      }, 0);
      return () => window.clearTimeout(t);
    }
  }, []);

  // Resend cooldown timer
  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = window.setInterval(() => {
      setResendIn((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendIn]);

  // Automatically open connected-apps onboarding for new Google or Email OTP users
  useEffect(() => {
    if (needsAppSetup && (user || userProfile)) {
      const t = window.setTimeout(() => {
        setProfileOpen(false);
        setAuthStep('connect');
        const nextEmail = user?.email || userProfile?.email || '';
        setEmail(nextEmail);
        setFullName(
          user
            ? getUserDisplayName(user.user_metadata, nextEmail)
            : userProfile?.name || ''
        );
        setAuthProvider(
          user?.app_metadata?.provider === 'google'
            ? 'google'
            : userProfile?.provider || 'email'
        );
        setAuthOpen(true);
      }, 0);
      return () => window.clearTimeout(t);
    }
  }, [needsAppSetup, user, userProfile]);

  useEffect(() => {
    if (!authOpen && !profileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAuthOpen(false);
        setProfileOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [authOpen, profileOpen]);

  const resetAuthFields = () => {
    setOtpDigits(EMPTY_OTP);
    setResendIn(0);
    setAuthNotice('');
    setAuthError('');
  };

  const openAuthModal = (initialStep: 'auth' | 'connect' = 'auth') => {
    setAuthError('');
    setAuthNotice('');
    setAuthStep(initialStep);
    if (initialStep === 'connect' && userProfile) {
      setSelectedApps(userProfile.connectedApps.length ? userProfile.connectedApps : ['linkedin', 'gmail']);
      setEmail(userProfile.email);
      setFullName(userProfile.name);
      setAuthProvider(userProfile.provider);
    }
    setAuthOpen(true);
  };

  useEffect(() => {
    if (!profileOpen && !authOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (profileOpen) setProfileOpen(false);
      else if (authOpen) setAuthOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [profileOpen, authOpen]);

  const sendSupabaseOtp = async (targetEmail: string, targetName?: string) => {
    const cleanEmail = targetEmail.trim().toLowerCase();
    const cleanName = (targetName ?? '').trim();

    if (authMode === 'signup' && !cleanName) {
      setAuthError('Please enter your full name.');
      return;
    }
    if (!cleanEmail || !EMAIL_RE.test(cleanEmail)) {
      setAuthError('Please enter a valid email address.');
      return;
    }

    setAuthBusy(true);
    setAuthError('');
    setAuthNotice('');
    try {
      const { error } = await sendOtp(cleanEmail, cleanName || undefined);
      if (error) {
        setAuthError(error);
        return;
      }

      setEmail(cleanEmail);
      if (cleanName) setFullName(cleanName);
      setAuthProvider('email');
      setOtpDigits(EMPTY_OTP);
      setResendIn(30);
      setAuthNotice(
        `We sent a 6-digit verification code to ${cleanEmail}. Check your inbox and spam folder.`
      );
      setAuthStep('otp');
      window.setTimeout(() => {
        otpRefs.current[0]?.focus();
      }, 40);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSendOtpSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await sendSupabaseOtp(email, authMode === 'signup' ? fullName : undefined);
  };

  const submitOtpVerification = async (codeOverride?: string) => {
    const code = (codeOverride ?? otpDigits.join('')).replace(/\D/g, '');
    if (code.length !== 6) {
      setAuthError('Please enter the full 6-digit verification code.');
      return;
    }

    setAuthBusy(true);
    setAuthError('');
    setAuthNotice('');
    try {
      const { user: verifiedUser, error } = await verifyOtp(email, code);
      if (error) {
        setAuthError(error);
        return;
      }

      const nextEmail = verifiedUser?.email || email.trim().toLowerCase();
      setEmail(nextEmail);
      if (verifiedUser) {
        setFullName(fullName.trim() || getUserDisplayName(verifiedUser.user_metadata, nextEmail));
      }
      setAuthProvider('email');

      let hasSavedProfile = false;
      if (verifiedUser?.id) {
        try {
          hasSavedProfile = Boolean(
            window.localStorage.getItem(`${PROFILE_STORAGE_PREFIX}${verifiedUser.id}`)
          );
        } catch {
          hasSavedProfile = false;
        }
      }

      if (hasSavedProfile) {
        setAuthOpen(false);
        setAuthStep('auth');
        resetAuthFields();
      } else {
        setAuthStep('connect');
        setOtpDigits(EMPTY_OTP);
        setResendIn(0);
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleVerifyOtpSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await submitOtpVerification();
  };

  const handleOtpDigitChange = (index: number, raw: string) => {
    const digits = raw.replace(/\D/g, '');
    setAuthError('');

    if (!digits) {
      setOtpDigits((prev) => {
        const next = [...prev];
        next[index] = '';
        return next;
      });
      return;
    }

    if (digits.length > 1) {
      const next = [...otpDigits];
      for (let i = 0; i < digits.length && index + i < 6; i += 1) {
        next[index + i] = digits[i];
      }
      setOtpDigits(next);
      const focusIdx = Math.min(index + digits.length, 5);
      otpRefs.current[focusIdx]?.focus();
      return;
    }

    setOtpDigits((prev) => {
      const next = [...prev];
      next[index] = digits;
      return next;
    });
    if (index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    } else if (event.key === 'ArrowLeft' && index > 0) {
      otpRefs.current[index - 1]?.focus();
    } else if (event.key === 'ArrowRight' && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpPaste = (event: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    event.preventDefault();
    const next = EMPTY_OTP.map((_, idx) => pasted[idx] || '');
    setOtpDigits(next);
    setAuthError('');
    otpRefs.current[Math.min(pasted.length, 5)]?.focus();
  };

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    setAuthError('');
    setAuthNotice('');
    try {
      const { error } = await signInWithGoogle();
      if (error) {
        setAuthError(error);
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSaveApps = async () => {
    const activeUid = user?.id || userProfile?.uid;
    if (!activeUid) {
      setAuthError('Please verify your 6-digit email code or sign in with Google first.');
      setAuthStep('auth');
      return;
    }

    setAuthBusy(true);
    setAuthError('');
    try {
      const nextEmail = (email || user?.email || userProfile?.email || '').trim();
      const profile: GlintUserProfile = await persistProfile({
        uid: activeUid,
        email: nextEmail,
        name: (
          fullName ||
          (user ? getUserDisplayName(user.user_metadata, nextEmail) : '') ||
          userProfile?.name ||
          nextEmail.split('@')[0]
        ).trim(),
        provider: authProvider,
        connectedApps: selectedApps,
      });
      setSelectedApps(profile.connectedApps);
      setAuthOpen(false);
      setAuthStep('auth');
      resetAuthFields();
      window.setTimeout(() => {
        scrollTo('scanner');
      }, 120);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Could not save your preferences right now.'
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleToggleApp = async (appId: ConnectedAppId) => {
    const targetUid = user?.id || userProfile?.uid;
    if (!userProfile || !targetUid || togglingApp) return;
    setTogglingApp(appId);
    try {
      const nextApps = userProfile.connectedApps.includes(appId)
        ? userProfile.connectedApps.filter((a) => a !== appId)
        : [...userProfile.connectedApps, appId];
      await persistProfile({
        uid: targetUid,
        email: userProfile.email,
        name: userProfile.name,
        provider: userProfile.provider,
        connectedApps: nextApps,
      });
    } catch (err) {
      console.error('Could not toggle connected app:', err);
    } finally {
      setTogglingApp(null);
    }
  };

  const handleLogout = async () => {
    await signOut();
    setProfileOpen(false);
    setAuthOpen(false);
    setAuthStep('auth');
    resetAuthFields();
  };

  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const toggleSelectedApp = (id: ConnectedAppId) => {
    setSelectedApps((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const avatarSrc =
    typeof user?.user_metadata?.avatar_url === 'string'
      ? user.user_metadata.avatar_url
      : undefined;

  return (
    <main className="halden-main">
      {/* Scenes 1–3: Halden Bowl-Glow Scroll Hero, Statement & Dark Fjord Split */}
      <HaldenScrollExperience
        onScanClick={() => scrollTo('scanner')}
        onOpenAuth={() => openAuthModal('auth')}
        onOpenProfile={() => setProfileOpen(true)}
        userProfile={userProfile}
      />

      {/* WebGL Scroll Gradient Reveal Bridge: Navy → Periwinkle → Cyan → White */}
      <ScrollGradientReveal
        className="z-[3]"
        label="Signal reveal transition"
        beforeColor={isDark ? '#0b1630' : '#0e1f3d'}
        gradient={
          isDark
            ? ['#0b1630', '#1d3b6e', '#5b7cf0', '#2fe0d0']
            : ['#1d3b6e', '#5b7cf0', '#2fe0d0', '#8fd5f1']
        }
        afterColor={isDark ? '#070d1c' : '#ffffff'}
        scrollLength={1.25}
        waveHeight={0.62}
        waveWidth={0.28}
        softness={0.42}
        grain={4}
        smoothness={0.14}
        beforeText="Signals rise"
        beforeText2="out of the noise"
        beforeTextColor="#ffffff"
        beforeTextColor2="rgba(143, 230, 244, 0.72)"
        afterText="Drop a screenshot"
        afterText2="watch Glint think"
        afterTextColor={isDark ? '#f1f5ff' : '#0b1d3a'}
        afterTextColor2={isDark ? 'rgba(226, 234, 255, 0.68)' : 'rgba(29, 47, 79, 0.58)'}
        fontSize={58}
        tabletFontSize={46}
        phoneFontSize={32}
        fontWeight={500}
        letterSpacing="-0.04em"
        lineHeight={1.06}
      />

      {/* Live Working GLINT Screenshot Scanner & Radar Queue */}
      <GlintScanner
        onActiveContextChange={handleActiveContextChange}
        externalDraft={externalDraft}
        onOpenAssistant={handleOpenAssistant}
      />

      {/* Simulated 72h Network Pulse Activity Feed & Live Demo Engine */}
      <NetworkPulse />

      {/* Sample Screenshot Scanner Stream */}
      <AgentScanCarousel id="scan-stream" onCtaClick={() => scrollTo('scanner')} />

      {/* 3D Scroll Showcase */}
      <GlintScrollShowcase />

      {/* Interactive Features With Sticky Preview Panel */}
      <FeaturesWithPanel id="features" />

      {/* Reverse Mirror Self-Brand Audit */}
      <ReverseMirror />

      {/* Interactive Deep-Navy Use Cases (Shadow Link, Pipeline, Urgency Radar) */}
      <UseCaseCards />

      {/* Wordmark Footer */}
      <WordmarkFooter
        name="Glint"
        legalName="Glint"
        year={2026}
        description="AI Social Radar & Career Intelligence. Catch recruiter DMs, professor replies, and hackathon pings before they expire."
        navLabel="Glint footer navigation"
        className="relative z-[3] border-t border-[#0b1d3a]/10 bg-[#f6f8fc] text-[#0b1d3a]"
        style={
          {
            '--font-display': "'Inter Tight', system-ui, -apple-system, sans-serif",
            '--color-primary': '#5b7cf0',
            '--color-background': '#f6f8fc',
            '--color-foreground': '#0b1d3a',
            '--color-muted-foreground': 'rgba(29, 47, 79, 0.68)',
          } as React.CSSProperties
        }
        columns={[
          {
            title: 'Product',
            links: [
              { label: 'Live Agent', href: '#scanner' },
              { label: 'Network Pulse', href: '#network-pulse' },
              { label: 'Radar Queue', href: '#radar' },
              { label: 'Reverse Mirror', href: '#reverse-mirror' },
            ],
          },
          {
            title: 'Explore',
            links: [
              { label: 'Scan Stream', href: '#scan-stream' },
              { label: 'Executive View', href: '#showcase' },
              { label: 'Features', href: '#features' },
              { label: 'Use Cases', href: '#use-cases' },
            ],
          },
          {
            title: 'Platforms',
            links: [
              { label: 'LinkedIn', href: 'https://www.linkedin.com' },
              { label: 'Gmail', href: 'https://mail.google.com' },
              { label: 'Discord', href: 'https://discord.com' },
            ],
          },
        ]}
      />

      {/* ProfileCard Account Drawer / Modal (triggered by top-right "X apps" button) */}
      {profileOpen && userProfile && (
        <div
          className="fixed inset-0 z-[80] bg-[#0b1d3a]/55 backdrop-blur-md transform-gpu isolate [backface-visibility:hidden] flex items-start sm:items-center justify-end sm:justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Glint account profile"
          onClick={(e) => {
            if (e.target === e.currentTarget) setProfileOpen(false);
          }}
        >
          <div className="relative w-full max-w-sm mt-16 sm:mt-0 flex flex-col gap-3">
            <button
              type="button"
              aria-label="Close profile card"
              onClick={() => setProfileOpen(false)}
              className="absolute top-3 right-3 z-20 size-8 rounded-full bg-white/90 hover:bg-white text-[#0b1d3a] grid place-items-center border border-[#0b1d3a]/10 shadow-sm cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" strokeWidth={2} />
            </button>

            <ProfileCard
              name={userProfile.name}
              role={`${userProfile.email} · ${userProfile.provider === 'google' ? 'Google' : 'Email OTP'}`}
              avatarSrc={avatarSrc}
              bio="Tracking career signals, scoring urgency, resolving shadow links, and drafting platform-native replies."
              stats={[
                { label: 'Platforms', value: `${userProfile.connectedApps.length}/3` },
                { label: 'Scans', value: radarStats.total },
                { label: 'Urgent', value: radarStats.highPriority },
              ]}
              links={[
                { label: 'LinkedIn', href: 'https://www.linkedin.com', icon: Linkedin },
                { label: 'Gmail', href: 'https://mail.google.com', icon: Mail },
                { label: 'Discord', href: 'https://discord.com/app', icon: MessageSquare },
                { label: 'Radar', href: '#radar', icon: Radar },
              ]}
              secondaryAction={
                <LiquidButton
                  type="button"
                  variant="default"
                  size="sm"
                  onClick={() => {
                    setProfileOpen(false);
                    openAuthModal('connect');
                  }}
                >
                  <Settings2 className="w-3.5 h-3.5" strokeWidth={2} />
                  Manage
                </LiquidButton>
              }
              primaryAction={
                <LiquidButton
                  type="button"
                  variant="dark"
                  size="sm"
                  onClick={() => void handleLogout()}
                >
                  <LogOut className="w-3.5 h-3.5" strokeWidth={2} />
                  Log out
                </LiquidButton>
              }
            />

            {APP_ROWS.map((app) => {
              const connected = userProfile.connectedApps.includes(app.id);
              const busy = togglingApp === app.id;
              return (
                <ProfileCard
                  key={app.id}
                  name={app.name}
                  role={`${app.desc} · ${connected ? 'Tone Preset Ready' : 'Off'}`}
                  variant="compact"
                  primaryAction={
                    <LiquidButton
                      type="button"
                      variant={connected ? 'success' : 'subtle'}
                      size="xs"
                      disabled={busy}
                      onClick={() => void handleToggleApp(app.id)}
                    >
                      {busy ? '…' : connected ? 'Active' : 'Enable'}
                    </LiquidButton>
                  }
                />
              );
            })}
          </div>
        </div>
      )}

      {/* Full-Screen Split Sign-In / Sign-Up & Connected Apps Onboarding */}
      {authOpen && (
        <div
          className="fixed inset-0 z-[90] bg-white overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Sign in to Glint"
        >
          <SignInPage
            mode={authMode}
            title={
              <span className="font-normal text-[#0b1d3a] tracking-[-0.03em]">
                {authMode === 'signup' ? 'Create account' : 'Welcome back'}
              </span>
            }
            description={
              authMode === 'signup'
                ? 'Enter your name and email to receive a 6-digit verification code, or continue with Google.'
                : 'Enter your email to receive a 6-digit verification code, or continue with Google.'
            }
            heroImageSrc={SIGNIN_HERO_IMAGE}
            testimonials={[]}
            error={authError}
            notice={authNotice}
            busy={authBusy}
            emailValue={email}
            onEmailChange={setEmail}
            nameValue={fullName}
            onNameChange={setFullName}
            onSignIn={(e) => void handleSendOtpSubmit(e)}
            onGoogleSignIn={() => void handleGoogleSignIn()}
            onCreateAccount={() => {
              setAuthMode((m) => (m === 'signup' ? 'signin' : 'signup'));
              setAuthError('');
              setAuthNotice('');
            }}
            onClose={() => setAuthOpen(false)}
            customContent={
              authStep === 'otp' ? (
                <div className="flex flex-col gap-5 animate-element animate-delay-100">
                  <span className="w-12 h-12 rounded-2xl bg-[#eef3ff] border border-[#5b7cf0]/25 text-[#5b7cf0] grid place-items-center">
                    <KeyRound className="w-5 h-5" strokeWidth={2} />
                  </span>

                  <div>
                    <h1 className="text-4xl font-semibold leading-[1.06] tracking-[-0.03em] text-[#0b1d3a] m-0">
                      Enter 6-digit code
                    </h1>
                    <p className="text-sm text-[#1d2f4f]/70 mt-2.5 mb-0 leading-relaxed">
                      We sent a verification code to{' '}
                      <span className="font-medium text-[#0b1d3a]">{email}</span>
                      {authMode === 'signup' && fullName ? ` (${fullName})` : ''}. Enter it below
                      to continue straight to Glint.
                    </p>
                  </div>

                  {authNotice && (
                    <div className="text-xs text-[#0f766e] bg-[#f0fdfa] border border-[#99f6e4] rounded-xl px-3.5 py-3 leading-relaxed flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={2} />
                      <span>{authNotice}</span>
                    </div>
                  )}

                  <form onSubmit={(e) => void handleVerifyOtpSubmit(e)} className="space-y-4">
                    <div>
                      <label className="text-xs font-medium text-[#1d2f4f]/70 block mb-2">
                        6-Digit Verification Code
                      </label>
                      <div className="grid grid-cols-6 gap-2 sm:gap-2.5">
                        {otpDigits.map((digit, index) => (
                          <input
                            key={index}
                            ref={(el) => {
                              otpRefs.current[index] = el;
                            }}
                            type="text"
                            inputMode="numeric"
                            autoComplete={index === 0 ? 'one-time-code' : 'off'}
                            maxLength={6}
                            aria-label={`Verification code digit ${index + 1}`}
                            value={digit}
                            onChange={(e) => handleOtpDigitChange(index, e.target.value)}
                            onKeyDown={(e) => handleOtpKeyDown(index, e)}
                            onPaste={handleOtpPaste}
                            className="w-full h-13 sm:h-14 text-center text-xl font-semibold text-[#0b1d3a] rounded-2xl border border-[#0b1d3a]/15 bg-[#f6f8fc]/80 focus:border-[#5b7cf0] focus:bg-[#eef3ff]/70 focus:outline-none transition-colors"
                          />
                        ))}
                      </div>
                    </div>

                    {authError && (
                      <div className="text-xs text-[#b91c1c] bg-[#fef2f2] border border-[#fecaca] rounded-xl px-3.5 py-2.5 leading-relaxed">
                        {authError}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={authBusy || otpDigits.join('').length < 6}
                      className="w-full rounded-2xl bg-[#0b1d3a] py-3.5 text-sm font-medium text-white hover:bg-[#173059] disabled:opacity-60 transition-colors cursor-pointer border-0 flex items-center justify-center gap-2"
                    >
                      {authBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                      Verify Code
                    </button>
                  </form>

                  <div className="flex items-center justify-between gap-3 pt-1">
                    <button
                      type="button"
                      disabled={authBusy || resendIn > 0}
                      onClick={() =>
                        void sendSupabaseOtp(
                          email,
                          authMode === 'signup' ? fullName : undefined
                        )
                      }
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5b7cf0] hover:underline disabled:text-[#1d2f4f]/40 disabled:no-underline bg-transparent border-0 cursor-pointer p-0"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                      {resendIn > 0 ? `Resend code in ${resendIn}s` : 'Resend code'}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setAuthStep('auth');
                        setOtpDigits(EMPTY_OTP);
                        setAuthError('');
                        setAuthNotice('');
                      }}
                      className="text-xs font-medium text-[#1d2f4f]/70 hover:text-[#0b1d3a] hover:underline bg-transparent border-0 cursor-pointer p-0"
                    >
                      Change email
                    </button>
                  </div>
                </div>
              ) : authStep === 'connect' ? (
                <div className="flex flex-col gap-5 animate-element animate-delay-100">
                  <div>
                    <h1 className="text-4xl font-semibold leading-[1.06] tracking-[-0.03em] text-[#0b1d3a] m-0">
                      Choose your active platforms
                    </h1>
                    <p className="text-sm text-[#1d2f4f]/70 mt-2 mb-0 leading-relaxed">
                      Toggle which reply tones you want active before jumping into the dashboard.
                    </p>
                    {(email || user?.email) && (
                      <p className="text-xs font-medium text-[#5b7cf0] mt-2 mb-0 truncate">
                        Signed in as {email || user?.email}
                      </p>
                    )}
                  </div>

                  {authNotice && (
                    <div className="px-4 py-3 rounded-2xl bg-[#eef3ff] border border-[#5b7cf0]/25 text-xs text-[#1d2f4f] leading-relaxed">
                      {authNotice}
                    </div>
                  )}

                  <div className="flex flex-col gap-2.5">
                    {APP_ROWS.map((app) => {
                      const Icon = app.Icon;
                      const selected = selectedApps.includes(app.id);
                      return (
                        <button
                          key={app.id}
                          type="button"
                          onClick={() => toggleSelectedApp(app.id)}
                          className={`w-full text-left p-4 rounded-2xl border transition-[background-color,border-color,box-shadow] duration-150 cursor-pointer flex items-center justify-between gap-3 ${
                            selected
                              ? 'bg-[#eef3ff] border-[#5b7cf0]'
                              : 'bg-[#f6f8fc] border-[#0b1d3a]/10 hover:border-[#0b1d3a]/25'
                          }`}
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            <span
                              className={`w-10 h-10 rounded-xl grid place-items-center shrink-0 ${
                                selected
                                  ? 'bg-[#0b1d3a] text-[#2fe0d0]'
                                  : 'bg-white border border-[#0b1d3a]/10 text-[#0b1d3a]'
                              }`}
                            >
                              <Icon className="w-4 h-4" strokeWidth={2} />
                            </span>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-medium text-[#0b1d3a]">{app.name}</span>
                                <span className="text-[11px] text-[#1d2f4f]/50">{app.badge}</span>
                              </div>
                              <div className="text-xs text-[#1d2f4f]/65 truncate">{app.desc}</div>
                            </div>
                          </div>
                          <span
                            className={`w-6 h-6 rounded-full grid place-items-center shrink-0 border ${
                              selected
                                ? 'bg-[#5b7cf0] border-[#5b7cf0] text-white'
                                : 'border-[#0b1d3a]/20 text-transparent'
                            }`}
                          >
                            <Check className="w-3.5 h-3.5" strokeWidth={2.6} />
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {authError && (
                    <div className="text-xs text-[#b91c1c] bg-[#fef2f2] border border-[#fecaca] rounded-xl px-3.5 py-2.5">
                      {authError}
                    </div>
                  )}

                  <div className="flex items-center gap-2 text-xs text-[#1d2f4f]/60">
                    <ShieldCheck className="w-4 h-4 text-[#5b7cf0] shrink-0" />
                    <span>Saved privately to your Glint account.</span>
                  </div>

                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={() => void handleSaveApps()}
                    className="w-full rounded-2xl bg-[#0b1d3a] py-3.5 text-sm font-medium text-white hover:bg-[#173059] disabled:opacity-60 transition-colors cursor-pointer border-0 flex items-center justify-center gap-2"
                  >
                    {authBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                    Enter dashboard ({selectedApps.length} active)
                  </button>

                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={() => void handleLogout()}
                    className="self-center inline-flex items-center gap-1.5 text-xs text-[#1d2f4f]/55 hover:text-[#0b1d3a] bg-transparent border-0 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign out
                  </button>
                </div>
              ) : undefined
            }
          />
        </div>
      )}

      {/* Conversational GLINT AI Assistant */}
      <GlintAssistant
        open={assistantOpen}
        onOpenChange={setAssistantOpen}
        contextData={activeScanContext}
        onApplyDraft={handleApplyDraft}
        seedPrompt={assistantSeed}
      />
    </main>
  );
}

const INTRO_SEEN_KEY = 'glint_has_visited_v1';

export default function GlintLanding() {
  const [phase, setPhase] = useState<'checking' | 'intro' | 'ready'>('checking');
  const [playedIntro, setPlayedIntro] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => {
      let hasVisited = false;
      try {
        hasVisited = window.localStorage.getItem(INTRO_SEEN_KEY) === '1';
        if (!hasVisited) {
          window.localStorage.setItem(INTRO_SEEN_KEY, '1');
        }
      } catch {
        hasVisited = true;
      }

      if (hasVisited) {
        setPhase('ready');
      } else {
        setPlayedIntro(true);
        setPhase('intro');
      }
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  const handleIntroComplete = useCallback(() => {
    setPhase('ready');
  }, []);

  return (
    <AppErrorBoundary>
      <AuthProvider>
        <AnimatePresence mode="wait">
          {phase === 'intro' && (
            <GlintIntroSplash key="glint-intro-splash" onComplete={handleIntroComplete} />
          )}

          {phase === 'ready' && (
            <motion.div
              key="glint-app-shell"
              initial={playedIntro ? { opacity: 0 } : false}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            >
              <GlintLandingInner />
            </motion.div>
          )}
        </AnimatePresence>
      </AuthProvider>
    </AppErrorBoundary>
  );
}
