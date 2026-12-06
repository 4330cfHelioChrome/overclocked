// Investigation mode: a short deduction puzzle.
// One or two hidden rules are active at once. The player runs a limited number of TEST SHIFTS
// with different builds, reads the results, and finally accuses the hidden rule(s).
// Results are deterministic, so logic always works.
import { CONFIG, DIFFICULTIES } from './config.js';
import { NOISE, VARIANTS, buildContext, rulesForTier } from './rules.js';
import { agitationLevel } from './sim.js';
import { streakMultiplier } from './upgrades.js';

const pick = (arr, rng) => arr[Math.floor(rng() * arr.length)];
const DIFF_MULT = { easy: 1, normal: 1.5, hard: 2 };
export const BASE_SCORE = 600;
export const TRIAL_BONUS = 120;

/** All size-k combinations of a list. */
function combinations(list, k) {
  if (k === 1) return list.map((x) => [x]);
  const out = [];
  list.forEach((a, i) => list.slice(i + 1).forEach((b) => out.push([a, b])));
  return out;
}

/** One concrete version of a rule: the base rule with a specific key number (or the rule itself). */
export function instantiate(rule, value = null) {
  const v = VARIANTS[rule.id];
  if (value === null || !v) return { ...rule, base: rule.id, value: null, label: null };
  return {
    ...rule,
    id: `${rule.id}:${value}`,
    base: rule.id,
    value,
    label: `${v.label} ${value}`,
    name: `${rule.name} (${v.label} ${value})`,
    brief: v.brief(value),
    danger: v.make(value),
  };
}

/** Several active rules act as one: a unit is as agitated as the worst of them. */
export function combine(rules) {
  return {
    id: rules.map((r) => r.id).sort().join('+'),
    rules,
    name: rules.map((r) => r.name).join(' + '),
    glitch: rules[0].glitch,
    controlDisabled: rules.some((r) => r.controlDisabled),
    prematch: rules.flatMap((r) => r.prematch),
    dialogue: rules.flatMap((r) => r.dialogue),
    logs: rules.flatMap((r) => r.logs),
    danger: (r, ctx, p) => Math.max(...rules.map((x) => x.danger(r, ctx, p))),
  };
}

/** Run one test shift without drawing anything. Same maths as the live simulation. */
export function evaluate(rule, robots) {
  const ctx = buildContext(robots);
  const T = CONFIG.shiftSeconds;
  const dt = CONFIG.tick;
  const out = robots.map(() => ({ unrest: 0, rebelAt: null }));
  let t = 0;
  for (let k = 0; k < Math.round(T / dt); k += 1) {
    t += dt;
    const progress = Math.min(1, t / T);
    robots.forEach((r, i) => {
      const u = out[i];
      if (u.rebelAt !== null) return;
      u.unrest += (rule.danger(r, ctx, progress) * dt) / T;
      if (u.unrest >= 1) {
        u.unrest = 1;
        u.rebelAt = t;
      }
    });
  }
  return out.map((u) => ({ peak: u.unrest, rebelAt: u.rebelAt }));
}

/** What the player gets to see about one unit, depending on difficulty. Also used to compare theories. */
export function readout(u, mode) {
  if (u.rebelAt !== null) return mode === 'exact' ? `REBEL @${Math.round(u.rebelAt)}s` : 'REBEL';
  if (mode === 'exact') return `${Math.round(u.peak * 100)}%`;
  if (mode === 'binary') return 'STABLE';
  return agitationLevel(u.peak);
}

export function caseMods(profile = {}) {
  const lv = (id) => profile.upgrades?.[id] || 0;
  return { trials: lv('trials'), preview: lv('preview'), truth: lv('interrogate'), lenient: lv('lenient') };
}

export class Case {
  constructor(diffId, { profile = {}, rng = Math.random } = {}) {
    this.rng = rng;
    this.diff = DIFFICULTIES[diffId];
    this.mods = caseMods(profile);
    this.streak = profile.streak || 0;
    this.pool = rulesForTier(this.diff.tier); // base rules the player can name
    // concrete versions: rules with a secret number exist once per possible number
    this.instances = this.pool.flatMap((r) =>
      this.diff.variants && VARIANTS[r.id] ? VARIANTS[r.id].values.map((v) => instantiate(r, v)) : [instantiate(r)],
    );
    this.combos = combinations(this.instances, this.diff.rules)
      .filter((set) => new Set(set.map((x) => x.base)).size === set.length)
      .map(combine); // every possible truth
    this.secret = pick(this.combos, rng);
    // case-file clues: fewer on harder levels (a clue names one of the hidden rules)
    this.memo = this.secret.rules.map((r) => pick(r.prematch, rng)).sort(() => rng() - 0.5).slice(0, this.diff.memos);
    this.trialsMax = this.diff.trials + this.mods.trials;
    this.trials = [];
    this.wrong = []; // combo ids accused wrongly
    this.lastFeedback = null;
    this.status = 'open'; // open | solved | failed
    this.cache = new Map();
  }

  static defaultBuild(n) {
    return Array.from({ length: n }, (_, i) => ({
      id: i,
      name: `UNIT-${String(i + 1).padStart(2, '0')}`,
      int: CONFIG.defaultStat,
      pow: CONFIG.defaultStat,
      ctl: CONFIG.defaultStat,
    }));
  }

  get trialsLeft() {
    return this.trialsMax - this.trials.length;
  }
  get attemptsLeft() {
    return this.diff.attempts - this.wrong.length;
  }
  get previewLevel() {
    return Math.min(3, this.diff.preview + this.mods.preview);
  }
  get wrongPenalty() {
    return Math.max(50, 200 - 70 * this.mods.lenient);
  }

  /** The readouts a combination would have produced for a build. */
  predict(combo, units) {
    return evaluate(combo, units).map((u) => readout(u, this.diff.obs));
  }

  /** null while the combination fits every trial; otherwise why it is out. */
  ruledOut(combo) {
    if (this.wrong.includes(combo.id)) return { text: 'Accused and refuted by the lab.' };
    for (const trial of this.trials) {
      const key = `${combo.id}#${trial.n}`;
      let hit = this.cache.get(key);
      if (hit === undefined) {
        const pred = this.predict(combo, trial.units);
        const i = pred.findIndex((p, idx) => p !== trial.results[idx].key);
        hit = i < 0 ? null : { text: `Trial ${trial.n}: ${trial.units[i].name} showed ${trial.results[i].key}, predicted ${pred[i]}.` };
        this.cache.set(key, hit);
      }
      if (hit) return hit;
    }
    return null;
  }

  get alive() {
    const stamp = `${this.trials.length}/${this.wrong.length}`;
    if (this.aliveStamp !== stamp) {
      this.aliveStamp = stamp;
      this.aliveList = this.combos.filter((c) => !this.ruledOut(c));
    }
    return this.aliveList;
  }

  /** Status of a base rule: still possible (with the numbers that remain possible) or ruled out. */
  ruleStatus(rule) {
    const alive = this.alive;
    const inAlive = alive.filter((c) => c.rules.some((r) => r.base === rule.id));
    if (inAlive.length === 0) {
      const sample = this.combos
        .filter((c) => c.rules.some((r) => r.base === rule.id))
        .map((c) => this.ruledOut(c))
        .find(Boolean);
      return { out: true, text: sample ? sample.text : 'Ruled out.', values: [] };
    }
    const values = [...new Set(inAlive.flatMap((c) => c.rules.filter((r) => r.base === rule.id).map((r) => r.value)))];
    return { out: false, certain: inAlive.length === alive.length, count: inAlive.length, values };
  }

  /** How well would this build split the combinations that are still alive? */
  preview(units) {
    const groups = new Map();
    const alive = this.alive;
    for (const combo of alive) {
      const key = this.predict(combo, units).join('|');
      groups.set(key, (groups.get(key) || 0) + 1);
    }
    const sizes = [...groups.values()].sort((a, b) => b - a);
    return { groups: sizes.length, sizes, alive: alive.length };
  }

  /** Spend a trial. Returns the stored trial (results are shown after the animation). */
  runTrial(units) {
    if (this.status !== 'open' || this.trialsLeft <= 0) return null;
    const builds = units.map((u) => ({ id: u.id, name: u.name, int: u.int, pow: u.pow, ctl: u.ctl }));
    const raw = evaluate(this.secret, builds);
    const results = raw.map((u) => ({ ...u, key: readout(u, this.diff.obs), level: agitationLevel(u.peak) }));
    // robots comment on what they feel: decoys appear on harder difficulties
    const lines = [];
    const noise = this.diff.noise * (1 - 0.3 * this.mods.truth);
    builds.forEach((b, i) => {
      if (raw[i].peak < 0.3 || this.rng() > 0.75) return;
      const channel = this.rng() < 0.5 ? 'dialogue' : 'logs';
      const src = this.rng() < noise ? NOISE : this.secret;
      lines.push({ unit: b.name, channel, text: pick(src[channel], this.rng) });
    });
    const trial = { n: this.trials.length + 1, units: builds, results, lines };
    this.trials.push(trial);
    return trial;
  }

  /** ids = instance ids of the named rules (as many as are hidden). */
  accuse(ids) {
    if (this.status !== 'open') return null;
    const id = [...ids].sort().join('+');
    if (id === this.secret.id) {
      this.status = 'solved';
      return { correct: true };
    }
    const bases = ids.map((x) => x.split(':')[0]);
    const hits = this.secret.rules.filter((r) => bases.includes(r.base)).length;
    const exact = ids.filter((x) => this.secret.rules.some((r) => r.id === x)).length;
    this.wrong.push(id);
    this.lastFeedback = { hits, exact, of: this.secret.rules.length };
    if (this.attemptsLeft <= 0) this.status = 'failed';
    return { correct: false, hits, exact, of: this.secret.rules.length, failed: this.status === 'failed' };
  }

  result() {
    const solved = this.status === 'solved';
    const bonus = solved ? this.trialsLeft * TRIAL_BONUS : 0;
    const penalty = solved ? this.wrong.length * this.wrongPenalty : 0;
    const base = solved ? Math.max(100, BASE_SCORE + bonus - penalty) : 0;
    const diffMult = DIFF_MULT[this.diff.id];
    const streakMult = solved ? streakMultiplier(this.streak) : 1;
    const final = Math.floor(base * diffMult * streakMult);
    return { solved, bonus, penalty, base, diffMult, streakMult, final, used: this.trials.length };
  }
}
