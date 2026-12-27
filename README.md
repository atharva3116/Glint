<div align="center">

# Glint

**Your AI Radar for Career Signals.**

*Turn messy LinkedIn DMs, Gmail threads, and Discord invites into prioritized, one-click action plans — zero manual CRM entry.*

[![Live Demo](https://img.shields.io/badge/Live%20Demo-Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://github.com/atharva3116/Glint)
[![Powered by Gemini](https://img.shields.io/badge/Gemini%202.0%20Flash%20Vision-4285F4?style=for-the-badge&logo=google&logoColor=white)](https://ai.google.dev/)
[![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com/)
[![React](https://img.shields.io/badge/React%20%2B%20Vite-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)

</div>

---

## The Problem

Every day, high-stakes career opportunities slip through the cracks — not because candidates lack talent, but because modern networking is fragmented:

- **Recruiter DMs** get buried in LinkedIn notifications
- **Research & lab inquiries** sit unread in crowded Gmail inboxes
- **Hackathon team invites** fade inside fast-moving Discord servers

Existing CRMs are built for enterprise sales teams and demand tedious manual data entry. **Glint** is candidate-owned, requires zero manual CRM entry, and keeps your highest-value conversations front and center.

---

## Key Features

- **Screenshot-to-Action Triage:** Paste any networking screenshot directly from your clipboard (`Ctrl+V`) or test instantly with built-in sample triggers (*NVIDIA Recruiter DM*, *Research Lab Inquiry*, *Hackathon Team Invite*).
- **5-Step Transparent Agent Pipeline:** Powered by **Gemini 2.0 Flash Vision**, Glint:
  1. Reads thread pixels directly
  2. Extracts sender, role, company, and core intent
  3. Calculates a **1–5 Priority Score**
  4. Estimates a **$ Value at Risk** heuristic based on role tier and reply delay *(set to `$0` for non-interview items)*
  5. Resolves email routing via the **Shadow Link Engine** and drafts a high-EQ, context-aware reply
- **Bento Command Center & Intelligence Dossier:** High-contrast dashboard featuring:
  - Live top stats strip (*Signals Analyzed*, *High Priority Waiting*, *Replied*)
  - Signature **Noise-Removal Split Slider** exposing pure message signal
  - Deduplicated **Radar Queue** views across LinkedIn, Gmail, Discord, and Executive Actions
  - **Reverse Mirror** recruiter check, **Network Pulse**, and dark **Urgency & Reply Radar** analytics chart
- **Executive Action Cards:** Expand **"Why this score?"** reasoning, switch reply tone (**Direct**, **Warm**, or **Concise**), copy the message/shadow link in one click, jump straight into a ready-to-send **Gmail draft**, and persist replied status live in Supabase.
- **Real Browser Push Notifications:** Powered by **VAPID keys**, a **Service Worker**, and Supabase — with a live desktop test alert button so high-priority leads never go cold.
- **Ask Glint Assistant Overlay:** Compact, lag-free overlay for instant follow-up guidance.
- **Secure Auth & Smooth UX:** Verified 6-digit **Email OTP** authentication via Supabase and smooth, GPU-accelerated, 120Hz-ready animations.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React, Vite, Next.js, Tailwind CSS |
| **AI / Vision Engine** | Google Gemini 2.0 Flash Vision |
| **Backend & Database** | Supabase (PostgreSQL + 6-digit Email OTP Auth) |
| **Notifications** | Web Push API (VAPID Keys + Service Worker) |
| **Deployment** | Vercel |

---

## Getting Started

### Prerequisites
- Node.js `>= 18`
- A [Google AI Studio](https://aistudio.google.com/) API key (for Gemini 2.0 Flash Vision)
- A [Supabase](https://supabase.com/) project

### Local Setup

1. **Clone the repository**
   ```bash
   git clone [https://github.com/atharva3116/Glint.git](https://github.com/atharva3116/Glint.git)
   cd Glint
