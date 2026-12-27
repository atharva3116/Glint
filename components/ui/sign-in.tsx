'use client';

import React from 'react';
import { Loader2, Mail, User, X } from 'lucide-react';

// --- HELPER COMPONENTS (ICONS) ---

const GoogleIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
    <path
      fill="#FFC107"
      d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-6.627 0-12-5.373-12-12s12-5.373 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-2.641-.21-5.236-.611-7.743z"
    />
    <path
      fill="#FF3D00"
      d="M6.306 14.691l6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z"
    />
    <path
      fill="#4CAF50"
      d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238C29.211 35.091 26.715 36 24 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z"
    />
    <path
      fill="#1976D2"
      d="M43.611 20.083H42V20H24v8h11.303c-.792 2.237-2.231 4.166-4.087 5.571l6.19 5.238C42.022 35.026 44 30.038 44 24c0-2.641-.21-5.236-.611-7.743z"
    />
  </svg>
);

// --- TYPE DEFINITIONS ---

export interface Testimonial {
  avatarSrc: string;
  name: string;
  handle: string;
  text: string;
}

export interface SignInPageProps {
  title?: React.ReactNode;
  description?: React.ReactNode;
  heroImageSrc?: string;
  testimonials?: Testimonial[];
  mode?: 'signin' | 'signup';
  error?: string;
  notice?: string;
  busy?: boolean;
  onSignIn?: (event: React.FormEvent<HTMLFormElement>) => void;
  onGoogleSignIn?: () => void;
  onCreateAccount?: () => void;
  onClose?: () => void;
  customContent?: React.ReactNode;
  emailValue?: string;
  onEmailChange?: (value: string) => void;
  nameValue?: string;
  onNameChange?: (value: string) => void;
}

// --- SUB-COMPONENTS ---

const GlassInputWrapper = ({ children }: { children: React.ReactNode }) => (
  <div className="glint-auth-input-wrap rounded-2xl border border-[#0b1d3a]/14 bg-[#f6f8fc]/80 backdrop-blur-sm transition-colors focus-within:border-[#5b7cf0] focus-within:bg-[#eef3ff]/60 flex items-center px-3.5">
    {children}
  </div>
);

const TestimonialCard = ({ testimonial, delay }: { testimonial: Testimonial; delay: string }) => (
  <div
    className={`animate-testimonial ${delay} flex items-start gap-3 rounded-3xl bg-[#0e1f3d]/55 backdrop-blur-xl border border-white/15 p-5 w-64 text-white`}
  >
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img
      src={testimonial.avatarSrc}
      referrerPolicy="no-referrer"
      className="h-10 w-10 object-cover rounded-2xl shrink-0"
      alt={testimonial.name}
    />
    <div className="text-sm leading-snug">
      <p className="flex items-center gap-1 font-medium m-0">{testimonial.name}</p>
      <p className="text-white/60 m-0 text-xs">{testimonial.handle}</p>
      <p className="mt-1 text-white/85 m-0 text-xs">{testimonial.text}</p>
    </div>
  </div>
);

// --- MAIN COMPONENT ---

export const SignInPage: React.FC<SignInPageProps> = ({
  title = <span className="font-medium text-[#0b1d3a] tracking-tighter">Welcome</span>,
  description = 'Create an account or log in with a 6-digit email verification code or Google.',
  heroImageSrc,
  testimonials = [],
  mode = 'signup',
  error,
  notice,
  busy = false,
  onSignIn,
  onGoogleSignIn,
  onCreateAccount,
  onClose,
  customContent,
  emailValue,
  onEmailChange,
  nameValue,
  onNameChange,
}) => {
  return (
    <div className="glint-auth-shell min-h-[100dvh] w-full flex flex-col md:flex-row bg-white text-[#0b1d3a] relative overflow-y-auto">
      {onClose && (
        <button
          type="button"
          aria-label="Close sign in page"
          onClick={onClose}
          className="fixed md:absolute top-5 right-5 z-30 size-10 rounded-full bg-white/90 hover:bg-white text-[#0b1d3a] border border-[#0b1d3a]/12 grid place-items-center cursor-pointer shadow-sm transition-colors"
        >
          <X className="w-4 h-4" strokeWidth={2} />
        </button>
      )}

      {/* Left column: unified Email OTP / Google auth or onboarding step */}
      <section className="flex-1 flex items-center justify-center px-6 py-12 sm:p-10 md:p-14">
        <div className="w-full max-w-md">
          {/* Brand mark */}
          <div className="animate-element animate-delay-100 flex items-center gap-2.5 mb-8">
            <svg width="24" height="24" viewBox="0 0 22 22" fill="none" aria-hidden="true">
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
            <span className="text-[18px] font-medium tracking-[-0.02em] text-[#0b1d3a]">Glint</span>
          </div>

          {customContent ? (
            customContent
          ) : (
            <div className="flex flex-col gap-5">
              <div>
                <h1 className="animate-element animate-delay-100 text-4xl md:text-5xl font-semibold leading-[1.06] tracking-[-0.03em] m-0">
                  {title}
                </h1>
                <p className="animate-element animate-delay-200 text-sm text-[#1d2f4f]/70 mt-2.5 mb-0 leading-relaxed">
                  {description}
                </p>
              </div>

              {notice && (
                <div className="animate-element animate-delay-200 px-4 py-3 rounded-2xl bg-[#eef3ff] border border-[#5b7cf0]/25 text-xs text-[#1d2f4f] leading-relaxed">
                  {notice}
                </div>
              )}

              <form className="space-y-4" onSubmit={onSignIn}>
                {mode === 'signup' && onNameChange && (
                  <div className="animate-element animate-delay-300">
                    <label
                      htmlFor="glint-auth-name"
                      className="text-xs font-medium text-[#1d2f4f]/70 block mb-1.5"
                    >
                      Full Name
                    </label>
                    <GlassInputWrapper>
                      <User className="glint-auth-icon w-4 h-4 text-[#5b7cf0] shrink-0" strokeWidth={2} />
                      <input
                        id="glint-auth-name"
                        name="name"
                        type="text"
                        autoComplete="name"
                        value={nameValue ?? ''}
                        onChange={(e) => onNameChange(e.target.value)}
                        placeholder="Enter your full name"
                        className="glint-auth-input w-full bg-transparent text-sm text-[#0b1d3a] placeholder:text-[#1d2f4f]/40 py-3.5 px-2.5 rounded-2xl focus:outline-none border-0"
                      />
                    </GlassInputWrapper>
                  </div>
                )}

                <div className="animate-element animate-delay-300">
                  <label
                    htmlFor="glint-auth-email"
                    className="text-xs font-medium text-[#1d2f4f]/70 block mb-1.5"
                  >
                    Email Address
                  </label>
                  <GlassInputWrapper>
                    <Mail className="glint-auth-icon w-4 h-4 text-[#5b7cf0] shrink-0" strokeWidth={2} />
                    <input
                      id="glint-auth-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      value={emailValue ?? ''}
                      onChange={onEmailChange ? (e) => onEmailChange(e.target.value) : undefined}
                      placeholder="you@university.edu"
                      className="glint-auth-input w-full bg-transparent text-sm text-[#0b1d3a] placeholder:text-[#1d2f4f]/40 py-3.5 px-2.5 rounded-2xl focus:outline-none border-0"
                    />
                  </GlassInputWrapper>
                </div>

                {error && (
                  <div className="text-xs text-[#b91c1c] bg-[#fef2f2] border border-[#fecaca] rounded-xl px-3.5 py-2.5 leading-relaxed">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="animate-element animate-delay-500 w-full rounded-2xl bg-[#0b1d3a] py-3.5 text-sm font-medium text-white hover:bg-[#173059] disabled:opacity-60 transition-colors cursor-pointer border-0 flex items-center justify-center gap-2"
                >
                  {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                  Send 6-Digit Code
                </button>
              </form>

              <div className="animate-element animate-delay-600 relative flex items-center justify-center my-0.5">
                <span className="glint-auth-divider-line w-full border-t border-[#0b1d3a]/10" />
                <span className="glint-auth-divider-label px-4 text-xs text-[#1d2f4f]/50 bg-white absolute">
                  Or continue with
                </span>
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={() => onGoogleSignIn?.()}
                className="animate-element animate-delay-700 w-full flex items-center justify-center gap-3 border border-[#0b1d3a]/14 bg-white rounded-2xl py-3.5 text-sm font-medium text-[#0b1d3a] hover:bg-[#f6f8fc] disabled:opacity-60 transition-colors cursor-pointer"
              >
                <GoogleIcon />
                Continue with Google
              </button>

              <p className="animate-element animate-delay-800 text-center text-xs text-[#1d2f4f]/65 m-0">
                {mode === 'signup' ? 'Already have an account? ' : 'New to Glint? '}
                <button
                  type="button"
                  onClick={() => onCreateAccount?.()}
                  className="text-[#5b7cf0] font-medium hover:underline bg-transparent border-0 cursor-pointer p-0 text-xs transition-colors"
                >
                  {mode === 'signup' ? 'Log In' : 'Create Account'}
                </button>
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Right column: clean full-height visual */}
      {heroImageSrc && (
        <section className="hidden md:block flex-1 relative p-4 min-h-[100dvh]">
          <div
            className="animate-slide-right animate-delay-300 absolute inset-4 rounded-3xl bg-cover bg-center overflow-hidden bg-[#0e1f3d]"
            style={{ backgroundImage: `url(${heroImageSrc})` }}
          >
            <div className="absolute inset-0 bg-gradient-to-t from-[#0b1d3a]/55 via-transparent to-[#0b1d3a]/15" />
          </div>
          {testimonials.length > 0 && (
            <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex gap-4 px-8 w-full justify-center">
              <TestimonialCard testimonial={testimonials[0]} delay="animate-delay-1000" />
              {testimonials[1] && (
                <div className="hidden xl:flex">
                  <TestimonialCard testimonial={testimonials[1]} delay="animate-delay-1200" />
                </div>
              )}
              {testimonials[2] && (
                <div className="hidden 2xl:flex">
                  <TestimonialCard testimonial={testimonials[2]} delay="animate-delay-1400" />
                </div>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
};

export default SignInPage;
