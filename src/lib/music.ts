// The single "director" for background music.
//
// Every screen asks for music through setMusic(); nothing else creates or
// plays an <audio> element. The director guarantees that at most one track
// is audible: whenever anything changes it pauses every track except the one
// that should be playing right now.
//
// Two slots, so screens never have to know about each other:
//   - "match": the track of the match being played (local or online)
//   - "menu":  the menu / lobby track
// The match slot wins while it is set; when it is cleared the menu track
// comes back by itself.

import { isMuted, onMuteChange, registerMusic } from "@/lib/sounds";

export type MusicSlot = "match" | "menu";

const SLOT_PRIORITY: MusicSlot[] = ["match", "menu"];
const UNLOCK_EVENTS = ["pointerdown", "keydown", "touchend"] as const;

interface MusicStore {
  tracks: Map<string, HTMLAudioElement>;
  slots: Record<MusicSlot, string | null>;
  /** True while we wait for the first tap/key to be allowed to play. */
  armed: boolean;
  unlock: () => void;
}

// Kept on window (not in a module variable) so a hot reload of this file in
// the preview reuses the same audio elements instead of leaving the old ones
// playing with nobody able to stop them.
function getStore(): MusicStore | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { __juizztrixMusic?: MusicStore };
  if (!w.__juizztrixMusic) {
    const store: MusicStore = {
      tracks: new Map(),
      slots: { match: null, menu: null },
      armed: false,
      unlock: () => {
        disarm(store);
        sync();
      },
    };
    w.__juizztrixMusic = store;
    onMuteChange(sync);
  }
  return w.__juizztrixMusic;
}

function arm(store: MusicStore) {
  if (store.armed) return;
  store.armed = true;
  for (const ev of UNLOCK_EVENTS) window.addEventListener(ev, store.unlock);
}

function disarm(store: MusicStore) {
  if (!store.armed) return;
  store.armed = false;
  for (const ev of UNLOCK_EVENTS) window.removeEventListener(ev, store.unlock);
}

function getTrack(store: MusicStore, url: string): HTMLAudioElement {
  let el = store.tracks.get(url);
  if (!el) {
    el = new Audio(url);
    el.loop = true;
    registerMusic(el);
    store.tracks.set(url, el);
  }
  return el;
}

function wantedUrl(store: MusicStore): string | null {
  for (const slot of SLOT_PRIORITY) {
    const url = store.slots[slot];
    if (url) return url;
  }
  return null;
}

/**
 * Bring what is audible in line with what was asked for. Safe to call at any
 * time and any number of times.
 */
function sync() {
  const store = getStore();
  if (!store) return;
  const url = wantedUrl(store);
  const wanted = url ? getTrack(store, url) : null;

  // 1) Silence everything that should not be heard. Tracks that are no longer
  //    the chosen one also go back to the start; the chosen one keeps its
  //    position when the sound is only muted.
  for (const el of store.tracks.values()) {
    if (el === wanted) continue;
    if (!el.paused) el.pause();
    if (el.currentTime !== 0) {
      try {
        el.currentTime = 0;
      } catch {
        /* not seekable yet: it has not played, so it is already at 0 */
      }
    }
  }

  if (!wanted || isMuted()) {
    if (wanted && !wanted.paused) wanted.pause();
    disarm(store);
    return;
  }

  // 2) Start the chosen track if it is not already playing.
  if (!wanted.paused) {
    disarm(store);
    return;
  }
  let attempt: Promise<void> | undefined;
  try {
    attempt = wanted.play();
  } catch {
    arm(store);
    return;
  }
  if (!attempt) return;
  attempt.then(
    () => {
      // The request may have changed while the browser was starting the
      // track (screen change, reset, mute): re-check instead of trusting it.
      const now = getStore();
      if (!now) return;
      if (isMuted() || wantedUrl(now) !== url) sync();
    },
    (err: unknown) => {
      const now = getStore();
      if (!now) return;
      // Only a browser autoplay block waits for a tap. A play() cancelled by
      // our own pause() must not leave anything pending.
      const blocked = err instanceof Error && err.name === "NotAllowedError";
      if (blocked && !isMuted() && wantedUrl(now) === url) arm(now);
    },
  );
}

/** Ask for `url` to play in `slot`, or pass null to release the slot. */
export function setMusic(slot: MusicSlot, url: string | null) {
  const store = getStore();
  if (!store) return;
  store.slots[slot] = url;
  sync();
}

/** Stop everything and forget every request. */
export function stopAllMusic() {
  const store = getStore();
  if (!store) return;
  store.slots.match = null;
  store.slots.menu = null;
  sync();
}
