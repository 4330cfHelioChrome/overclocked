// Production phase: a live lab scene (canvas) plus compact controls underneath.
// Robots work, you decide when to OVERCLOCK. One random event hits each shift.
import { h, fmtTime } from '../util/dom.js';
import { CONFIG } from '../game/config.js';
import { agitationLevel, comboMul, coolDown, soothe, stepShift, toggleOverclock } from '../game/sim.js';
import { showTips } from './coach.js';
import { createScene } from './scene.js';
import { sfx } from '../audio.js';

export function mountProduction(root, app) {
  const m = app.match;
  const shift = m.startShift();
  const keys = new AbortController(); // removes the keyboard listener when the shift ends

  const timer = h('strong', {}, fmtTime(shift.T));
  const progress = h('div', { class: 'fill' });
  const score = h('strong', {}, '0');
  const speedBtn = h('button', { class: 'btn small' }, 'SPEED x1');
  const log = h('div', { class: 'log' });
  const overlay = h('div', { class: 'alert hidden' });
  const banner = h('div', { class: 'event-banner hidden' });
  const advice = h('div', { class: 'advice' });
  const vignette = h('div', { class: 'vignette' });
  document.body.append(vignette);
  let beat = 0; // seconds until the next heartbeat
  let slowmo = 1;
  const coolInfo = h('strong', {}, '');
  let paused = false; // a tip is open
  const canvas = h('canvas', { class: 'scene', 'aria-label': 'Live view of the robot lab' });

  // compact control cards: name, last thing the unit said, overclock switch
  const views = new Map();
  const cards = h('div', { class: 'cards compact' });
  shift.robots.forEach((r, index) => {
    const bubble = h('div', { class: 'bubble dim' }, 'Online.');
    const ocBtn = h('button', { class: 'oc-btn', onclick: () => flip(index) });
    const coolBtn = h('button', { class: 'oc-btn cool-btn', onclick: () => cool(index) });
    const stress = h('div', { class: 'stress' }, h('div', { class: 'stress-fill' }));
    const stressLabel = h('span', { class: 'lvl calm' }, 'CALM');
    const card = h(
      'div',
      { class: 'card live' },
      h('div', { class: 'card-title' }, r.name, ' ', stressLabel),
      stress,
      bubble,
      h('div', { class: 'btn-pair' }, ocBtn, coolBtn),
    );
    views.set(r.id, { card, bubble, ocBtn, coolBtn, stress, stressLabel, oc: null, cd: null, lvl: null, tk: null });
    cards.append(card);
  });

  function cool(index) {
    if (shift.over || paused) return;
    if (coolDown(shift, index)) {
      sfx.scan();
      scene.onEvent({ kind: 'cool', robot: index });
    } else sfx.deny();
    render();
  }

  function flip(index) {
    if (shift.over || paused) return;
    const r = shift.robots[index];
    if (r.tantrum) {
      const res = soothe(shift, index);
      if (res === 'clear') {
        sfx.calmed();
        scene.onEvent({ kind: 'wave', phase: 'clear', robot: index });
        addLine({ kind: 'hint', robot: null, name: 'LAB', t: shift.t, channel: 'logs', text: `${r.name} soothed. Bonus +${CONFIG.wave.bonus}.` });
      } else sfx.soothe(r.tantrum ? r.tantrum.hits : 0);
      render();
      return;
    }
    const on = toggleOverclock(shift, index);
    (on ? sfx.oc : sfx.ocOff)();
    render();
  }

  root.append(
    h(
      'header',
      { class: 'topbar' },
      h('span', {}, `SHIFT ${m.shiftsDone + 1}/${m.totalShifts}`),
      h('span', {}, 'TIME ', timer),
      h('span', {}, 'OUTPUT ', score, ` / PAR ${m.par}`),
      h('span', {}, 'COOL ', coolInfo),
      h('span', { class: 'dim' }, `BANKED ${m.banked}`),
      speedBtn,
      h(
        'button',
        {
          class: 'btn small help',
          onclick: () => {
            paused = true;
            showTips('production', { force: true, onDone: () => (paused = false) });
          },
        },
        '? HELP',
      ),
    ),
    h('div', { class: 'bar wide' }, progress),
    banner,
    advice,
    canvas,
    cards,
    h('section', { class: 'panel' }, h('h3', {}, '> LAB TERMINAL'), log),
    overlay,
  );
  const scene = createScene(canvas, shift);

  // speed button (x1 -> x2 -> x4)
  let speed = 1;
  speedBtn.addEventListener('click', () => {
    speed = speed === 1 ? 2 : speed === 2 ? 4 : 1;
    speedBtn.textContent = `SPEED x${speed}`;
    sfx.click();
  });

  // keys 1-5 flip overclock on that unit
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.repeat) return;
      const index = Number(e.key) - 1;
      if (index >= 0 && index < shift.robots.length) flip(index);
      const ci = 'qwert'.indexOf(e.key.toLowerCase());
      if (e.key.length === 1 && ci >= 0 && ci < shift.robots.length) cool(ci);
    },
    { signal: keys.signal },
  );

  function addLine(ev) {
    const stamp = `${Math.floor(ev.t)}s`;
    const line =
      ev.channel === 'dialogue'
        ? h('div', { class: 'line say' }, h('span', { class: 'dim' }, `[${stamp}] `), h('b', {}, `${ev.name}: `), `"${ev.text}"`)
        : h('div', { class: 'line sys' }, h('span', { class: 'dim' }, `[${stamp}] `), `LOG ${ev.name}: ${ev.text}`);
    log.prepend(line);
    while (log.childNodes.length > 40) log.lastChild.remove();
    const view = views.get(ev.robot);
    if (view && ev.channel === 'dialogue') view.bubble.textContent = `"${ev.text}"`;
    sfx.hint();
  }

  let finished = false; // simulation stopped
  let alive = true; // animation loop running
  function leave(screen) {
    alive = false;
    vignette.remove();
    scene.destroy();
    app.go(screen);
  }

  function finish(rebelId) {
    finished = true;
    keys.abort();
    m.endShift(shift);
    if (rebelId !== null) {
      views.get(rebelId).card.classList.add('rebel');
      overlay.classList.remove('hidden');
      overlay.replaceChildren(
        h('h2', {}, '!! REBELLION !!'),
        h('p', {}, `${shift.robots[rebelId].name} has seized the lab.`),
      );
      document.body.classList.add('red-alert');
      root.classList.add('shake');
      sfx.alarm();
      setTimeout(() => {
        document.body.classList.remove('red-alert');
        leave('result');
      }, 2800);
    } else {
      sfx.pulse();
      setTimeout(() => leave(m.status === 'over' ? 'result' : 'report'), 700);
    }
  }

  function handle(events) {
    for (const ev of events) {
      scene.onEvent(ev);
      if (ev.kind === 'hint') addLine(ev);
      else if (ev.kind === 'event' && ev.phase === 'start') {
        addLine({ kind: 'hint', robot: null, name: 'LAB', t: shift.t, channel: 'logs', text: `${ev.title}: ${ev.text}` });
        sfx.event();
      } else if (ev.kind === 'rebellion') finish(ev.robot);
      else if (ev.kind === 'complete') finish(null);
    }
  }

  function renderBanner() {
    const e = shift.event;
    if (e.state !== 'warn' && e.state !== 'active') {
      banner.className = 'event-banner hidden';
      return;
    }
    const left = e.state === 'warn' ? e.start + e.warn - shift.t : e.start + e.dur - shift.t;
    banner.className = `event-banner ${e.tone}`;
    banner.textContent =
      e.state === 'warn'
        ? `!! ${e.title} in ${Math.ceil(left)}s - ${e.text}`
        : `!! ${e.title} (${Math.ceil(left)}s) - ${e.text}`;
  }

  let adviceTone = '';
  function adviceText() {
    const e = shift.event;
    const rs = shift.robots;
    const wild = rs.filter((r) => r.tantrum);
    if (wild.length) {
      adviceTone = 'bad';
      return `!! WAVE: mash ${wild.map((r) => `[${r.id + 1}]`).join(' ')} to SOOTHE ${wild.map((r) => r.name).join(', ')}!`;
    }
    const crit = rs.find((r) => r.unrest >= 0.85 && r.coolT <= 0);
    if (crit) {
      adviceTone = 'bad';
      return shift.cools > 0
        ? `!! ${crit.name} is CRITICAL. Press COOL now or it rebels!`
        : `!! ${crit.name} is CRITICAL and you have no COOL left. Turn OVERCLOCK off!`;
    }
    const ag = rs.find((r) => r.unrest >= 0.6);
    if (ag) {
      adviceTone = 'warn';
      return `${ag.name} is AGITATED. ${ag.oc ? 'Turn OVERCLOCK off.' : 'Watch it; COOL if it keeps climbing.'}`;
    }
    if ((e.state === 'warn' || e.state === 'active') && e.id === 'inspector') {
      adviceTone = 'warn';
      return 'Inspector here: overclocked units get flagged and cost you score. Turn OVERCLOCK off now.';
    }
    const calm = rs.find((r) => r.unrest < 0.3 && !r.oc && shift.t > 4);
    if (calm) {
      adviceTone = '';
      return `${calm.name} is calm: OVERCLOCK [${calm.id + 1}]. The longer it stays on, the bigger the combo (and the risk).`;
    }
    adviceTone = '';
    return shift.t < 4 ? 'Production started. Watch the stress bars and read what units say.' : 'Read the units\' speech: it hints at what the hidden rule hates.';
  }

  function render() {
    timer.textContent = fmtTime(shift.T - shift.t);
    progress.style.width = `${(shift.t / shift.T) * 100}%`;
    score.textContent = Math.floor(shift.score);
    renderBanner();
    coolInfo.textContent = `${shift.cools} left`;
    advice.textContent = adviceText();
    advice.className = `advice ${adviceTone}`;
    shift.robots.forEach((r, index) => {
      const v = views.get(r.id);
      const u = Math.min(1, r.unrest);
      v.stress.firstChild.style.width = `${u * 100}%`;
      const lvl = agitationLevel(r.unrest);
      if (lvl !== v.lvl) {
        v.lvl = lvl;
        v.stress.className = `stress ${lvl.toLowerCase()}`;
        v.stressLabel.className = `lvl ${lvl.toLowerCase()}`;
        v.stressLabel.textContent = lvl;
      }
      const cd = r.coolT > 0 ? 'busy' : shift.cools > 0 ? 'ready' : 'none';
      if (cd !== v.cd) {
        v.cd = cd;
        v.coolBtn.disabled = cd !== 'ready';
        v.coolBtn.textContent = `[${'QWERT'[index]}] COOL${cd === 'busy' ? ' ...' : ''}`;
      }
      const tk = r.tantrum ? `t${r.tantrum.hits}` : r.oc ? `o${Math.floor(comboMul(r) * 10)}` : 'off';
      if (tk !== v.tk) {
        v.tk = tk;
        v.card.classList.toggle('tantrum', !!r.tantrum);
        v.ocBtn.classList.toggle('soothe', !!r.tantrum);
        if (r.tantrum) v.ocBtn.textContent = `[${index + 1}] SOOTHE! ${r.tantrum.hits}/${r.tantrum.need}`;
        else v.ocBtn.textContent = `[${index + 1}] OVERCLOCK ${r.oc ? `x${comboMul(r).toFixed(1)}` : 'OFF'}`;
      }
      if (r.tantrum) v.ocBtn.disabled = false;
      if (r.oc !== v.oc) {
        v.oc = r.oc;
        v.card.classList.toggle('oc', r.oc);
        v.ocBtn.classList.toggle('on', r.oc);
      }
    });
  }

  let last = performance.now();
  let acc = 0;
  function frame(now) {
    if (!alive) return;
    const top = Math.max(0, ...shift.robots.map((r) => r.unrest));
    slowmo = top > 0.93 && !finished ? 0.35 : 1; // last second before a revolt plays in slow motion
    const dt = paused ? 0 : Math.min(0.25, (now - last) / 1000) * speed * slowmo;
    last = now;
    vignette.style.opacity = finished ? 0 : String(Math.max(0, Math.min(0.9, (top - 0.35) * 1.6)));
    vignette.classList.toggle('fast', top > 0.7);
    if (!finished && !paused && top > 0.45) {
      beat -= Math.min(0.25, dt);
      if (beat <= 0) {
        sfx.thump(0.04 + Math.min(0.1, (top - 0.45) * 0.2));
        beat = 1.1 - Math.min(0.8, (top - 0.45) * 1.6);
      }
    }
    if (!finished) {
      acc += dt;
      while (acc >= CONFIG.tick && !shift.over && !finished) {
        acc -= CONFIG.tick;
        handle(stepShift(shift, CONFIG.tick, m.rng));
      }
      render();
    }
    scene.update(dt);
    scene.draw();
    requestAnimationFrame(frame);
  }
  render();
  requestAnimationFrame(frame);
  if (m.shiftsDone === 0) {
    paused = true;
    showTips('production', { onDone: () => (paused = false) });
  }
}
