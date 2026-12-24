/**
 * Full screen for the whole game. Browsers only allow it after a tap, click
 * or key press, so it is asked for on the player's first interaction and
 * from the full screen button. iPhone Safari has no full screen for web
 * pages: there the game fills the screen only when opened from its icon.
 */
import { useSyncExternalStore } from "react";

type FsDocument = Document & {
  webkitFullscreenElement?: Element | null;
  webkitFullscreenEnabled?: boolean;
  webkitExitFullscreen?: () => Promise<void> | void;
};
type FsElement = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
};

const PREF_KEY = "juizztrix:fullscreen";
const EVENTS = ["fullscreenchange", "webkitfullscreenchange"] as const;

export function isFullscreenSupported(): boolean {
  if (typeof document === "undefined") return false;
  const doc = document as FsDocument;
  const el = document.documentElement as FsElement;
  const enabled = doc.fullscreenEnabled ?? doc.webkitFullscreenEnabled ?? false;
  return enabled && Boolean(el.requestFullscreen ?? el.webkitRequestFullscreen);
}

export function isFullscreen(): boolean {
  if (typeof document === "undefined") return false;
  const doc = document as FsDocument;
  return Boolean(doc.fullscreenElement ?? doc.webkitFullscreenElement);
}

/** True when the game was opened from its home-screen icon. */
export function isInstalledApp(): boolean {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    nav.standalone === true ||
    window.matchMedia("(display-mode: fullscreen)").matches ||
    window.matchMedia("(display-mode: standalone)").matches
  );
}

function isEmbedded(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export async function enterFullscreen(): Promise<boolean> {
  if (!isFullscreenSupported()) return false;
  if (isFullscreen()) return true;
  const el = document.documentElement as FsElement;
  try {
    if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: "hide" });
    else await el.webkitRequestFullscreen?.();
    return isFullscreen();
  } catch {
    // Refused by the browser (no user gesture, or not allowed in this frame).
    return false;
  }
}

export async function exitFullscreen(): Promise<void> {
  if (!isFullscreen()) return;
  const doc = document as FsDocument;
  try {
    if (doc.exitFullscreen) await doc.exitFullscreen();
    else await doc.webkitExitFullscreen?.();
  } catch {
    // Already left.
  }
}

/** The player's choice from the button; leaving with Esc does not change it. */
export function wantsFullscreen(): boolean {
  try {
    return window.localStorage.getItem(PREF_KEY) !== "off";
  } catch {
    return true;
  }
}

function rememberChoice(on: boolean) {
  try {
    window.localStorage.setItem(PREF_KEY, on ? "on" : "off");
  } catch {
    // Private mode: the choice lasts for this visit only.
  }
}

export async function toggleFullscreen(): Promise<void> {
  if (isFullscreen()) {
    rememberChoice(false);
    await exitFullscreen();
  } else {
    rememberChoice(true);
    await enterFullscreen();
  }
}

/**
 * Goes full screen on the player's first click, tap or key press of this
 * visit. Does nothing when the player switched it off, when the game is
 * embedded in another page, or when it already runs as an installed app.
 * Returns the cleanup.
 */
export function armFullscreenOnFirstGesture(): () => void {
  if (typeof window === "undefined") return () => {};
  if (!isFullscreenSupported() || isEmbedded() || isInstalledApp() || !wantsFullscreen()) {
    return () => {};
  }
  const disarm = () => {
    window.removeEventListener("click", onGesture, true);
    window.removeEventListener("keydown", onGesture, true);
  };
  const onGesture = (e: Event) => {
    // Esc is how players leave full screen, and browsers do not count it.
    if (e instanceof KeyboardEvent && e.key === "Escape") return;
    disarm();
    void enterFullscreen();
  };
  window.addEventListener("click", onGesture, true);
  window.addEventListener("keydown", onGesture, true);
  return disarm;
}

function subscribe(onChange: () => void) {
  for (const name of EVENTS) document.addEventListener(name, onChange);
  return () => {
    for (const name of EVENTS) document.removeEventListener(name, onChange);
  };
}

/** `supported` is false on the server and until the page has loaded. */
export function useFullscreen(): { supported: boolean; active: boolean } {
  const active = useSyncExternalStore(subscribe, isFullscreen, () => false);
  const supported = useSyncExternalStore(
    () => () => {},
    isFullscreenSupported,
    () => false,
  );
  return { supported, active };
}
