// Final screen: reveals the hidden rule, tallies the score, pays credits, updates the streak.
import { CONFIG } from '../game/config.js';
import { h } from '../util/dom.js';
import { Match } from '../game/match.js';
import { awardAchievements, loadProfile, loadRecords, recordMatchOutcome, saveResult } from '../storage.js';
import { ACHIEVEMENTS } from '../game/achievements.js';
import { showAchievements } from './toast.js';
import { sfx } from '../audio.js';

export function mountResult(root, app) {
  const m = app.match;
  const res = m.result();
  const { isBest } = saveResult({
    difficulty: m.diff.id,
    final: res.final,
    survived: res.survived,
    solved: res.solved,
    rule: m.rule.id,
  });
  const { profile, earned } = recordMatchOutcome({ final: res.final, survived: res.survived });
  showAchievements(
    root,
    awardAchievements(
      { mode: 'arcade', solved: res.solved, survived: res.survived, used: 0, wrong: 0, diff: m.diff.id, streak: profile.streak, daily: false, dailyStreak: 0, totalSolved: loadRecords().solved, final: res.final },
      ACHIEVEMENTS,
    ),
  );
  (res.survived ? sfx.win : sfx.lose)();

  const row = (label, value, cls = '') =>
    h('tr', {}, h('td', {}, label), h('td', { class: `num ${cls}` }, value));

  const suspectName = m.candidates.find((r) => r.id === m.suspect)?.name;
  const verdict = !m.suspect
    ? 'You named no suspect.'
    : res.solved
      ? `Correct! You deduced ${suspectName}.`
      : `You suspected ${suspectName}. Wrong.`;

  const nextTip = !res.survived
    ? 'Next time: watch the stress bars and COOL a unit when it turns CRITICAL. Scan builds before committing.'
    : !res.solved
      ? 'Safe, but you missed the deduction bonus. Compare calm vs agitated builds and use the notebook.'
      : 'Perfect read. Try a harder difficulty or OVERCLOCK more for a bigger score.';

  const finalCell = h('td', { class: 'num total' }, '0');
  // count the final score up for a bit of drama
  const t0 = performance.now();
  (function tick(now) {
    const k = Math.min(1, (now - t0) / 900);
    finalCell.textContent = Math.round(res.final * (1 - (1 - k) ** 3));
    if (k < 1) requestAnimationFrame(tick);
  })(t0);

  const streakLine = res.survived
    ? `STREAK ${profile.streak}: next match x${(1 + CONFIG.streak.perWin * Math.min(profile.streak, CONFIG.streak.cap)).toFixed(1)}`
    : m.streak > 0
      ? `STREAK LOST (was ${m.streak})`
      : 'Survive to start a streak.';

  root.append(
    h('h1', { class: `verdict ${res.survived ? 'ok' : 'bad'}` }, res.survived ? 'LAB SECURED' : 'REBELLION'),
    h(
      'section',
      { class: 'panel' },
      h('h3', {}, '> THE HIDDEN RULE WAS'),
      h('h2', { class: 'reveal' }, m.rule.name),
      h('p', {}, m.rule.brief),
      h('p', { class: res.solved ? 'ok' : 'dim' }, verdict),
      h('p', { class: 'warn' }, nextTip),
    ),
    h(
      'section',
      { class: 'panel' },
      h('h3', {}, '> SCORE'),
      h(
        'table',
        { class: 'score' },
        h(
          'tbody',
          {},
          row('Resources banked', res.banked),
          res.survived
            ? row(`Survival bonus (+${CONFIG.survivalBonus * 100}%)`, `+${res.survival}`, 'ok')
            : row(`Rebellion penalty (-${Math.round((1 - m.mods.rebelKeep) * 100)}%)`, `-${res.penalty}`, 'bad'),
          row(
            `Deduction bonus (+${CONFIG.deductionBonus * 100}%)`,
            res.solved ? `+${res.deduction}` : '+0',
            res.solved ? 'ok' : 'dim',
          ),
          res.survived
            ? row(`Streak bonus (x${res.streakMult.toFixed(1)})`, `+${res.streakBonus}`, res.streakBonus ? 'ok' : 'dim')
            : null,
          h('tr', {}, h('td', {}, 'FINAL SCORE'), finalCell),
        ),
      ),
      isBest && res.final > 0 ? h('p', { class: 'ok blink' }, '** NEW PERSONAL BEST **') : null,
      h('p', { class: res.survived ? 'ok' : 'warn' }, streakLine),
      h('p', { class: 'dim' }, `Credits earned: +${earned}  (total ${profile.credits})`),
    ),
    h(
      'div',
      { class: 'btn-row' },
      h(
        'button',
        {
          class: 'btn primary',
          onclick: () => {
            sfx.start();
            app.match = new Match(app.diffId, { profile: loadProfile(), forceEvent: app.forceEvent });
            app.go('design');
          },
        },
        '> PLAY AGAIN',
      ),
      h('button', { class: 'btn', onclick: () => app.go('shop') }, 'UPGRADE SHOP'),
      h('button', { class: 'btn', onclick: () => app.go('title') }, 'TITLE'),
    ),
  );
}
