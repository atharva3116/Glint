"use client";

import * as React from "react";
import {
  Archive,
  Bell,
  Briefcase,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Hash,
  Home,
  Inbox,
  Mail,
  MessageSquare,
  MoreHorizontal,
  Paperclip,
  Pause,
  Play,
  Plus,
  Reply,
  Search,
  Send,
  Smile,
  Star,
  Trash2,
  Users,
} from "lucide-react";
import { TextReveal } from "@/components/ui/text-reveal";

/**
 * Agent Scan Carousel — a stream of real message screenshots (LinkedIn, Gmail,
 * Discord) drifting through a glowing cyan scanner beam. Right of the beam each
 * item is the raw screenshot as students see it; left of the beam it resolves
 * into structured Glint JSON signal data with a live noise-reduction counter
 * riding on the scanner front.
 *
 * Drag and fling the stream, or focus it and use ArrowLeft / ArrowRight.
 */

export interface AgentScanCard {
  /** The raw screenshot view, drawn at 800 x 500 design pixels. */
  face: React.ReactNode;
  /** Structured JSON / agent-readable payload shown left of the scanner. */
  markup: string;
  /** Extracted signal notes shown in the second code column. */
  notes?: string[];
  /** Tokens before and after; the counter interpolates as the card crosses the beam. */
  original: number;
  compressed: number;
  /** Accessible name for the screenshot. */
  label: string;
}

export interface AgentScanCarouselProps {
  id?: string;
  cards?: AgentScanCard[];
  eyebrow?: string;
  title?: string;
  titleItalic?: string;
  description?: string;
  ctaLabel?: string;
  ctaHref?: string;
  onCtaClick?: () => void;
  counterLabel?: string;
  /** Drift speed in px per second at full size. */
  speed?: number;
  /** Automatically drift and scan continuously until paused. */
  autoPlay?: boolean;
  /** Beam, shed pixels, and counter pill background. */
  accent?: string;
  /** Secondary glow color blended into the beam edge. */
  beamSecondary?: string;
  /** Primary button fill. */
  ctaColor?: string;
  /** Definite height value (avoid bare percentages). */
  height?: string;
  /** Optional Google Fonts stylesheet for monospace readout; pass null to skip. */
  fontHref?: string | null;
  className?: string;
}

const FONT_HREF =
  "https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&display=swap";

// Card geometry (800 x 500 screenshot frames at 1x scale).
const CARD_W = 800;
const CARD_H = 500;
const GAP = 80;
const PITCH = CARD_W + GAP;
const STAGE_H = 580;
const CARD_TOP = 40;

// #region model
export function wrap(x: number, period: number): number {
  return ((x % period) + period) % period;
}

export function slotX(
  i: number,
  offset: number,
  pitch: number,
  period: number,
): number {
  return wrap(i * pitch + offset + pitch, period) - pitch;
}

export function scanProgress(
  scanX: number,
  cardX: number,
  cardW: number,
): number {
  if (scanX < cardX || scanX > cardX + cardW) return -1;
  return (scanX - cardX) / cardW;
}

export function tokenReadout(
  p: number,
  original: number,
  compressed: number,
): { saved: number; percent: number } {
  const q = Math.min(1, Math.max(0, p));
  return {
    saved: Math.round(q * (original - compressed)),
    percent: Math.round(q * (1 - compressed / original) * 100),
  };
}

export function formatTokens(n: number): string {
  return "-" + Math.round(n).toLocaleString("en-US");
}

export function relaxVelocity(
  v: number,
  base: number,
  dt: number,
  tau: number,
): number {
  return base + (v - base) * Math.exp(-dt / tau);
}

export function fitScale(stageW: number, availH: number): number {
  const byW = (stageW - 32) / CARD_W;
  const byH = availH / STAGE_H;
  return Math.max(0.32, Math.min(1, byW, byH));
}
// #endregion model

const css = [
  ".asc-root{position:relative;width:100%;overflow:hidden;background:#f4f7fc;color:#0b1d3a;display:flex;flex-direction:column;justify-content:center;font-family:'Inter Tight',ui-sans-serif,system-ui,sans-serif;-webkit-font-smoothing:antialiased;padding:72px 0 56px;box-sizing:border-box}",
  ".asc-gridlines{position:absolute;inset:0;pointer-events:none;opacity:.42;-webkit-mask-image:linear-gradient(to bottom,#000 0,rgba(0,0,0,.55) 40%,transparent 85%);mask-image:linear-gradient(to bottom,#000 0,rgba(0,0,0,.55) 40%,transparent 85%)}",
  ".asc-head{position:relative;z-index:2;width:100%;max-width:1360px;margin:0 auto;padding:0 var(--gut,32px);box-sizing:border-box;display:grid;grid-template-columns:minmax(0,680px) minmax(0,540px);justify-content:space-between;align-items:end;column-gap:48px;row-gap:24px}",
  ".asc-eyebrow{margin:0 0 14px;font-family:'IBM Plex Mono',ui-monospace,monospace;font-size:12px;line-height:18px;font-weight:500;letter-spacing:.12em;text-transform:uppercase;color:#5b7cf0}",
  ".asc-title{margin:0;font-family:'Inter Tight',ui-sans-serif,system-ui,sans-serif;font-weight:400;font-size:clamp(34px,3.6vw,54px);line-height:1.05;letter-spacing:-.035em;color:#0b1d3a}",
  ".asc-title-italic{display:block;font-family:Georgia,'Times New Roman',serif;font-style:italic;font-weight:400;letter-spacing:-.02em;color:#1d3b6e;margin-top:2px}",
  ".asc-desc{margin:0;font-size:clamp(15px,1.15vw,17px);line-height:1.58;color:rgba(29,47,79,.78)}",
  ".asc-cta{display:inline-flex;align-items:center;justify-content:center;gap:8px;margin-top:22px;height:44px;padding:0 24px;border-radius:999px;font-size:14px;line-height:1;font-weight:500;color:#fff;text-decoration:none;border:1px solid rgba(255,255,255,.16);box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 8px 24px -10px rgba(11,29,58,.45);transition:transform .25s cubic-bezier(.22,1,.36,1),filter .25s;cursor:pointer}",
  ".asc-cta:hover{transform:translateY(-1px);filter:brightness(1.08)}",
  ".asc-cta:focus-visible,.asc-stage:focus-visible{outline:2px solid var(--asc-accent);outline-offset:4px}",
  ".asc-stage{position:relative;z-index:1;width:100%;flex:none;cursor:grab;touch-action:pan-y;-webkit-user-select:none;user-select:none;outline:none}",
  ".asc-stage[data-drag='1']{cursor:grabbing}",
  ".asc-fade{position:absolute;inset:0;-webkit-mask-image:linear-gradient(to right,transparent 0,#000 6%,#000 94%,transparent 100%);mask-image:linear-gradient(to right,transparent 0,#000 6%,#000 94%,transparent 100%)}",
  ".asc-card{position:absolute;left:0;top:0;width:800px;height:500px;transform-origin:0 0;will-change:transform}",
  ".asc-face{position:absolute;inset:0;border-radius:22px;overflow:hidden;will-change:clip-path;box-shadow:0 22px 55px -24px rgba(11,29,58,.32),0 0 0 1px rgba(11,29,58,.1);background:#fff}",
  ".asc-code{position:absolute;inset:0;border-radius:22px;overflow:hidden;will-change:clip-path;display:flex;font-family:'IBM Plex Mono',ui-monospace,monospace;font-size:12.5px;line-height:19px;white-space:pre-wrap;padding:28px 30px;box-sizing:border-box;background:#0e1f3d;color:#dbeafe;box-shadow:inset 0 0 0 1px rgba(143,230,244,.14)}",
  ".asc-code-main{width:416px;flex:none;padding-right:24px;box-sizing:border-box;color:#e2ecff;border-right:1px solid rgba(143,230,244,.12)}",
  ".asc-code-notes{flex:1;padding-left:24px;box-sizing:border-box;color:#8fe6f4}",
  ".asc-canvas{position:absolute;left:0;top:0;pointer-events:none;z-index:3}",
  ".asc-meter{position:absolute;z-index:4;display:flex;flex-direction:column;align-items:center;pointer-events:none;transform:translateX(-50%)}",
  ".asc-meter-label{font-family:'IBM Plex Mono',ui-monospace,monospace;font-size:11px;line-height:16px;font-weight:500;letter-spacing:.08em;text-transform:uppercase;white-space:nowrap;margin-bottom:8px;color:rgba(11,29,58,.58)}",
  ".asc-pill{display:flex;align-items:center;gap:20px;height:32px;padding:0 16px;box-sizing:border-box;border-radius:999px;background:var(--asc-accent);box-shadow:0 0 26px 0 var(--asc-glow),0 4px 14px -4px rgba(11,29,58,.24);color:#0b1d3a;white-space:nowrap}",
  ".asc-pill-n{font-family:'IBM Plex Mono',ui-monospace,monospace;font-size:14px;line-height:20px;font-weight:500;min-width:7ch;font-variant-numeric:tabular-nums}",
  ".asc-pill-p{font-family:'IBM Plex Mono',ui-monospace,monospace;font-size:11.5px;line-height:20px;font-weight:500;opacity:.85}",
  ".asc-controls{position:relative;z-index:2;width:100%;max-width:860px;margin:12px auto 0;padding:0 24px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;gap:14px;flex-wrap:wrap}",
  ".asc-ctrl-btn{width:34px;height:34px;border-radius:999px;border:1px solid rgba(11,29,58,.14);background:rgba(255,255,255,.78);color:#0b1d3a;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;transition:background .2s,border-color .2s,transform .2s;padding:0}",
  ".asc-ctrl-btn:hover{background:#fff;border-color:rgba(11,29,58,.32);transform:translateY(-1px)}",
  ".asc-ctrl-btn:focus-visible,.asc-seg:focus-visible{outline:2px solid var(--asc-accent);outline-offset:3px}",
  ".asc-ctrl-play{background:#0b1d3a;color:#fff;border-color:#0b1d3a}",
  ".asc-ctrl-play:hover{background:#173059;border-color:#173059}",
  ".asc-segs{display:flex;align-items:center;gap:6px}",
  ".asc-seg{position:relative;width:36px;height:20px;display:inline-flex;align-items:center;background:transparent;border:0;padding:0;cursor:pointer}",
  ".asc-seg-track{width:100%;height:3px;border-radius:999px;background:rgba(11,29,58,.14);overflow:hidden;position:relative}",
  ".asc-seg-fill{position:absolute;inset:0;background:linear-gradient(90deg,#5b7cf0,#2fe0d0);transform-origin:0 50%;transform:scaleX(0)}",
  ".asc-meta-line{font-family:'IBM Plex Mono',ui-monospace,monospace;font-size:11.5px;line-height:16px;color:rgba(29,47,79,.66);font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:340px}",
  ".asc-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}",
  "@media (max-width:900px){.asc-head{grid-template-columns:minmax(0,1fr);align-items:start}.asc-cta{margin-top:18px}.asc-root{padding:56px 0 40px}.asc-seg{width:24px}}",
  "@media (prefers-reduced-motion:reduce){.asc-cta{transition:none}.asc-cta:hover{transform:none}}",
].join("");

/* ---------------- Authentic Sample Screenshot Faces (800 x 500) ---------------- */

function MacDots({ dark = false }: { dark?: boolean }) {
  const ring = dark ? "0 0 0 0.5px rgba(255,255,255,0.18)" : "0 0 0 0.5px rgba(11,29,58,0.12)";
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 6, marginRight: 10 }}>
      <span style={{ width: 9, height: 9, borderRadius: 99, background: "#ff5f57", boxShadow: ring, display: "block" }} />
      <span style={{ width: 9, height: 9, borderRadius: 99, background: "#febc2e", boxShadow: ring, display: "block" }} />
      <span style={{ width: 9, height: 9, borderRadius: 99, background: "#28c840", boxShadow: ring, display: "block" }} />
    </div>
  );
}

function LinkedInScreenshot(props: {
  sender: string;
  initials: string;
  avatarBg: string;
  role: string;
  location: string;
  meta: string;
  threadPreview: { name: string; snippet: string; time: string; active?: boolean; unread?: boolean }[];
  body: string[];
  footerAlert: string;
}) {
  return (
    <div style={{ position: "absolute", inset: 0, background: "#f3f2ef", fontFamily: "'Inter Tight',ui-sans-serif,system-ui,sans-serif", color: "#191919" }}>
      {/* Top LinkedIn bar */}
      <div style={{ height: 50, background: "#fff", borderBottom: "1px solid #e0dfdc", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 20px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <MacDots />
          <div style={{ width: 28, height: 28, borderRadius: 5, background: "#0a66c2", color: "#fff", fontWeight: 700, fontSize: 16, display: "grid", placeItems: "center" }}>
            in
          </div>
          <div style={{ width: 210, height: 30, borderRadius: 5, background: "#edf3f8", display: "flex", alignItems: "center", gap: 8, padding: "0 10px", fontSize: 12.5, color: "#5f666d" }}>
            <Search size={13} /> Search messages
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 22, color: "#666", fontSize: 11 }}>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}>
            <Home size={15} />
            <span>Home</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}>
            <Users size={15} />
            <span>Network</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}>
            <Briefcase size={15} />
            <span>Jobs</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2, color: "#0a66c2", fontWeight: 600 }}>
            <MessageSquare size={15} />
            <span>Messaging</span>
          </div>
        </div>
      </div>

      {/* Main split messaging window */}
      <div style={{ display: "flex", position: "absolute", top: 64, left: 22, right: 22, bottom: 20, background: "#fff", borderRadius: 10, border: "1px solid #dfdeda", overflow: "hidden" }}>
        {/* Left thread list */}
        <div style={{ width: 248, borderRight: "1px solid #e6e5e0", display: "flex", flexDirection: "column" }}>
          <div style={{ height: 42, borderBottom: "1px solid #e6e5e0", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 14px", fontSize: 13.5, fontWeight: 600 }}>
            <span>Messaging</span>
            <MoreHorizontal size={15} color="#666" />
          </div>
          <div style={{ flex: 1 }}>
            {props.threadPreview.map((t) => (
              <div
                key={t.name}
                style={{
                  padding: "12px 14px",
                  borderBottom: "1px solid #f0efeb",
                  background: t.active ? "#edf3f8" : "#fff",
                  boxShadow: t.active ? "inset 3px 0 0 #0a66c2" : "none",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, fontWeight: t.unread ? 600 : 500, color: "#191919" }}>
                  <span>{t.name}</span>
                  <span style={{ fontSize: 11, color: "#666", fontWeight: 400 }}>{t.time}</span>
                </div>
                <div style={{ fontSize: 11.5, color: "#666", marginTop: 3, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {t.snippet}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right active DM thread */}
        <div style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
          <div style={{ padding: "12px 18px", borderBottom: "1px solid #e6e5e0", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 11 }}>
              <div style={{ width: 40, height: 40, borderRadius: 99, background: props.avatarBg, color: "#fff", fontWeight: 600, fontSize: 14, display: "grid", placeItems: "center", flexShrink: 0 }}>
                {props.initials}
              </div>
              <div>
                <div style={{ fontSize: 15, fontWeight: 600, color: "#111827" }}>{props.sender}</div>
                <div style={{ fontSize: 11.5, color: "#5f666d" }}>
                  {props.role} · {props.location}
                </div>
              </div>
            </div>
            <span style={{ fontSize: 10.5, fontWeight: 600, color: "#0a66c2", letterSpacing: "0.05em" }}>INMAIL</span>
          </div>

          <div style={{ flex: 1, padding: "16px 20px", display: "flex", flexDirection: "column", gap: 12, overflow: "hidden" }}>
            <div style={{ fontSize: 10.5, fontWeight: 500, letterSpacing: "0.08em", color: "#6b7280", textTransform: "uppercase" }}>
              {props.meta}
            </div>
            {props.body.map((p, idx) => (
              <p key={idx} style={{ margin: 0, fontSize: 13.5, lineHeight: 1.52, color: "#1f2937" }}>
                {p}
              </p>
            ))}
            <div style={{ marginTop: "auto", fontSize: 12, fontWeight: 600, color: "#0a66c2", display: "flex", alignItems: "center", gap: 6 }}>
              <CheckCheck size={14} /> {props.footerAlert}
            </div>
          </div>

          {/* Composer chrome */}
          <div style={{ borderTop: "1px solid #e6e5e0", padding: "10px 16px", background: "#fafafa", display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 12, color: "#6b7280" }}>
            <span>Write a message…</span>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <Paperclip size={14} />
              <div style={{ width: 58, height: 26, borderRadius: 99, background: "#0a66c2", color: "#fff", fontSize: 11.5, fontWeight: 600, display: "grid", placeItems: "center" }}>
                Send
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function GmailScreenshot(props: {
  subject: string;
  sender: string;
  email: string;
  initials: string;
  avatarBg: string;
  dateLabel: string;
  folderLabel: string;
  body: string[];
  signature: string;
  attachment?: string;
}) {
  return (
    <div style={{ position: "absolute", inset: 0, background: "#f6f8fc", fontFamily: "'Inter Tight',ui-sans-serif,system-ui,sans-serif", color: "#1f1f1f" }}>
      {/* Top Gmail bar */}
      <div style={{ height: 50, background: "#f6f8fc", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 20px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <MacDots />
          <div style={{ display: "flex", alignItems: "center", gap: 7, fontWeight: 600, fontSize: 15, color: "#3c4043" }}>
            <Mail size={18} color="#ea4335" />
            <span>Gmail</span>
          </div>
          <div style={{ marginLeft: 14, width: 320, height: 32, borderRadius: 99, background: "#eaf1fb", display: "flex", alignItems: "center", gap: 8, padding: "0 14px", fontSize: 12.5, color: "#5f6368" }}>
            <Search size={14} /> Search mail
          </div>
        </div>
        <div style={{ fontSize: 11.5, color: "#5f6368" }}>{props.folderLabel}</div>
      </div>

      <div style={{ display: "flex", position: "absolute", top: 54, left: 0, right: 0, bottom: 0 }}>
        {/* Gmail mini sidebar */}
        <div style={{ width: 156, padding: "8px 10px 0", display: "flex", flexDirection: "column", gap: 4, fontSize: 12, color: "#444746" }}>
          <div style={{ height: 36, width: 116, borderRadius: 12, background: "#c2e7ff", color: "#001d35", fontWeight: 600, display: "flex", alignItems: "center", justifyContent: "center", gap: 7, marginBottom: 10 }}>
            <Plus size={14} /> Compose
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 9, padding: "6px 10px", borderRadius: 99, background: "#d3e3fd", color: "#0b1d3a", fontWeight: 600 }}>
            <Inbox size={14} /> Inbox
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 9, padding: "6px 10px" }}>
            <Star size={14} /> Starred
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 9, padding: "6px 10px" }}>
            <Send size={14} /> Sent
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 9, padding: "6px 10px" }}>
            <Archive size={14} /> Archive
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 9, padding: "6px 10px" }}>
            <Trash2 size={14} /> Trash
          </div>
        </div>

        {/* White email sheet */}
        <div style={{ flex: 1, margin: "0 18px 18px 0", background: "#fff", borderRadius: 14, border: "1px solid #e0e3e7", display: "flex", flexDirection: "column", overflow: "hidden" }}>
          <div style={{ padding: "18px 24px 12px", borderBottom: "1px solid #f0f2f5" }}>
            <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 16 }}>
              <div style={{ fontSize: 19, fontWeight: 500, letterSpacing: "-0.02em", color: "#1f1f1f", lineHeight: 1.25 }}>
                {props.subject}
              </div>
              <Star size={16} color="#f59e0b" fill="#f59e0b" style={{ flexShrink: 0, marginTop: 4 }} />
            </div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 14 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 11 }}>
                <div style={{ width: 36, height: 36, borderRadius: 99, background: props.avatarBg, color: "#fff", fontSize: 13, fontWeight: 600, display: "grid", placeItems: "center", flexShrink: 0 }}>
                  {props.initials}
                </div>
                <div>
                  <div style={{ fontSize: 13.5, fontWeight: 600, color: "#111827" }}>
                    {props.sender}{" "}
                    <span style={{ fontWeight: 400, color: "#5f6368", fontSize: 12 }}>&lt;{props.email}&gt;</span>
                  </div>
                  <div style={{ fontSize: 11.5, color: "#5f6368" }}>to me</div>
                </div>
              </div>
              <div style={{ fontSize: 11.5, color: "#5f6368", whiteSpace: "nowrap" }}>{props.dateLabel}</div>
            </div>
          </div>

          <div style={{ flex: 1, padding: "18px 24px", display: "flex", flexDirection: "column", gap: 13 }}>
            {props.body.map((p, idx) => (
              <p key={idx} style={{ margin: 0, fontSize: 13.5, lineHeight: 1.56, color: "#202124" }}>
                {p}
              </p>
            ))}
            <div style={{ fontSize: 12.5, color: "#444746", marginTop: 4 }}>{props.signature}</div>
            {props.attachment && (
              <div style={{ marginTop: 6, alignSelf: "flex-start", display: "inline-flex", alignItems: "center", gap: 8, padding: "7px 12px", borderRadius: 8, border: "1px solid #dadce0", background: "#f8fafc", fontSize: 12, color: "#1f2937" }}>
                <Paperclip size={13} color="#5f6368" /> {props.attachment}
              </div>
            )}
          </div>

          <div style={{ padding: "12px 24px 16px", display: "flex", gap: 10 }}>
            <div style={{ height: 32, padding: "0 16px", borderRadius: 99, border: "1px solid #c4c7c5", display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 500, color: "#444746" }}>
              <Reply size={13} /> Reply
            </div>
            <div style={{ height: 32, padding: "0 16px", borderRadius: 99, border: "1px solid #c4c7c5", display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 500, color: "#444746" }}>
              Forward
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function DiscordScreenshot(props: {
  channelTitle: string;
  isChannel?: boolean;
  sidebarItems: { label: string; active?: boolean; isChannel?: boolean }[];
  sender: string;
  handle: string;
  initials: string;
  avatarBg: string;
  roleLine: string;
  timestamp: string;
  messages: string[];
  inputPlaceholder: string;
}) {
  return (
    <div style={{ position: "absolute", inset: 0, background: "#313338", display: "flex", fontFamily: "'Inter Tight',ui-sans-serif,system-ui,sans-serif", color: "#dbdee1" }}>
      {/* Server rail */}
      <div style={{ width: 58, background: "#1e1f22", display: "flex", flexDirection: "column", alignItems: "center", paddingTop: 14, gap: 10 }}>
        <div style={{ width: 38, height: 38, borderRadius: 12, background: "#5865f2", color: "#fff", fontWeight: 700, fontSize: 14, display: "grid", placeItems: "center" }}>
          TH
        </div>
        <div style={{ width: 28, height: 2, background: "#35363c", borderRadius: 2 }} />
        <div style={{ width: 38, height: 38, borderRadius: 99, background: "#2b2d31", color: "#2fe0d0", fontWeight: 600, fontSize: 12, display: "grid", placeItems: "center" }}>
          AI
        </div>
        <div style={{ width: 38, height: 38, borderRadius: 99, background: "#2b2d31", color: "#949ba4", fontWeight: 600, fontSize: 12, display: "grid", placeItems: "center" }}>
          CS
        </div>
      </div>

      {/* Channels / DMs sidebar */}
      <div style={{ width: 196, background: "#2b2d31", display: "flex", flexDirection: "column", padding: "14px 10px" }}>
        <div style={{ display: "flex", alignItems: "center", marginBottom: 14, paddingLeft: 4 }}>
          <MacDots dark />
        </div>
        <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.06em", color: "#949ba4", padding: "0 8px", marginBottom: 8 }}>
          {props.isChannel ? "CHANNELS" : "DIRECT MESSAGES"}
        </div>
        {props.sidebarItems.map((item) => (
          <div
            key={item.label}
            style={{
              padding: "7px 9px",
              borderRadius: 6,
              marginBottom: 2,
              background: item.active ? "#404249" : "transparent",
              color: item.active ? "#f2f3f5" : "#949ba4",
              fontSize: 13,
              fontWeight: item.active ? 500 : 400,
              display: "flex",
              alignItems: "center",
              gap: 7,
            }}
          >
            {item.isChannel ? <Hash size={14} /> : <span style={{ width: 7, height: 7, borderRadius: 99, background: item.active ? "#23a55a" : "#80848e", display: "inline-block" }} />}
            <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{item.label}</span>
          </div>
        ))}
      </div>

      {/* Main chat pane */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
        <div style={{ height: 48, borderBottom: "1px solid #1e1f22", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 18px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 7, color: "#f2f3f5", fontSize: 14.5, fontWeight: 600 }}>
            {props.isChannel ? <Hash size={16} color="#949ba4" /> : <span style={{ color: "#949ba4", fontWeight: 500 }}>@</span>}
            {props.channelTitle}
          </div>
          <Bell size={15} color="#b5bac1" />
        </div>

        <div style={{ flex: 1, padding: "22px 22px 16px", display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ display: "flex", gap: 14, alignItems: "flex-start" }}>
            <div style={{ width: 42, height: 42, borderRadius: 99, background: props.avatarBg, color: "#fff", fontSize: 14, fontWeight: 600, display: "grid", placeItems: "center", flexShrink: 0 }}>
              {props.initials}
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
                <span style={{ fontSize: 15, fontWeight: 600, color: "#f2f3f5" }}>{props.sender}</span>
                <span style={{ fontSize: 11.5, color: "#949ba4" }}>
                  {props.roleLine} · {props.timestamp}
                </span>
              </div>
              <div style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 9 }}>
                {props.messages.map((m, idx) => (
                  <p key={idx} style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: "#dbdee1" }}>
                    {m}
                  </p>
                ))}
              </div>
              <div style={{ marginTop: 12, display: "inline-flex", alignItems: "center", gap: 6, padding: "4px 10px", borderRadius: 8, background: "#2b2d31", border: "1px solid #3f4147", fontSize: 12, color: "#b5bac1" }}>
                <span style={{ color: "#2fe0d0", fontWeight: 600 }}>{props.handle}</span>
              </div>
            </div>
          </div>
        </div>

        <div style={{ padding: "0 18px 18px" }}>
          <div style={{ height: 42, borderRadius: 8, background: "#383a40", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 14px", fontSize: 13, color: "#949ba4" }}>
            <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {props.inputPlaceholder}
            </span>
            <Smile size={16} color="#b5bac1" />
          </div>
        </div>
      </div>
    </div>
  );
}

const makeNotes = (pct: string, orig: number, comp: number, lines: string[]) => [
  `// Glint Vision Parse`,
  `noise_removed: ${pct}%`,
  `raw_tokens:    ${orig.toLocaleString("en-US")}`,
  `signal_tokens: ${comp.toLocaleString("en-US")}`,
  ``,
  ...lines,
];

export function defaultScreenshotCards(): AgentScanCard[] {
  return [
    {
      label: "LinkedIn recruiter DM screenshot from Sarah Chen at NVIDIA",
      original: 124680,
      compressed: 1420,
      face: (
        <LinkedInScreenshot
          sender="Sarah Chen"
          initials="SC"
          avatarBg="#1b48e8"
          role="University Recruiter at NVIDIA"
          location="Santa Clara, CA"
          meta="Today · 9:42 AM · Direct InMail"
          threadPreview={[
            { name: "Sarah Chen", snippet: "Summer 2027 SWE Intern interview slots...", time: "9:42a", active: true, unread: true },
            { name: "Campus Career Hub", snippet: "Autumn resume book closes Oct 14", time: "Tue" },
            { name: "Marcus Alvarez", snippet: "Happy to put your referral through!", time: "Mon" },
            { name: "Tech Events Digest", snippet: "Systems meetup RSVP confirmation", time: "Oct 3" },
          ]}
          body={[
            "Hi! Our Systems & AI Infrastructure team loved your distributed cache project on GitHub. We have two Summer 2027 SWE Intern interview slots open this Friday before the shortlist closes.",
            "Are you free Thursday at 2:00 PM PT for a quick 20-minute recruiter screen? Please reply before Wednesday 5 PM so I can hold the slot for you.",
          ]}
          footerAlert="Direct invite expires in 36 hours"
        />
      ),
      markup: `{
  "person": "Sarah Chen",
  "role": "University Recruiter",
  "company": "NVIDIA",
  "platform": "LinkedIn",
  "intent": "SWE Intern Screen Invite",
  "deadline": "Wed 5:00 PM PT",
  "proposed_slot": "Thu 2:00 PM PT",
  "priority": 5,
  "urgency": "CRITICAL",
  "shadow_link": "sarah.chen@nvidia.com"
}`,
      notes: makeNotes("98.9", 124680, 1420, [
        `// Extracted Action`,
        `flag: EXECUTIVE_ACTION`,
        `reply_tone: concise_warm`,
        `confirm_slot: Thu 2pm PT`,
        `expires_in: 36h`,
      ]),
    },
    {
      label: "Gmail research assistantship screenshot from Prof. David Okafor",
      original: 98410,
      compressed: 1680,
      face: (
        <GmailScreenshot
          subject="Undergraduate Research Assistant — Fall Vision Lab"
          sender="Prof. David Okafor"
          email="d.okafor@stanford-lab.edu"
          initials="DO"
          avatarBg="#12319e"
          dateLabel="Thu, 10:14 AM"
          folderLabel="Inbox / Starred"
          body={[
            "Hello — I read your benchmark write-up on multimodal latency quantization. My lab is onboarding one paid undergraduate researcher next Monday to co-author our ICML workshop submission.",
            "If you are interested, please send your CV and a brief note on your PyTorch experience by Friday morning so we can schedule a lab walk-through.",
          ]}
          signature="Best regards, David Okafor · Associate Professor, Stanford AI Lab"
          attachment="fall_vision_lab_brief.pdf"
        />
      ),
      markup: `{
  "person": "Prof. David Okafor",
  "role": "Associate Professor",
  "company": "Stanford AI Lab",
  "platform": "Gmail",
  "intent": "Paid Research Assistantship",
  "deadline": "Friday Morning",
  "deliverables": ["CV", "PyTorch note"],
  "priority": 4,
  "urgency": "HIGH",
  "shadow_link": "d.okafor@stanford-lab.edu"
}`,
      notes: makeNotes("98.3", 98410, 1680, [
        `// Extracted Action`,
        `flag: EXECUTIVE_ACTION`,
        `reply_tone: academic_formal`,
        `attachment_seen: pdf`,
        `venue: ICML workshop`,
      ]),
    },
    {
      label: "Discord DM screenshot from Maya Patel inviting to TreeHacks team",
      original: 84290,
      compressed: 1510,
      face: (
        <DiscordScreenshot
          channelTitle="maya.builds"
          sidebarItems={[
            { label: "maya.builds", active: true },
            { label: "hackathon-finals", isChannel: true },
            { label: "show-and-tell", isChannel: true },
            { label: "kenji.sato" },
          ]}
          sender="Maya Patel"
          handle="@maya.builds"
          initials="MP"
          avatarBg="#7c3aed"
          roleLine="Product Engineer @ Cronda"
          timestamp="Today at 11:18 PM"
          messages={[
            "yo! saw your demo clip in #show-and-tell — super clean UI. our 3-person team just lost our backend dev for the TreeHacks AI track this weekend.",
            "down to hop in and wire the FastAPI + vision pipeline? we already have design + pitch deck locked. lmk tomorrow morning if you want the invite link!",
          ]}
          inputPlaceholder="Message @maya.builds"
        />
      ),
      markup: `{
  "person": "Maya Patel",
  "role": "Product Engineer",
  "company": "Cronda",
  "platform": "Discord",
  "intent": "Hackathon Backend Invite",
  "deadline": "Tomorrow Morning",
  "stack": ["FastAPI", "Vision"],
  "priority": 3,
  "urgency": "MEDIUM",
  "shadow_link": "@maya.builds"
}`,
      notes: makeNotes("98.2", 84290, 1510, [
        `// Extracted Action`,
        `flag: TEAM_OPPORTUNITY`,
        `reply_tone: casual_builder`,
        `track: TreeHacks AI`,
        `assets_ready: design+deck`,
      ]),
    },
    {
      label: "LinkedIn referral follow-up screenshot from Marcus Alvarez at Stripe",
      original: 109350,
      compressed: 1390,
      face: (
        <LinkedInScreenshot
          sender="Marcus Alvarez"
          initials="MA"
          avatarBg="#0f766e"
          role="Staff ML Engineer at Stripe"
          location="Seattle, WA"
          meta="Yesterday · 6:15 PM · 1st Connection"
          threadPreview={[
            { name: "Marcus Alvarez", snippet: "Portal link resets Friday at noon...", time: "6:15p", active: true, unread: true },
            { name: "Sarah Chen", snippet: "Summer 2027 SWE Intern interview slots...", time: "9:42a" },
            { name: "University Alumni", snippet: "Coffee chat schedule is live", time: "Sep 29" },
          ]}
          body={[
            "Great chatting at the alumni mixer. I just submitted your name internally for the ML Platform internship — check your inbox for the referral confirmation email.",
            "Send over your updated PDF resume before Friday noon so the recruiter attaches it before the first batch review.",
          ]}
          footerAlert="Referral portal link expires Friday 12:00 PM"
        />
      ),
      markup: `{
  "person": "Marcus Alvarez",
  "role": "Staff ML Engineer",
  "company": "Stripe",
  "platform": "LinkedIn",
  "intent": "Internal Referral Submitted",
  "deadline": "Friday 12:00 PM",
  "action": "Send updated PDF resume",
  "priority": 4,
  "urgency": "HIGH",
  "shadow_link": "marcus.a@stripe.com"
}`,
      notes: makeNotes("98.7", 109350, 1390, [
        `// Extracted Action`,
        `flag: WARM_REFERRAL`,
        `reply_tone: grateful_direct`,
        `next_step: email_pdf`,
        `batch: first_review`,
      ]),
    },
    {
      label: "Gmail interview confirmation screenshot from Elena Rostova",
      original: 92640,
      compressed: 1490,
      face: (
        <GmailScreenshot
          subject="Interview Confirmation: Systems Coding Screen (45 min)"
          sender="Elena Rostova"
          email="elena@talent-loop.io"
          initials="ER"
          avatarBg="#0b1d3a"
          dateLabel="Wed, 3:05 PM"
          folderLabel="Inbox / Interviews"
          body={[
            "We are excited to move forward with your application! Your 45-minute live systems coding screen is scheduled for Tuesday, October 21 at 11:00 AM PT.",
            "Please reply to confirm your availability or let us know at least 24 hours ahead if you need to shift the time slot.",
          ]}
          signature="Elena Rostova · Technical Recruiting"
          attachment="interview_prep_guide.pdf"
        />
      ),
      markup: `{
  "person": "Elena Rostova",
  "role": "Technical Recruiter",
  "company": "Talent Loop",
  "platform": "Gmail",
  "intent": "Systems Coding Screen",
  "scheduled": "Tue Oct 21 · 11am PT",
  "duration": "45 min",
  "priority": 5,
  "urgency": "CRITICAL",
  "shadow_link": "elena@talent-loop.io"
}`,
      notes: makeNotes("98.4", 92640, 1490, [
        `// Extracted Action`,
        `flag: CALENDAR_HOLD`,
        `reply_tone: crisp_confirm`,
        `reschedule_window: 24h`,
        `prep_doc: attached`,
      ]),
    },
    {
      label: "Discord lab channel ping screenshot from Dr. Kenji Sato",
      original: 76880,
      compressed: 1295,
      face: (
        <DiscordScreenshot
          isChannel
          channelTitle="vision-lab-fall"
          sidebarItems={[
            { label: "announcements", isChannel: true },
            { label: "vision-lab-fall", active: true, isChannel: true },
            { label: "gpu-queue", isChannel: true },
            { label: "paper-drafts", isChannel: true },
          ]}
          sender="Dr. Kenji Sato"
          handle="#vision-lab-fall"
          initials="KS"
          avatarBg="#0284c7"
          roleLine="Faculty Lead"
          timestamp="Today at 4:02 PM"
          messages={[
            "quick ping @team — two A100 nodes freed up for tonight's ablation sweep. grab a slot in #gpu-queue before 6 PM if you're running evals.",
            "we'll review accuracy tables together during Thursday standup at 10 AM.",
          ]}
          inputPlaceholder="Message #vision-lab-fall"
        />
      ),
      markup: `{
  "person": "Dr. Kenji Sato",
  "role": "Faculty Lead",
  "company": "AI Systems Lab",
  "platform": "Discord",
  "intent": "GPU Node Slot Open",
  "deadline": "Today 6:00 PM",
  "standup": "Thu 10:00 AM",
  "priority": 3,
  "urgency": "MEDIUM",
  "shadow_link": "#vision-lab-fall"
}`,
      notes: makeNotes("98.3", 76880, 1295, [
        `// Extracted Action`,
        `flag: LAB_RESOURCE`,
        `reply_tone: brief_ack`,
        `nodes: 2x A100`,
        `channel: #gpu-queue`,
      ]),
    },
  ];
}

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  ice: boolean;
};

const reducedMotion = () =>
  typeof window !== "undefined" &&
  !!window.matchMedia &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function parseHexRgb(hex: string, fallback: number): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  const v = m ? parseInt(m[1], 16) : fallback;
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

export default function AgentScanCarousel({
  id = "scan-stream",
  cards,
  eyebrow = "Glint Vision Pipeline",
  title = "Built for screenshots.",
  titleItalic = "Parsed for action.",
  description = "Drop raw LinkedIn DMs, Gmail threads, or Discord pings straight from your camera roll. Glint strips away interface clutter and hands you structured signal JSON, deadlines, and shadow links in one sweep.",
  ctaLabel = "Try the live scanner",
  ctaHref = "#scanner",
  onCtaClick,
  counterLabel = "Noise removed",
  speed = 110,
  autoPlay = true,
  accent = "#2fe0d0",
  beamSecondary = "#5b7cf0",
  ctaColor = "#0b1d3a",
  height = "max(92svh, 820px)",
  fontHref = FONT_HREF,
  className,
}: AgentScanCarouselProps) {
  const list = React.useMemo(
    () => (cards && cards.length ? cards : defaultScreenshotCards()),
    [cards],
  );
  const rootRef = React.useRef<HTMLDivElement | null>(null);
  const headRef = React.useRef<HTMLDivElement | null>(null);
  const stageRef = React.useRef<HTMLDivElement | null>(null);
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const meterRef = React.useRef<HTMLDivElement | null>(null);
  const numRef = React.useRef<HTMLSpanElement | null>(null);
  const pctRef = React.useRef<HTMLSpanElement | null>(null);
  const cardEls = React.useRef<(HTMLDivElement | null)[]>([]);
  const faceEls = React.useRef<(HTMLDivElement | null)[]>([]);
  const codeEls = React.useRef<(HTMLDivElement | null)[]>([]);
  const segFillEls = React.useRef<(HTMLSpanElement | null)[]>([]);
  const [copies, setCopies] = React.useState(2);
  const [isPlaying, setIsPlaying] = React.useState(autoPlay);
  const [activeIndex, setActiveIndex] = React.useState(0);
  const live = React.useRef({
    offset: 0,
    vel: -speed,
    drag: false,
    playing: autoPlay,
    targetOffset: null as number | null,
    lastActive: 0,
    lastX: 0,
    lastT: 0,
    dragVel: 0,
    scale: 1,
    stageW: 0,
    placed: false,
    kick: () => {},
  });

  React.useEffect(() => {
    live.current.playing = isPlaying;
    live.current.kick();
  }, [isPlaying]);

  const n = list.length;
  const slots = n * copies;

  React.useEffect(() => {
    const root = rootRef.current;
    const head = headRef.current;
    const stage = stageRef.current;
    if (!root || !head || !stage) return;
    let rafId = 0;
    let lastW = -1;
    let lastH = -1;
    let lastHeadH = -1;
    let lastStageH = "";
    let lastStageMt = "";
    const fit = () => {
      rafId = 0;
      const w = root.clientWidth;
      const h = root.clientHeight;
      const headH = head.offsetHeight;
      if (w === lastW && h === lastH && headH === lastHeadH) return;
      lastW = w;
      lastH = h;
      lastHeadH = headH;
      const avail = h - headH - 180;
      const s = fitScale(w, avail);
      const L = live.current;
      L.scale = s;
      L.stageW = w;
      const nextH = `${Math.round(STAGE_H * s)}px`;
      const nextMt = `${Math.round(Math.max(28, 64 * s))}px`;
      if (nextH !== lastStageH) {
        stage.style.height = nextH;
        lastStageH = nextH;
      }
      if (nextMt !== lastStageMt) {
        stage.style.marginTop = nextMt;
        lastStageMt = nextMt;
      }
      const need = Math.max(2, Math.ceil((w + 2 * PITCH * s) / (n * PITCH * s)));
      setCopies((c) => (c === need ? c : need));
      if (!L.placed) {
        L.offset = w / 2 - 0.44 * CARD_W * s;
        L.placed = true;
      }
    };
    const scheduleFit = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(fit);
    };
    scheduleFit();
    const ro = new ResizeObserver(scheduleFit);
    ro.observe(root);
    ro.observe(head);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [n]);

  React.useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const L = live.current;
    const reduce = reducedMotion();
    const base = -Math.abs(speed);
    if (!L.drag && L.playing) L.vel = base;
    const particles: Particle[] = [];
    let intensity = 0;
    let spawnAcc = 0;
    let last = performance.now();
    let raf = 0;
    let visible = true;
    let shown = "";
    let cw = 0;
    let ch = 0;
    let dpr = 1;
    const clipCache: string[] = [];
    const posCache: string[] = [];
    const accentRgb = parseHexRgb(accent, 0x2fe0d0);
    const secondaryRgb = parseHexRgb(beamSecondary, 0x5b7cf0);
    const rgba = (rgb: [number, number, number], a: number) =>
      `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a})`;

    const sizeCanvas = () => {
      const s = L.scale;
      const w = L.stageW || stage.clientWidth;
      const h = STAGE_H * s;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      if (cw !== w || ch !== h) {
        cw = w;
        ch = h;
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        canvas.style.width = w + "px";
        canvas.style.height = h + "px";
      }
    };

    const drawBeam = (scanX: number, s: number, now: number, scanning: boolean) => {
      const top = (CARD_TOP - 24) * s;
      const bot = (CARD_TOP + CARD_H + 36) * s;
      const core = Math.max(4, 7 * s);
      const left = scanX - core / 2 - 62 * s;
      const right = scanX + core / 2 + 56 * s;
      const g = ctx.createLinearGradient(left, 0, right, 0);
      const span = right - left;
      const at = (x: number) => Math.min(1, Math.max(0, (x - left) / span));
      g.addColorStop(0, rgba(secondaryRgb, 0));
      g.addColorStop(at(scanX - core / 2 - 42 * s), rgba(secondaryRgb, 0.16));
      g.addColorStop(at(scanX - core / 2 - 20 * s), rgba(accentRgb, 0.36));
      g.addColorStop(at(scanX - core / 2 - 6 * s), rgba(accentRgb, 0.72));
      g.addColorStop(at(scanX - core / 2), rgba(accentRgb, 1));
      g.addColorStop(at(scanX + core / 2), "rgba(255,255,255,0.98)");
      g.addColorStop(at(scanX + core / 2 + 6 * s), rgba(accentRgb, 0.68));
      g.addColorStop(at(scanX + core / 2 + 20 * s), rgba(secondaryRgb, 0.3));
      g.addColorStop(at(scanX + core / 2 + 36 * s), rgba(secondaryRgb, 0.12));
      g.addColorStop(1, rgba(secondaryRgb, 0));
      ctx.save();
      ctx.fillStyle = g;
      ctx.fillRect(left, top, span, bot - top);

      // Moving vertical laser head sweeping along the scan seam
      if (scanning || L.playing) {
        const sweepT = 0.5 + 0.48 * Math.sin(now * 0.0026);
        const headY = top + 28 * s + sweepT * (bot - top - 56 * s);
        const headH = 68 * s;
        const hg = ctx.createLinearGradient(0, headY - headH, 0, headY + headH);
        hg.addColorStop(0, "rgba(255,255,255,0)");
        hg.addColorStop(0.5, "rgba(255,255,255,0.9)");
        hg.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = hg;
        ctx.fillRect(scanX - Math.max(2, 2.5 * s), headY - headH, Math.max(4, 5 * s), headH * 2);

        // Subtle horizontal glint line
        const flareW = 46 * s;
        const fg = ctx.createLinearGradient(scanX - flareW, 0, scanX + flareW, 0);
        fg.addColorStop(0, rgba(accentRgb, 0));
        fg.addColorStop(0.5, "rgba(255,255,255,0.85)");
        fg.addColorStop(1, rgba(accentRgb, 0));
        ctx.fillStyle = fg;
        ctx.fillRect(scanX - flareW, headY - 1.5 * s, flareW * 2, 3 * s);
      }

      ctx.globalCompositeOperation = "destination-out";
      const fade = 34 * s;
      const gt = ctx.createLinearGradient(0, top, 0, top + fade);
      gt.addColorStop(0, "rgba(0,0,0,1)");
      gt.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = gt;
      ctx.fillRect(left, top, span, fade);
      const gb = ctx.createLinearGradient(0, bot - fade, 0, bot);
      gb.addColorStop(0, "rgba(0,0,0,0)");
      gb.addColorStop(1, "rgba(0,0,0,1)");
      ctx.fillStyle = gb;
      ctx.fillRect(left, bot - fade, span, fade);
      ctx.restore();
    };

    const frame = (now: number) => {
      raf = 0;
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      const s = L.scale;
      const pitch = PITCH * s;
      const period = slots * pitch;
      const scanX = Math.round((L.stageW || stage.clientWidth) / 2);
      if (!L.drag) {
        if (L.targetOffset !== null) {
          // Shortest wrapped delta toward targetOffset for smooth jump navigation
          let diff = L.targetOffset - L.offset;
          diff = ((((diff + period / 2) % period) + period) % period) - period / 2;
          const step = diff * (1 - Math.exp(-dt / 0.16));
          L.offset += step;
          if (Math.abs(diff) < 1.5) {
            L.offset = L.targetOffset;
            L.targetOffset = null;
            L.vel = L.playing ? base : 0;
          }
        } else {
          const targetVel = L.playing ? base : 0;
          L.vel = relaxVelocity(L.vel, targetVel, dt, L.playing ? 0.5 : 0.25);
          L.offset += L.vel * dt;
        }
      }
      L.offset = wrap(L.offset, period);

      let over = -1;
      let overP = 0;
      for (let i = 0; i < slots; i++) {
        const el = cardEls.current[i];
        if (!el) continue;
        const x = slotX(i, L.offset, pitch, period);
        const pos = `translate3d(${x.toFixed(2)}px,${(CARD_TOP * s).toFixed(2)}px,0) scale(${s})`;
        if (posCache[i] !== pos) {
          el.style.transform = pos;
          posCache[i] = pos;
        }
        const local = Math.min(CARD_W, Math.max(0, (scanX - x) / s));
        const clip = local.toFixed(1);
        if (clipCache[i] !== clip) {
          clipCache[i] = clip;
          const f = faceEls.current[i];
          const c = codeEls.current[i];
          if (f) f.style.clipPath = `inset(0 0 0 ${clip}px)`;
          if (c) {
            c.style.clipPath = `inset(0 ${(CARD_W - local).toFixed(1)}px 0 0)`;
            c.style.visibility = local <= 0 ? "hidden" : "visible";
          }
        }
        const p = scanProgress(scanX, x, CARD_W * s);
        if (p >= 0) {
          over = i % n;
          overP = p;
        }
      }

      if (over >= 0) {
        if (over !== L.lastActive) {
          L.lastActive = over;
          setActiveIndex(over);
        }
        const c = list[over];
        const r = tokenReadout(overP, c.original, c.compressed);
        const txt = `${formatTokens(r.saved)}|${r.percent}`;
        if (txt !== shown) {
          shown = txt;
          if (numRef.current) numRef.current.textContent = formatTokens(r.saved);
          if (pctRef.current) pctRef.current.textContent = `${r.percent}% less`;
        }
        // Update progress bar segments directly without React re-render
        for (let i = 0; i < n; i++) {
          const bar = segFillEls.current[i];
          if (!bar) continue;
          const val = i === over ? Math.max(0.06, overP) : i < over ? 1 : 0;
          bar.style.transform = `scaleX(${val.toFixed(3)})`;
        }
      }

      sizeCanvas();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cw, ch);
      drawBeam(scanX, s, now, over >= 0);

      const target = over >= 0 ? 1 : 0;
      intensity +=
        (target - intensity) * (1 - Math.exp(-dt / (target > intensity ? 0.9 : 0.45)));
      const emitRate = reduce ? 160 : 780;
      spawnAcc += emitRate * intensity * s * dt;
      const top = CARD_TOP * s;
      const hgt = CARD_H * s;
      const drift = Math.min(0, L.drag ? L.dragVel : L.vel);
      while (spawnAcc >= 1 && particles.length < (reduce ? 500 : 2800)) {
        spawnAcc -= 1;
        particles.push({
          x:
            scanX +
            5 * s +
            (Math.random() < 0.96
              ? Math.pow(Math.random(), 1.75) * 190
              : 136 + Math.random() * 136) *
              s,
          y: top - 28 * s + Math.random() * (hgt + 56 * s),
          vx: (4 + Math.random() * 20) * s,
          vy: (Math.random() - 0.5) * 8 * s,
          age: 0,
          life: 0.7 + Math.random() * 1.4,
          size:
            [2, 3, 3, 4, 4, 5][(Math.random() * 6) | 0] * Math.max(0.6, s),
          ice: Math.random() < 0.28,
        });
      }
      if (spawnAcc > 1) spawnAcc = 0;
      const reach = 280 * s;
      let k = 0;
      for (let i = 0; i < particles.length; i++) {
        const q = particles[i];
        q.age += dt;
        q.x += (q.vx + drift * 0.15) * dt;
        q.y += q.vy * dt;
        const dx = q.x - scanX;
        if (q.age >= q.life || dx > reach || dx < -6) continue;
        particles[k++] = q;
        const fadeT = Math.min(1, (q.life - q.age) / 0.25, q.age / 0.06);
        const fadeX = 1 - Math.pow(Math.min(1, dx / reach), 6);
        const a = fadeT * fadeX;
        if (a <= 0.02) continue;
        ctx.globalAlpha = a;
        ctx.fillStyle = q.ice ? beamSecondary : accent;
        ctx.fillRect(Math.round(q.x), Math.round(q.y), q.size, q.size);
      }
      particles.length = k;
      ctx.globalAlpha = 1;

      if (meterRef.current) {
        meterRef.current.style.left = `${scanX}px`;
        meterRef.current.style.top = `${CARD_TOP * s - 46}px`;
      }

      const keepRunning =
        visible &&
        !document.hidden &&
        (L.playing || L.drag || L.targetOffset !== null || Math.abs(L.vel) > 0.5 || particles.length > 0);
      if (keepRunning) {
        raf = requestAnimationFrame(frame);
      }
    };

    const kick = () => {
      if (!raf && visible && !document.hidden) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };
    L.kick = kick;

    const io = new IntersectionObserver((e) => {
      visible = e[0] ? e[0].isIntersecting : true;
      if (visible) kick();
    });
    io.observe(stage);
    const onVis = () => kick();
    document.addEventListener("visibilitychange", onVis);
    const ro = new ResizeObserver(() => kick());
    ro.observe(stage);

    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      L.drag = true;
      L.targetOffset = null;
      L.lastX = e.clientX;
      L.lastT = performance.now();
      L.dragVel = 0;
      stage.dataset.drag = "1";
      try {
        stage.setPointerCapture(e.pointerId);
      } catch {
        // Ignore pointer capture issues
      }
      kick();
    };
    const onMove = (e: PointerEvent) => {
      if (!L.drag) return;
      const t = performance.now();
      const dx = e.clientX - L.lastX;
      const dts = Math.max(0.001, (t - L.lastT) / 1000);
      L.offset += dx;
      L.dragVel = L.dragVel * 0.6 + (dx / dts) * 0.4;
      L.lastX = e.clientX;
      L.lastT = t;
      kick();
    };
    const onUp = (e: PointerEvent) => {
      if (!L.drag) return;
      L.drag = false;
      delete stage.dataset.drag;
      const idle = performance.now() - L.lastT > 90;
      L.vel = idle
        ? L.playing
          ? base
          : 0
        : Math.max(-4200, Math.min(4200, L.dragVel));
      try {
        stage.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore release issues
      }
      kick();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      L.targetOffset = null;
      const dir = e.key === "ArrowLeft" ? -1 : 1;
      L.vel += dir * 900;
      kick();
    };

    stage.addEventListener("pointerdown", onDown);
    stage.addEventListener("pointermove", onMove);
    stage.addEventListener("pointerup", onUp);
    stage.addEventListener("pointercancel", onUp);
    stage.addEventListener("keydown", onKey);
    kick();
    return () => {
      if (raf) cancelAnimationFrame(raf);
      L.kick = () => {};
      io.disconnect();
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      stage.removeEventListener("pointerdown", onDown);
      stage.removeEventListener("pointermove", onMove);
      stage.removeEventListener("pointerup", onUp);
      stage.removeEventListener("pointercancel", onUp);
      stage.removeEventListener("keydown", onKey);
    };
  }, [slots, n, list, speed, accent, beamSecondary]);

  const jumpToCard = (targetIdx: number) => {
    const L = live.current;
    const s = L.scale;
    const pitch = PITCH * s;
    const period = slots * pitch;
    const scanX = (L.stageW || (stageRef.current?.clientWidth ?? 1200)) / 2;
    const normalized = ((targetIdx % n) + n) % n;
    // Land ~45% through the screenshot so the beam actively shows both raw & parsed halves
    const desired = wrap(scanX - normalized * pitch - 0.45 * CARD_W * s, period);
    L.targetOffset = desired;
    L.lastActive = normalized;
    setActiveIndex(normalized);
    L.kick();
  };

  const vars = {
    height,
    width: "100%",
    "--asc-accent": accent,
    "--asc-glow": `color-mix(in oklab, ${accent} 45%, transparent)`,
  } as React.CSSProperties;

  const handleCta = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (onCtaClick) {
      e.preventDefault();
      onCtaClick();
      return;
    }
    if (ctaHref.startsWith("#")) {
      const target = document.getElementById(ctaHref.slice(1));
      if (target) {
        e.preventDefault();
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }
  };

  return (
    <section
      id={id}
      ref={rootRef}
      className={`asc-root border-t border-[#0b1d3a]/8${className ? " " + className : ""}`}
      style={vars}
    >
      {fontHref && <link rel="stylesheet" href={fontHref} />}
      <style>{css}</style>
      <svg className="asc-gridlines" width="100%" height="100%" aria-hidden="true">
        <defs>
          <pattern id="asc-grid-cell" width="116" height="116" patternUnits="userSpaceOnUse">
            <path
              d="M116 0.5H0.5V116"
              fill="none"
              stroke="#5b7cf0"
              strokeDasharray="4 4"
              strokeOpacity="0.28"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#asc-grid-cell)" />
      </svg>

      <div ref={headRef} className="asc-head">
        <div>
          <TextReveal
            as="p"
            className="asc-eyebrow"
            per="line"
            preset="slide"
          >
            {eyebrow}
          </TextReveal>
          <h2 className="asc-title">
            <TextReveal as="span" per="line" preset="slide">
              {title}
            </TextReveal>
            <span className="asc-title-italic">
              <TextReveal as="span" per="line" preset="slide" delay={0.06}>
                {titleItalic}
              </TextReveal>
            </span>
          </h2>
        </div>
        <div>
          <TextReveal
            as="p"
            className="asc-desc"
            per="line"
            preset="slide"
            delay={0.08}
          >
            {description}
          </TextReveal>
          {ctaLabel && (
            <a
              className="asc-cta"
              href={ctaHref}
              onClick={handleCta}
              style={{ background: ctaColor }}
            >
              {ctaLabel}
            </a>
          )}
        </div>
      </div>

      <div
        ref={stageRef}
        className="asc-stage"
        tabIndex={0}
        role="region"
        aria-roledescription="carousel"
        aria-label="Sample message screenshots passing through the Glint scanner beam to extract structured JSON signals. Drag or use the arrow keys."
        style={{ height: STAGE_H }}
      >
        <div className="asc-fade">
          {Array.from({ length: slots }, (_, i) => {
            const c = list[i % n];
            const dup = i >= n;
            return (
              <div
                key={i}
                ref={(el) => {
                  cardEls.current[i] = el;
                }}
                className="asc-card"
                aria-hidden={dup ? true : undefined}
              >
                <div
                  className="asc-code"
                  ref={(el) => {
                    codeEls.current[i] = el;
                  }}
                  aria-hidden="true"
                  style={{ visibility: "hidden" }}
                >
                  <div className="asc-code-main">{c.markup}</div>
                  <div className="asc-code-notes">{(c.notes || []).join("\n")}</div>
                </div>
                <div
                  className="asc-face"
                  role={dup ? undefined : "img"}
                  aria-label={dup ? undefined : c.label}
                  ref={(el) => {
                    faceEls.current[i] = el;
                  }}
                >
                  {c.face}
                </div>
              </div>
            );
          })}
        </div>
        <canvas ref={canvasRef} className="asc-canvas" aria-hidden="true" />
        <div
          ref={meterRef}
          className="asc-meter"
          aria-hidden="true"
          style={{ left: "50%", top: -4 }}
        >
          <div className="asc-meter-label">{counterLabel}</div>
          <div className="asc-pill">
            <span ref={numRef} className="asc-pill-n">
              -0
            </span>
            <span ref={pctRef} className="asc-pill-p">
              0% less
            </span>
          </div>
        </div>
      </div>

      <div className="asc-controls" aria-label="Carousel playback controls">
        <button
          type="button"
          className="asc-ctrl-btn"
          aria-label="Previous screenshot"
          onClick={() => jumpToCard(activeIndex - 1)}
        >
          <ChevronLeft size={16} strokeWidth={2} />
        </button>

        <button
          type="button"
          className="asc-ctrl-btn asc-ctrl-play"
          aria-label={isPlaying ? "Pause automatic scanning" : "Resume automatic scanning"}
          onClick={() => setIsPlaying((p) => !p)}
        >
          {isPlaying ? (
            <Pause size={14} strokeWidth={2.2} />
          ) : (
            <Play size={14} strokeWidth={2.2} style={{ marginLeft: 1 }} />
          )}
        </button>

        <button
          type="button"
          className="asc-ctrl-btn"
          aria-label="Next screenshot"
          onClick={() => jumpToCard(activeIndex + 1)}
        >
          <ChevronRight size={16} strokeWidth={2} />
        </button>

        <div className="asc-segs" role="tablist" aria-label="Sample screenshots">
          {list.map((item, idx) => (
            <button
              key={idx}
              type="button"
              role="tab"
              aria-selected={idx === activeIndex}
              aria-label={`Jump to ${item.label}`}
              className="asc-seg"
              onClick={() => jumpToCard(idx)}
            >
              <span className="asc-seg-track">
                <span
                  ref={(el) => {
                    segFillEls.current[idx] = el;
                  }}
                  className="asc-seg-fill"
                />
              </span>
            </button>
          ))}
        </div>

        <span className="asc-meta-line">
          {String(activeIndex + 1).padStart(2, "0")} / {String(n).padStart(2, "0")} ·{" "}
          {list[activeIndex]?.label.replace(/ screenshot.*$/i, "")}
        </span>
      </div>

      <span className="asc-sr">
        {list
          .map(
            (c) =>
              `${c.label}: ${Math.round((1 - c.compressed / c.original) * 1000) / 10}% noise removed.`,
          )
          .join(" ")}
      </span>
    </section>
  );
}
