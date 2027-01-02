import { useEffect, useState, type MouseEvent } from "react";
import { flushSync } from "react-dom";
import { Moon, Sun } from "lucide-react";

const storageKey = "himti-education-theme";
const lightThemeColor = "#004cb5";
const darkThemeColor = "#07111f";

type Theme = "light" | "dark";

function readInitialTheme(): Theme {
  if (typeof document !== "undefined") {
    const attr = document.documentElement.dataset.theme;
    if (attr === "dark" || attr === "light") return attr;
  }
  try {
    const saved = window.localStorage?.getItem?.(storageKey);
    if (saved === "dark" || saved === "light") return saved;
  } catch {
    /* Storage restrictions fall back to media preference. */
  }
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function applyThemeToDocument(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (meta) meta.content = theme === "dark" ? darkThemeColor : lightThemeColor;
  try {
    window.localStorage?.setItem?.(storageKey, theme);
  } catch {
    /* Session continues without persistence if storage is blocked. */
  }
}

function rippleOrigin(button: HTMLButtonElement) {
  const rect = button.getBoundingClientRect();
  const x = rect.width ? rect.left + rect.width / 2 : window.innerWidth / 2;
  const y = rect.height ? rect.top + rect.height / 2 : window.innerHeight / 2;
  const radius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y),
  );
  return { x, y, radius };
}

function runFallbackRipple(x: number, y: number, radius: number, next: Theme) {
  if (typeof Element === "undefined" || !Element.prototype.animate) return;
  const wave = document.createElement("div");
  wave.className = "theme-ripple-wave";
  wave.setAttribute("aria-hidden", "true");
  wave.style.background =
    next === "dark"
      ? "radial-gradient(circle, rgba(56, 182, 255, 0.28), rgba(6, 13, 24, 0.72) 55%, transparent 72%)"
      : "radial-gradient(circle, rgba(0, 89, 214, 0.22), rgba(247, 250, 255, 0.72) 55%, transparent 72%)";
  document.body.append(wave);
  const anim = wave.animate(
    [
      { clipPath: `circle(0px at ${x}px ${y}px)`, opacity: 0.9 },
      { clipPath: `circle(${radius}px at ${x}px ${y}px)`, opacity: 0 },
    ],
    { duration: 520, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards" },
  );
  const clean = () => wave.remove();
  anim.onfinish = clean;
  anim.oncancel = clean;
}

export default function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(readInitialTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (meta) meta.content = theme === "dark" ? darkThemeColor : lightThemeColor;
  }, [theme]);

  function toggle(event: MouseEvent<HTMLButtonElement>) {
    const next: Theme = theme === "dark" ? "light" : "dark";
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const commit = () => {
      applyThemeToDocument(next);
      setTheme(next);
    };

    if (reduced) {
      commit();
      return;
    }

    const { x, y, radius } = rippleOrigin(event.currentTarget);
    const startViewTransition = (
      document as Document & {
        startViewTransition?: (cb: () => void) => { ready: Promise<void> };
      }
    ).startViewTransition;

    if (typeof startViewTransition === "function") {
      const transition = startViewTransition.call(document, () => {
        flushSync(commit);
      });
      transition.ready
        .then(() => {
          document.documentElement.animate?.(
            {
              clipPath: [
                `circle(0px at ${x}px ${y}px)`,
                `circle(${radius}px at ${x}px ${y}px)`,
              ],
            },
            {
              duration: 540,
              easing: "cubic-bezier(0.22, 1, 0.36, 1)",
              pseudoElement: "::view-transition-new(root)",
            },
          );
        })
        .catch(() => {
          /* Rapid clicks or skipped transitions already committed the theme. */
        });
      return;
    }

    commit();
    runFallbackRipple(x, y, radius, next);
  }

  const isDark = theme === "dark";
  const label = isDark ? "Switch to light mode" : "Switch to dark mode";

  return (
    <button
      type="button"
      className="theme-toggle"
      aria-label={label}
      title={label}
      onClick={toggle}
    >
      <span className="theme-toggle-icon" aria-hidden="true">
        {isDark ? <Sun size={19} /> : <Moon size={19} />}
      </span>
    </button>
  );
}
