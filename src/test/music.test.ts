import { beforeEach, describe, expect, it, vi } from "vitest";

/** Minimal stand-in for the browser's <audio>, with a switchable autoplay block. */
class FakeAudio {
  static all: FakeAudio[] = [];
  static blocked = false;
  paused = true;
  loop = false;
  volume = 1;
  currentTime = 0;
  constructor(public src: string) {
    FakeAudio.all.push(this);
  }
  play() {
    if (FakeAudio.blocked) {
      const err = new Error("blocked");
      err.name = "NotAllowedError";
      return Promise.reject(err);
    }
    this.paused = false;
    this.currentTime = 5;
    return Promise.resolve();
  }
  pause() {
    this.paused = true;
  }
}

const listeners = new Map<string, Set<() => void>>();
const fire = (ev: string) => [...(listeners.get(ev) ?? [])].forEach((fn) => fn());
const playing = () => FakeAudio.all.filter((a) => !a.paused).map((a) => a.src);
const settle = () => new Promise((r) => setTimeout(r, 0));

async function load() {
  vi.resetModules();
  FakeAudio.all = [];
  FakeAudio.blocked = false;
  listeners.clear();
  vi.stubGlobal("Audio", FakeAudio);
  vi.stubGlobal("window", {
    addEventListener: (ev: string, fn: () => void) => {
      if (!listeners.has(ev)) listeners.set(ev, new Set());
      listeners.get(ev)!.add(fn);
    },
    removeEventListener: (ev: string, fn: () => void) => listeners.get(ev)?.delete(fn),
  });
  const music = await import("@/lib/music");
  const sounds = await import("@/lib/sounds");
  sounds.setMuted(false);
  return { ...music, setMuted: sounds.setMuted };
}

describe("music director", () => {
  beforeEach(() => vi.unstubAllGlobals());

  it("never plays two tracks at once when the match takes over and ends", async () => {
    const { setMusic } = await load();
    setMusic("menu", "intro");
    expect(playing()).toEqual(["intro"]);
    setMusic("match", "day");
    expect(playing()).toEqual(["day"]);
    setMusic("match", "night");
    expect(playing()).toEqual(["night"]);
    setMusic("match", null);
    expect(playing()).toEqual(["intro"]);
  });

  it("rewinds a track that stops being the chosen one", async () => {
    const { setMusic } = await load();
    setMusic("match", "day");
    setMusic("match", "night");
    expect(FakeAudio.all.find((a) => a.src === "day")!.currentTime).toBe(0);
  });

  it("after a blocked autoplay, the first tap starts only the track wanted now", async () => {
    const { setMusic } = await load();
    FakeAudio.blocked = true;
    setMusic("menu", "intro");
    await settle();
    setMusic("menu", null);
    setMusic("match", "day");
    await settle();
    setMusic("match", "night");
    await settle();
    expect(playing()).toEqual([]);
    FakeAudio.blocked = false;
    fire("pointerdown");
    expect(playing()).toEqual(["night"]);
    // The pending request is used up: later taps start nothing else.
    setMusic("match", null);
    fire("pointerdown");
    fire("keydown");
    expect(playing()).toEqual([]);
  });

  it("muting silences the music and un-muting brings back the same track", async () => {
    const { setMusic, setMuted } = await load();
    setMusic("match", "day");
    setMuted(true);
    expect(playing()).toEqual([]);
    setMuted(false);
    expect(playing()).toEqual(["day"]);
  });
});
