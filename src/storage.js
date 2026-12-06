// Records are stored in the browser's localStorage (per device, no server needed).
import { CONFIG } from './game/config.js';
import { UPGRADES } from './game/upgrades.js';
import { store } from './util/safeStorage.js';

const KEY = 'overclocked.records.v1';
const EMPTY = { best: 0, played: 0, survived: 0, solved: 0, history: [] };

export function loadRecords() {
  try {
    return { ...EMPTY, ...JSON.parse(store.get(KEY) || '{}') };
  } catch {
    return { ...EMPTY };
  }
}

/** Saves one finished match. Returns { records, isBest }. */
export function saveResult({ difficulty, final, survived, solved, rule }) {
  const rec = loadRecords();
  const isBest = final > rec.best;
  rec.best = Math.max(rec.best, final);
  rec.played += 1;
  rec.survived += survived ? 1 : 0;
  rec.solved += solved ? 1 : 0;
  rec.history = [{ date: Date.now(), difficulty, final, survived, solved, rule }, ...rec.history].slice(0, 10);
  store.set(KEY, JSON.stringify(rec));
  return { records: rec, isBest };
}

export function resetRecords() {
  store.remove(KEY);
}

// ---------- profile: credits, upgrades and win streak (kept between matches) ----------
const PROFILE_KEY = 'overclocked.profile.v1';

export function loadProfile() {
  let saved = {};
  try {
    saved = JSON.parse(store.get(PROFILE_KEY) || '{}');
  } catch {
    saved = {};
  }
  return {
    credits: saved.credits || 0,
    streak: saved.streak || 0,
    bestStreak: saved.bestStreak || 0,
    upgrades: { ...(saved.upgrades || {}) },
  };
}

function saveProfile(profile) {
  store.set(PROFILE_KEY, JSON.stringify(profile));
}

/** Call once per finished match: updates streak and pays credits. */
export function recordMatchOutcome({ final, survived }) {
  const profile = loadProfile();
  const earned = Math.floor(final * CONFIG.creditRate) + (survived ? CONFIG.creditsWin : CONFIG.creditsLoss);
  profile.credits += earned;
  profile.streak = survived ? profile.streak + 1 : 0;
  profile.bestStreak = Math.max(profile.bestStreak, profile.streak);
  saveProfile(profile);
  return { profile, earned };
}

export function buyUpgrade(id) {
  const upgrade = UPGRADES.find((u) => u.id === id);
  const profile = loadProfile();
  const level = profile.upgrades[id] || 0;
  if (!upgrade || level >= upgrade.max) return { ok: false, reason: 'MAX LEVEL', profile };
  const cost = upgrade.costs[level];
  if (profile.credits < cost) return { ok: false, reason: 'NOT ENOUGH CREDITS', profile };
  profile.credits -= cost;
  profile.upgrades[id] = level + 1;
  saveProfile(profile);
  return { ok: true, profile };
}

export function resetProfile() {
  store.remove(PROFILE_KEY);
}
