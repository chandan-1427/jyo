import { useEffect, useSyncExternalStore } from "react";

export type ThemePreference = "system" | "light" | "dark";
type Mode = "light" | "dark";

const STORAGE_KEY = "jyo-theme";
const THEME_COLOUR: Record<Mode, string> = { dark: "#0C0E0D", light: "#EAEFEC" };
const query = () => window.matchMedia("(prefers-color-scheme: light)");

function readPreference(): ThemePreference {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === "light" || stored === "dark") return stored;
  } catch {
    // Storage can be blocked (private windows); follow the system instead.
  }
  return "system";
}

const resolve = (pref: ThemePreference): Mode => (pref === "system" ? (query().matches ? "light" : "dark") : pref);

// The same decision index.html makes before first paint, made again so a
// change (the toggle, or the system switching at sunset) takes effect at once.
function apply(pref: ThemePreference) {
  const mode = resolve(pref);
  // Colours should change in one frame, not ripple through every element's
  // own transition (index.css); lifted after the new theme has painted.
  const root = document.documentElement;
  root.classList.add("theme-switching");
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove("theme-switching")));
  document.documentElement.dataset.mode = mode;
  document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.setAttribute("content", THEME_COLOUR[mode]);
}

const listeners = new Set<() => void>();
let preference: ThemePreference | null = null;
const current = () => (preference ??= readPreference());

export function setThemePreference(next: ThemePreference) {
  preference = next;
  try {
    if (next === "system") localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // Not saved, but it still applies until the tab closes.
  }
  apply(next);
  listeners.forEach((l) => l());
}

export function useThemePreference() {
  const pref = useSyncExternalStore(
    (onChange) => {
      listeners.add(onChange);
      return () => listeners.delete(onChange);
    },
    current,
    () => "system" as const
  );
  return [pref, setThemePreference] as const;
}

// The theme actually showing, for a control that shows or flips it.
export function useThemeMode(): Mode {
  return useSyncExternalStore(
    (onChange) => {
      listeners.add(onChange);
      const mq = query();
      mq.addEventListener("change", onChange);
      return () => {
        listeners.delete(onChange);
        mq.removeEventListener("change", onChange);
      };
    },
    () => resolve(current()),
    () => "dark" as const
  );
}

// Keeps "system" following the device while the app is open, and other tabs
// in step with this one.
export function useApplyTheme() {
  useEffect(() => {
    const mq = query();
    const onSystem = () => {
      if (current() === "system") apply("system");
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY && e.key !== null) return;
      preference = readPreference();
      apply(preference);
      listeners.forEach((l) => l());
    };
    mq.addEventListener("change", onSystem);
    window.addEventListener("storage", onStorage);
    apply(current());
    return () => {
      mq.removeEventListener("change", onSystem);
      window.removeEventListener("storage", onStorage);
    };
  }, []);
}

// Opts the current page into the v2 palette (see index.css). Temporary: once
// every page has been redesigned, v2 becomes the default and this goes.
export function useV2Theme() {
  useEffect(() => {
    document.documentElement.dataset.theme = "v2";
    return () => {
      delete document.documentElement.dataset.theme;
    };
  }, []);
}
