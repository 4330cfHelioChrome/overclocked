import { h } from '../util/dom.js';
import { Case } from '../game/case.js';
import { DAILY_DIFF, seededRng, shareText, todayId } from '../game/daily.js';
import { loadDaily, startDaily } from '../storage.js';
import { sfx } from '../audio.js';

export function dailyDone() {
  return !!loadDaily().days[todayId()];
}

export function startDailyCase(app) {
  const id = todayId();
  startDaily(id);
  const c = new Case(DAILY_DIFF, { profile: {}, rng: seededRng(`overclocked-${id}`) });
  c.daily = id;
  app.case = c;
  app.go('case');
}

/** Panel shown when today's case was already played. */
export function showDailyDone(root) {
  const id = todayId();
  const d = loadDaily();
  const e = d.days[id];
  const overlay = h('div', { class: 'overlay' });
  const copy = h('button', { class: 'btn' }, 'COPY RESULT');
  copy.onclick = async () => {
    sfx.click();
    const text = shareText(id, e, d.streak);
    try {
      await navigator.clipboard.writeText(text);
      copy.textContent = 'COPIED!';
    } catch {
      copy.textContent = text.split('\n')[0];
    }
  };
  overlay.append(
    h(
      'div',
      { class: 'panel modal' },
      h('h2', {}, '> DAILY CASE'),
      h('p', { class: e.solved ? 'ok' : 'bad' }, e.solved ? 'CASE SOLVED' : 'CASE FAILED'),
      h('p', { class: 'statline' }, h('span', { class: 'dim' }, 'DAILY STREAK'), `${d.streak}`, h('span', { class: 'dim' }, '/'), h('span', { class: 'dim' }, 'BEST'), `${d.best}`),
      h('p', { class: 'dim' }, 'Come back tomorrow for a new case.'),
      h('div', { class: 'btn-row' }, copy, h('button', { class: 'btn primary', onclick: () => overlay.remove() }, 'CLOSE')),
    ),
  );
  root.append(overlay);
}
