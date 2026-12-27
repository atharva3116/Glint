"use client";

import { Mic, MicOff, MessageSquare, Send, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";

export type AgentDockMode = "idle" | "composing" | "working";

export type AgentDockProps = {
  agentName: string;
  expandedAgentName?: string;
  avatarSrc?: string;
  avatar?: ReactNode;
  className?: string;
  idleStatus?: string;
  workingStatus?: string;
  listeningStatus?: string;
  placeholder?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  isWorking?: boolean;
  isListening?: boolean;
  onVoiceClick?: () => void;
  onMessageSubmit?: (message: string) => void | Promise<void>;
  value?: string;
  onValueChange?: (value: string) => void;
  expandedContent?: ReactNode;
  enableShortcuts?: boolean;
  showVoice?: boolean;
  compactCollapsed?: boolean;
};

const panelTransition = {
  duration: 0.18,
  ease: [0.22, 1, 0.36, 1],
} as const;

export function AgentDock({
  agentName,
  expandedAgentName,
  avatarSrc,
  avatar,
  className,
  idleStatus = "Ready",
  workingStatus = "Working...",
  listeningStatus = "Listening...",
  placeholder = "Type something here...",
  open,
  onOpenChange,
  isWorking,
  isListening = false,
  onVoiceClick,
  onMessageSubmit,
  value,
  onValueChange,
  expandedContent,
  enableShortcuts = true,
  showVoice = true,
  compactCollapsed = false,
}: AgentDockProps) {
  const [internalMode, setInternalMode] = useState<AgentDockMode>("idle");
  const [internalMessage, setInternalMessage] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const shouldReduceMotion = useReducedMotion();

  const isControlledOpen = typeof open === "boolean";
  const isComposing = isControlledOpen ? open : internalMode === "composing";
  const isBusy = typeof isWorking === "boolean" ? isWorking : internalMode === "working";
  const message = typeof value === "string" ? value : internalMessage;

  const modeKey: AgentDockMode = isBusy
    ? "working"
    : isComposing
      ? "composing"
      : "idle";

  function setMessageValue(next: string) {
    if (onValueChange) {
      onValueChange(next);
    } else {
      setInternalMessage(next);
    }
  }

  function openComposer() {
    if (isControlledOpen) {
      onOpenChange?.(true);
    } else {
      setInternalMode("composing");
    }
  }

  function closeComposer() {
    if (isControlledOpen) {
      onOpenChange?.(false);
    } else {
      setInternalMode("idle");
    }
  }

  useEffect(() => {
    if (!isComposing) return;
    const id = window.setTimeout(() => {
      textareaRef.current?.focus({ preventScroll: true });
    }, 190);
    return () => window.clearTimeout(id);
  }, [isComposing]);

  useEffect(() => {
    if (!enableShortcuts) return;
    function onKeyDown(event: globalThis.KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      const isEditing =
        tag === "input" ||
        tag === "textarea" ||
        tag === "select" ||
        Boolean(target?.isContentEditable);

      if (event.key === "Escape" && isComposing) {
        closeComposer();
        return;
      }

      if (isEditing || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }

      if (event.key.toLowerCase() === "c") {
        event.preventDefault();
        openComposer();
      } else if (event.key.toLowerCase() === "v" && showVoice && onVoiceClick) {
        event.preventDefault();
        onVoiceClick();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  async function submitMessage() {
    const nextMessage = message.trim();
    if (!nextMessage || isBusy) {
      if (!isComposing) openComposer();
      return;
    }
    setMessageValue("");
    if (!isControlledOpen && typeof isWorking !== "boolean") {
      setInternalMode("working");
    }
    try {
      await onMessageSubmit?.(nextMessage);
    } finally {
      if (!isControlledOpen && typeof isWorking !== "boolean") {
        setInternalMode("idle");
      }
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isComposing) {
      void submitMessage();
      return;
    }
    openComposer();
  }

  function handleTextareaKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Enter" || event.shiftKey) {
      return;
    }
    event.preventDefault();
    void submitMessage();
  }

  const statusText = isListening
    ? listeningStatus
    : isBusy
      ? workingStatus
      : idleStatus;

  const motionTransition = shouldReduceMotion ? { duration: 0 } : panelTransition;
  const isCompactNow = compactCollapsed && !isComposing;
  const displayName = isComposing && expandedAgentName ? expandedAgentName : agentName;

  const dockBar = (compact: boolean) => (
    <div
      className={`flex items-center ${compact ? "gap-2 whitespace-nowrap" : "gap-3"}`}
    >
      {avatar ? (
        <div
          className={
            compact
              ? "flex size-7 shrink-0 items-center justify-center [&>div]:size-7 [&_svg]:size-7 [&_span]:size-2"
              : "shrink-0"
          }
        >
          {avatar}
        </div>
      ) : avatarSrc ? (
        <img
          alt=""
          aria-hidden="true"
          className={`${compact ? "size-7 rounded-full" : "size-9 rounded-xl"} shrink-0 object-cover`}
          height={compact ? 28 : 36}
          src={avatarSrc}
          width={compact ? 28 : 36}
        />
      ) : (
        <div
          aria-hidden="true"
          className={`flex shrink-0 items-center justify-center bg-white/10 text-xs font-semibold text-white ${
            compact ? "size-7 rounded-full" : "size-9 rounded-xl"
          }`}
        >
          {(compact ? agentName : displayName).slice(0, 1).toUpperCase()}
        </div>
      )}

      <div className={compact ? "whitespace-nowrap" : "min-w-0 flex-1"}>
        <p
          className={`m-0 font-medium leading-none tracking-[-0.01em] text-white ${
            compact ? "whitespace-nowrap text-[13px]" : "truncate text-sm"
          }`}
        >
          {compact ? agentName : displayName}
        </p>
        {!compact && (
          <AnimatePresence initial={false} mode="popLayout">
            <motion.p
              animate={{ opacity: 1, y: 0 }}
              className="m-0 mt-1 truncate text-xs text-[#8fe6f4]/70"
              exit={{ opacity: 0, y: -6 }}
              initial={{ opacity: 0, y: 6 }}
              key={`${modeKey}-${isListening ? "mic" : "std"}-${statusText}`}
              transition={{ duration: 0.16, ease: "easeOut" }}
            >
              {statusText}
            </motion.p>
          </AnimatePresence>
        )}
      </div>

      {!compact && (
        <div className="flex shrink-0 items-center gap-1.5">
          {showVoice && (
            <DockButton
              active={isListening}
              icon={
                isListening ? (
                  <MicOff className="size-4 text-[#2fe0d0]" strokeWidth={2.2} />
                ) : (
                  <Mic className="size-4" strokeWidth={2.2} />
                )
              }
              label="Voice"
              onClick={onVoiceClick}
              shortcut="V"
            />
          )}
          {compactCollapsed ? (
            <button
              aria-label="Send message"
              className="flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border-0 bg-[#5b7cf0] px-2.5 text-xs font-medium text-white transition-colors hover:bg-[#4b6de6] disabled:cursor-not-allowed disabled:opacity-50"
              disabled={isBusy}
              type="submit"
            >
              <Send className="size-3.5" strokeWidth={2.2} />
              <span>Send</span>
            </button>
          ) : (
            <DockButton
              disabled={isComposing && isBusy}
              icon={
                isComposing ? (
                  <Send className="size-4" strokeWidth={2.2} />
                ) : (
                  <MessageSquare className="size-4" strokeWidth={2.2} />
                )
              }
              label={isComposing ? "Send" : "Chat"}
              shortcut="C"
              type="submit"
            />
          )}
        </div>
      )}
    </div>
  );

  const composerBody = (
    <div className="flex flex-col">
      {expandedContent ? (
        <div className="mb-2 border-b border-white/10 pb-2">{expandedContent}</div>
      ) : null}

      <div className="relative mb-2">
        <button
          aria-label="Close composer"
          className="absolute right-1.5 top-1.5 flex size-6 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-neutral-400 transition-colors hover:bg-white/10 hover:text-white"
          onClick={closeComposer}
          type="button"
        >
          <X className="size-3.5" strokeWidth={2.2} />
        </button>
        <textarea
          aria-label={`Message ${agentName}`}
          className={`${
            expandedContent ? "h-20" : "h-28"
          } w-full resize-none border-0 bg-transparent px-2 py-2 pr-9 text-sm leading-6 text-white outline-none placeholder:text-neutral-500`}
          onChange={(event) => setMessageValue(event.target.value)}
          onKeyDown={handleTextareaKeyDown}
          placeholder={placeholder}
          ref={textareaRef}
          value={message}
        />
      </div>
    </div>
  );

  if (compactCollapsed) {
    return (
      <form className={className} onSubmit={handleSubmit}>
        <div className="relative w-fit">
          {/* Static floating trigger pill — exact design preserved, no layout/blur animation */}
          <div
            aria-hidden={isComposing}
            className={`ml-auto flex w-fit cursor-pointer items-center rounded-full border border-white/[0.16] bg-[#0b1d3a] px-3.5 py-2 text-white shadow-[0_6px_20px_-8px_rgba(11,29,58,0.45),inset_0_1px_0_rgba(255,255,255,0.26)] transition-transform duration-150 hover:-translate-y-0.5 hover:shadow-[0_10px_28px_-10px_rgba(11,29,58,0.55),inset_0_1px_0_rgba(255,255,255,0.34)] ${
              isComposing ? "pointer-events-none opacity-0" : "opacity-100"
            }`}
            onClick={isComposing ? undefined : openComposer}
            onKeyDown={
              isComposing
                ? undefined
                : (event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      openComposer();
                    }
                  }
            }
            role="button"
            tabIndex={isComposing ? -1 : 0}
          >
            {dockBar(true)}
          </div>

          {/* GPU-only panel animation: transform + opacity only, anchored bottom-right */}
          <AnimatePresence>
            {isComposing && (
              <motion.div
                animate={{ opacity: 1, y: 0, scale: 1 }}
                className="absolute bottom-0 right-0 z-10 flex w-[calc(100vw-2rem)] max-w-[420px] origin-bottom-right transform-gpu flex-col-reverse overflow-hidden rounded-2xl border border-white/[0.16] bg-[#0b1d3a] p-2 text-white shadow-[0_20px_60px_rgba(11,29,58,0.42),inset_0_1px_0_rgba(255,255,255,0.18)] will-change-transform sm:w-[420px]"
                exit={{ opacity: 0, y: 8, scale: 0.97 }}
                initial={{ opacity: 0, y: 12, scale: 0.96 }}
                key="agent-dock-panel"
                transition={motionTransition}
              >
                {dockBar(false)}
                {composerBody}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </form>
    );
  }

  return (
    <form className={className} onSubmit={handleSubmit}>
      <div className="relative flex w-full flex-col-reverse overflow-hidden rounded-2xl border border-white/[0.16] bg-[#0b1d3a] p-2 text-white shadow-[0_20px_60px_rgba(11,29,58,0.42),inset_0_1px_0_rgba(255,255,255,0.18)]">
        {dockBar(isCompactNow)}
        <AnimatePresence initial={false}>
          {isComposing && (
            <motion.div
              animate={{ opacity: 1, y: 0, scale: 1 }}
              className="origin-bottom-right will-change-transform"
              exit={{ opacity: 0, y: 8, scale: 0.97 }}
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              key="agent-dock-composer"
              transition={motionTransition}
            >
              {composerBody}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </form>
  );
}

function DockButton({
  active = false,
  disabled = false,
  icon,
  label,
  onClick,
  shortcut,
  type = "button",
}: {
  active?: boolean;
  disabled?: boolean;
  icon: ReactNode;
  label: string;
  onClick?: () => void;
  shortcut: string;
  type?: "button" | "submit";
}) {
  return (
    <button
      className={`flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border-0 px-2 text-sm font-medium text-white transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
        active ? "bg-white/15 ring-1 ring-[#2fe0d0]/50" : "bg-transparent hover:bg-white/10"
      }`}
      disabled={disabled}
      onClick={onClick}
      type={type}
    >
      <span className="flex size-4 items-center justify-center">{icon}</span>
      <span className="hidden sm:inline">{label}</span>
      <kbd className="flex size-6 items-center justify-center rounded-md bg-white/10 font-mono text-xs text-white/90">
        {shortcut}
      </kbd>
    </button>
  );
}

export default AgentDock;
