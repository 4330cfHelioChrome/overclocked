// Investigation screen: the whole puzzle on one page.
// Build a squad -> run a test shift -> read the log -> narrow the theories -> accuse.
import { h } from '../util/dom.js';
import { CONFIG } from '../game/config.js';
import { Case } from '../game/case.js';
import { VARIANTS } from '../game/rules.js';
import { createShift, stepShift } from '../game/sim.js';
import { createScene } from './scene.js';
import { showTips } from './coach.js';
import { sfx } from '../audio.js';

const STATS = [
  { key: 'int', label: 'INT', note: 'intelligence' },
  { key: 'pow', label: 'PWR', note: 'power' },
  { key: 'ctl', label: 'CTL', note: 'control' },
];
const POOL = CONFIG.pointsPerRobot; // every unit has this many points to spend
const RUN_SPEED = 5; // a 30 second shift plays in 6 seconds
const SKIP_SPEED = 25;

export function mountInvestigate(root, app) {
  const c = app.case;
  const units = Case.defaultBuild(c.diff.units);
  const selected = new Set(); // base rule ids picked for the accusation
  const picks = {}; // base rule id -> chosen key number (rules with a secret number)
  let confirming = false;
  let running = false;
  let speed = RUN_SPEED;
  let alive = true;

  const canvas = h('canvas', { class: 'scene', 'aria-label': 'Live view of the test lab' });
  const topInfo = h('span', {});
  const previewBox = h('div', { class: 'preview' });
  const runBtn = h('button', { class: 'btn primary', onclick: () => runTest() });
  const skipBtn = h('button', { class: 'btn small hidden', onclick: () => (speed = SKIP_SPEED) }, 'SKIP >>');
  const logBox = h('div', { class: 'tlog' });
  const board = h('section', { class: `panel board${c.diff.briefs ? '' : ' nobrief'}` });
  const msg = h('p', { class: 'warn' });
  const cardsBox = h('div', { class: 'cards compact build' });

  // ------------------------------------------------------------ the lab scene (shows the current build)
  let shift;
  let scene;
  function freshShift() {
    shift = createShift(units, c.secret, c.diff, { trial: true, noWaves: true }, c.rng);
    shift.event.state = 'done'; // no random events in a test shift
    scene = createScene(canvas, shift);
  }
  function syncShiftStats() {
    // appearance follows the build; a finished test is replaced by a fresh idle lab
    if (shift.t > 0 || shift.over) freshShift();
    units.forEach((u, i) => Object.assign(shift.robots[i], { int: u.int, pow: u.pow, ctl: u.ctl }));
  }

  // ------------------------------------------------------------ build panel
  function setStat(i, key, value) {
    if (running) return;
    const u = units[i];
    u[key] = Math.max(0, Math.min(CONFIG.statMax, Math.round(value)));
    // over budget: take the excess from the other stats, largest first
    let excess = u.int + u.pow + u.ctl - POOL;
    while (excess > 0) {
      const other = STATS.filter((s) => s.key !== key && u[s.key] > 0).sort((a, b) => u[b.key] - u[a.key])[0];
      if (!other) break;
      u[other.key] -= 1;
      excess -= 1;
    }
    syncShiftStats();
    refresh();
  }

  function buildCards() {
    cardsBox.replaceChildren();
    units.forEach((u, i) => {
      const rows = STATS.map((s) => {
        const val = h('span', { class: 'val' });
        const slider = h('input', {
          type: 'range',
          min: 0,
          max: CONFIG.statMax,
          step: 1,
          value: u[s.key],
          'aria-label': `${u.name} ${s.label}`,
          oninput: () => {
            setStat(i, s.key, Number(slider.value));
            sfx.step();
          },
        });
        const row = h('div', { class: 'stat-row', title: s.note }, h('span', { class: 'slabel' }, s.label), slider, val);
        row.sync = () => {
          slider.value = u[s.key];
          slider.disabled = running;
          val.textContent = u[s.key];
        };
        return row;
      });
      const pts = h('span', { class: 'dim' });
      const card = h('div', { class: 'card' }, h('div', { class: 'card-title' }, u.name, ' ', pts), ...rows);
      card.sync = () => {
        rows.forEach((r) => r.sync());
        pts.textContent = `${u.int + u.pow + u.ctl}/${POOL}`;
      };
      cardsBox.append(card);
    });
  }

  function preset(kind) {
    if (running) return;
    for (const u of units) {
      if (kind === 'reset') Object.assign(u, { int: 4, pow: 4, ctl: 4 });
      else {
        let left = POOL;
        for (const s of ['int', 'pow', 'ctl'].sort(() => Math.random() - 0.5)) {
          const v = Math.min(left, Math.floor(Math.random() * (CONFIG.statMax + 1)));
          u[s] = v;
          left -= v;
        }
      }
    }
    sfx.click();
    syncShiftStats();
    refresh();
  }

  // ------------------------------------------------------------ preview of how informative a test would be
  function renderPreview() {
    const lvl = c.previewLevel;
    if (lvl === 0 || c.status !== 'open') {
      previewBox.textContent = '';
      return;
    }
    const p = c.preview(units);
    let text;
    let cls = 'dim';
    if (p.groups <= 1) {
      text = 'LAB COMPUTER: this build would teach nothing new. Change it.';
      cls = 'warn';
    } else if (lvl === 1) {
      text = 'LAB COMPUTER: this build can tell some theories apart.';
      cls = 'ok';
    } else if (lvl === 2) {
      text = `LAB COMPUTER: this build separates ${p.alive} surviving combinations into ${p.groups} groups.`;
      cls = 'ok';
    } else {
      text = `LAB COMPUTER: ${p.alive} combinations split into ${p.groups} groups (sizes ${p.sizes.join(' / ')}).`;
      cls = 'ok';
    }
    previewBox.className = `preview ${cls}`;
    previewBox.textContent = text;
  }

  // ------------------------------------------------------------ running a test shift
  function runTest() {
    if (running || c.trialsLeft <= 0 || c.status !== 'open') return;
    const trial = c.runTrial(units);
    if (!trial) return;
    sfx.start();
    freshShift();
    syncShiftStats();
    running = true;
    speed = RUN_SPEED;
    msg.textContent = '';
    refresh();
    canvas.scrollIntoView({ block: 'center', behavior: 'smooth' });
    animate(trial);
  }

  function animate(trial) {
    const mine = shift;
    let last = performance.now();
    let acc = 0;
    (function frame(now) {
      if (!alive || mine !== shift) return;
      const dt = Math.min(0.1, (now - last) / 1000) * speed;
      last = now;
      acc += dt;
      while (acc >= CONFIG.tick && !shift.over) {
        acc -= CONFIG.tick;
        for (const ev of stepShift(shift, CONFIG.tick, c.rng)) {
          if (ev.kind === 'pulse' || ev.kind === 'unitRebel') scene.onEvent(ev); // speech lives in the test log
          if (ev.kind === 'unitRebel') sfx.thump(0.12);
        }
      }
      scene.update(dt);
      scene.draw();
      if (shift.over) {
        finishTrial(trial);
        return;
      }
      requestAnimationFrame(frame);
    })(last);
  }

  function finishTrial(trial) {
    running = false;
    const anyRebel = trial.results.some((r) => r.rebelAt !== null);
    (anyRebel ? sfx.warn : sfx.pulse)();
    renderLog(true);
    refresh();
    idleLoop();
  }

  // keeps the lab alive (breathing lights, particles) while nothing is running
  function idleLoop() {
    let last = performance.now();
    const mine = shift;
    (function frame(now) {
      if (!alive || running || mine !== shift) return;
      scene.update(Math.min(0.1, (now - last) / 1000));
      scene.draw();
      last = now;
      requestAnimationFrame(frame);
    })(last);
  }

  // ------------------------------------------------------------ test log
  const chipClass = (key) =>
    key.startsWith('REBEL') ? 'rebel' : key === 'CRITICAL' ? 'critical' : key === 'AGITATED' ? 'agitated' : key === 'UNEASY' ? 'uneasy' : 'calm';

  function renderLog(highlightNewest = false) {
    if (!c.trials.length) {
      logBox.replaceChildren(h('p', { class: 'dim' }, 'No tests yet. Pick a build and press RUN TEST SHIFT. Every test is recorded here.'));
      return;
    }
    logBox.replaceChildren(
      ...[...c.trials].reverse().map((t, idx) =>
        h(
          'div',
          { class: `trial${highlightNewest && idx === 0 ? ' fresh' : ''}` },
          h('div', { class: 'trial-head' }, `TEST ${t.n}`),
          h(
            'div',
            { class: 'trial-grid' },
            ...t.units.flatMap((u, i) => [
              h('span', {}, u.name),
              h('span', { class: 'dim' }, `${u.int}/${u.pow}/${u.ctl}`),
              h('span', { class: `lvl ${chipClass(t.results[i].key)}` }, t.results[i].key),
            ]),
          ),
          ...t.lines.map((l) =>
            h('div', { class: 'tline dim' }, h('b', {}, `${l.unit}: `), l.channel === 'dialogue' ? `"${l.text}"` : `[LOG] ${l.text}`),
          ),
        ),
      ),
    );
  }

  // ------------------------------------------------------------ theory board + accusation
  function toggle(rule) {
    if (c.status !== 'open' || running) return;
    if (selected.has(rule.id)) selected.delete(rule.id);
    else {
      if (selected.size >= c.diff.rules) selected.delete([...selected][0]);
      selected.add(rule.id);
    }
    confirming = false;
    sfx.click();
    renderBoard();
  }

  function accuse() {
    if (selected.size !== c.diff.rules || running) return;
    if (!confirming) {
      confirming = true;
      sfx.warn();
      renderBoard();
      return;
    }
    const res = c.accuse([...selected].map((id) => (VARIANTS[id] && c.diff.variants ? `${id}:${picks[id] ?? VARIANTS[id].values[0]}` : id)));
    confirming = false;
    if (res.correct || res.failed) {
      alive = false;
      app.go('caseResult');
      return;
    }
    sfx.deny();
    msg.textContent = `WRONG ACCUSATION: ${res.hits} of ${res.of} named rule${res.of > 1 ? 's are' : ' is'} correct${c.diff.variants ? ` (${res.exact} with the exact number)` : ''}. ${c.attemptsLeft} attempt${c.attemptsLeft === 1 ? '' : 's'} left (-${c.wrongPenalty} score).`;
    selected.clear();
    refresh();
  }

  function renderBoard() {
    const left = c.alive.length;
    const named = c.diff.rules === 1 ? 'the rule' : `${c.diff.rules} rules`;
    const items = c.pool.map((rule) => {
      const st = c.ruleStatus(rule);
      const on = selected.has(rule.id);
      const variant = c.diff.variants ? VARIANTS[rule.id] : null;
      const chosen = picks[rule.id] ?? (st.values.length ? st.values[0] : null);
      return h(
        'div',
        { class: `suspect${on ? ' active' : ''}${st.out ? ' ruled' : ''}` },
        h('button', { class: 'suspect-main', onclick: () => toggle(rule) },
          h('span', { class: 'mark' }, on ? '[x]' : '[ ]'),
          h('span', { class: 'sname' }, rule.name),
          h('span', { class: 'sbrief dim' }, variant ? variant.brief(null).replace('?', '?') : rule.brief),
        ),
        variant && !st.out
          ? h(
              'div',
              { class: 'chips' },
              h('span', { class: 'dim' }, `${variant.label}:`),
              ...variant.values.map((v) =>
                h(
                  'button',
                  {
                    class: `chip${st.values.includes(v) ? '' : ' gone'}${on && chosen === v ? ' sel' : ''}`,
                    onclick: () => {
                      picks[rule.id] = v;
                      if (!selected.has(rule.id)) toggle(rule);
                      else renderBoard();
                    },
                  },
                  v,
                ),
              ),
            )
          : null,
        st.out ? h('span', { class: 'swhy warn' }, `RULED OUT - ${st.text}`) : null,
        !st.out && st.certain && c.trials.length ? h('span', { class: 'swhy ok' }, '* appears in every surviving combination') : null,
      );
    });
    board.replaceChildren(
      h('h3', {}, '> THEORY BOARD'),
      h(
        'p',
        {},
        c.diff.rules > 1 ? `${c.diff.rules} rules are active at the same time. A unit is as agitated as the worst of them. ` : '',
        c.trials.length ? `${left} of ${c.combos.length} possible answers still fit your tests.` : `${c.combos.length} possible answers. Run tests to narrow them down.`,
      ),
      h('p', { class: 'ok blink' }, left === 1 ? 'Only one answer fits the evidence. Select it and ACCUSE!' : ''),
      ...items,
      h(
        'div',
        { class: 'btn-row' },
        h(
          'button',
          {
            class: `btn${confirming ? ' danger' : ' primary'}`,
            disabled: selected.size !== c.diff.rules || running,
            onclick: accuse,
          },
          confirming ? '!! CONFIRM ACCUSATION !!' : `> ACCUSE (select ${named})`,
        ),
        h('span', { class: 'dim' }, `${c.attemptsLeft} attempt${c.attemptsLeft === 1 ? '' : 's'} left`),
      ),
    );
  }

  // ------------------------------------------------------------ page
  function refresh() {
    topInfo.textContent = `TESTS ${c.trialsLeft}/${c.trialsMax}   ATTEMPTS ${c.attemptsLeft}   STREAK ${c.streak}`;
    cardsBox.childNodes.forEach((card) => card.sync());
    const noTests = c.trialsLeft <= 0;
    runBtn.disabled = running || noTests;
    runBtn.textContent = running ? '... TEST RUNNING' : noTests ? 'NO TESTS LEFT - ACCUSE BELOW' : `> RUN TEST SHIFT (${c.trialsLeft} left)`;
    skipBtn.classList.toggle('hidden', !running);
    renderPreview();
    renderBoard();
  }

  root.append(
    h(
      'header',
      { class: 'topbar' },
      h('span', {}, 'CASE FILE'),
      h('span', { class: 'dim' }, c.diff.label),
      topInfo,
      h(
        'button',
        { class: 'btn small help', onclick: () => showTips('case', { force: true }) },
        '? HELP',
      ),
    ),
    h(
      'section',
      { class: 'panel objective' },
      h('h3', {}, '> BRIEFING'),
      h(
        'p',
        {},
        `A squad rebelled and nobody knows why. ${c.diff.rules === 1 ? 'One hidden rule' : 'Two hidden rules'} make some builds unstable. ` +
          `Run test shifts with different builds, read what each unit does, then ACCUSE the rule${c.diff.rules > 1 ? 's' : ''}. Fewer tests used = higher score.`,
      ),
      ...c.memo.map((m) => h('p', { class: 'dim' }, `Case file: "${m}"`)),
      c.memo.length ? null : h('p', { class: 'dim' }, 'Case file: empty. You are on your own.'),
    ),
    canvas,
    h(
      'section',
      { class: 'panel' },
      h('h3', {}, '> TEST BUILD'),
      h(
        'p',
        { class: 'dim' },
        `Each unit has ${POOL} points (max ${CONFIG.statMax} per stat). Give units DIFFERENT builds: the differences in their reactions are your evidence.`,
      ),
      h(
        'div',
        { class: 'btn-row' },
        h('button', { class: 'btn small', onclick: () => preset('random') }, 'RANDOM BUILDS'),
        h('button', { class: 'btn small', onclick: () => preset('reset') }, 'RESET 4/4/4'),
      ),
      cardsBox,
      previewBox,
      h('div', { class: 'btn-row' }, runBtn, skipBtn),
      msg,
    ),
    h('section', { class: 'panel' }, h('h3', {}, '> TEST LOG'), logBox),
    board,
  );

  buildCards();
  freshShift();
  syncShiftStats();
  renderLog();
  refresh();
  idleLoop();
  showTips('case');
}
