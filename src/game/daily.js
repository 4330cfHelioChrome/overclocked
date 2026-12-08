// Daily case: everyone gets the same hidden rule on the same calendar day (local date), no upgrades.
export const DAILY_DIFF = 'normal';
export const DAILY_CREDITS = 50;

export function todayId(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function yesterdayId() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return todayId(d);
}

/** Deterministic random numbers (mulberry32) seeded from the date text. */
export function seededRng(text) {
  let h = 1779033703 ^ text.length;
  for (let i = 0; i < text.length; i += 1) {
    h = Math.imul(h ^ text.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shareText(id, entry, streak) {
  const line = entry.solved ? `SOLVED in ${entry.used} test${entry.used === 1 ? '' : 's'}` : 'FAILED';
  return `Ovərcl0cked Daily ${id}\n${entry.solved ? '🟩' : '🟥'} ${line} · score ${entry.final}${streak > 1 ? `\n🔥 ${streak}-day streak` : ''}`;
}
