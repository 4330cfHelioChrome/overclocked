// Permanent upgrades bought in the shop with credits (earned after every match).
import { CONFIG } from './config.js';

export const UPGRADES = [
  { id: 'trials', name: 'EXTRA TEST SLOT', desc: '+1 test shift per case', max: 3, costs: [100, 250, 500] },
  { id: 'preview', name: 'LAB COMPUTER', desc: 'Build preview shows more about how a test splits the theories', max: 3, costs: [120, 300, 600] },
  { id: 'interrogate', name: 'ROBOT PSYCHOLOGY', desc: 'Robot statements are 30% less likely to be decoys', max: 3, costs: [80, 200, 400] },
  { id: 'lenient', name: 'SECOND OPINION', desc: 'A wrong accusation costs 80 less score', max: 3, costs: [100, 250, 500] },
];

/** Turns purchased levels into the numbers a match actually uses. */
export function modsFromProfile(profile = {}) {
  const lv = (id) => profile.upgrades?.[id] || 0;
  return {
    pool: lv('pool'),
    scans: lv('scans'),
    hintMul: 1 + 0.25 * lv('hints'),
    ocDanger: CONFIG.overclock.danger - 0.1 * lv('cooling'),
    rebelKeep: CONFIG.rebelKeep + 0.1 * lv('salvage'),
  };
}

export const streakMultiplier = (streak) => 1 + CONFIG.streak.perWin * Math.min(streak, CONFIG.streak.cap);
