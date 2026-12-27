"use client";

import * as React from "react";
import { Moon, Sun } from "lucide-react";

export type SunMoonTheme = "light" | "dark";

export interface SunMoonThemeToggleProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "onChange" | "children"> {
  /** Controlled theme. Leave undefined to let the toggle manage it. */
  theme?: SunMoonTheme;
  /** Initial theme when nothing is stored and `syncDocument` is off. */
  defaultTheme?: SunMoonTheme;
  /** Called with the next theme on every toggle. */
  onThemeChange?: (theme: SunMoonTheme) => void;
  /** Follow and toggle the `.dark` class on <html> (shadcn convention), fading the page colors over `duration`. */
  syncDocument?: boolean;
  /** Persist the choice in localStorage under this key. */
  storageKey?: string;
  /** Length of the whole swap in milliseconds; the page colors fade over the same time. */
  duration?: number;
  /** Button diameter in pixels. */
  size?: number;
  /** Override the default sun / moon color classes. */
  classNames?: { sun?: string; moon?: string };
  /** Paint a night / day sky inside the button that cross-fades with the swap. */
  sky?: boolean;
  /** React 19 passes `ref` as a regular prop. */
  ref?: React.Ref<HTMLButtonElement>;
}

type CelestialBody = { side: -1 | 1; spin: number };

const MOON: CelestialBody = { side: -1, spin: 25 };
const SUN: CelestialBody = { side: 1, spin: 120 };
const ARC_RADIUS = 115;
const QUARTER_TURN = Math.PI / 2;
const KEYFRAME_STEPS = 30;
const BODY_CLASS = "pointer-events-none absolute inset-0 z-10 flex items-center justify-center";
const SKY_CLASS = "pointer-events-none absolute inset-0 z-0";
const NIGHT_SKY = "linear-gradient(165deg, #071126 0%, #0e1f3d 58%, #1a3060 100%)";
const DAY_SKY = "linear-gradient(160deg, #eef3ff 0%, #dbe6ff 55%, #c7d9ff 100%)";
const STARS = [
  { x: 24, y: 22, r: 1.6, t: 2100 },
  { x: 66, y: 16, r: 1.2, t: 2600 },
  { x: 80, y: 42, r: 1.8, t: 1900 },
  { x: 38, y: 58, r: 1.1, t: 2900 },
  { x: 58, y: 74, r: 1.4, t: 2300 },
  { x: 14, y: 72, r: 1.2, t: 2500 },
];
const SKY_EASING = "cubic-bezier(0.65, 0, 0.35, 1)";
const PAGE_FADE_STYLE_ID = "sun-moon-theme-fade";
const PAGE_FADE_PROPERTIES = "color, background-color, border-color, outline-color, text-decoration-color, fill, stroke";

let pageFadeCleanup = 0;

// Both bodies ride one circle centered below the button, like a sky dome:
// angle 0 is the middle of the button, a quarter turn is past the lower corner.
function arcPoint(side: number, angle: number) {
  return { x: side * ARC_RADIUS * Math.sin(angle), y: ARC_RADIUS * (1 - Math.cos(angle)) };
}

function easeInCubic(t: number) {
  return t * t * t;
}

function easeOutBack(t: number) {
  const overshoot = 1.4;
  return 1 + (overshoot + 1) * (t - 1) ** 3 + overshoot * (t - 1) ** 2;
}

function settingKeyframes({ side, spin }: CelestialBody): Keyframe[] {
  return Array.from({ length: KEYFRAME_STEPS + 1 }, (_, i) => {
    const t = i / KEYFRAME_STEPS;
    const travelled = easeInCubic(t);
    const { x, y } = arcPoint(side, travelled * QUARTER_TURN);
    return {
      offset: t,
      transform: `translate(${x}%, ${y}%) rotate(${side * spin * travelled}deg)`,
      opacity: t < 0.55 ? 1 : (1 - t) / 0.45,
    };
  });
}

function risingKeyframes({ side, spin }: CelestialBody): Keyframe[] {
  return Array.from({ length: KEYFRAME_STEPS + 1 }, (_, i) => {
    const t = i / KEYFRAME_STEPS;
    const remaining = 1 - easeOutBack(t);
    const { x, y } = arcPoint(side, remaining * QUARTER_TURN);
    return {
      offset: t,
      transform: `translate(${x}%, ${y}%) rotate(${side * spin * remaining}deg) scale(${1 - 0.28 * remaining})`,
      opacity: Math.min(1, t / 0.3),
    };
  });
}

const KEYFRAMES = {
  moonSets: settingKeyframes(MOON),
  moonRises: risingKeyframes(MOON),
  sunSets: settingKeyframes(SUN),
  sunRises: risingKeyframes(SUN),
};

const useIsomorphicLayoutEffect = typeof window === "undefined" ? React.useEffect : React.useLayoutEffect;

function cx(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function readDocumentTheme(): SunMoonTheme {
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

function applyDocumentTheme(theme: SunMoonTheme, duration: number) {
  if (duration > 0 && !prefersReducedMotion()) {
    const style =
      document.getElementById(PAGE_FADE_STYLE_ID) ??
      document.head.appendChild(Object.assign(document.createElement("style"), { id: PAGE_FADE_STYLE_ID }));
    style.textContent = `*, *::before, *::after { transition-property: ${PAGE_FADE_PROPERTIES} !important; transition-duration: ${duration}ms !important; transition-timing-function: cubic-bezier(0.65, 0, 0.35, 1) !important; transition-delay: 0s !important; }`;
    window.clearTimeout(pageFadeCleanup);
    pageFadeCleanup = window.setTimeout(() => style.remove(), duration + 100);
  }
  document.documentElement.classList.toggle("dark", theme === "dark");
}

function swapBodies(
  moon: HTMLElement | null,
  sun: HTMLElement | null,
  skies: { night: HTMLElement | null; day: HTMLElement | null },
  flight: { current: Animation[] },
  next: SunMoonTheme,
  duration: number,
) {
  // Toggling again mid-flight asks for the previous theme, which is exactly
  // the running swap played backwards from where it is now.
  if (flight.current.length > 0) {
    for (const animation of flight.current) animation.reverse();
    return;
  }
  if (!moon || !sun || typeof moon.animate !== "function" || prefersReducedMotion()) return;
  const toLight = next === "light";
  const setting = (toLight ? moon : sun).animate(toLight ? KEYFRAMES.moonSets : KEYFRAMES.sunSets, {
    duration: duration * 0.65,
    fill: "both",
  });
  const rising = (toLight ? sun : moon).animate(toLight ? KEYFRAMES.sunRises : KEYFRAMES.moonRises, {
    duration: duration * 0.64,
    delay: duration * 0.36,
    fill: "both",
  });
  const pair = [setting, rising];
  if (skies.night && skies.day) {
    const skyOptions = { duration, easing: SKY_EASING, fill: "both" as const };
    pair.push(
      skies.night.animate([{ opacity: toLight ? 1 : 0 }, { opacity: toLight ? 0 : 1 }], skyOptions),
      skies.day.animate([{ opacity: toLight ? 0 : 1 }, { opacity: toLight ? 1 : 0 }], skyOptions),
    );
  }
  flight.current = pair;
  Promise.all(pair.map((animation) => animation.finished)).then(
    () => {
      if (flight.current !== pair) return;
      flight.current = [];
      for (const animation of pair) animation.cancel();
    },
    (error: unknown) => {
      if (!(error instanceof DOMException && error.name === "AbortError")) throw error;
    },
  );
}

export function SunMoonThemeToggle({
  theme: controlledTheme,
  defaultTheme = "dark",
  onThemeChange,
  syncDocument = true,
  storageKey,
  duration = 1740,
  size = 40,
  classNames,
  sky = true,
  ref,
  className,
  style,
  onClick,
  ...rest
}: SunMoonThemeToggleProps) {
  const isControlled = controlledTheme !== undefined;
  const [internalTheme, setInternalTheme] = React.useState<SunMoonTheme>(defaultTheme);
  const [mounted, setMounted] = React.useState(false);
  const theme = controlledTheme ?? internalTheme;
  const moonRef = React.useRef<HTMLSpanElement>(null);
  const sunRef = React.useRef<HTMLSpanElement>(null);
  const nightRef = React.useRef<HTMLSpanElement>(null);
  const dayRef = React.useRef<HTMLSpanElement>(null);
  const flight = React.useRef<Animation[]>([]);
  const committed = React.useRef({ theme, mounted });

  React.useEffect(() => {
    let active = true;
    const t = window.setTimeout(() => {
      if (!active) return;
      if (!isControlled) {
        const stored = storageKey ? window.localStorage.getItem(storageKey) : null;
        const initial: SunMoonTheme =
          stored === "light" || stored === "dark" ? stored : syncDocument ? readDocumentTheme() : defaultTheme;
        setInternalTheme(initial);
        if (syncDocument && initial !== readDocumentTheme()) {
          document.documentElement.classList.toggle("dark", initial === "dark");
        }
      }
      setMounted(true);
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(t);
    };
  }, [isControlled, defaultTheme, storageKey, syncDocument]);

  React.useEffect(() => {
    if (!syncDocument || isControlled) return;
    const observer = new MutationObserver(() => setInternalTheme(readDocumentTheme()));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, [syncDocument, isControlled]);

  useIsomorphicLayoutEffect(() => {
    const before = committed.current;
    committed.current = { theme, mounted };
    if (before.mounted && before.theme !== theme) {
      swapBodies(moonRef.current, sunRef.current, { night: nightRef.current, day: dayRef.current }, flight, theme, duration);
    }
  }, [theme, mounted, duration]);

  React.useEffect(() => {
    const night = nightRef.current;
    if (!night || !sky || prefersReducedMotion() || typeof night.animate !== "function") return;
    const twinkles = [...night.querySelectorAll<HTMLElement>("[data-star]")].map((star, index) =>
      star.animate([{ opacity: 0.35 }, { opacity: 1 }, { opacity: 0.35 }], {
        duration: STARS[index]?.t ?? 2400,
        delay: -index * 530,
        iterations: Infinity,
        easing: "ease-in-out",
      }),
    );
    return () => twinkles.forEach((animation) => animation.cancel());
  }, [sky]);

  React.useEffect(() => {
    const pending = flight;
    return () => {
      for (const animation of pending.current) animation.cancel();
    };
  }, []);

  const toggle = (event: React.MouseEvent<HTMLButtonElement>) => {
    onClick?.(event);
    if (event.defaultPrevented) return;
    const next: SunMoonTheme = theme === "dark" ? "light" : "dark";
    if (!isControlled) setInternalTheme(next);
    if (storageKey) window.localStorage.setItem(storageKey, next);
    if (syncDocument) applyDocumentTheme(next, duration);
    onThemeChange?.(next);
  };

  return (
    <button
      ref={ref}
      type="button"
      data-slot="theme-toggle"
      data-state={theme}
      aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
      className={cx(
        "relative isolate inline-flex shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full",
        "border transition-[transform,filter,border-color,box-shadow] duration-150 transform-gpu active:scale-95",
        sky ? "hover:brightness-105" : "bg-background hover:bg-muted",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5b7cf0]/60 focus-visible:ring-offset-2",
        "disabled:pointer-events-none disabled:opacity-50",
        className,
      )}
      style={{ width: size, height: size, ...style }}
      onClick={toggle}
      {...rest}
    >
      {sky && (
        <>
          <span
            ref={nightRef}
            aria-hidden
            data-sky="night"
            className={SKY_CLASS}
            style={{ background: NIGHT_SKY, opacity: theme === "dark" ? 1 : 0 }}
          >
            {STARS.map((star, index) => (
              <span
                key={index}
                data-star
                className="absolute rounded-full bg-[#8fe6f4]"
                style={{ left: `${star.x}%`, top: `${star.y}%`, width: star.r * 2, height: star.r * 2, opacity: 0.72 }}
              />
            ))}
          </span>
          <span
            ref={dayRef}
            aria-hidden
            data-sky="day"
            className={SKY_CLASS}
            style={{ background: DAY_SKY, opacity: theme === "light" ? 1 : 0 }}
          />
        </>
      )}
      <span
        ref={moonRef}
        aria-hidden
        data-body="moon"
        className={cx(BODY_CLASS, classNames?.moon ?? "text-[#2fe0d0] drop-shadow-[0_0_8px_rgba(47,224,208,0.65)]")}
        style={{
          transform: theme === "dark" ? "none" : `translate(${MOON.side * ARC_RADIUS}%, ${ARC_RADIUS}%)`,
          opacity: theme === "dark" ? 1 : 0,
        }}
      >
        <Moon className="size-1/2" fill="currentColor" strokeWidth={1.8} />
      </span>
      <span
        ref={sunRef}
        aria-hidden
        data-body="sun"
        className={cx(BODY_CLASS, classNames?.sun ?? "text-[#3b5bdb] drop-shadow-[0_0_8px_rgba(91,124,240,0.45)]")}
        style={{
          transform: theme === "light" ? "none" : `translate(${SUN.side * ARC_RADIUS}%, ${ARC_RADIUS}%)`,
          opacity: theme === "light" ? 1 : 0,
        }}
      >
        <Sun className="size-1/2" strokeWidth={2.1} />
      </span>
    </button>
  );
}

export default SunMoonThemeToggle;
