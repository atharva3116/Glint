'use client';

import * as React from 'react';
import {
  ArrowRight,
  Check,
  Linkedin,
  Loader2,
  LogOut,
  Mail,
  MessageSquare,
  RotateCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { LiquidButton } from '@/components/ui/liquid-glass-button';
import { getCurrentUser, sendOtp, signInWithGoogle, verifyOtp } from '@/src/authService';

export type ConnectedAppId = 'linkedin' | 'gmail' | 'discord';

export interface GlintUserProfile {
  uid?: string;
  email: string;
  name: string;
  connectedApps: ConnectedAppId[];
  provider: 'email' | 'google';
  signedInAt: string;
}

const APP_OPTIONS: Array<{
  id: ConnectedAppId;
  name: string;
  subtitle: string;
  badge: string;
  Icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}> = [
  {
    id: 'linkedin',
    name: 'LinkedIn',
    subtitle: 'Recruiter DMs, InMails & interview invites',
    badge: 'Tone Preset Ready',
    Icon: Linkedin,
  },
  {
    id: 'gmail',
    name: 'Gmail',
    subtitle: 'Professor inquiries, referrals & application threads',
    badge: 'Tone Preset Ready',
    Icon: Mail,
  },
  {
    id: 'discord',
    name: 'Discord',
    subtitle: 'Hackathon team pings & community referrals',
    badge: 'Tone Preset Ready',
    Icon: MessageSquare,
  },
];

function GoogleGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.7-2.6C16.9 3.3 14.7 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12z"
      />
      <path
        fill="#34A853"
        d="M3.5 7.4l3.2 2.4C7.5 7.9 9.6 6 12 6c1.9 0 3.1.8 3.9 1.5l2.7-2.6C16.9 3.3 14.7 2.4 12 2.4 8.3 2.4 5.1 4.4 3.5 7.4z"
        opacity="0.2"
      />
    </svg>
  );
}

export interface SignIn1Props {
  onClose?: () => void;
  onComplete?: (profile: GlintUserProfile) => Promise<void> | void;
  onSignOut?: () => Promise<void> | void;
  initialUser?: GlintUserProfile | null;
  forceConnectStep?: boolean;
  authNotice?: string;
}

export const SignIn1: React.FC<SignIn1Props> = ({
  onClose,
  onComplete,
  onSignOut,
  initialUser,
  forceConnectStep = false,
  authNotice,
}) => {
  const [step, setStep] = React.useState<'auth' | 'otp' | 'connect'>(
    forceConnectStep || initialUser ? 'connect' : 'auth'
  );
  const [mode, setMode] = React.useState<'signin' | 'signup'>('signup');
  const [name, setName] = React.useState(initialUser?.name || '');
  const [email, setEmail] = React.useState(initialUser?.email || '');
  const [otp, setOtp] = React.useState('');
  const [resendIn, setResendIn] = React.useState(0);
  const [error, setError] = React.useState('');
  const [notice, setNotice] = React.useState(authNotice || '');
  const [busy, setBusy] = React.useState(false);
  const [provider, setProvider] = React.useState<'email' | 'google'>(
    initialUser?.provider || 'email'
  );
  const [connectedApps, setConnectedApps] = React.useState<ConnectedAppId[]>(
    initialUser?.connectedApps?.length ? initialUser.connectedApps : ['linkedin', 'gmail']
  );
  const [activeUid, setActiveUid] = React.useState<string | undefined>(initialUser?.uid);

  React.useEffect(() => {
    let active = true;
    void getCurrentUser().then((current) => {
      if (!active || !current) return;
      if (forceConnectStep) {
        setStep('connect');
      }
      setActiveUid(current.id);
      setEmail((prev) => prev || current.email || '');
      const metaName =
        typeof current.user_metadata?.full_name === 'string'
          ? current.user_metadata.full_name
          : typeof current.user_metadata?.name === 'string'
            ? current.user_metadata.name
            : '';
      setName((prev) => prev || metaName);
    });
    return () => {
      active = false;
    };
  }, [forceConnectStep]);

  React.useEffect(() => {
    if (resendIn <= 0) return;
    const timer = window.setInterval(() => {
      setResendIn((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendIn]);

  const validateEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

  const handleSendOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !validateEmail(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    setBusy(true);
    setError('');
    setNotice('');
    try {
      const { error: otpError } = await sendOtp(
        cleanEmail,
        mode === 'signup' ? name.trim() || undefined : undefined
      );
      if (otpError) {
        setError(otpError);
        return;
      }
      setEmail(cleanEmail);
      setOtp('');
      setResendIn(30);
      setNotice(`We sent a 6-digit verification code to ${cleanEmail}.`);
      setStep('otp');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = otp.replace(/\D/g, '');
    if (cleanCode.length !== 6) {
      setError('Please enter the 6-digit verification code.');
      return;
    }

    setBusy(true);
    setError('');
    setNotice('');
    try {
      const { user, error: verifyError } = await verifyOtp(email, cleanCode);
      if (verifyError) {
        setError(verifyError);
        return;
      }
      if (user) {
        setActiveUid(user.id);
        setEmail(user.email || email);
        const metaName =
          typeof user.user_metadata?.full_name === 'string'
            ? user.user_metadata.full_name
            : '';
        setName(name.trim() || metaName || (user.email || email).split('@')[0]);
      }
      setProvider('email');
      setStep('connect');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleClick = async () => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const { error: googleError } = await signInWithGoogle();
      if (googleError) {
        setError(googleError);
      }
    } finally {
      setBusy(false);
    }
  };

  const toggleApp = (id: ConnectedAppId) => {
    setConnectedApps((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleFinishOnboarding = async () => {
    const profile: GlintUserProfile = {
      uid: activeUid,
      email: email.trim(),
      name: (name || email.split('@')[0] || 'Glint Member').trim(),
      connectedApps,
      provider,
      signedInAt: new Date().toISOString(),
    };

    setBusy(true);
    setError('');
    try {
      await onComplete?.(profile);
      onClose?.();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not save your preferences right now. Please try again.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSignOutClick = async () => {
    setBusy(true);
    setError('');
    try {
      await onSignOut?.();
      setActiveUid(undefined);
      setOtp('');
      setStep('auth');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative flex flex-col items-center justify-center w-full p-4">
      {/* Centered Glass Card */}
      <div className="relative z-10 w-full max-w-md rounded-3xl bg-gradient-to-br from-[#0e1f3d]/95 via-[#0b1d3a]/95 to-[#09152a]/98 backdrop-blur-xl border border-white/15 shadow-[0_32px_80px_rgba(0,0,0,0.55)] p-8 flex flex-col items-center text-white">
        {onClose && (
          <button
            type="button"
            aria-label="Close sign in dialog"
            onClick={onClose}
            className="absolute top-5 right-5 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white/80 hover:text-white grid place-items-center cursor-pointer border border-white/10 transition-colors"
          >
            <X className="w-4 h-4" strokeWidth={2} />
          </button>
        )}

        {/* Brand Mark */}
        <div className="flex items-center justify-center w-12 h-12 rounded-full bg-white/12 border border-white/20 mb-5 shadow-lg">
          <svg width="26" height="26" viewBox="0 0 22 22" fill="none" aria-hidden="true">
            <circle cx="11" cy="11" r="11" fill="#5b7cf0" />
            <path d="M4 9.5c2.3-1.6 4.7-1.6 7 0s4.7 1.6 7 0" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M4 13.5c2.3-1.6 4.7-1.6 7 0s4.7 1.6 7 0" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </div>

        {step === 'auth' ? (
          <>
            <h2 className="text-2xl font-medium tracking-[-0.02em] text-white mb-1 text-center">
              {mode === 'signup' ? 'Create your Glint radar' : 'Welcome back to Glint'}
            </h2>
            <p className="text-xs text-white/60 text-center mb-6">
              Save your login info, scan history, and active platform reply tones.
            </p>

            {notice && (
              <div className="w-full mb-4 px-3.5 py-2.5 rounded-xl bg-[#5b7cf0]/18 border border-[#5b7cf0]/35 text-[11.5px] text-[#d2daff] text-center">
                {notice}
              </div>
            )}

            <LiquidButton
              type="button"
              variant="solidWhite"
              size="lg"
              disabled={busy}
              onClick={() => void handleGoogleClick()}
              className="w-full mb-4"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <GoogleGlyph />}
              Continue with Google
            </LiquidButton>

            <div className="flex items-center gap-3 w-full mb-4">
              <hr className="flex-1 border-white/12" />
              <span className="text-[11px] text-white/40 uppercase tracking-wider">or email</span>
              <hr className="flex-1 border-white/12" />
            </div>

            <form onSubmit={(e) => void handleSendOtp(e)} className="flex flex-col w-full gap-3">
              {mode === 'signup' && (
                <input
                  placeholder="Full name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-white/10 border border-white/10 text-white placeholder-white/45 text-sm focus:outline-none focus:ring-2 focus:ring-[#2fe0d0]/60"
                />
              )}
              <input
                placeholder="Email address"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-white/10 border border-white/10 text-white placeholder-white/45 text-sm focus:outline-none focus:ring-2 focus:ring-[#2fe0d0]/60"
              />

              {error && <div className="text-xs text-red-300 text-left px-1 leading-relaxed">{error}</div>}

              <LiquidButton type="submit" variant="light" size="lg" disabled={busy} className="w-full mt-1">
                {busy ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    Send 6-digit code
                    <ArrowRight className="w-4 h-4" strokeWidth={2} />
                  </>
                )}
              </LiquidButton>

              <div className="w-full text-center mt-2">
                <span className="text-xs text-white/55">
                  {mode === 'signup' ? 'Already have an account? ' : "Don't have an account? "}
                  <button
                    type="button"
                    onClick={() => {
                      setMode((m) => (m === 'signup' ? 'signin' : 'signup'));
                      setError('');
                      setNotice('');
                    }}
                    className="underline text-[#8fe6f4] hover:text-white bg-transparent border-0 cursor-pointer text-xs font-medium"
                  >
                    {mode === 'signup' ? 'Sign in' : "Sign up, it's free"}
                  </button>
                </span>
              </div>
            </form>
          </>
        ) : step === 'otp' ? (
          <>
            <h2 className="text-2xl font-medium tracking-[-0.02em] text-white mb-1 text-center">
              Enter 6-digit code
            </h2>
            <p className="text-xs text-white/60 text-center mb-5">
              Sent to <span className="text-white font-medium">{email}</span>
            </p>

            {notice && (
              <div className="w-full mb-4 px-3.5 py-2.5 rounded-xl bg-[#5b7cf0]/18 border border-[#5b7cf0]/35 text-[11.5px] text-[#d2daff] text-center">
                {notice}
              </div>
            )}

            <form onSubmit={(e) => void handleVerifyOtp(e)} className="flex flex-col w-full gap-3">
              <input
                placeholder="123456"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className="w-full px-4 py-3 rounded-xl bg-white/10 border border-white/10 text-white text-center text-xl tracking-[0.4em] font-semibold placeholder-white/35 focus:outline-none focus:ring-2 focus:ring-[#2fe0d0]/60"
              />

              {error && <div className="text-xs text-red-300 text-left px-1 leading-relaxed">{error}</div>}

              <LiquidButton
                type="submit"
                variant="solidWhite"
                size="lg"
                disabled={busy || otp.length !== 6}
                className="w-full mt-1"
              >
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Verify code'}
              </LiquidButton>

              <div className="flex items-center justify-between text-xs pt-1">
                <button
                  type="button"
                  disabled={busy || resendIn > 0}
                  onClick={() => void handleSendOtp()}
                  className="inline-flex items-center gap-1.5 text-[#8fe6f4] hover:text-white disabled:text-white/35 bg-transparent border-0 cursor-pointer p-0"
                >
                  <RotateCw className="w-3 h-3" />
                  {resendIn > 0 ? `Resend in ${resendIn}s` : 'Resend code'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStep('auth');
                    setOtp('');
                    setError('');
                    setNotice('');
                  }}
                  className="text-white/60 hover:text-white bg-transparent border-0 cursor-pointer p-0"
                >
                  Change email
                </button>
              </div>
            </form>
          </>
        ) : (
          <>
            <h2 className="text-2xl font-medium tracking-[-0.02em] text-white mb-1 text-center">
              Choose your active platforms
            </h2>
            <p className="text-xs text-white/65 text-center mb-1.5 max-w-xs">
              Toggle which reply tones you want active before jumping into the dashboard.
            </p>
            {email && (
              <p className="text-[11px] text-[#8fe6f4] mb-5 truncate max-w-xs">
                Signed in as {email}
              </p>
            )}

            {notice && (
              <div className="w-full mb-4 px-3.5 py-2.5 rounded-xl bg-[#5b7cf0]/18 border border-[#5b7cf0]/35 text-[11.5px] text-[#d2daff] text-center">
                {notice}
              </div>
            )}

            <div className="w-full flex flex-col gap-2.5 mb-5">
              {APP_OPTIONS.map((app) => {
                const Icon = app.Icon;
                const selected = connectedApps.includes(app.id);
                return (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => toggleApp(app.id)}
                    className={`w-full text-left p-3.5 rounded-2xl border transition-[background-color,border-color,box-shadow] duration-150 cursor-pointer flex items-center justify-between gap-3 ${
                      selected
                        ? 'bg-[#5b7cf0]/22 border-[#2fe0d0]/70'
                        : 'bg-white/6 border-white/12 hover:bg-white/10'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-9 h-9 rounded-xl grid place-items-center shrink-0 ${
                          selected ? 'bg-[#2fe0d0] text-[#0b1d3a]' : 'bg-white/12 text-white'
                        }`}
                      >
                        <Icon className="w-4 h-4" strokeWidth={2} />
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-white">{app.name}</span>
                          <span className="text-[10px] text-white/50">{app.badge}</span>
                        </div>
                        <div className="text-[11.5px] text-white/60 truncate">{app.subtitle}</div>
                      </div>
                    </div>

                    <span
                      className={`w-6 h-6 rounded-full grid place-items-center shrink-0 border ${
                        selected
                          ? 'bg-[#2fe0d0] border-[#2fe0d0] text-[#0b1d3a]'
                          : 'border-white/25 text-transparent'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" strokeWidth={2.6} />
                    </span>
                  </button>
                );
              })}
            </div>

            {error && <div className="w-full text-xs text-red-300 text-left mb-3 px-1">{error}</div>}

            <div className="w-full flex items-center gap-2 text-[11px] text-white/55 mb-5">
              <ShieldCheck className="w-4 h-4 text-[#2fe0d0] shrink-0" />
              <span>Your profile and active platform presets are saved to your account.</span>
            </div>

            <LiquidButton
              type="button"
              variant="solidWhite"
              size="lg"
              disabled={busy}
              onClick={() => void handleFinishOnboarding()}
              className="w-full"
            >
              {busy ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                `Enter dashboard (${connectedApps.length} active)`
              )}
            </LiquidButton>

            {onSignOut && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSignOutClick()}
                className="mt-3 inline-flex items-center gap-1.5 text-xs text-white/50 hover:text-white bg-transparent border-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign out
              </button>
            )}
          </>
        )}
      </div>

      {/* Social Proof Row using verified avatar sheet */}
      <div className="relative z-10 mt-6 flex flex-col items-center text-center">
        <p className="text-white/75 text-xs mb-2">
          Join <span className="font-medium text-white">thousands</span> of students &amp; founders
          already tracking opportunities with Glint.
        </p>
        <div className="flex -space-x-2">
          <span className="glint-avatar glint-av-0 w-7 h-7 border-2 border-[#0e1f3d]" />
          <span className="glint-avatar glint-av-1 w-7 h-7 border-2 border-[#0e1f3d]" />
          <span className="glint-avatar glint-av-2 w-7 h-7 border-2 border-[#0e1f3d]" />
          <span className="glint-avatar glint-av-4 w-7 h-7 border-2 border-[#0e1f3d]" />
        </div>
      </div>
    </div>
  );
};

export { SignIn1 as default };
