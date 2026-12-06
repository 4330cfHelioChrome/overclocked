// Deduction notebook: the player picks which rule they think is active.
// Naming it correctly at the end of the match gives a score bonus.
import { h } from '../util/dom.js';
import { sfx } from '../audio.js';

export function createNotebook(match, onChange = () => {}) {
  const box = h('section', { class: 'panel notebook' });

  function render() {
    box.replaceChildren(
      h('h3', {}, '> DEDUCTION NOTEBOOK'),
      h('p', { class: 'dim' }, 'Which rule is active this match? Pick your suspect; you can change it any time.'),
      match.history.length
        ? h('p', { class: 'ok' }, `${match.theoriesLeft} of ${match.candidates.length} theories still fit the evidence.`)
        : h('p', { class: 'dim' }, 'After each shift, theories that contradict what you saw get crossed out here.'),
    );
    const options = [{ id: null, name: 'NO SUSPECT YET', brief: '' }, ...match.candidates];
    for (const rule of options) {
      const out = rule.id ? match.ruledOut(rule) : null;
      const active = match.suspect === rule.id;
      box.append(
        h(
          'button',
          {
            class: `suspect${active ? ' active' : ''}${out ? ' ruled' : ''}`,
            onclick: () => {
              match.suspect = rule.id;
              sfx.click();
              render();
              onChange();
            },
          },
          h('span', { class: 'mark' }, active ? '[x]' : '[ ]'),
          h('span', { class: 'sname' }, rule.name),
          rule.brief ? h('span', { class: 'sbrief dim' }, rule.brief) : null,
          out ? h('span', { class: 'swhy warn' }, `RULED OUT - ${out.text}`) : null,
        ),
      );
    }
  }

  render();
  return box;
}
