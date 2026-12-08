// Case closed: reveals the hidden rule(s), tallies the score, pays credits, updates the streak.
import { CONFIG } from '../game/config.js';
import { h } from '../util/dom.js';
import { Case } from '../game/case.js';
import { awardAchievements, finishDaily, loadDaily, loadProfile, loadRecords, recordMatchOutcome, saveResult } from '../storage.js';
import { ACHIEVEMENTS } from '../game/achievements.js';
import { DAILY_CREDITS, shareText, yesterdayId } from '../game/daily.js';
import { store } from '../util/safeStorage.js';
import { showAchievements } from './toast.js';
import { sfx } from '../audio.js';

export function mountCaseResult(root, app) {
  const c = app.case;
  const res = c.result();
  const daily = !!c.daily;
  let isBest = false;
  let profile = loadProfile();
  let earned = 0;
  let dailyState = null;
  if (daily) {
    // the daily case has no upgrades and does not touch the normal win streak
    dailyState = finishDaily(c.daily, yesterdayId(), { solved: res.solved, used: res.used, final: res.final });
    earned = res.solved ? DAILY_CREDITS : 0;
    if (earned) {
      profile.credits += earned;
      store.set('overclocked.profile.v1', JSON.stringify(profile));
    }
  } else {
    isBest = saveResult({ difficulty: c.diff.id, final: res.final, survived: res.solved, solved: res.solved, rule: c.secret.rules[0].base }).isBest;
    ({ profile, earned } = recordMatchOutcome({ final: res.final, survived: res.solved }));
  }
  const fresh = awardAchievements(
    {
      mode: 'case',
      solved: res.solved,
      used: res.used,
      wrong: c.wrong.length,
      diff: c.diff.id,
      streak: daily ? 0 : profile.streak,
      daily,
      dailyStreak: dailyState ? dailyState.streak : 0,
      totalSolved: loadRecords().solved,
      final: res.final,
    },
    ACHIEVEMENTS,
  );
  showAchievements(root, fresh);
  (res.solved ? sfx.win : sfx.lose)();

  const row = (label, value, cls = '') => h('tr', {}, h('td', {}, label), h('td', { class: `num ${cls}` }, value));
  const finalCell = h('td', { class: 'num total' }, '0');
  const t0 = performance.now();
  (function tick(now) {
    const k = Math.min(1, (now - t0) / 900);
    finalCell.textContent = Math.round(res.final * (1 - (1 - k) ** 3));
    if (k < 1) requestAnimationFrame(tick);
  })(t0);

  const streakLine = res.solved
    ? `STREAK ${profile.streak}: next case x${(1 + CONFIG.streak.perWin * Math.min(profile.streak, CONFIG.streak.cap)).toFixed(1)}`
    : c.streak > 0
      ? `STREAK LOST (was ${c.streak})`
      : 'Solve a case to start a streak.';
  const streakText = daily ? null : streakLine;

  const advice = res.solved
    ? res.used >= c.trialsMax
      ? 'Solved, but you used every test. Try builds that make units react DIFFERENTLY next time.'
      : 'Clean deduction. Try a harder difficulty.'
    : 'Tip: after each test, ask "which theory predicts exactly this?" Use different builds on each unit so one test rules out several theories.';

  function shareButton() {
    const b = h('button', { class: 'btn primary' }, 'COPY RESULT');
    b.onclick = async () => {
      sfx.click();
      const text = shareText(c.daily, { solved: res.solved, used: res.used, final: res.final }, dailyState.streak);
      try {
        await navigator.clipboard.writeText(text);
        b.textContent = 'COPIED!';
      } catch {
        b.textContent = text.split('\n')[0];
      }
    };
    return b;
  }

  root.append(
    h('h1', { class: `verdict ${res.solved ? 'ok' : 'bad'}` }, res.solved ? 'CASE SOLVED' : 'CASE FAILED'),
    h(
      'section',
      { class: 'panel' },
      h('h3', {}, c.secret.rules.length > 1 ? '> THE HIDDEN RULES WERE' : '> THE HIDDEN RULE WAS'),
      ...c.secret.rules.flatMap((r) => [h('h2', { class: 'reveal' }, r.name), h('p', {}, r.brief)]),
      h('p', { class: 'warn' }, advice),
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
          row('Case solved', res.solved ? `+${res.base - res.bonus + res.penalty}` : '+0', res.solved ? 'ok' : 'dim'),
          row(`Speed bonus (${c.trialsLeft} tests unused)`, `+${res.bonus}`, res.bonus ? 'ok' : 'dim'),
          row(`Wrong accusations (${c.wrong.length})`, `-${res.penalty}`, res.penalty ? 'bad' : 'dim'),
          row(`Difficulty (x${res.diffMult})`, res.solved ? `${Math.floor(res.base * res.diffMult)}` : '0'),
          row(`Streak (x${res.streakMult.toFixed(1)})`, res.solved ? `x${res.streakMult.toFixed(1)}` : '-', res.streakMult > 1 ? 'ok' : 'dim'),
          h('tr', {}, h('td', {}, 'FINAL SCORE'), finalCell),
        ),
      ),
      isBest && res.final > 0 ? h('p', { class: 'ok blink' }, '** NEW PERSONAL BEST **') : null,
      daily
        ? h('p', { class: `statline ${res.solved ? 'ok' : 'warn'}` }, h('span', {}, 'DAILY STREAK'), `${dailyState.streak}`)
        : h('p', { class: res.solved ? 'ok' : 'warn' }, streakText),
      h('p', { class: 'dim' }, `Credits earned: +${earned}  (total ${profile.credits})`),
    ),
    h(
      'div',
      { class: 'btn-row' },
      daily ? shareButton() : null,
      daily
        ? null
        : h(
            'button',
            {
              class: 'btn primary',
              onclick: () => {
                sfx.start();
                app.case = new Case(app.diffId, { profile: loadProfile() });
                app.go('case');
              },
            },
            '> NEXT CASE',
          ),
      h('button', { class: 'btn', onclick: () => app.go('shop') }, 'UPGRADE SHOP'),
      h('button', { class: 'btn', onclick: () => app.go('title') }, 'TITLE'),
    ),
  );
}
