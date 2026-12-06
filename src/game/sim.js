// Production-phase simulation. No DOM in here, so it can run in the browser and in Node tests.
import { CONFIG } from './config.js';
import { GLITCHES, NOISE, RULES, buildContext } from './rules.js';

const pick = (arr, rng) => arr[Math.floor(rng() * arr.length)];

export const DEFAULT_MODS = { hintMul: 1, ocDanger: CONFIG.overclock.danger };

// One random event per shift. tone only picks the banner colour.
export const EVENTS = [
  { id: 'surge', title: 'POWER SURGE', tone: 'mixed', dur: 10, outMul: 1.5, dangerAdd: 0.35, text: 'Output x1.5, but every unit gets restless.' },
  { id: 'coolant', title: 'COOLANT FLUSH', tone: 'good', dur: 10, dangerMul: 0.4, text: 'Every unit calms down for a while.' },
  { id: 'supply', title: 'SUPPLY DROP', tone: 'good', dur: 3, bonus: 60, text: 'Bonus resources delivered.' },
  { id: 'storm', title: 'GLITCH STORM', tone: 'bad', dur: 10, storm: true, text: 'Interference scrambles every display. Do not trust the glitches.' },
  { id: 'inspector', title: 'INSPECTOR ARRIVING', tone: 'warn', warn: 4, dur: 3, text: 'Turn OVERCLOCK off before the inspection!' },
];

/** Intelligence = speed, Power = amount per cycle, Control = efficiency penalty. */
export function robotOutput(r, controlDisabled = false) {
  const ctl = controlDisabled ? 0 : r.ctl;
  const cycle = Math.max(1.2, 6 - 0.45 * r.int); // seconds per work cycle
  const amount = 2 + 1.5 * r.pow;
  const eff = 1 - 0.04 * ctl;
  return { cycle, amount, eff, rate: (amount * eff) / cycle };
}

export function agitationLevel(peak) {
  if (peak < 0.3) return 'CALM';
  if (peak < 0.6) return 'UNEASY';
  if (peak < 0.9) return 'AGITATED';
  return 'CRITICAL';
}

export function createShift(robots, rule, diff, mods = DEFAULT_MODS, rng = Math.random) {
  const squad = robots.map((r) => ({
    id: r.id,
    name: r.name,
    int: r.int,
    pow: r.pow,
    ctl: r.ctl,
    out: robotOutput(r, rule.controlDisabled),
    cycleProg: 0,
    produced: 0,
    unrest: 0,
    peak: 0,
    danger: 0,
    oc: false, // overclock switch
    ocTime: 0,
    coolT: 0, // seconds of cooling left (unit is not working)
    cools: 0, // how often this unit was cooled this shift
    streak: 0, // seconds of unbroken overclock (drives the combo)
    tantrum: null, // { t, need, hits } while the unit is lashing out
    soothes: 0,
    rebelled: false, // test shifts only
    extra: 0, // unrest added by combo risk and tantrums (evidence check needs it)
    fx: null,
    decoyFx: null,
    decoyT: 0,
    hintSeen: [false, false, false],
  }));
  const def = EVENTS.find((e) => e.id === mods.forceEvent) || pick(EVENTS, rng); // forceEvent: for testing
  return {
    rule,
    diff,
    mods: { ...DEFAULT_MODS, ...mods },
    robots: squad,
    ctx: buildContext(squad),
    event: { ...def, state: 'wait', at: CONFIG.shiftSeconds * (0.3 + 0.35 * rng()), start: 0 },
    live: { outMul: 1, dangerAdd: 0, dangerMul: 1, storm: false }, // modifiers from the active event
    cools: CONFIG.cool.charges, // cool-down charges left this shift
    wave: { on: !mods.noWaves, n: 0, next: CONFIG.wave.first, cleared: 0, failed: 0 },
    t: 0,
    T: CONFIG.shiftSeconds,
    score: 0,
    over: false,
    rebelled: false,
    rebelId: null,
  };
}

export function comboMul(r) {
  return 1 + Math.min(CONFIG.combo.maxMul - 1, (r.streak / CONFIG.combo.ramp) * (CONFIG.combo.maxMul - 1));
}

/** Mash a tantrum unit to calm it. Returns 'hit', 'clear' or false. */
export function soothe(s, id) {
  const r = s.robots[id];
  if (!r || s.over || !r.tantrum) return false;
  r.tantrum.hits += 1;
  if (r.tantrum.hits < r.tantrum.need) return 'hit';
  r.tantrum = null;
  r.soothes += 1;
  r.unrest = Math.max(0, r.unrest - CONFIG.wave.soothe);
  s.score += CONFIG.wave.bonus;
  s.wave.cleared += 1;
  return 'clear';
}

export function toggleOverclock(s, id) {
  const r = s.robots[id];
  if (!r || s.over || r.tantrum) return false;
  r.oc = !r.oc;
  return r.oc;
}

/** COOL a unit: it stops working for a few seconds and its unrest drops. Limited charges per shift. */
export function coolDown(s, id) {
  const r = s.robots[id];
  if (!r || s.over || s.cools <= 0 || r.coolT > 0 || r.tantrum) return false;
  s.cools -= 1;
  r.cools += 1;
  r.coolT = CONFIG.cool.seconds;
  r.oc = false;
  r.unrest = Math.max(0, r.unrest - CONFIG.cool.relief);
  // hints at levels the unit dropped below can fire again when it climbs back
  r.hintSeen = r.hintSeen.map((seen, i) => seen && r.unrest >= CONFIG.agitation[i]);
  return true;
}

const logLine = (s, text) => ({ kind: 'hint', robot: null, name: 'LAB', t: s.t, channel: 'logs', text });

function activateEvent(s, e, events) {
  e.state = 'active';
  e.start = s.t;
  if (e.bonus) {
    s.score += e.bonus;
    events.push(logLine(s, `Supply drop delivered +${e.bonus} resources.`));
    events.push({ kind: 'event', phase: 'drop', bonus: e.bonus });
  }
  if (e.id === 'inspector') {
    const flagged = s.robots.filter((r) => r.oc);
    events.push({ kind: 'event', phase: 'inspect', flagged: flagged.map((r) => r.id), passed: flagged.length === 0 });
    if (flagged.length === 0) {
      s.score += 40;
      events.push(logLine(s, 'Inspection passed. Compliance bonus +40.'));
    }
    for (const r of flagged) {
      r.unrest += 0.2;
      r.peak = Math.max(r.peak, r.unrest);
      events.push(logLine(s, `Inspector flagged ${r.name} for overclocking.`));
    }
  }
}

function updateEvent(s, events) {
  const e = s.event;
  s.live = { outMul: 1, dangerAdd: 0, dangerMul: 1, storm: false };
  if (e.state === 'wait' && s.t >= e.at) {
    e.start = s.t;
    events.push({ kind: 'event', phase: 'start', title: e.title, text: e.text, tone: e.tone });
    if (e.warn) e.state = 'warn';
    else activateEvent(s, e, events);
  } else if (e.state === 'warn' && s.t >= e.start + e.warn) {
    activateEvent(s, e, events);
  }
  if (e.state === 'active') {
    if (s.t >= e.start + e.dur) {
      e.state = 'done';
      events.push({ kind: 'event', phase: 'end' });
    } else {
      s.live.outMul = e.outMul || 1;
      s.live.dangerAdd = e.dangerAdd || 0;
      s.live.dangerMul = e.dangerMul || 1;
      s.live.storm = !!e.storm;
    }
  }
}

function lineFor(s, rng, allowNoise) {
  const channel = rng() < 0.5 ? 'dialogue' : 'logs';
  let source = s.rule;
  if (allowNoise && rng() < s.diff.noise) {
    if (s.diff.tier >= 3 && rng() < 0.5) {
      const others = RULES.filter((r) => r.id !== s.rule.id);
      source = pick(others, rng); // decoy: a real hint that belongs to another rule
    } else {
      source = NOISE;
    }
  }
  return { channel, text: pick(source[channel], rng) };
}

/** Advance the shift by dt seconds. Returns events for the UI (pulse / hint / event / rebellion / complete). */
export function stepShift(s, dt, rng = Math.random) {
  const events = [];
  if (s.over) return events;
  s.t += dt;
  const progress = Math.min(1, s.t / s.T);
  updateEvent(s, events);
  const hintRate = s.diff.hintRate * s.mods.hintMul;

  // tantrum waves: the units the hidden rule hates most lash out and must be soothed
  const w = s.wave;
  if (w.on && s.t >= w.next && s.t < s.T - CONFIG.wave.window) {
    const count = Math.min(s.robots.length, 1 + Math.floor(w.n / 2));
    const targets = s.robots
      .filter((r) => !r.tantrum)
      .sort((a, b) => b.danger + b.unrest - (a.danger + a.unrest))
      .slice(0, count);
    for (const r of targets) {
      r.tantrum = { t: CONFIG.wave.window, need: CONFIG.wave.needBase + w.n, hits: 0 };
      r.oc = false;
    }
    events.push({ kind: 'wave', phase: 'start', robots: targets.map((r) => r.id), n: w.n + 1 });
    events.push(logLine(s, `REBELLION WAVE ${w.n + 1}: ${targets.map((r) => r.name).join(', ')} lashing out! Soothe them!`));
    w.n += 1;
    w.next = s.t + Math.max(CONFIG.wave.minGap, CONFIG.wave.gap - w.n * 0.4);
  }

  for (const r of s.robots) {
    // production (overclock and events speed up the work cycle)
    const cooling = r.coolT > 0;
    const tantrum = r.tantrum;
    if (cooling) r.coolT = Math.max(0, r.coolT - dt);
    const speed = (r.oc ? CONFIG.overclock.speed : 1) * s.live.outMul;
    if (r.oc) r.ocTime += dt;
    r.streak = r.oc && !cooling && !tantrum ? r.streak + dt : 0;
    if (!cooling && !tantrum && !r.rebelled) r.cycleProg += (dt / r.out.cycle) * speed;
    while (r.cycleProg >= 1) {
      r.cycleProg -= 1;
      const gain = r.out.amount * r.out.eff * comboMul(r);
      r.produced += gain;
      s.score += gain;
      events.push({ kind: 'pulse', robot: r.id, gain });
    }

    // unrest
    let d = s.rule.danger(r, s.ctx, progress);
    d *= (r.oc ? s.mods.ocDanger : 1) * s.live.dangerMul * (cooling ? CONFIG.cool.dangerMul : 1);
    const base = d;
    d *= 1 + CONFIG.combo.risk * r.streak; // the longer the overclock, the faster unrest grows
    if (tantrum) d += CONFIG.wave.danger;
    r.danger = d + s.live.dangerAdd;
    const add = (r.danger * dt) / s.T;
    r.extra += add - ((base + s.live.dangerAdd) * dt) / s.T;
    r.unrest += add;
    if (tantrum) {
      tantrum.t -= dt;
      if (tantrum.t <= 0) {
        r.tantrum = null;
        r.unrest += CONFIG.wave.failUnrest;
        r.extra += CONFIG.wave.failUnrest;
        s.wave.failed += 1;
        events.push({ kind: 'wave', phase: 'fail', robot: r.id });
        events.push(logLine(s, `${r.name} ran wild! Unrest +${Math.round(CONFIG.wave.failUnrest * 100)}%.`));
      }
    }
    r.peak = Math.max(r.peak, r.unrest);

    // visual glitch (real one above glitchAt, short decoys below it)
    r.fx = r.unrest >= CONFIG.glitchAt ? s.rule.glitch : null;
    if (!r.fx) {
      r.decoyT -= dt;
      if (r.decoyT > 0) r.fx = r.decoyFx;
      else if (rng() < dt * s.diff.noise * 0.06) {
        r.decoyFx = pick(GLITCHES.filter((g) => g !== s.rule.glitch), rng);
        r.decoyT = 1.2;
      }
    }
    if (s.live.storm) {
      r.decoyT -= dt;
      if (r.decoyT <= 0) {
        r.decoyFx = pick(GLITCHES, rng);
        r.decoyT = 0.8;
      }
      r.fx = r.decoyFx;
    }

    // hints: guaranteed at fixed unrest levels, plus random chatter
    CONFIG.agitation.forEach((level, i) => {
      if (!r.hintSeen[i] && r.unrest >= level) {
        r.hintSeen[i] = true;
        events.push({ kind: 'hint', robot: r.id, name: r.name, t: s.t, ...lineFor(s, rng, false) });
      }
    });
    if (rng() < dt * hintRate * 0.12 * (0.15 + r.unrest * 2)) {
      events.push({ kind: 'hint', robot: r.id, name: r.name, t: s.t, ...lineFor(s, rng, true) });
    }
    if (rng() < dt * 0.03) {
      const channel = rng() < 0.5 ? 'dialogue' : 'logs';
      events.push({ kind: 'hint', robot: r.id, name: r.name, t: s.t, channel, text: pick(NOISE[channel], rng) });
    }

    if (r.unrest >= 1 && s.mods.trial) {
      // test shift: the unit revolts on its own, the test goes on
      r.unrest = 1;
      if (!r.rebelled) {
        r.rebelled = true;
        events.push({ kind: 'unitRebel', robot: r.id, t: s.t });
      }
    } else if (r.unrest >= 1) {
      s.over = true;
      s.rebelled = true;
      s.rebelId = r.id;
      events.push({ kind: 'rebellion', robot: r.id });
      return events;
    }
  }

  if (s.t >= s.T) {
    s.over = true;
    events.push({ kind: 'complete' });
  }
  return events;
}
