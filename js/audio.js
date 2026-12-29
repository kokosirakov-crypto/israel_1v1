// Изстрелите и стъпките са записи от sounds/ (CC0); останалото се синтезира. Звуците на противника идват от неговата посока.
const SETS = { rifle: 2, smg: 3, pistol: 2, step: 10 }, raw = {}, bufs = {};
for (const k in SETS) raw[k] = Array.from({ length: SETS[k] }, (_, i) => fetch(new URL(`../sounds/${k}${i}.wav`, import.meta.url)).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null));
let ctx, out, noise; export let volume = 0.7;
export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; out = ctx.createGain(); out.gain.value = volume; out.connect(comp).connect(ctx.destination);
  if (musT) startMusic();
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  for (const k in SETS) { bufs[k] = []; raw[k].forEach((p, i) => p.then(b => b && ctx.decodeAudioData(b)).then(b => { if (b) bufs[k][i] = b; }).catch(() => {})); }
}

/* Музика: Хава Нагила в безкраен цикъл. Във файла има четвърт секунда от цикъла и преди началото, и след края му,
   затова мястото на снаждане не се чува, дори декодерът да добави малко тишина отпред. */
const LOOP = 86.277666, LEAD = .25; let mus, musT = 0, musBuf;
export function setMusic(v) { musT = v ** 1.5 * 1.3; if (mus) mus.gain.setTargetAtTime(musT, ctx.currentTime, .25); if (ctx && musT) startMusic(); }
function startMusic() {
  if (mus) return; mus = ctx.createGain(); mus.gain.value = 0; mus.connect(ctx.destination);
  fetch(new URL('../sounds/hava-nagila.mp3', import.meta.url)).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => ctx.decodeAudioData(b)).then(b => {
    const s = musBuf = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = LEAD; s.loopEnd = LEAD + LOOP; s.connect(mus); s.start(0, LEAD); mus.gain.setTargetAtTime(musT, ctx.currentTime, .25);
  }).catch(() => { mus = null; });
}
export const musicInfo = () => ({ playing: !!musBuf, target: musT, state: ctx?.state, dur: musBuf?.buffer.duration });
export function setVolume(v) { volume = v; if (out) out.gain.value = v; }
export function listener(p, f) {
  if (!ctx) return; const l = ctx.listener;
  if (l.positionX) { l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z; l.forwardX.value = f.x; l.forwardY.value = f.y; l.forwardZ.value = f.z; l.upY.value = 1; l.upX.value = l.upZ.value = 0; } else { l.setPosition(p.x, p.y, p.z); l.setOrientation(f.x, f.y, f.z, 0, 1, 0); }
}
function bus(gain, pos, muffled) {
  const g = ctx.createGain(); g.gain.value = gain; let n = g;
  if (muffled) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1100; n.connect(f); n = f; }
  if (pos) { const p = ctx.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 4; p.rolloffFactor = 1.1; if (p.positionX) { p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z; } else p.setPosition(pos.x, pos.y, pos.z); n.connect(p); n = p; }
  n.connect(out); return g;
}
function nz(b, t, dur, freq, q, gain, type = 'bandpass', end = freq) { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; s.loop = true; s.playbackRate.value = .8 + Math.random() * .4; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(Math.max(40, end), t + dur); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); s.connect(f).connect(g).connect(b); s.start(t, Math.random() * .5); s.stop(t + dur + .02); }
function tone(b, t, dur, f0, f1, gain, type = 'sine') { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); o.connect(g).connect(b); o.start(t); o.stop(t + dur + .02); }
// пуска запис i; false = още не е зареден, тогава свири синтезираният заместител
function play(k, i, b, rate) { const buf = bufs[k]?.[i]; if (!buf) return false; const s = ctx.createBufferSource(); s.buffer = buf; s.playbackRate.value = rate; s.connect(b); s.start(); return true; }
const GUNS = [['rifle', .85], ['smg', .62], ['pistol', .6]], turn = [0, 0, 0];
const ok = () => ctx && ctx.state === 'running';

export function shot(w, pos, muffled) {
  if (!ok()) return; const t = ctx.currentTime, G = GUNS[w];
  if (G && play(G[0], turn[w]++ % SETS[G[0]], bus(G[1] * (pos ? 1.25 : 1), pos, muffled), .97 + Math.random() * .06)) return;
  if (w === 0) { const b = bus(.8, pos, muffled); nz(b, t, .05, 3800, .5, 1.1, 'highpass', 1800); nz(b, t, .26, 1500, .6, 1, 'lowpass', 240); tone(b, t, .13, 190, 42, .95); nz(b, t + .02, .5, 700, .4, .2, 'lowpass', 150); }
  else if (w === 1) { const b = bus(.5, pos, muffled); nz(b, t, .035, 3200, .8, .8); nz(b, t, .13, 1300, .7, .9, 'lowpass', 300); tone(b, t, .08, 170, 60, .7); }
  else if (w === 2) { const b = bus(.42, pos, muffled); nz(b, t, .11, 2100, .9, .9, 'bandpass', 600); tone(b, t, .07, 240, 70, .6); nz(b, t + .045, .03, 4800, 3, .28); }
  else { const b = bus(.4, pos, muffled); nz(b, t, .17, 700, 1.2, .7, 'bandpass', 2800); }
}
export function launch(pos, muffled) { if (!ok()) return; const t = ctx.currentTime, b = bus(pos ? 1.1 : .75, pos, muffled); nz(b, t, .12, 2400, .5, 1.1, 'lowpass', 500); tone(b, t, .22, 150, 45, .9); nz(b, t + .05, .8, 900, .8, .5, 'bandpass', 2600); }
export function boom(pos, muffled) { if (!ok()) return; const t = ctx.currentTime, b = bus(1.9, pos, muffled); nz(b, t, .09, 5200, .4, 1, 'lowpass', 1200); nz(b, t, 1.5, 900, .5, 1.3, 'lowpass', 70); tone(b, t, .7, 110, 26, 1.3); nz(b, t + .12, 1.1, 320, .7, .5, 'lowpass', 60); }
export function dome(pos, muffled) { if (!ok()) return; const t = ctx.currentTime, b = bus(pos ? .8 : .4, pos, muffled); tone(b, t, .5, 180, 720, .5, 'triangle'); tone(b, t + .06, .6, 270, 1080, .3); nz(b, t, .5, 700, 2, .4, 'bandpass', 3800); }
export function ping(pos) { if (!ok()) return; const t = ctx.currentTime, b = bus(pos ? .7 : .35, pos); tone(b, t, .18, 2300 + Math.random() * 500, 1500, .5, 'triangle'); tone(b, t, .3, 760, 700, .25); }
export function ready() { if (!ok()) return; const t = ctx.currentTime, b = bus(.3); [392, 587, 784].forEach((f, i) => tone(b, t + i * .09, .3, f, f, .4, 'square')); }
// foot: 0 = ляв крак, 1 = десен; двата крака имат различни записи
export function step(pos, muffled, wood, foot = 0) { if (!ok()) return; const t = ctx.currentTime, b = bus(pos ? 1.5 : .42, pos, muffled); if (play('step', (Math.random() * 5 | 0) * 2 + foot, b, (wood ? .8 : 1) * (.95 + Math.random() * .1))) return; nz(b, t, .075, wood ? 480 : 760, .8, .75, 'lowpass', 180); tone(b, t, .06, 110 + Math.random() * 25, 55, .5); nz(b, t + .015, .04, 2600, 1, .1); }
export function land(pos, muffled) { if (!ok()) return; const t = ctx.currentTime, b = bus(pos ? 1 : .35, pos, muffled); nz(b, t, .14, 600, .6, .9, 'lowpass', 110); tone(b, t, .11, 100, 40, .7); }
export function reload(stage, pos, muffled) { if (!ok()) return; const t = ctx.currentTime, b = bus(pos ? .55 : .3, pos, muffled), f = [1900, 1300, 2700][stage]; nz(b, t, .04, f, 4, 1.2); nz(b, t + .05, .05, f * .7, 4, .9); tone(b, t, .04, f * .3, 120, .3, 'square'); }
export function click() { if (!ok()) return; nz(bus(.2), ctx.currentTime, .025, 3000, 5, 1); }
export function hitmark(head) { if (!ok()) return; const t = ctx.currentTime, b = bus(.3); if (head) { tone(b, t, .22, 1900, 1500, .5, 'triangle'); tone(b, t, .12, 2850, 2500, .3); } else { tone(b, t, .07, 900, 600, .5, 'triangle'); nz(b, t, .04, 2200, 2, .4); } }
export function message() { if (!ok()) return; const t = ctx.currentTime, b = bus(.2); tone(b, t, .09, 740, 740, .4, 'triangle'); tone(b, t + .08, .14, 990, 990, .4, 'triangle'); }
export function hurt() { if (!ok()) return; const t = ctx.currentTime, b = bus(.5); tone(b, t, .14, 170, 60, .9); nz(b, t, .09, 900, .7, .6, 'lowpass', 200); }
export function kill() { if (!ok()) return; const t = ctx.currentTime, b = bus(.28); [523, 784, 1175].forEach((f, i) => tone(b, t + i * .07, .4, f, f, .4, 'triangle')); }
export function beep(hi) { if (!ok()) return; tone(bus(.22), ctx.currentTime, hi ? .35 : .12, hi ? 880 : 520, hi ? 880 : 520, .5, 'triangle'); }
export function result(win) { if (!ok()) return; const t = ctx.currentTime, b = bus(.25); (win ? [392, 523, 659, 784] : [392, 349, 294, 220]).forEach((f, i) => tone(b, t + i * .12, .5, f, f, .4, 'triangle')); }
