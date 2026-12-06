// Design phase: spend the shared stat pool on 3-5 robots, scan builds, pick a suspect.
import { h } from '../util/dom.js';
import { CONFIG } from '../game/config.js';
import { robotOutput } from '../game/sim.js';
import { robotArt } from './robotView.js';
import { createNotebook } from './notebook.js';
import { sfx } from '../audio.js';
import { helpButton, showTips } from './coach.js';

const STATS = [
  { key: 'int', label: 'INT', note: 'faster work cycles' },
  { key: 'pow', label: 'PWR', note: 'more output per cycle' },
  { key: 'ctl', label: 'CTL', note: 'safer, but slower' },
];

export function mountDesign(root, app) {
  const m = app.match;
  const topInfo = h('span', { class: 'dim' });
  const poolBar = h('div', { class: 'pool' });
  const cards = h('div', { class: 'cards' });
  const countRow = h('div', { class: 'btn-row' });
  const warn = h('p', { class: 'warn' });
  const startBtn = h(
    'button',
    {
      class: 'btn primary',
      onclick: () => {
        sfx.start();
        app.go('production');
      },
    },
    '> START PRODUCTION',
  );

  const objective = h(
    'section',
    { class: 'panel objective' },
    h('h3', {}, '> OBJECTIVE'),
    h(
      'p',
      {},
      `Produce as much as possible over ${m.totalShifts} shifts (par ${m.par} per shift). Do not let any unit rebel. Optional: find the hidden rule for a bonus.`,
    ),
  );
  const steps = h('ol', { class: 'steps' });
  const legend = h(
    'p',
    { class: 'dim legend' },
    'INT = faster cycles   PWR = more per cycle   CTL = safer but slower   Tip: give units DIFFERENT builds to compare them.',
  );

  function renderSteps() {
    const spentAll = m.remaining === 0;
    const scanned = m.scans.size > 0;
    const named = !!m.suspect;
    const items = [
      { done: spentAll, text: `Spend all stat points (${m.remaining} left)`, req: true },
      { done: scanned, text: 'Scan a unit to check its threat (optional)' },
      { done: named, text: 'Pick a suspect rule in the notebook (optional)' },
      { done: false, text: 'Press START PRODUCTION' },
    ];
    const next = items.findIndex((it) => !it.done);
    steps.replaceChildren(
      ...items.map((it, i) =>
        h('li', { class: `${it.done ? 'done' : ''}${i === next ? ' next' : ''}` }, h('span', { class: 'chk' }, it.done ? '[x]' : i === next ? '[>]' : '[ ]'), ` ${it.text}`),
      ),
    );
    startBtn.classList.toggle('pulse-btn', spentAll);
  }

  function memoPanel() {
    if (m.shiftsDone === 0) {
      return h('section', { class: 'panel memo' }, h('h3', {}, '> LAB MEMO'), h('p', {}, `"${m.memo}"`));
    }
    const last = m.history[m.history.length - 1];
    return h(
      'section',
      { class: 'panel memo' },
      h('h3', {}, `> LAST SHIFT: ${last.produced} produced, no rebellion`),
      h('p', { class: 'dim' }, 'Check the agitation column in the shift report, scan new builds, then adjust.'),
    );
  }

  function buildCards() {
    cards.replaceChildren();
    m.robots.forEach((r, index) => {
      const art = h('pre', { class: 'robot-art' });
      const out = h('div', { class: 'out dim' });
      const scanBox = h('div', { class: 'scan' });
      const rows = STATS.map((s) => {
        const value = h('span', { class: 'val' });
        const slider = h('input', {
          type: 'range',
          min: 0,
          max: CONFIG.statMax,
          step: 1,
          value: r[s.key],
          'aria-label': `${r.name} ${s.label}`,
          oninput: () => {
            m.setStat(index, s.key, Number(slider.value));
            sfx.step();
            refresh();
          },
        });
        const nudge = (d) => () => {
          m.setStat(index, s.key, r[s.key] + d);
          sfx.step();
          refresh();
        };
        const row = h(
          'div',
          { class: 'stat-row', title: s.note },
          h('span', { class: 'slabel' }, s.label),
          h('button', { class: 'nudge', onclick: nudge(-1) }, '-'),
          slider,
          h('button', { class: 'nudge', onclick: nudge(1) }, '+'),
          value,
        );
        row.sync = () => {
          slider.value = r[s.key];
          value.textContent = r[s.key];
        };
        return row;
      });
      const card = h('div', { class: 'card' }, h('div', { class: 'card-title' }, r.name), art, ...rows, out, scanBox);
      card.sync = () => {
        art.textContent = robotArt(r);
        rows.forEach((row) => row.sync());
        const o = robotOutput(r); // nominal output; the real rule may change it
        out.textContent = `nominal output ~${o.rate.toFixed(1)}/s`;
        const res = m.scans.get(index);
        scanBox.replaceChildren(
          h(
            'button',
            {
              class: 'btn small',
              disabled: m.scansLeft <= 0,
              onclick: () => {
                if (m.scan(index)) sfx.scan();
                else sfx.deny();
                refresh();
              },
            },
            `SCAN (${m.scansLeft} left)`,
          ),
          res
            ? h(
                'span',
                { class: `scan-result ${res.label.toLowerCase()}` },
                `THREAT ${res.threat}% ${res.label}`,
                res.eta ? ` / revolt ~${res.eta}s` : '',
              )
            : h('span', { class: 'dim' }, 'unscanned'),
        );
      };
      cards.append(card);
    });
  }

  function refresh() {
    const left = m.remaining;
    topInfo.textContent = `SCANS ${m.scansLeft}   STREAK ${m.streak} (x${m.streakMult.toFixed(1)})`;
    poolBar.replaceChildren(
      h('span', {}, 'STAT POOL'),
      h('div', { class: 'bar' }, h('div', { class: 'fill', style: `width:${(m.spent / m.poolPoints) * 100}%` })),
      h('strong', { class: left === 0 ? 'ok' : '' }, `${left} / ${m.poolPoints} left`),
    );
    warn.textContent = left > 0 ? `${left} point${left === 1 ? '' : 's'} unspent - unused points are wasted.` : '';
    cards.childNodes.forEach((c) => c.sync());
    renderSteps();
    countRow.replaceChildren(
      ...(m.canResize
        ? [
            h(
              'button',
              {
                class: 'btn small',
                disabled: m.robots.length >= CONFIG.maxRobots,
                onclick: () => {
                  if (m.addRobot()) {
                    sfx.click();
                    buildCards();
                    refresh();
                  }
                },
              },
              '+ ADD UNIT',
            ),
            h(
              'button',
              {
                class: 'btn small',
                disabled: m.robots.length <= CONFIG.minRobots,
                onclick: () => {
                  if (m.removeRobot()) {
                    sfx.click();
                    buildCards();
                    refresh();
                  }
                },
              },
              '- REMOVE UNIT',
            ),
            h('span', { class: 'dim' }, `${m.robots.length} units (${CONFIG.minRobots}-${CONFIG.maxRobots}). Squad size is locked after shift 1.`),
          ]
        : [h('span', { class: 'dim' }, `${m.robots.length} units (squad size is locked)`)]),
    );
  }

  root.append(
    h(
      'header',
      { class: 'topbar' },
      h('span', {}, `SHIFT ${m.shiftsDone + 1}/${m.totalShifts}`),
      h('span', { class: 'dim' }, `DESIGN PHASE / ${m.diff.label}`),
      topInfo,
      helpButton('design'),
    ),
    objective,
    memoPanel(),
    steps,
    legend,
    poolBar,
    countRow,
    cards,
    warn,
    h('div', { class: 'btn-row' }, startBtn),
    h('p', { class: 'dim' }, 'During production: OVERCLOCK a unit (keys 1-5) for more output but more unrest, COOL a unit (Q W E R T) in an emergency.'),
    createNotebook(m, renderSteps),
  );
  buildCards();
  refresh();
  if (m.shiftsDone === 0) showTips('design');
}
