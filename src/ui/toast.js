import { h } from '../util/dom.js';
import { sfx } from '../audio.js';

/** Shows "ACHIEVEMENT UNLOCKED" popups one after another. */
export function showAchievements(root, list) {
  list.forEach((a, i) => {
    setTimeout(() => {
      const el = h('div', { class: 'toast', role: 'status' }, h('span', { class: 'dim' }, 'ACHIEVEMENT UNLOCKED'), h('strong', {}, a.name), h('span', {}, a.desc));
      root.append(el);
      sfx.win();
      setTimeout(() => el.remove(), 4200);
    }, 900 + i * 4400);
  });
}
