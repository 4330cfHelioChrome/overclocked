import { h } from '../util/dom.js';
import { loadAchievements, loadRecords, resetDailyAndAchievements, resetProfile, resetRecords } from '../storage.js';
import { ACHIEVEMENTS } from '../game/achievements.js';
import { sfx } from '../audio.js';

export function showRecords(root) {
  const overlay = h('div', { class: 'overlay' });

  function render() {
    const rec = loadRecords();
    const rows = rec.history.length
      ? rec.history.map((e) =>
          h(
            'tr',
            {},
            h('td', {}, new Date(e.date).toLocaleDateString()),
            h('td', {}, e.difficulty.toUpperCase()),
            h('td', { class: 'num' }, e.final),
            h('td', { class: e.survived ? 'ok' : 'bad' }, e.survived ? 'SURVIVED' : 'REBELLION'),
            h('td', {}, e.solved ? 'SOLVED' : '-'),
          ),
        )
      : [h('tr', {}, h('td', { colspan: 5, class: 'dim' }, 'No matches played yet.'))];

    const have = loadAchievements();
    overlay.replaceChildren(
      h(
        'div',
        { class: 'panel modal' },
        h('h2', {}, '> RECORDS'),
        h(
          'div',
          { class: 'stats-grid' },
          h('div', {}, h('span', { class: 'dim' }, 'BEST SCORE'), h('strong', {}, rec.best)),
          h('div', {}, h('span', { class: 'dim' }, 'MATCHES'), h('strong', {}, rec.played)),
          h('div', {}, h('span', { class: 'dim' }, 'SURVIVED'), h('strong', {}, rec.survived)),
          h('div', {}, h('span', { class: 'dim' }, 'RULES SOLVED'), h('strong', {}, rec.solved)),
        ),
        h(
          'table',
          {},
          h('thead', {}, h('tr', {}, ...['DATE', 'MODE', 'SCORE', 'RESULT', 'RULE'].map((t) => h('th', {}, t)))),
          h('tbody', {}, rows),
        ),
        h('h3', {}, '> ACHIEVEMENTS'),
        h(
          'ul',
          { class: 'ach-list' },
          ...ACHIEVEMENTS.map((a) =>
            h('li', { class: have[a.id] ? 'ok' : 'dim' }, h('strong', {}, have[a.id] ? '[x]' : '[ ]'), h('strong', {}, a.name), h('span', { class: 'ach-desc' }, a.desc)),
          ),
        ),
        h(
          'div',
          { class: 'btn-row' },
          h(
            'button',
            {
              class: 'btn small',
              onclick: (e) => {
                const btn = e.currentTarget;
                if (btn.dataset.armed) {
                  resetRecords();
                  resetProfile();
                  resetDailyAndAchievements();
                  render();
                } else {
                  btn.dataset.armed = '1';
                  btn.textContent = 'CLICK AGAIN: ERASE RECORDS, STREAK, UPGRADES';
                }
              },
            },
            'RESET ALL',
          ),
          h(
            'button',
            {
              class: 'btn primary',
              onclick: () => {
                sfx.click();
                overlay.remove();
              },
            },
            'CLOSE',
          ),
        ),
      ),
    );
  }

  render();
  root.append(overlay);
}
