// Tiny WebAudio sound engine — no assets needed.
// Generates fresh, bubbly sounds on the fly.

let ctx: AudioContext | null = null;
let muted = false;
let masterVolume = 0.8;
let masterGain: GainNode | null = null;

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
}

export function setMuted(v: boolean) {
  muted = v;
  applyMaster();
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
  osc.connect(g).connect(c.destination);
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
  osc.connect(g).connect(c.destination);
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

  noise.connect(bp).connect(g).connect(c.destination);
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
  osc.connect(g).connect(c.destination);
  osc.start(t);
  osc.stop(t + 0.24);
}

/** Liquid "splash" for fruit explosions / line clears. */
export function playSplash() {
  if (muted) return;
  const c = getCtx();
  if (!c) return;
  const t = c.currentTime;

  // Noise burst through a sweeping band-pass for a wet splash.
  const bufferSize = Math.floor(c.sampleRate * 0.6);
  const buffer = c.createBuffer(1, bufferSize, c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
  }
  const noise = c.createBufferSource();
  noise.buffer = buffer;

  const bp = c.createBiquadFilter();
  bp.type = "bandpass";
  bp.Q.value = 1.2;
  bp.frequency.setValueAtTime(2400, t);
  bp.frequency.exponentialRampToValueAtTime(400, t + 0.5);

  const ng = envGain(c, 0.55, 0.4);
  noise.connect(bp).connect(ng).connect(c.destination);
  noise.start(t);
  noise.stop(t + 0.6);

  // Plus a wet "plop" sine bass.
  const osc = c.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(220, t);
  osc.frequency.exponentialRampToValueAtTime(70, t + 0.35);
  const og = envGain(c, 0.4, 0.35);
  osc.connect(og).connect(c.destination);
  osc.start(t);
  osc.stop(t + 0.42);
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
  osc.connect(g).connect(c.destination);
  osc.start(t);
  osc.stop(t + 0.28);

  // Trailing tiny bubble.
  setTimeout(() => playBubble(1.4), 90);
}

/** Triumphant short jingle for line clears. */
export function playJingle() {
  if (muted) return;
  const c = getCtx();
  if (!c) return;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((f, i) => {
    const t = c.currentTime + i * 0.07;
    const osc = c.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(f, t);
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.22, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    osc.connect(g).connect(c.destination);
    osc.start(t);
    osc.stop(t + 0.25);
  });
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
  osc.connect(g).connect(c.destination);
  osc.start(t);
  lfo.start(t);
  osc.stop(t + 1);
  lfo.stop(t + 1);
}