// Emberfall Banner — tiny WebAudio effects, generated, no audio files.
let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function tone(freq, dur, type = "sine", gain = 0.08, slide = 0) {
  if (muted) return;
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), ctx.currentTime + dur);
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  } catch { /* audio is decoration; never break the game for it */ }
}

export const sfx = {
  select: () => tone(620, 0.07, "triangle", 0.05),
  move: () => tone(300, 0.12, "triangle", 0.04, 120),
  hit: () => { tone(180, 0.16, "sawtooth", 0.09, -90); tone(90, 0.2, "square", 0.05, -40); },
  miss: () => tone(900, 0.14, "sine", 0.05, -550),
  heal: () => { tone(523, 0.16, "sine", 0.06); setTimeout(() => tone(784, 0.22, "sine", 0.06), 90); },
  fire: () => tone(140, 0.35, "sawtooth", 0.1, 260),
  death: () => tone(220, 0.4, "triangle", 0.08, -160),
  turn: () => { tone(392, 0.14, "triangle", 0.06); setTimeout(() => tone(523, 0.18, "triangle", 0.06), 110); },
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.3, "triangle", 0.08), i * 140)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.34, "triangle", 0.08), i * 170)),
};
