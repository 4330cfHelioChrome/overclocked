// Achievements: checked after every finished case / arcade match. Names and texts are English keys for i18n.
export const ACHIEVEMENTS = [
  { id: 'first', name: 'FIRST CASE', desc: 'Solve your first case.', test: (s) => s.mode === 'case' && s.solved },
  { id: 'sharp', name: 'SHARP MIND', desc: 'Solve a case using 2 tests or fewer.', test: (s) => s.mode === 'case' && s.solved && s.used <= 2 },
  { id: 'clean', name: 'NO MISTAKES', desc: 'Solve a case without a wrong accusation.', test: (s) => s.mode === 'case' && s.solved && s.wrong === 0 },
  { id: 'hard', name: 'HARD BOILED', desc: 'Solve a HARD case.', test: (s) => s.mode === 'case' && s.solved && s.diff === 'hard' },
  { id: 'roll', name: 'ON A ROLL', desc: 'Reach a win streak of 3.', test: (s) => s.streak >= 3 },
  { id: 'unstop', name: 'UNSTOPPABLE', desc: 'Reach a win streak of 7.', test: (s) => s.streak >= 7 },
  { id: 'daily', name: 'DAILY HABIT', desc: 'Solve a daily case.', test: (s) => s.daily && s.solved },
  { id: 'week', name: 'THREE DAYS RUNNING', desc: 'Solve the daily case 3 days in a row.', test: (s) => s.dailyStreak >= 3 },
  { id: 'vet', name: 'VETERAN', desc: 'Solve 25 cases.', test: (s) => s.totalSolved >= 25 },
  { id: 'surv', name: 'SURVIVOR', desc: 'Survive an ARCADE match.', test: (s) => s.mode === 'arcade' && s.survived },
  { id: 'perfect', name: 'PERFECT READ', desc: 'Name the hidden rule in ARCADE MODE and survive.', test: (s) => s.mode === 'arcade' && s.survived && s.solved },
  { id: 'big', name: 'HIGH SCORER', desc: 'Score 2500 or more in one match.', test: (s) => s.final >= 2500 },
];
