// Balance sanity check: `npm run check`
// Runs a few typical builds against every hidden rule and prints who survives.
// Fails (exit 1) if a rule is impossible to survive or impossible to trigger.
import { CONFIG, DIFFICULTIES } from '../src/game/config.js';
import { RULES } from '../src/game/rules.js';
import { agitationLevel, coolDown, createShift, soothe, stepShift, toggleOverclock } from '../src/game/sim.js';
import { ruledOutBy } from '../src/game/evidence.js';

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const BUILDS = {
  'calm 4/4/4': [4, 4, 4],
  'all control 0/0/10': [0, 0, 10],
  'brute 2/10/0': [2, 10, 0],
  'genius 10/2/0': [10, 2, 0],
  'worker 6/6/0': [6, 6, 0],
  'safe-ish 3/5/4': [3, 5, 4],
};

function runBuild(rule, [int, pow, ctl], n = 4) {
  const robots = Array.from({ length: n }, (_, i) => ({ id: i, name: `U${i}`, int, pow, ctl }));
  const rng = seeded(7);
  const shift = createShift(robots, rule, DIFFICULTIES.normal, { noWaves: true }, rng);
  shift.event.state = 'done'; // random events off: this check is about the rules only
  while (!shift.over) stepShift(shift, CONFIG.tick, rng);
  return { rebelled: shift.rebelled, t: shift.t, score: Math.floor(shift.score) };
}

let failed = false;
const names = Object.keys(BUILDS);
console.log(`${'rule'.padEnd(20)} ${names.map((n) => n.padEnd(22)).join('')}`);

for (const rule of RULES) {
  const cells = [];
  let survivors = 0;
  let rebels = 0;
  for (const name of names) {
    const r = runBuild(rule, BUILDS[name]);
    if (r.rebelled) rebels += 1;
    else if (r.score > 0) survivors += 1;
    cells.push((r.rebelled ? `REBEL @${r.t.toFixed(0)}s` : `ok ${r.score}`).padEnd(22));
  }
  console.log(`${rule.id.padEnd(20)} ${cells.join('')}`);
  if (survivors === 0) {
    failed = true;
    console.error(`  !! ${rule.id}: no tested build survives`);
  }
  if (rebels === 0) {
    failed = true;
    console.error(`  !! ${rule.id}: no tested build triggers a rebellion`);
  }
}

// Evidence check: the TRUE rule must never be ruled out by a real shift (random builds, overclock, cooling, events).
{
  const rng = seeded(99);
  let shifts = 0;
  let falsePos = 0;
  let wrongRuledOut = 0;
  let wrongTotal = 0;
  for (const rule of RULES) {
    for (let k = 0; k < 40; k += 1) {
      const n = 3 + Math.floor(rng() * 3);
      const robots = Array.from({ length: n }, (_, i) => {
        let left = 12;
        const pick = () => {
          const v = Math.min(left, Math.floor(rng() * 11));
          left -= v;
          return v;
        };
        return { id: i, name: `U${i}`, int: pick(), pow: pick(), ctl: pick() };
      });
      const shift = createShift(robots, rule, DIFFICULTIES.normal, undefined, rng);
      let ocAt = null;
      while (!shift.over) {
        if (rng() < 0.01) toggleOverclock(shift, Math.floor(rng() * n));
        if (rng() < 0.005) coolDown(shift, Math.floor(rng() * n));
        for (let q = 0; q < n; q += 1) if (rng() < 0.12) soothe(shift, q); // sloppy player: mashes now and then
        stepShift(shift, CONFIG.tick, rng);
      }
      if (shift.rebelled) continue;
      shifts += 1;
      const entry = {
        shift: 1,
        rebelled: false,
        units: shift.robots.map((r) => ({
          name: r.name, int: r.int, pow: r.pow, ctl: r.ctl, peak: r.peak,
          level: agitationLevel(r.peak), ocTime: r.ocTime, cools: r.cools, soothes: r.soothes, extra: r.extra,
        })),
      };
      if (ruledOutBy(rule, [entry])) {
        falsePos += 1;
        if (falsePos <= 3) console.error('  false elimination:', rule.id, ruledOutBy(rule, [entry]).text);
      }
      for (const other of RULES) {
        if (other.id === rule.id) continue;
        wrongTotal += 1;
        if (ruledOutBy(other, [entry])) wrongRuledOut += 1;
      }
    }
  }
  const rate = ((wrongRuledOut / wrongTotal) * 100).toFixed(0);
  console.log(`\nEvidence: ${shifts} survived shifts, true rule wrongly ruled out ${falsePos}x, wrong rules ruled out ${rate}%`);
  if (falsePos > 0) failed = true;
}

// Investigation puzzle: every possible answer must be tellable apart from every other one,
// and the true answer must never be ruled out by its own tests.
{
  const { Case, evaluate, readout } = await import('../src/game/case.js');
  const rng = seeded(5);
  const rndBuild = (n) =>
    Array.from({ length: n }, (_, i) => {
      let left = CONFIG.pointsPerRobot;
      const v = () => {
        const x = Math.min(left, Math.floor(rng() * 11));
        left -= x;
        return x;
      };
      return { id: i, name: `U${i}`, int: v(), pow: v(), ctl: v() };
    });
  const builds = Array.from({ length: 150 }, () => rndBuild(4));
  // sweeps: units with 0..10 of one stat, so key numbers (thresholds) can always be told apart
  for (const key of ['int', 'pow', 'ctl']) {
    for (let base = 0; base <= 7; base += 1) {
      builds.push(Array.from({ length: 4 }, (_, i) => ({ id: i, name: `S${i}`, int: 2, pow: 2, ctl: 2, [key]: Math.min(10, base + i) })));
    }
  }
  for (let gap = 0; gap <= 6; gap += 1) {
    builds.push(Array.from({ length: 4 }, (_, i) => ({ id: i, name: `G${i}`, int: 4 + (i % 2) * gap, pow: 4, ctl: Math.max(0, 4 - (i >> 1) * gap) })));
  }
  for (const avg of [3, 4, 5, 6, 7]) {
    builds.push(Array.from({ length: 4 }, (_, i) => ({ id: i, name: `A${i}`, int: 2, pow: avg + (i % 2 ? 1 : -1), ctl: 2 })));
  }
  for (const id of ['easy', 'normal', 'hard']) {
    const c = new Case(id, { rng });
    const sigs = new Map();
    for (const combo of c.combos) {
      const sig = builds.map((b) => evaluate(combo, b).map((u) => readout(u, c.diff.obs)).join(',')).join('|');
      sigs.set(sig, [...(sigs.get(sig) || []), combo.id]);
    }
    const dup = [...sigs.values()].filter((v) => v.length > 1);
    console.log(`Puzzle ${id}: ${c.combos.length} answers, ${dup.length} indistinguishable groups`);
    if (dup.length) {
      failed = true;
      console.error('  !! cannot tell apart:', dup[0].join(' / '));
    }
    for (let k = 0; k < 3; k += 1) c.runTrial(builds[k]);
    if (c.ruledOut(c.secret)) {
      failed = true;
      console.error('  !! the true answer was ruled out');
    }
  }
}

console.log(failed ? '\nFAILED' : '\nOK');
process.exit(failed ? 1 : 0);
