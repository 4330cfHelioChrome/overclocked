// All tunable numbers live here so balancing never means hunting through the code.
export const CONFIG = {
  minRobots: 3,
  maxRobots: 5,
  statMax: 10, // max value of a single stat on one robot
  pointsPerRobot: 12, // stat pool = pointsPerRobot * robot count
  defaultStat: 4, // every new robot starts at 4 / 4 / 4
  shiftSeconds: 30, // length of one production phase
  tick: 0.1, // simulation step in seconds
  agitation: [0.3, 0.6, 0.85], // unrest levels that always trigger a hint
  glitchAt: 0.45, // unrest level where visual glitches start
  rebelKeep: 0.5, // share of banked score kept after a rebellion
  survivalBonus: 0.2, // bonus share for surviving every shift
  deductionBonus: 0.3, // bonus share for naming the hidden rule
  overclock: { speed: 1.8, danger: 1.6 }, // OVERCLOCK: work 1.8x faster, 1.6x unrest
  scanBase: 3, // scanner charges per match (before upgrades)
  cool: { charges: 2, relief: 0.25, seconds: 3, dangerMul: 0.3 }, // COOL a unit: stops work, lowers unrest
  combo: { ramp: 8, maxMul: 3, risk: 0.06 }, // overclock streak: output grows to x3 over 8s, but unrest rate grows +6% per second
  wave: { first: 5, gap: 6.5, minGap: 4, window: 3, needBase: 3, danger: 1.5, failUnrest: 0.15, soothe: 0.08, bonus: 12 }, // tantrum waves
  parPerRobot: 48, // output of one default 4/4/4 unit per shift = the 'par' to beat
  streak: { perWin: 0.1, cap: 10 }, // each win in a row adds +10% score, up to 10 wins
  creditRate: 0.1, // credits earned = final score * creditRate + win/loss credits
  creditsWin: 20,
  creditsLoss: 5,
};

// tier = which hidden rules can appear (rule.tier <= difficulty.tier)
// noise = chance that a hint is a decoy; hintRate = how talkative the robots are
// scanNoise = random error of the scanner (in unrest-rate units)
export const DIFFICULTIES = {
  easy: {
    id: 'easy',
    label: 'EASY',
    tier: 1,
    noise: 0,
    hintRate: 1.6,
    scanNoise: 0,
    shifts: 3,
    trials: 5, // investigation mode: test shifts available
    rules: 1, // how many hidden rules are active at once
    attempts: 2, // accusations allowed
    units: 4,
    obs: 'band', // what a test shows: exact % / agitation band / rebel-or-stable
    preview: 1, // how much the build preview reveals (0-3)
    variants: false, // key numbers of rules change from case to case
    briefs: true, // rule descriptions visible on the theory board
    memos: 1, // case-file clues shown at the start
    blurb: '1 hidden rule of 4 / rule texts shown / 5 tests',
  },
  normal: {
    id: 'normal',
    label: 'NORMAL',
    tier: 2,
    noise: 0.15,
    hintRate: 1.0,
    scanNoise: 0.08,
    shifts: 3,
    trials: 6,
    rules: 2,
    attempts: 3,
    units: 4,
    obs: 'band',
    preview: 0,
    variants: true,
    briefs: false,
    memos: 1,
    blurb: '2 hidden rules + secret numbers / no rule texts / 6 tests',
  },
  hard: {
    id: 'hard',
    label: 'HARD',
    tier: 3,
    noise: 0.3,
    hintRate: 0.7,
    scanNoise: 0.15,
    shifts: 4,
    trials: 7,
    rules: 2,
    attempts: 3,
    units: 4,
    obs: 'band',
    preview: 0,
    variants: true,
    briefs: false,
    memos: 0,
    blurb: '2 of 10 rules + secret numbers / decoy statements / 7 tests',
  },
};
