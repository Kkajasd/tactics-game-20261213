// audio.js — Bannerfall's synthesized sound: hoofbeats, steel, bowstrings,
// ember crackle and a soft lute-ish pluck for the turn chime. WebAudio only,
// no files. Everything is created lazily on the first user gesture.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensure() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return ctx; }
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  return ctx;
}

function tone(freq, dur, type, gain, slideTo, delay) {
  if (muted || !ensure()) return;
  const t0 = ctx.currentTime + (delay || 0);
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type || "sine";
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  g.gain.setValueAtTime(gain || 0.08, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

function noise(dur, gain, freq, delay) {
  if (muted || !ensure()) return;
  const t0 = ctx.currentTime + (delay || 0);
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buffer;
  const filter = ctx.createBiquadFilter(); filter.type = "bandpass"; filter.frequency.value = freq || 1200;
  const g = ctx.createGain(); g.gain.value = gain || 0.06;
  src.connect(filter).connect(g).connect(ctx.destination);
  src.start(t0);
}

export const sfx = {
  select() { tone(660, 0.07, "triangle", 0.05); },
  step() { noise(0.05, 0.025, 300); },
  confirm() { tone(523, 0.09, "triangle", 0.06); tone(784, 0.12, "triangle", 0.06, null, 0.07); },
  cancel() { tone(392, 0.09, "triangle", 0.05, 300); },
  sword() { noise(0.14, 0.09, 2600); tone(1180, 0.1, "square", 0.015, 700); },
  bow() { noise(0.08, 0.05, 1800); tone(880, 0.16, "sine", 0.04, 440, 0.03); },
  ember() { noise(0.35, 0.1, 500); tone(196, 0.3, "sawtooth", 0.03, 98); },
  heal() { [523, 659, 784].forEach((f, i) => tone(f, 0.22, "sine", 0.05, null, i * 0.09)); },
  hurt() { tone(160, 0.14, "square", 0.05, 90); },
  fall() { tone(330, 0.4, "triangle", 0.07, 82); noise(0.3, 0.05, 400, 0.05); },
  turn() { tone(440, 0.12, "triangle", 0.045); tone(587, 0.16, "triangle", 0.045, null, 0.1); },
  enemyTurn() { tone(233, 0.16, "triangle", 0.05); tone(175, 0.22, "triangle", 0.05, null, 0.12); },
  victory() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.35, "triangle", 0.07, null, i * 0.14)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, "triangle", 0.06, null, i * 0.18)); },
};
