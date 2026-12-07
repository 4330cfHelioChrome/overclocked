// Settings overlay: language and sound. Opened from the title screen.
import { h } from '../util/dom.js';
import { LANGS, getLang, setLang } from '../i18n.js';
import { isMuted, setMuted, sfx } from '../audio.js';

export function showSettings(root, app) {
  const overlay = h('div', { class: 'overlay' });

  function render() {
    overlay.replaceChildren(
      h(
        'div',
        { class: 'panel modal' },
        h('h2', {}, '> SETTINGS'),
        h('div', { class: 'label' }, 'LANGUAGE'),
        h(
          'div',
          { class: 'btn-row' },
          ...LANGS.map((l) =>
            h(
              'button',
              {
                class: `btn${getLang() === l.id ? ' primary' : ''}`,
                onclick: async () => {
                  if (getLang() === l.id) return;
                  await setLang(l.id);
                  sfx.click();
                  // rebuild the title screen in the new language, then reopen this window
                  app.go('title');
                  showSettings(root, app);
                },
              },
              l.label,
            ),
          ),
        ),
        h('div', { class: 'label' }, 'SOUND'),
        h(
          'div',
          { class: 'btn-row' },
          h(
            'button',
            {
              class: 'btn',
              onclick: () => {
                setMuted(!isMuted());
                sfx.click();
                render();
              },
            },
            isMuted() ? 'SOUND: OFF' : 'SOUND: ON',
          ),
        ),
        h(
          'div',
          { class: 'btn-row' },
          h('button', { class: 'btn primary', onclick: () => overlay.remove() }, 'CLOSE'),
        ),
      ),
    );
  }

  render();
  root.append(overlay);
}
