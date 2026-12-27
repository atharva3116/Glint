# Glint — AI Social Radar & Career Intelligence

> **Live Demo:** https://your-project-name.vercel.app *(replace with your Vercel deployment URL)*

**Glint** is a multimodal AI career-intelligence agent that turns screenshots of **LinkedIn DMs, Discord pings, and Gmail threads** into ranked opportunities, transparent ghost-risk estimates, probable shadow links, and platform-native replies in seconds.

---

## What Glint Does

- **Live AI Agent Scanner** — Drag, drop, browse, or paste (`Ctrl+V`) any message screenshot (or click one of the 3 built-in demo threads) to extract sender metadata, role, company, intent, urgency score (`P1–P5`), and a tailored high-EQ reply.
- **Transparent Opportunity-Cost Metric (`Est. Value at Risk`)** — Estimates opportunity value in USD using an instant local heuristic (role/company tier, urgency multiplier, and reply-delay decay) with an expandable *"Why this value?"* breakdown.
- **Shadow Link Resolution & One-Click Actions** — Surfacing probable routing addresses alongside instant Copy Reply, Copy Shadow Link, Gmail handoff, reminder, and Mark Replied controls.
- **Reverse Mirror (6-Second Recruiter Audit)** — Audits LinkedIn profile or resume screenshots with a rewritten headline, red flags, missing skills, and an appeal score calibrated to your target role.
- **Network Pulse & Radar Queue** — Tracks prioritized opportunities with deduplicated queue records and a 72-hour urgency-weighted live demo engine.
- **Ask Glint Assistant** — Compact floating Q&A drawer aware of the active scanned context.
- **Auth & Dark Mode** — Supports Supabase 6-digit Email OTP / Google sign-in, NextAuth email fallback, browser push notifications, and a crisp light/dark theme toggle.

---

## Tech Stack

- **Framework:** Next.js 15 (App Router), React 19, TypeScript
- **Styling & Motion:** Tailwind CSS v4, Framer Motion (`motion/react`), Lucide React
- **AI & Vision:** Google Gemini API via `@google/genai` (server-side proxy routes under `app/api/*`)
- **Authentication:** Supabase Auth (`@supabase/supabase-js`) & NextAuth.js v5 (`next-auth`)
- **Deployment:** Vercel (standard `next build` / `next start`)

---

## Environment Variables

Create a `.env.local` file for local development (ignored by Git via `.gitignore`) or add these under **Project Settings → Environment Variables** in Vercel:

| Variable | Required | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | **Yes** | Server-side API key for Gemini vision analysis, Reverse Mirror audits, and Ask Glint chat. Never prefix with `NEXT_PUBLIC_` or `VITE_`. |
| `NEXT_PUBLIC_SUPABASE_URL` | Optional* | Overrides the Supabase project URL for Email OTP / Google Auth. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Optional* | Overrides the client-side Supabase publishable key. |
| `APP_URL` | Optional | Public URL of your deployed app (e.g., `https://your-project-name.vercel.app`) for auth callbacks and gateway links. |
| `AUTH_SECRET` | Optional | Secret used if enabling NextAuth.js v5 email verification routes. |
| `RESEND_API_KEY` / `SMTP_*` / `EMAIL_FROM` | Optional | Email provider credentials if enabling NextAuth email OTP delivery. |
| `DISCORD_BOT_TOKEN` / `DISCORD_CLIENT_ID` / `GLINT_INBOUND_SECRET` / `GLINT_API_BASE_URL` | Optional | Credentials if running the optional Discord / Gmail inbound gateway. |

\* The client includes fallback Supabase project configuration so demo authentication works immediately, but configuring `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in Vercel is recommended for your own deployment.

---

## Local Setup

1. **Install dependencies**
   ```bash
   npm install
   ```
   *(or `bun install` if you prefer Bun)*

2. **Configure environment variables**
   ```bash
   cp .env.example .env.local
   ```
   Fill in `GEMINI_API_KEY` inside `.env.local`.

3. **Run the development server**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

4. **Verify production build locally**
   ```bash
   npm run build
   npm run start
   ```

---

## Deploy to Vercel

1. Push this repository to GitHub (`.env*` files are excluded via `.gitignore`).
2. Import the repository into [Vercel](https://vercel.com/new) — Next.js is auto-detected (`npm run build`).
3. Add **`GEMINI_API_KEY`** (and any optional variables above) under **Environment Variables**.
4. Click **Deploy**, then update the **Live Demo** URL at the top of this README.
