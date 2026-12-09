// Interface sounds synthesized with the Web Audio API: no audio files to download. Off by default; the visitor turns
// them on in the header and the choice is remembered in this browser. The AudioContext is only created after that
// click, as browsers require.
const STORAGE_KEY = "jax-sound";
const MASTER_VOLUME = 0.16;
const HOVER_GAP_MS = 70;

let ctx = null;
let master = null;
let enabled = false;
let lastHover = 0;
const listeners = new Set();

try {
  enabled = localStorage.getItem(STORAGE_KEY) === "on";
} catch {
  enabled = false;
}

function ensureContext() {
  if (!ctx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    ctx = new Ctx();
    master = ctx.createGain();
    master.gain.value = MASTER_VOLUME;
    const compressor = ctx.createDynamicsCompressor();
    master.connect(compressor);
    compressor.connect(ctx.destination);
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

export const isSoundOn = () => enabled;

export function setSound(on) {
  enabled = Boolean(on);
  try {
    localStorage.setItem(STORAGE_KEY, enabled ? "on" : "off");
  } catch {
    /* private mode: keep the choice for this visit only */
  }
  if (enabled) ensureContext();
  listeners.forEach((fn) => fn(enabled));
}

export function onSoundChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** A short enveloped oscillator, optionally gliding from `freq` to `to`. */
function tone({ freq, to = freq, dur = 0.1, type = "sine", gain = 0.5, delay = 0 }) {
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (to !== freq) osc.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.008);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

/** Filtered noise sweep (a soft "whoosh"). */
function whoosh({ from = 300, to = 2400, dur = 0.32, gain = 0.35 }) {
  const t0 = ctx.currentTime;
  const length = Math.ceil(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.Q.value = 1.4;
  filter.frequency.setValueAtTime(from, t0);
  filter.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.exponentialRampToValueAtTime(gain, t0 + dur * 0.3);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  source.connect(filter).connect(amp).connect(master);
  source.start(t0);
}

const ready = () => enabled && ensureContext();

export const sfx = {
  hover() {
    const now = performance.now();
    if (now - lastHover < HOVER_GAP_MS || !ready()) return;
    lastHover = now;
    tone({ freq: 1900, to: 2300, dur: 0.045, type: "triangle", gain: 0.12 });
  },
  click() {
    if (!ready()) return;
    tone({ freq: 640, to: 320, dur: 0.09, type: "triangle", gain: 0.35 });
    tone({ freq: 1280, dur: 0.04, type: "sine", gain: 0.12 });
  },
  open() {
    if (!ready()) return;
    whoosh({ from: 350, to: 2600 });
  },
  close() {
    if (!ready()) return;
    whoosh({ from: 2200, to: 300, dur: 0.26, gain: 0.25 });
  },
  tick() {
    const now = performance.now();
    if (now - lastHover < 40 || !ready()) return;
    lastHover = now;
    tone({ freq: 2600, dur: 0.02, type: "square", gain: 0.05 });
  },
  /** The island comes to life: a rising arpeggio with a shimmer on top. */
  life() {
    if (!ready()) return;
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, i) => tone({ freq, dur: 0.5, type: "triangle", gain: 0.22, delay: i * 0.07 }));
    tone({ freq: 2093, to: 3136, dur: 0.6, type: "sine", gain: 0.06, delay: 0.3 });
  },
  /** Back to the blockout: a short descending, slightly "digital" phrase. */
  blockout() {
    if (!ready()) return;
    [783.99, 587.33, 392].forEach((freq, i) => tone({ freq, dur: 0.16, type: "square", gain: 0.08, delay: i * 0.06 }));
  },
  toggleOn() {
    if (!ready()) return;
    tone({ freq: 880, dur: 0.08, type: "triangle", gain: 0.25 });
    tone({ freq: 1320, dur: 0.12, type: "triangle", gain: 0.2, delay: 0.07 });
  },
};
