// Shift report: shows how each build performed and how agitated it got (your main clue).
import { h } from '../util/dom.js';
import { createNotebook } from './notebook.js';
import { sfx } from '../audio.js';
import { showTips } from './coach.js';

export function mountReport(root, app) {
  const m = app.match;
  const last = m.history[m.history.length - 1];

  const rows = last.units.map((u) =>
    h(
      'tr',
      {},
      h('td', {}, u.name),
      h('td', { class: 'num' }, `${u.int} / ${u.pow} / ${u.ctl}`),
      h('td', { class: 'num' }, u.produced),
      h('td', { class: 'num dim' }, u.oc ? `${u.oc}s` : '-'),
      h('td', {}, h('span', { class: `lvl ${u.level.toLowerCase()}` }, u.level)),
    ),
  );

  const ratio = last.produced / m.par;
  const stars = ratio >= 2 ? 3 : ratio >= 1.5 ? 2 : ratio >= 1 ? 1 : 0;
  const calmCount = last.units.filter((u) => u.level === 'CALM').length;
  const hot = last.units.filter((u) => u.level === 'CRITICAL' || u.level === 'AGITATED').length;
  const advice =
    hot === 0
      ? 'Nobody got stressed: you have room to push. Raise INT or PWR on a unit, or OVERCLOCK more.'
      : calmCount === 0
        ? 'Every unit got stressed. Change builds a lot, then compare what each unit does differently.'
        : 'Some units stayed calm and some did not: the difference between their stats is your main clue.';

  root.append(
    h(
      'header',
      { class: 'topbar' },
      h('span', {}, `SHIFT ${last.shift}/${m.totalShifts} COMPLETE`),
      h('span', { class: 'ok' }, 'NO REBELLION'),
      h('span', { class: 'dim' }, `BANKED ${m.banked}`),
    ),
    h(
      'section',
      { class: 'panel' },
      h('h3', {}, '> SHIFT REPORT'),
      h(
        'table',
        {},
        h('thead', {}, h('tr', {}, ...['UNIT', 'INT / PWR / CTL', 'OUTPUT', 'OC TIME', 'PEAK AGITATION'].map((t) => h('th', {}, t)))),
        h('tbody', {}, rows),
      ),
      h(
        'p',
        {},
        `Total produced: ${last.produced} / par ${m.par}  `,
        h('span', { class: stars ? 'ok' : 'dim' }, `${'*'.repeat(stars)}${'-'.repeat(3 - stars)}`),
        h('span', { class: 'dim' }, '  (par x1 / x1.5 / x2 = 1-3 stars)'),
      ),
      h('p', { class: 'ok' }, `${m.theoriesLeft} of ${m.candidates.length} theories still fit the evidence.`),
      h('p', { class: 'warn' }, `Advice: ${advice}`),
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
            app.go('design');
          },
        },
        '> NEXT SHIFT: ADJUST BUILDS',
      ),
    ),
    createNotebook(m),
  );
  if (m.shiftsDone === 1) showTips('report');
}
