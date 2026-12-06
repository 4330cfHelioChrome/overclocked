// Sound effects generated with the Web Audio API, so the game needs no audio files.
import { store } from './util/safeStorage.js';

let ctx = null;
let muted = store.get('overclocked.muted') === '1';

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur = 0.08, type = 'square', vol = 0.04, slide = 0) {
  if (muted) return;
  const a = audio();
  if (!a) return;
  const now = a.currentTime;
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), now + dur);
  gain.gain.setValueAtTime(vol, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  osc.connect(gain).connect(a.destination);
  osc.start(now);
  osc.stop(now + dur);
}

const later = (fn, ms) => setTimeout(fn, ms);

export const sfx = {
  click: () => tone(660, 0.05),
  step: () => tone(520, 0.03, 'square', 0.02),
  start: () => {
    tone(330, 0.1);
    later(() => tone(495, 0.14), 90);
  },
  pulse: () => tone(200, 0.05, 'triangle', 0.015),
  hint: () => tone(760, 0.05, 'square', 0.025),
  warn: () => tone(300, 0.2, 'sawtooth', 0.04, -120),
  alarm: () => {
    for (let i = 0; i < 6; i += 1) later(() => tone(i % 2 ? 420 : 640, 0.17, 'sawtooth', 0.06), i * 190);
  },
  oc: () => tone(180, 0.18, 'sawtooth', 0.04, 260),
  ocOff: () => tone(420, 0.14, 'sawtooth', 0.03, -250),
  event: () => {
    tone(880, 0.09, 'square', 0.04);
    later(() => tone(660, 0.12, 'square', 0.04), 110);
  },
  scan: () => {
    tone(1000, 0.06, 'sine', 0.04);
    later(() => tone(1400, 0.08, 'sine', 0.04), 70);
  },
  buy: () => [660, 880].forEach((f, i) => later(() => tone(f, 0.09, 'square', 0.04), i * 80)),
  thump: (vol = 0.08) => {
    tone(70, 0.12, 'sine', vol, -25);
    later(() => tone(60, 0.1, 'sine', vol * 0.7, -20), 130);
  },
  wave: () => [520, 780, 520, 780].forEach((f, i) => later(() => tone(f, 0.1, 'sawtooth', 0.05), i * 110)),
  soothe: (n) => tone(500 + n * 90, 0.05, 'square', 0.04),
  calmed: () => [660, 880, 1100].forEach((f, i) => later(() => tone(f, 0.08, 'square', 0.05), i * 70)),
  deny: () => tone(150, 0.15, 'sawtooth', 0.04),
  win: () => [523, 659, 784, 1047].forEach((f, i) => later(() => tone(f, 0.16, 'square', 0.05), i * 120)),
  lose: () => [330, 262, 196].forEach((f, i) => later(() => tone(f, 0.25, 'sawtooth', 0.05), i * 200)),
};

export const isMuted = () => muted;
export function setMuted(value) {
  muted = value;
  store.set('overclocked.muted', value ? '1' : '0');
}
