// Evidence check: replays every finished shift under a candidate rule and compares the
// predicted agitation with what was really observed. A theory that is far off is "ruled out".
import { CONFIG } from './config.js';
import { buildContext } from './rules.js';
import { agitationLevel } from './sim.js';

const LEVELS = ['CALM', 'UNEASY', 'AGITATED', 'CRITICAL'];
const STEPS = 20;

/** Expected peak unrest of one unit under a rule (events and noise are ignored). */
export function predictPeak(rule, unit, ctx, ocFraction, ocDanger) {
  let unrest = 0;
  for (let k = 0; k < STEPS; k += 1) {
    const progress = (k + 0.5) / STEPS;
    unrest += (rule.danger(unit, ctx, progress) * (1 + (ocDanger - 1) * ocFraction)) / STEPS;
  }
  return unrest;
}

/**
 * Returns null while the rule fits the evidence, otherwise a short reason.
 * Only survived shifts count (a rebellion cuts a shift short and ends the match anyway).
 * The tolerance is wide on purpose: it must never rule out the TRUE rule.
 */
export function ruledOutBy(rule, history, ocDanger = CONFIG.overclock.danger) {
  for (const entry of history) {
    if (entry.rebelled) continue;
    const ctx = buildContext(entry.units);
    for (const unit of entry.units) {
      const frac = (unit.ocTime ?? unit.oc ?? 0) / CONFIG.shiftSeconds;
      const pred = predictPeak(rule, unit, ctx, frac, ocDanger);
      // cooling can only lower the peak by what it removed; it cannot raise it
      const predLow = Math.max(0, pred - CONFIG.cool.relief * (unit.cools || 0) - CONFIG.wave.soothe * (unit.soothes || 0));
      const predHigh = pred + Math.max(0, unit.extra || 0);
      const lo = LEVELS.indexOf(agitationLevel(predLow * 0.6 - 0.1));
      const hi = LEVELS.indexOf(agitationLevel(predHigh * 1.3 + 0.12));
      const seen = LEVELS.indexOf(unit.level);
      if (seen < lo || seen > hi) {
        return {
          shift: entry.shift,
          unit: unit.name,
          observed: unit.level,
          predicted: agitationLevel(pred),
          text: `Shift ${entry.shift}: ${unit.name} was ${unit.level}, this theory predicts ${agitationLevel(pred)}.`,
        };
      }
    }
  }
  return null;
}
