// First-run coach: short step-by-step tips shown as a modal. Remembered in localStorage.
import { h } from '../util/dom.js';
import { store as safeStorage } from '../util/safeStorage.js';
import { sfx } from '../audio.js';

const KEY = 'overclocked.tips.v3';

export const TIPS = {
  case: [
    { title: 'YOUR JOB', text: 'A hidden rule (sometimes two) makes some robot builds rebel. Find out which. You do it by running TEST SHIFTS and reading the results. You have a limited number of tests.' },
    { title: 'DESIGN A GOOD TEST', text: 'Give each unit a DIFFERENT build: one smart, one strong, one controlled... If they all react the same, you learn little. A test that makes different theories predict different results is a good test.' },
    { title: 'READ THE LOG', text: 'After each test, the log shows how each unit reacted (and what robots said). Ask: which theory would produce exactly this? Theories that contradict a test are crossed out on the Theory Board.' },
    { title: 'ACCUSE', text: 'When one answer is left (or you are sure), select the rule(s) and ACCUSE. Fewer tests used = higher score. A wrong accusation costs score and tells you how many named rules were right.' },
  ],
  design: [
    { title: 'YOUR GOAL', text: 'Your robots produce resources. Make as much as you can across all shifts, but do NOT let any unit rebel. A rebellion ends the match and cuts your score in half.' },
    { title: 'THE HIDDEN RULE', text: 'Each match has a secret rule that makes certain builds unstable (example: "too smart robots rebel"). You never see it directly. You learn it from clues: unit speech, stress levels, and scans.' },
    { title: 'SPEND YOUR STAT POOL', text: 'INT = faster work cycles. PWR = more output per cycle. CTL = safer, but slower. Spend every point. Try DIFFERENT builds on different units: the differences are your clues.' },
    { title: 'SCAN, THEN START', text: 'SCAN measures one unit\'s threat before you commit (limited charges). When ready, press START PRODUCTION. Use the notebook at the bottom to record your suspect.' },
  ],
  production: [
    { title: 'WATCH THE STRESS BARS', text: 'The bar under each robot is its unrest. Green is fine. When it reaches the red end, the unit rebels. Speech bubbles and glitches are clues about WHY.' },
    { title: 'OVERCLOCK = RISK FOR SCORE', text: 'Keys 1-5 (or the button) make a unit work 1.8x faster but gain unrest 1.6x faster. Use it on calm units, switch it off when the bar climbs.' },
    { title: 'COMBO = GREED', text: 'The longer a unit stays overclocked, the bigger its output combo (up to x3) - but its unrest also grows faster. Turning it off resets the combo. Know when to cash out.' },
    { title: 'REBELLION WAVES', text: 'Every few seconds the units the hidden rule hates most LASH OUT. Mash their key (1-5) or the red SOOTHE button before the timer runs out. Success = bonus + less unrest. Failure = +15% unrest. WHO gets hit is a clue to the rule.' },
    { title: 'COOL = EMERGENCY BRAKE', text: 'Keys Q W E R T cool a unit: it stops working for 3 seconds and loses unrest. You only get 2 per shift, so save them for CRITICAL units.' },
  ],
  report: [
    { title: 'READ THE REPORT', text: 'PEAK AGITATION shows which builds got stressed. Compare units: the build that stayed CALM shows what the rule does NOT care about. The notebook now crosses out theories that contradict what you saw.' },
  ],
};

function load() {
  try {
    return JSON.parse(safeStorage.get(KEY) || '{}');
  } catch {
    return {};
  }
}
const save = (seen) => safeStorage.set(KEY, JSON.stringify(seen));

export const tipsSeen = (name) => !!load()[name];
export function resetTips() {
  save({});
}

/**
 * Shows the tip sequence for a screen once (or always with force). Calls onDone when closed.
 * Returns a function that closes the modal early.
 */
export function showTips(name, { force = false, onDone = () => {} } = {}) {
  const seen = load();
  if (!force && (seen.skip || seen[name])) {
    onDone();
    return () => {};
  }
  const list = TIPS[name];
  let i = 0;
  const overlay = h('div', { class: 'coach-overlay' });
  function close() {
    overlay.remove();
    const s = load();
    s[name] = true;
    save(s);
    onDone();
  }
  function render() {
    const tip = list[i];
    const last = i === list.length - 1;
    overlay.replaceChildren(
      h(
        'div',
        { class: 'coach-box', role: 'dialog', 'aria-label': 'Tip' },
        h('div', { class: 'coach-step dim' }, `TIP ${i + 1}/${list.length}`),
        h('h3', {}, tip.title),
        h('p', {}, tip.text),
        h(
          'div',
          { class: 'btn-row' },
          h(
            'button',
            {
              class: 'btn primary',
              onclick: () => {
                sfx.click();
                if (last) close();
                else {
                  i += 1;
                  render();
                }
              },
            },
            last ? 'GOT IT' : 'NEXT >',
          ),
          h(
            'button',
            {
              class: 'btn small',
              onclick: () => {
                const s = load();
                s.skip = true;
                save(s);
                close();
              },
            },
            'SKIP ALL TIPS',
          ),
        ),
      ),
    );
  }
  render();
  document.body.append(overlay);
  return () => overlay.remove();
}

/** Small "?" button that re-opens the tips of a screen. */
export function helpButton(name, onDone) {
  return h('button', { class: 'btn small help', title: 'Show tips again', onclick: () => showTips(name, { force: true, onDone }) }, '? HELP');
}
