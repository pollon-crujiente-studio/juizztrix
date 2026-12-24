// Tiny WebAudio sound engine — no assets needed.
// Generates fresh, bubbly sounds on the fly.

let ctx: AudioContext | null = null;
let muted = false;
let masterVolume = 0.8;
let masterGain: GainNode | null = null;

// Background music tracks (HTMLAudioElement) registered here so mute/volume
// changes affect them too.
const musicTracks = new Set<HTMLAudioElement>();
const MUSIC_VOLUME_RATIO = 0.6; // music plays a bit quieter than SFX peak

export function registerMusic(el: HTMLAudioElement) {
  musicTracks.add(el);
  el.volume = muted ? 0 : masterVolume * MUSIC_VOLUME_RATIO;
}
export function unregisterMusic(el: HTMLAudioElement) {
  musicTracks.delete(el);
}
function applyMusic() {
  const v = muted ? 0 : masterVolume * MUSIC_VOLUME_RATIO;
  for (const el of musicTracks) {
    el.volume = v;
    if (muted) el.pause();
  }
}

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC = (window as any).AudioContext || (window as any).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx && ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
}

function getMaster(c: AudioContext): GainNode {
  if (!masterGain || masterGain.context !== c) {
    masterGain = c.createGain();
    masterGain.gain.value = muted ? 0 : masterVolume;
    masterGain.connect(c.destination);
  }
  return masterGain;
}

function applyMaster() {
  if (masterGain) {
    masterGain.gain.value = muted ? 0 : masterVolume;
  }
  applyMusic();
}

// The music director listens here so un-muting brings the music back.
const muteListeners = new Set<() => void>();
export function onMuteChange(fn: () => void) {
  muteListeners.add(fn);
  return () => {
    muteListeners.delete(fn);
  };
}

export function setMuted(v: boolean) {
  muted = v;
  applyMaster();
  for (const fn of muteListeners) fn();
}
export function isMuted() {
  return muted;
}
export function setVolume(v: number) {
  masterVolume = Math.max(0, Math.min(1, v));
  applyMaster();
}
export function getVolume() {
  return masterVolume;
}

function envGain(c: AudioContext, dur: number, peak = 0.25) {
  const g = c.createGain();
  const t = c.currentTime;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  return g;
}

/** Quick rising-pitch "blub" — for placing pieces / drops. */
export function playBubble(pitch = 1) {
  if (muted) return;
  const c = getCtx();
  if (!c) return;
  const t = c.currentTime;
  const osc = c.createOscillator();
  osc.type = "sine";
  const f0 = 320 * pitch;
  osc.frequency.setValueAtTime(f0, t);
  osc.frequency.exponentialRampToValueAtTime(f0 * 2.4, t + 0.12);
  const g = envGain(c, 0.22, 0.28);
  osc.connect(g).connect(getMaster(c));
  osc.start(t);
  osc.stop(t + 0.25);
}

/** Light "tick"/select for UI taps. */
export function playTick() {
  if (muted) return;
  const c = getCtx();
  if (!c) return;
  const t = c.currentTime;
  const osc = c.createOscillator();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(880, t);
  osc.frequency.exponentialRampToValueAtTime(1200, t + 0.06);
  const g = envGain(c, 0.09, 0.18);
  osc.connect(g).connect(getMaster(c));
  osc.start(t);
  osc.stop(t + 0.1);
}

/** Rotate — airy whoosh, like something flying through the wind. */
export function playRotate() {
  if (muted) return;
  const c = getCtx();
  if (!c) return;
  const t = c.currentTime;
  const dur = 0.32;

  // Filtered white noise sweeping upward = wind whoosh.
  const bufferSize = Math.floor(c.sampleRate * dur);
  const buffer = c.createBuffer(1, bufferSize, c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  const noise = c.createBufferSource();
  noise.buffer = buffer;

  const bp = c.createBiquadFilter();
  bp.type = "bandpass";
  bp.Q.value = 4;
  bp.frequency.setValueAtTime(500, t);
  bp.frequency.exponentialRampToValueAtTime(2600, t + dur * 0.6);
  bp.frequency.exponentialRampToValueAtTime(900, t + dur);

  const g = c.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.35, t + 0.05);
  g.gain.linearRampToValueAtTime(0.25, t + dur * 0.6);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

  noise.connect(bp).connect(g).connect(getMaster(c));
  noise.start(t);
  noise.stop(t + dur + 0.02);
}

/** Buzzer for invalid moves. */
export function playError() {
  if (muted) return;
  const c = getCtx();
  if (!c) return;
  const t = c.currentTime;
  const osc = c.createOscillator();
  osc.type = "square";
  osc.frequency.setValueAtTime(180, t);
  osc.frequency.linearRampToValueAtTime(120, t + 0.18);
  const g = envGain(c, 0.22, 0.18);
  osc.connect(g).connect(getMaster(c));
  osc.start(t);
  osc.stop(t + 0.24);
}

/** Single "pop" — a tiny bubble bursting (rapid pitch jump + short click). */
function popBubble(c: AudioContext, when: number, pitch = 1, vol = 0.22) {
  // Pitch sweep: starts low and snaps up — classic bubble pop.
  const osc = c.createOscillator();
  osc.type = "sine";
  const f0 = 320 * pitch;
  const f1 = 1100 * pitch;
  osc.frequency.setValueAtTime(f0, when);
  osc.frequency.exponentialRampToValueAtTime(f1, when + 0.045);

  const g = c.createGain();
  g.gain.setValueAtTime(0, when);
  g.gain.linearRampToValueAtTime(vol, when + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, when + 0.09);
  osc.connect(g).connect(getMaster(c));
  osc.start(when);
  osc.stop(when + 0.1);

  // Tiny noise click at the burst moment for the "pop" attack.
  const dur = 0.04;
  const buf = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const noise = c.createBufferSource();
  noise.buffer = buf;
  const hp = c.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = 1500;
  const ng = c.createGain();
  ng.gain.setValueAtTime(vol * 0.6, when);
  ng.gain.exponentialRampToValueAtTime(0.0001, when + dur);
  noise.connect(hp).connect(ng).connect(getMaster(c));
  noise.start(when);
  noise.stop(when + dur);
}

/** Liquid "splash" — a small cluster of bubbles popping. */
export function playSplash() {
  if (muted) return;
  const c = getCtx();
  if (!c) return;
  const t = c.currentTime;
  const count = 6;
  for (let i = 0; i < count; i++) {
    const when = t + Math.random() * 0.18;
    const pitch = 0.7 + Math.random() * 1.1;
    popBubble(c, when, pitch, 0.18 + Math.random() * 0.08);
  }
}

/** Drop sound — pitch falls slightly, like fruit landing on water. */
export function playDrop() {
  if (muted) return;
  const c = getCtx();
  if (!c) return;
  const t = c.currentTime;
  const osc = c.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(640, t);
  osc.frequency.exponentialRampToValueAtTime(220, t + 0.18);
  const g = envGain(c, 0.25, 0.32);
  osc.connect(g).connect(getMaster(c));
  osc.start(t);
  osc.stop(t + 0.28);

  // Trailing tiny bubble.
  setTimeout(() => playBubble(1.4), 90);
}

/** Big bubble shower + sparkly arpeggio for line clears. */
export function playJingle() {
  if (muted) return;
  const c = getCtx();
  if (!c) return;
  const t0 = c.currentTime;

  // 1) A FLOOD of bubble pops over ~0.6s.
  const popCount = 22;
  for (let i = 0; i < popCount; i++) {
    const when = t0 + Math.random() * 0.6;
    const pitch = 0.6 + Math.random() * 1.6;
    popBubble(c, when, pitch, 0.14 + Math.random() * 0.08);
  }

  // 2) Sparkly excitement arpeggio (pentatonic up + octave kicker).
  const notes = [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98, 2093.0];
  notes.forEach((f, i) => {
    const t = t0 + 0.05 + i * 0.06;
    // Triangle layer for body
    const osc = c.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(f, t);
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.18, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
    osc.connect(g).connect(getMaster(c));
    osc.start(t);
    osc.stop(t + 0.34);

    // Sine layer one octave up for shimmer/brightness
    const shimmer = c.createOscillator();
    shimmer.type = "sine";
    shimmer.frequency.setValueAtTime(f * 2, t);
    const sg = c.createGain();
    sg.gain.setValueAtTime(0, t);
    sg.gain.linearRampToValueAtTime(0.09, t + 0.008);
    sg.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    shimmer.connect(sg).connect(getMaster(c));
    shimmer.start(t);
    shimmer.stop(t + 0.24);
  });

  // 3) Final bright "ting" — high sine with quick decay for that excited finish.
  const tingT = t0 + 0.05 + notes.length * 0.06;
  const ting = c.createOscillator();
  ting.type = "sine";
  ting.frequency.setValueAtTime(2637, tingT); // E7
  const tg = c.createGain();
  tg.gain.setValueAtTime(0, tingT);
  tg.gain.linearRampToValueAtTime(0.16, tingT + 0.005);
  tg.gain.exponentialRampToValueAtTime(0.0001, tingT + 0.6);
  ting.connect(tg).connect(getMaster(c));
  ting.start(tingT);
  ting.stop(tingT + 0.62);
}

/** Glass clink — two cups toasting. Short bright "ting" with metallic ring. */
export function playClink() {
  if (muted) return;
  const c = getCtx();
  if (!c) return;
  const t = c.currentTime;
  // Layered high sines with a fast decay = ringing glass.
  const freqs = [2637, 3136, 4186]; // E7, G7, C8
  freqs.forEach((f, i) => {
    const osc = c.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(f, t);
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.22 - i * 0.05, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9 - i * 0.15);
    osc.connect(g).connect(getMaster(c));
    osc.start(t);
    osc.stop(t + 1);
  });
  // Tiny attack click — clink onset.
  const dur = 0.03;
  const buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  }
  const src = c.createBufferSource();
  src.buffer = buf;
  const hp = c.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = 3500;
  const ng = c.createGain();
  ng.gain.setValueAtTime(0.35, t);
  ng.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(hp).connect(ng).connect(getMaster(c));
  src.start(t);
  src.stop(t + dur + 0.02);
}

/** Phase shift — slow swell. */
export function playPhase() {
  if (muted) return;
  const c = getCtx();
  if (!c) return;
  const t = c.currentTime;
  const osc = c.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(160, t);
  osc.frequency.exponentialRampToValueAtTime(520, t + 0.7);
  const g = envGain(c, 0.9, 0.3);
  const lfo = c.createOscillator();
  lfo.frequency.value = 6;
  const lfoGain = c.createGain();
  lfoGain.gain.value = 30;
  lfo.connect(lfoGain).connect(osc.frequency);
  osc.connect(g).connect(getMaster(c));
  osc.start(t);
  lfo.start(t);
  osc.stop(t + 1);
  lfo.stop(t + 1);
}

/** Burst of filtered noise = a single hand clap. */
function clapHit(c: AudioContext, at: number, vol = 0.35) {
  const dur = 0.09;
  const buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    const env = Math.pow(1 - i / data.length, 2.2);
    data[i] = (Math.random() * 2 - 1) * env;
  }
  const src = c.createBufferSource();
  src.buffer = buf;
  const bp = c.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = 1600 + Math.random() * 800;
  bp.Q.value = 1.2;
  const g = c.createGain();
  g.gain.setValueAtTime(vol, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  src.connect(bp).connect(g).connect(getMaster(c));
  src.start(at);
  src.stop(at + dur + 0.02);
}

/** Short vocal "whoo!"-like cheer using a saw + lowpass formant sweep. */
function cheerVoice(c: AudioContext, at: number, vol = 0.18) {
  const dur = 0.55;
  const osc = c.createOscillator();
  osc.type = "sawtooth";
  // Pitch wobble like a "whoo"
  const base = 220 + Math.random() * 80;
  osc.frequency.setValueAtTime(base, at);
  osc.frequency.exponentialRampToValueAtTime(base * 1.6, at + 0.18);
  osc.frequency.exponentialRampToValueAtTime(base * 1.2, at + dur);

  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.setValueAtTime(700, at);
  lp.frequency.exponentialRampToValueAtTime(2200, at + 0.2);
  lp.frequency.exponentialRampToValueAtTime(900, at + dur);
  lp.Q.value = 6;

  const g = c.createGain();
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(vol, at + 0.05);
  g.gain.linearRampToValueAtTime(vol * 0.8, at + dur * 0.5);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);

  osc.connect(lp).connect(g).connect(getMaster(c));
  osc.start(at);
  osc.stop(at + dur + 0.05);
}

/**
 * Crowd applause / cheers for multi-line clears.
 * - intensity 1: regular applause (claps only)
 * - intensity 2: cheers (more, denser claps + vocal whoo's)
 */
export function playApplause(intensity: 1 | 2 = 1) {
  if (muted) return;
  const c = getCtx();
  if (!c) return;
  const t = c.currentTime;
  const total = intensity === 2 ? 1.8 : 1.2;
  const claps = intensity === 2 ? 60 : 28;
  for (let i = 0; i < claps; i++) {
    // Cluster claps a bit denser at the start, then sustain.
    const bias = i / claps;
    const at = t + bias * total + Math.random() * 0.06;
    const vol = (intensity === 2 ? 0.38 : 0.32) * (0.6 + Math.random() * 0.5);
    clapHit(c, at, vol);
  }
  if (intensity === 2) {
    // A few vocal cheers layered on top.
    for (let i = 0; i < 4; i++) {
      cheerVoice(c, t + 0.05 + i * 0.18 + Math.random() * 0.08, 0.16 + Math.random() * 0.08);
    }
    // A long "yeah" tail.
    cheerVoice(c, t + 0.6, 0.22);
  }
}

/** Blender crushing ice + sonic bubble POP — phase 2 transition stinger. */
export function playBlenderSplash() {
  if (muted) return;
  const c = getCtx();
  if (!c) return;
  const t0 = c.currentTime;

  // 1) Blender body: gritty filtered noise with rapid amplitude wobble.
  const dur = 1.1;
  const bufLen = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, bufLen, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < bufLen; i++) {
    const wobble = 0.5 + 0.5 * Math.sin((i / c.sampleRate) * 2 * Math.PI * 22);
    data[i] = (Math.random() * 2 - 1) * wobble;
  }
  const noise = c.createBufferSource();
  noise.buffer = buf;
  const bp = c.createBiquadFilter();
  bp.type = "bandpass";
  bp.Q.value = 2.5;
  bp.frequency.setValueAtTime(220, t0);
  bp.frequency.exponentialRampToValueAtTime(1400, t0 + 0.5);
  bp.frequency.exponentialRampToValueAtTime(700, t0 + dur);
  const ng = c.createGain();
  ng.gain.setValueAtTime(0, t0);
  ng.gain.linearRampToValueAtTime(0.45, t0 + 0.04);
  ng.gain.linearRampToValueAtTime(0.4, t0 + dur * 0.7);
  ng.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  noise.connect(bp).connect(ng).connect(getMaster(c));
  noise.start(t0);
  noise.stop(t0 + dur + 0.05);

  // 2) Motor whine: sawtooth ramping pitch.
  const motor = c.createOscillator();
  motor.type = "sawtooth";
  motor.frequency.setValueAtTime(120, t0);
  motor.frequency.exponentialRampToValueAtTime(380, t0 + 0.5);
  motor.frequency.exponentialRampToValueAtTime(180, t0 + dur);
  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 1600;
  const mg = c.createGain();
  mg.gain.setValueAtTime(0, t0);
  mg.gain.linearRampToValueAtTime(0.18, t0 + 0.08);
  mg.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  motor.connect(lp).connect(mg).connect(getMaster(c));
  motor.start(t0);
  motor.stop(t0 + dur + 0.05);

  // 3) Big sonic POP at the end of the blend.
  const popAt = t0 + dur * 0.85;
  popBubble(c, popAt, 0.6, 0.5);
  popBubble(c, popAt + 0.04, 1.4, 0.4);
  // Bubble shower right after the pop.
  for (let i = 0; i < 14; i++) {
    popBubble(c, popAt + 0.08 + Math.random() * 0.5, 0.6 + Math.random() * 1.6, 0.16 + Math.random() * 0.08);
  }
}