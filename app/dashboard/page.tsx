import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Activity, ArrowRight, LogOut, Radar, ShieldCheck, Sparkles } from 'lucide-react';
import { auth, signOut } from '@/auth';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user) {
    redirect('/?auth=1');
  }

  const sessionJson = JSON.stringify(
    {
      user: {
        id: session.user.id ?? null,
        name: session.user.name ?? null,
        email: session.user.email ?? null,
        image: session.user.image ?? null,
      },
      expires: session.expires,
    },
    null,
    2
  );

  async function handleSignOut() {
    'use server';
    await signOut({ redirectTo: '/' });
  }

  return (
    <main className="min-h-[100dvh] bg-[#f6f8fc] text-[#0b1d3a] px-6 py-12 md:px-10">
      <div className="mx-auto max-w-5xl flex flex-col gap-8">
        {/* Top bar */}
        <header className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[#0b1d3a]/10">
          <Link href="/" className="inline-flex items-center gap-2.5 text-[#0b1d3a]">
            <svg width="24" height="24" viewBox="0 0 22 22" fill="none" aria-hidden="true">
              <circle cx="11" cy="11" r="11" fill="#5b7cf0" />
              <path d="M4 9.5c2.3-1.6 4.7-1.6 7 0s4.7 1.6 7 0" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
              <path d="M4 13.5c2.3-1.6 4.7-1.6 7 0s4.7 1.6 7 0" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            <span className="text-[18px] font-medium tracking-[-0.02em]">Glint</span>
          </Link>

          <div className="flex items-center gap-3">
            <Link
              href="/#scanner"
              className="text-sm font-medium text-[#1d2f4f]/75 hover:text-[#0b1d3a] transition-colors"
            >
              Open Scanner
            </Link>
            <form action={handleSignOut}>
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-full bg-[#0b1d3a] px-4 py-2 text-xs font-medium text-white hover:bg-[#173059] transition-colors cursor-pointer border-0"
              >
                <LogOut className="w-3.5 h-3.5" strokeWidth={2} />
                Log Out
              </button>
            </form>
          </div>
        </header>

        {/* Welcome Card */}
        <section className="rounded-2xl bg-[#0e1f3d] text-white p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2fe0d0] mb-2">
              <ShieldCheck className="w-4 h-4" strokeWidth={2} />
              Email OTP Session Verified
            </div>
            <h1 className="text-3xl font-normal tracking-[-0.035em] m-0">
              Welcome, {session.user.name || session.user.email}
            </h1>
            <p className="text-sm text-[#cbd5e1] mt-1.5 mb-0">{session.user.email}</p>
          </div>

          <Link
            href="/#scanner"
            className="inline-flex items-center gap-2 rounded-full bg-white text-[#0b1d3a] px-5 py-2.5 text-sm font-medium hover:bg-[#eef3ff] transition-colors shrink-0"
          >
            Launch Live Agent
            <ArrowRight className="w-4 h-4" strokeWidth={2} />
          </Link>
        </section>

        {/* Quick jumps */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            {
              title: 'Live AI Scanner',
              desc: 'Upload screenshots for Ghost Risk, Interview Coach & Teleport drafts.',
              href: '/#scanner',
              Icon: Radar,
            },
            {
              title: 'Network Pulse',
              desc: 'Watch the weighted 72-hour feed and trigger live hackathon demo events.',
              href: '/#network-pulse',
              Icon: Activity,
            },
            {
              title: 'Reverse Mirror',
              desc: 'Audit a LinkedIn profile or resume for recruiter red flags & rewrites.',
              href: '/#reverse-mirror',
              Icon: Sparkles,
            },
          ].map(({ title, desc, href, Icon }) => (
            <Link
              key={title}
              href={href}
              className="rounded-2xl bg-white border border-[#0b1d3a]/10 p-5 hover:border-[#5b7cf0]/50 transition-colors flex flex-col gap-2"
            >
              <span className="w-9 h-9 rounded-xl bg-[#eef3ff] text-[#5b7cf0] grid place-items-center">
                <Icon className="w-4 h-4" strokeWidth={2} />
              </span>
              <h2 className="text-base font-medium m-0 mt-1 text-[#0b1d3a]">{title}</h2>
              <p className="text-xs text-[#1d2f4f]/65 leading-relaxed m-0">{desc}</p>
            </Link>
          ))}
        </section>

        {/* NextAuth Session JSON Schema */}
        <section className="rounded-2xl bg-white border border-[#0b1d3a]/10 p-6">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-medium m-0 text-[#0b1d3a]">
              Active NextAuth Session Schema
            </h2>
            <span className="text-xs font-medium text-[#1d2f4f]/70">JWT Strategy · Redirect: /dashboard</span>
          </div>
          <pre className="m-0 overflow-auto p-4 rounded-xl bg-[#0e1f3d] text-[#e2e8f0] text-xs leading-relaxed font-mono">
            {sessionJson}
          </pre>
        </section>
      </div>
    </main>
  );
}
