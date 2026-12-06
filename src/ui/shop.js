// Upgrade shop: spend credits (earned after every match) on permanent upgrades.
import { h } from '../util/dom.js';
import { UPGRADES } from '../game/upgrades.js';
import { buyUpgrade, loadProfile } from '../storage.js';
import { sfx } from '../audio.js';

export function mountShop(root, app) {
  const list = h('div', { class: 'shop-list' });
  const credits = h('strong', {});
  const msg = h('p', { class: 'warn' });

  function render() {
    const profile = loadProfile();
    credits.textContent = profile.credits;
    list.replaceChildren(
      ...UPGRADES.map((u) => {
        const level = profile.upgrades[u.id] || 0;
        const maxed = level >= u.max;
        const cost = u.costs[level];
        const pips = '[' + '#'.repeat(level) + '.'.repeat(u.max - level) + ']';
        return h(
          'div',
          { class: 'shop-item' },
          h('div', {}, h('b', {}, u.name), h('div', { class: 'dim' }, u.desc)),
          h('span', { class: 'pips' }, pips),
          h(
            'button',
            {
              class: 'btn small',
              disabled: maxed,
              onclick: () => {
                const res = buyUpgrade(u.id);
                msg.textContent = res.ok ? '' : res.reason;
                (res.ok ? sfx.buy : sfx.deny)();
                render();
              },
            },
            maxed ? 'MAX' : `BUY ${cost}`,
          ),
        );
      }),
    );
  }

  root.append(
    h('header', { class: 'topbar' }, h('span', {}, '> UPGRADE SHOP'), h('span', {}, 'CREDITS ', credits)),
    h('p', { class: 'dim' }, 'Credits come from finished matches. Upgrades are permanent and apply to your next match.'),
    list,
    msg,
    h('div', { class: 'btn-row' }, h('button', { class: 'btn primary', onclick: () => app.go('title') }, '< BACK')),
  );
  render();
}
