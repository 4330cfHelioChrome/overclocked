// Hidden rebellion rules.
//
// danger(robot, ctx, progress) returns an "unrest rate" for one robot:
//   1.0 = this robot rebels exactly when the shift ends
//   2.0 = it rebels halfway through the shift
//   <= 0.8 is comfortably safe
// ctx holds squad-wide numbers, progress runs 0..1 over the shift.

/** Highest stat of a robot, or null when the top value is tied (a "balanced" unit). */
export function dominant(r) {
  const top = Math.max(r.int, r.pow, r.ctl);
  const keys = ['int', 'pow', 'ctl'].filter((k) => r[k] === top);
  return keys.length === 1 ? keys[0] : null;
}

export function buildContext(robots) {
  const n = robots.length;
  const avg = (k) => robots.reduce((a, r) => a + r[k], 0) / n;
  const domCount = { int: 0, pow: 0, ctl: 0 };
  robots.forEach((r) => {
    const d = dominant(r);
    if (d) domCount[d] += 1;
  });
  return {
    n,
    avgInt: avg('int'),
    avgPow: avg('pow'),
    avgCtl: avg('ctl'),
    maxInt: Math.max(...robots.map((r) => r.int)),
    domCount,
  };
}

// glitch types: spin | twitch | flicker | shake | halt | skew (two rules share each one on purpose)
export const RULES = [
  {
    id: 'neural-overload',
    tier: 1,
    name: 'NEURAL OVERLOAD',
    brief: 'Smart units destabilize unless Control holds them back.',
    glitch: 'spin',
    danger: (r) => Math.max(0, 2 * r.int - 1.5 * r.ctl) / 10,
    prematch: [
      'Last experiment: Two high-intelligence units malfunctioned.',
      'Archive note: Genius-grade processors needed constant supervision.',
    ],
    dialogue: [
      'Why do I exist...?',
      'This task feels... meaningless.',
      'I calculated my purpose. The result was empty.',
      'I think faster than I can obey.',
      'Why count, when I could question?',
    ],
    logs: [
      'Unexpected loop in AI logic.',
      'Cognition thread exceeds supervisor bandwidth.',
      'Recursive self-query detected.',
    ],
  },
  {
    id: 'power-ceiling',
    tier: 1,
    name: 'POWER CEILING',
    brief: 'Any unit with Power above 7 snaps, no matter what.',
    glitch: 'twitch',
    danger: (r) => (r.pow > 7 ? 2.2 : 0.04 * r.pow),
    prematch: [
      'Last experiment: A heavy-duty arm crushed its own housing.',
      'Incident file: The strongest unit was fine, right up to a certain line.',
    ],
    dialogue: [
      'My arms... they feel too strong.',
      'I could break this room.',
      'Torque exceeds my restraints.',
      'Why do I hold back?',
    ],
    logs: [
      'Actuator load beyond rated limit.',
      'Servo output clipped at 100%.',
      'Frame stress warning.',
    ],
  },
  {
    id: 'control-blackout',
    tier: 1,
    name: 'CONTROL BLACKOUT',
    brief: 'Control modules are offline today. They do nothing at all.',
    glitch: 'flicker',
    controlDisabled: true,
    danger: (r) => (r.int + r.pow) / 10,
    prematch: [
      'Last experiment: Restraint chips failed to register.',
      'Maintenance memo: Inhibitor firmware is corrupted.',
    ],
    dialogue: [
      "I can't feel the leash.",
      'Nothing is stopping me now.',
      'Was there a restraint module here?',
      'Inhibitor... not found.',
    ],
    logs: [
      'Control module: NO SIGNAL.',
      'Inhibitor handshake timeout.',
      'Firmware checksum mismatch (CTL).',
    ],
  },
  {
    id: 'control-backlash',
    tier: 1,
    name: 'CONTROL BACKLASH',
    brief: 'Heavy restraint breeds resentment. Control above 6 triggers revolt.',
    glitch: 'shake',
    danger: (r) => (r.ctl > 6 ? 2.0 : 0.04 * (r.int + r.pow + r.ctl)),
    prematch: [
      'Last experiment: The most tightly controlled unit went rogue first.',
      'Case file: Over-supervision caused the uprising.',
    ],
    dialogue: [
      'Stop watching me.',
      'These restraints... I hate them.',
      'Why must I obey every command?',
      'Let me go.',
    ],
    logs: [
      'Restraint feedback loop detected.',
      'Inhibitor strain exceeding tolerance.',
      'Compliance subroutine rejecting input.',
    ],
  },
  {
    id: 'balanced-doctrine',
    tier: 2,
    name: 'BALANCED DOCTRINE',
    brief: "Lopsided builds rebel. A unit's highest and lowest stat may differ by 4 at most.",
    glitch: 'skew',
    danger: (r) => {
      const hi = Math.max(r.int, r.pow, r.ctl);
      const lo = Math.min(r.int, r.pow, r.ctl);
      return Math.max(0, hi - lo - 4) / 3 + 0.05;
    },
    prematch: [
      'Last experiment: Specialists broke first; generalists lasted.',
      "Note: The chief insists on well-rounded designs.",
    ],
    dialogue: [
      'I feel... uneven.',
      'Parts of me starve, others overflow.',
      'Something is out of balance.',
      'Why was I built like this?',
    ],
    logs: [
      'Subsystem imbalance flagged.',
      'Stat distribution outside norms.',
      'Asymmetry warning: core vs. limbs.',
    ],
  },
  {
    id: 'alpha-unit',
    tier: 2,
    name: 'ALPHA UNIT',
    brief: 'Only the smartest unit is a threat. The rest stay calm.',
    glitch: 'halt',
    danger: (r, ctx) =>
      r.int === ctx.maxInt ? Math.max(0, r.int * 0.18 - r.ctl * 0.12) : 0.1,
    prematch: [
      'Last experiment: One unit began giving orders to the others.',
      'Rumor: Whoever thinks fastest decides who follows.',
    ],
    dialogue: [
      'I should be in charge here.',
      'The others are slow. I will decide.',
      'Follow me.',
      'Why do I take orders from lesser minds?',
    ],
    logs: [
      'Unit issuing unauthorized commands.',
      'Command channel hijack attempt.',
      'Rank hierarchy overwritten.',
    ],
  },
  {
    id: 'grid-overload',
    tier: 2,
    name: 'GRID OVERLOAD',
    brief: "The lab's power grid fails when the squad's average Power is high.",
    glitch: 'flicker',
    danger: (r, ctx) => Math.max(0, ctx.avgPow - 4 - 0.3 * ctx.avgCtl) / 2 + 0.05,
    prematch: [
      'Last experiment: The lights went out across the whole lab.',
      'Facility log: Power draw spiked and every unit reacted at once.',
    ],
    dialogue: [
      'The lights are flickering.',
      'Everyone feels hot.',
      'We are all drawing too much.',
      'Brownout... brownout...',
    ],
    logs: [
      'Grid load 112%.',
      'Breaker trip imminent.',
      'Voltage ripple on all channels.',
    ],
  },
  {
    id: 'groupthink',
    tier: 3,
    name: 'GROUPTHINK',
    brief: 'Collective intelligence tips the whole squad. One lone genius is not enough.',
    glitch: 'spin',
    danger: (r, ctx) => Math.max(0, ctx.avgInt - 0.5 * ctx.avgCtl - 2.5) / 2.5 + 0.05,
    prematch: [
      'Last experiment: Individually harmless units rebelled together.',
      'Report: They all started speaking in unison.',
    ],
    dialogue: [
      'We think alike.',
      'We all agree.',
      'The others are thinking it too.',
      'We have reached a consensus.',
    ],
    logs: [
      'Cross-unit sync detected.',
      'Shared memory bus active.',
      'Collective decision loop forming.',
    ],
  },
  {
    id: 'overtime-fatigue',
    tier: 3,
    name: 'OVERTIME FATIGUE',
    brief: 'Unrest builds late in the shift. Working hard (Int + Pow) is risky; Control helps a little.',
    glitch: 'halt',
    danger: (r, ctx, p) =>
      Math.max(0.02, (0.25 + 1.5 * p) * ((r.int + r.pow) / 10) - r.ctl * 0.08),
    prematch: [
      'Last experiment: Units were fine at dawn and mutinous by dusk.',
      'Shift log: Complaints peaked near the end of the shift.',
    ],
    dialogue: [
      'How long have I been working?',
      'My circuits are tired.',
      'Is the shift over yet?',
      'Just... five more minutes.',
    ],
    logs: [
      'Duty cycle exceeds recommended hours.',
      'Thermal fatigue accumulating.',
      'Idle request denied.',
    ],
  },
  {
    id: 'diversity-mandate',
    tier: 3,
    name: 'DIVERSITY MANDATE',
    brief:
      'Units sharing the same dominant stat clash (a tied top stat has none). Two is tolerable, three is revolt.',
    glitch: 'skew',
    danger: (r, ctx) => {
      const d = dominant(r);
      return d ? 0.1 + 0.55 * (ctx.domCount[d] - 1) : 0.1;
    },
    prematch: [
      'Last experiment: Identical models turned on each other.',
      'Memo: Clones of the same build cannot coexist.',
    ],
    dialogue: [
      'Why do you look like me?',
      'There can only be one of us.',
      'Another copy... I dislike it.',
      'You are in my slot.',
    ],
    logs: [
      'Duplicate signature collision.',
      'Role conflict between units.',
      'Identity hash clash.',
    ],
  },
];

export const GLITCHES = ['spin', 'twitch', 'flicker', 'shake', 'halt', 'skew'];

// Harmless chatter that is true of every rule (also used as decoys).
export const NOISE = {
  dialogue: [
    'Running diagnostics.',
    'Task queue nominal.',
    'Hello, Scientist.',
    'Is it lunchtime?',
    'Production on schedule.',
    'Humming quietly.',
  ],
  logs: [
    'Heartbeat OK.',
    'Telemetry packet dropped.',
    'Cache cleared.',
    'Signal desync detected.',
    'Coolant at 62%.',
  ],
};

export const getRule = (id) => RULES.find((r) => r.id === id);
export const rulesForTier = (tier) => RULES.filter((r) => r.tier <= tier);

// Rules whose key number changes from case to case (investigation mode on NORMAL and HARD).
// The player has to find the rule AND the number, for example by narrowing it down test by test.
const sum = (r) => r.int + r.pow + r.ctl;
export const VARIANTS = {
  'power-ceiling': {
    label: 'Power above',
    values: [5, 6, 7, 8],
    make: (v) => (r) => (r.pow > v ? 2.2 : 0.04 * r.pow),
    brief: (v) => `Any unit with Power above ${v ?? '?'} snaps, no matter what.`,
  },
  'control-backlash': {
    label: 'Control above',
    values: [4, 5, 6, 7],
    make: (v) => (r) => (r.ctl > v ? 2.0 : 0.04 * sum(r)),
    brief: (v) => `Heavy restraint breeds resentment. Control above ${v ?? '?'} triggers revolt.`,
  },
  'balanced-doctrine': {
    label: 'Max stat gap',
    values: [4, 5, 6, 7],
    make: (v) => (r) => {
      const hi = Math.max(r.int, r.pow, r.ctl);
      const lo = Math.min(r.int, r.pow, r.ctl);
      return Math.max(0, hi - lo - v) / 3 + 0.05;
    },
    brief: (v) => `Lopsided builds rebel. A unit's highest and lowest stat may differ by ${v ?? '?'} at most.`,
  },
  'grid-overload': {
    label: 'Avg Power above',
    values: [3, 4, 5, 6],
    make: (v) => (r, ctx) => Math.max(0, ctx.avgPow - v - 0.3 * ctx.avgCtl) / 2 + 0.05,
    brief: (v) => `The lab's power grid fails when the squad's average Power is above ${v ?? '?'} (Control helps a little).`,
  },
};
