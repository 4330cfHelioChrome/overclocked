// One match = several shifts against one secret rule.
import { CONFIG, DIFFICULTIES } from './config.js';
import { buildContext, rulesForTier } from './rules.js';
import { agitationLevel, createShift } from './sim.js';
import { ruledOutBy } from './evidence.js';
import { modsFromProfile, streakMultiplier } from './upgrades.js';

const pick = (arr, rng) => arr[Math.floor(rng() * arr.length)];
const STAT_KEYS = ['int', 'pow', 'ctl'];
const SCAN_SAMPLES = [0.1, 0.3, 0.5, 0.7, 0.9]; // progress points averaged by the scanner

function newRobot(i) {
  const s = CONFIG.defaultStat;
  return { id: i, name: `UNIT-${String(i + 1).padStart(2, '0')}`, int: s, pow: s, ctl: s };
}

export class Match {
  /** profile = saved upgrades and streak; rng can be replaced for tests. */
  constructor(diffId, { profile = {}, rng = Math.random, forceEvent = null } = {}) {
    this.rng = rng;
    this.forceEvent = forceEvent; // testing only: ?event=surge in the page address
    this.mods = modsFromProfile(profile);
    this.streak = profile.streak || 0;
    this.diff = DIFFICULTIES[diffId];
    this.candidates = rulesForTier(this.diff.tier); // rules the player may suspect
    this.rule = pick(this.candidates, rng); // the secret one
    this.memo = pick(this.rule.prematch, rng);
    this.robots = [0, 1, 2].map(newRobot);
    this.shiftsDone = 0;
    this.banked = 0;
    this.history = [];
    this.suspect = null; // rule id the player currently suspects
    this.scansLeft = CONFIG.scanBase + this.mods.scans;
    this.scans = new Map(); // robot index -> latest scan result
    this.status = 'design'; // design | report | over
    this.rebelled = false;
  }

  get totalShifts() {
    return this.diff.shifts;
  }
  get pointsPerRobot() {
    return CONFIG.pointsPerRobot + this.mods.pool;
  }
  get poolPoints() {
    return this.robots.length * this.pointsPerRobot;
  }
  get spent() {
    return this.robots.reduce((a, r) => a + r.int + r.pow + r.ctl, 0);
  }
  get remaining() {
    return this.poolPoints - this.spent;
  }
  get canResize() {
    return this.shiftsDone === 0;
  }
  get par() {
    return this.robots.length * CONFIG.parPerRobot;
  }
  get theoriesLeft() {
    return this.candidates.filter((c) => !this.ruledOut(c)).length;
  }
  get streakMult() {
    return streakMultiplier(this.streak);
  }

  addRobot() {
    if (!this.canResize || this.robots.length >= CONFIG.maxRobots) return false;
    this.robots.push(newRobot(this.robots.length));
    this.scans.clear();
    return true;
  }

  removeRobot() {
    if (!this.canResize || this.robots.length <= CONFIG.minRobots) return false;
    this.robots.pop();
    this.scans.clear();
    // The pool shrank; take points back from the highest stats until it fits again.
    while (this.remaining < 0) {
      let best = null;
      for (const r of this.robots) for (const k of STAT_KEYS) if (!best || r[k] > best.r[best.k]) best = { r, k };
      best.r[best.k] -= 1;
    }
    return true;
  }

  /** Set one stat, clamped to 0..statMax and to the points still available. */
  setStat(index, key, value) {
    const r = this.robots[index];
    const before = r[key];
    const target = Math.max(0, Math.min(CONFIG.statMax, Math.round(value)));
    r[key] = Math.min(target, before + this.remaining);
    if (r[key] !== before) this.scans.clear(); // old scans no longer describe this squad
    return r[key];
  }

  /**
   * Scanner: spends a charge and measures one unit's unrest rate (averaged over the shift),
   * with some random error on higher difficulties. Overclock is not included.
   */
  scan(index) {
    if (this.scansLeft <= 0) return null;
    const ctx = buildContext(this.robots);
    const r = this.robots[index];
    let d = SCAN_SAMPLES.reduce((a, p) => a + this.rule.danger(r, ctx, p), 0) / SCAN_SAMPLES.length;
    d = Math.max(0, d + (this.rng() - 0.5) * 2 * this.diff.scanNoise);
    this.scansLeft -= 1;
    const result = {
      threat: Math.min(100, Math.round(d * 50)), // 50% = rebels exactly at the end of a shift
      label: d < 0.6 ? 'LOW' : d < 0.9 ? 'MEDIUM' : 'HIGH',
      eta: d >= 1 ? Math.round(CONFIG.shiftSeconds / d) : null, // seconds until revolt
    };
    this.scans.set(index, result);
    return result;
  }

  /** Why a theory contradicts the evidence so far (or null if it still fits). */
  ruledOut(rule) {
    return ruledOutBy(rule, this.history, this.mods.ocDanger);
  }

  startShift() {
    return createShift(this.robots, this.rule, this.diff, { ...this.mods, forceEvent: this.forceEvent }, this.rng);
  }

  endShift(shift) {
    const entry = {
      shift: this.shiftsDone + 1,
      rebelled: shift.rebelled,
      produced: Math.floor(shift.score),
      units: shift.robots.map((r) => ({
        name: r.name,
        int: r.int,
        pow: r.pow,
        ctl: r.ctl,
        produced: Math.floor(r.produced),
        peak: r.peak,
        level: agitationLevel(r.peak),
        oc: Math.round(r.ocTime),
        ocTime: r.ocTime,
        cools: r.cools,
        soothes: r.soothes,
        extra: r.extra,
        rebel: r.id === shift.rebelId,
      })),
    };
    this.history.push(entry);
    if (shift.rebelled) {
      this.rebelled = true;
      this.status = 'over';
      return;
    }
    this.banked += entry.produced;
    this.shiftsDone += 1;
    this.status = this.shiftsDone >= this.totalShifts ? 'over' : 'report';
  }

  result() {
    const base = this.rebelled ? Math.floor(this.banked * this.mods.rebelKeep) : this.banked;
    const survival = this.rebelled ? 0 : Math.floor(this.banked * CONFIG.survivalBonus);
    const solved = this.suspect === this.rule.id;
    const deduction = solved ? Math.floor(this.banked * CONFIG.deductionBonus) : 0;
    const subtotal = base + survival + deduction;
    const final = this.rebelled ? subtotal : Math.floor(subtotal * this.streakMult);
    return {
      survived: !this.rebelled,
      banked: this.banked,
      penalty: this.banked - base,
      survival,
      deduction,
      solved,
      streakBonus: final - subtotal,
      streakMult: this.rebelled ? 1 : this.streakMult,
      final,
    };
  }
}
