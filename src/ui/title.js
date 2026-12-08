import { h } from '../util/dom.js';
import { DIFFICULTIES } from '../game/config.js';
import { Match } from '../game/match.js';
import { Case } from '../game/case.js';
import { sfx } from '../audio.js';
import { showSettings } from './settings.js';
import { showRecords } from './records.js';
import { loadProfile, loadDaily } from '../storage.js';
import { dailyDone, showDailyDone, startDailyCase } from './daily.js';
import { streakMultiplier } from '../game/upgrades.js';
import { resetTips } from './coach.js';

const BOOT = [
  '> BOOT SEQUENCE ........ OK',
  '> ROBOTICS DIVISION TERMINAL v1.0',
  '> AUTH: SCIENTIST ...... GRANTED',
  '> WARNING: UNITS MAY BECOME SELF-AWARE',
];

export function mountTitle(root, app) {
  const boot = h('pre', { class: 'boot' });
  const menu = h('div', { class: 'menu hidden' });
  const title = h('h1', { class: 'logo glitch', 'data-text': 'Ovərcl0cked' }, 'Ovərcl0cked');

  const diffRow = h('div', { class: 'diff-row' });
  function renderDiff() {
    diffRow.replaceChildren(
      ...Object.values(DIFFICULTIES).map((d) =>
        h(
          'button',
          {
            class: `diff${app.diffId === d.id ? ' active' : ''}`,
            onclick: () => {
              app.diffId = d.id;
              sfx.click();
              renderDiff();
            },
          },
          h('strong', {}, d.label),
          h('span', { class: 'dim' }, d.blurb),
        ),
      ),
    );
  }
  renderDiff();

  const howTo = h(
    'section',
    { class: 'panel hidden' },
    h('h3', {}, '> HOW TO PLAY'),
    h(
      'ol',
      { class: 'howto' },
      h('li', {}, 'TEST: give 4 robots different builds (INT / PWR / CTL) and run a short test shift. A hidden rule makes some builds rebel.'),
      h('li', {}, 'READ: the log shows how each unit reacted. Compare builds: who stayed calm, who rebelled?'),
      h('li', {}, 'NARROW: theories that contradict your tests get crossed out on the Theory Board.'),
      h('li', {}, 'ACCUSE: name the hidden rule(s). Fewer tests used = higher score. A wrong accusation costs score and attempts.'),
      h('li', {}, 'ARCADE MODE is the older real-time version: produce resources, overclock, soothe waves.'),
    ),
  );
  const profile = loadProfile();
  menu.append(
    h(
      'p',
      { class: 'pitch' },
      'A robot squad rebelled and nobody knows why. Test different builds, watch who revolts, and deduce the hidden rule(s) behind the rebellion. ',
      'Fewer tests = higher score.',
    ),
    h(
      'p',
      { class: 'profile' },
      `STREAK ${profile.streak} (x${streakMultiplier(profile.streak).toFixed(1)})  /  BEST STREAK ${profile.bestStreak}  /  CREDITS ${profile.credits}`,
    ),
    h('p', { class: 'profile statline' }, h('span', {}, 'DAILY STREAK'), `${loadDaily().streak}`, h('span', {}, '/'), h('span', {}, 'BEST'), `${loadDaily().best}`),
    howTo,
    h('div', { class: 'label' }, 'SELECT DIFFICULTY'),
    diffRow,
    h(
      'div',
      { class: 'btn-row' },
      h(
        'button',
        {
          class: 'btn primary',
          onclick: () => {
            sfx.start();
            app.case = new Case(app.diffId, { profile: loadProfile() });
            app.go('case');
          },
        },
        '> START INVESTIGATION',
      ),
      h(
        'button',
        {
          class: 'btn daily',
          onclick: () => {
            if (dailyDone()) {
              sfx.click();
              showDailyDone(root);
            } else {
              sfx.start();
              startDailyCase(app);
            }
          },
        },
        dailyDone() ? 'DAILY CASE: DONE' : '* DAILY CASE',
      ),
      h(
        'button',
        {
          class: 'btn',
          onclick: () => {
            sfx.start();
            app.match = new Match(app.diffId, { profile: loadProfile(), forceEvent: app.forceEvent });
            app.go('design');
          },
        },
        'ARCADE MODE',
      ),
      h('button', { class: 'btn', onclick: () => app.go('shop') }, 'UPGRADE SHOP'),
      h('button', { class: 'btn', onclick: () => showRecords(root) }, 'RECORDS'),
      h(
        'button',
        {
          class: 'btn',
          onclick: () => {
            resetTips();
            sfx.click();
            howTo.classList.toggle('hidden');
          },
        },
        'HOW TO PLAY',
      ),
      h('button', { class: 'btn', onclick: () => showSettings(root, app) }, 'SETTINGS'),
    ),
  );

  root.append(title, boot, menu);

  let i = 0;
  let timer = null;
  function reveal() {
    clearInterval(timer);
    boot.textContent = BOOT.join('\n');
    menu.classList.remove('hidden');
  }
  timer = setInterval(() => {
    boot.textContent = BOOT.slice(0, ++i).join('\n');
    if (i >= BOOT.length) reveal();
  }, 220);
  root.addEventListener('click', reveal, { once: true });
}
