// Live lab scene: robots work at machines, packets ride the conveyor into storage,
// and every random event plays out on screen. It only READS the simulation state;
// the simulation never depends on what is drawn here.
import { moodFor } from './robotView.js';
import { comboMul } from '../game/sim.js';
import {
  BELT_END,
  BELT_TOP,
  FLOOR,
  H,
  W,
  drawStress, drawBackground,
  drawBolt,
  drawBubble,
  drawDrone,
  drawInspector,
  drawPacket,
  drawParachuteCrate,
  drawRobot,
  drawScanBeam,
  drawStation,
  drawStorage,
  nextCrateSpot,
} from './draw.js';

const rand = (a, b) => a + Math.random() * (b - a);
const CRATE_EVERY = 14; // resources per crate shown in storage
const reduceMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function createScene(canvas, shift) {
  const ctx = canvas.getContext('2d');
  const n = shift.robots.length;
  const spacing = 640 / n;
  const views = shift.robots.map((r, i) => ({
    x: 70 + spacing * (i + 0.5),
    arm: 0, // 0 = arm raised, 1 = arm down on the machine
    seed: Math.random() * 10,
    flash: 0,
    say: null,
  }));
  const lamps = views.map((v) => v.x);
  const vents = [150, 360, 570];

  const st = {
    time: 0,
    belt: 0,
    display: 0, // storage counter that eases toward the real score
    history: [],
    histT: 0,
    histScore: 0,
    packets: [],
    parts: [],
    floats: [],
    bolts: [],
    boltT: 0,
    flash: 0,
    crateFlash: 0,
    inspector: null,
    drone: null,
    chute: null,
    rebel: null,
  };

  // ---------------------------------------------------------------- helpers
  const burst = (x, y, color, count, speed, life = 0.6) => {
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const sp = rand(0.3, 1) * speed;
      st.parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - speed * 0.3, g: 260, life, max: life, color, size: rand(1.5, 3) });
    }
  };
  const float = (x, y, text, color) => st.floats.push({ x, y, text, color, life: 0.9 });
  const crateCount = () => Math.min(48, Math.floor(st.display / CRATE_EVERY));
  const stationX = (v) => v.x + 34;

  function fit() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cw = canvas.clientWidth || W;
    canvas.width = Math.round(cw * dpr);
    canvas.height = Math.round(((cw * H) / W) * dpr);
  }
  fit();
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(fit) : null;
  observer?.observe(canvas);

  // ---------------------------------------------------------------- events from the simulation
  function onEvent(ev) {
    if (ev.kind === 'pulse') {
      const v = views[ev.robot];
      const r = shift.robots[ev.robot];
      v.flash = 0.2;
      st.packets.push({ x: stationX(v) + 41, y: FLOOR - 4, vy: 60, oc: r.oc, landed: false });
      float(stationX(v) + 24, FLOOR - 50, `+${Math.round(ev.gain)}`, r.oc ? '#ffb43a' : '#7dffa3');
      burst(stationX(v) + 24, FLOOR - 42, r.oc ? '#ffb43a' : '#c9ffd9', r.oc ? 6 : 3, 70, 0.4);
    } else if (ev.kind === 'unitRebel') {
      const v = views[ev.robot];
      st.flash = 0.4;
      burst(v.x + 20, FLOOR - 80, '#ff4d4d', 26, 160, 0.9);
      float(v.x + 20, FLOOR - 140, 'REVOLT', '#ff4d4d');
    } else if (ev.kind === 'wave') {
      if (ev.phase === 'start') {
        st.flash = 0.5;
        for (const id of ev.robots) burst(views[id].x + 20, FLOOR - 80, '#ff4d4d', 16, 120, 0.7);
      } else if (ev.phase === 'fail') {
        const v = views[ev.robot];
        burst(v.x + 20, FLOOR - 70, '#ff4d4d', 22, 150, 0.8);
        float(v.x + 20, FLOOR - 130, 'RAN WILD +15%', '#ff4d4d');
      } else if (ev.phase === 'clear') {
        const v = views[ev.robot];
        burst(v.x + 20, FLOOR - 70, '#7dffa3', 20, 110, 0.8);
        float(v.x + 20, FLOOR - 130, `CALMED +${12}`, '#7dffa3');
      }
    } else if (ev.kind === 'cool') {
      const v = views[ev.robot];
      burst(stationX(v) - 10, FLOOR - 70, '#5fe6ff', 18, 90, 0.9);
    } else if (ev.kind === 'hint') {
      if (ev.robot !== null && ev.channel === 'dialogue') views[ev.robot].say = { text: ev.text, t: 4 };
    } else if (ev.kind === 'event') {
      if (ev.phase === 'start' && ev.title === 'INSPECTOR ARRIVING') {
        const target = views[n - 1].x + 40;
        st.inspector = { x: -30, y: H - 12, vx: (target + 30) / shift.event.warn, target, phase: 'walk', dir: 1, timer: 0, result: null };
      } else if (ev.phase === 'start' && ev.title === 'POWER SURGE') st.flash = 0.6;
      else if (ev.phase === 'drop') st.drone = { x: W + 30, y: 50, phase: 'in', carrying: true, bonus: ev.bonus };
      else if (ev.phase === 'inspect' && st.inspector) {
        st.inspector.phase = 'inspect';
        st.inspector.timer = 3;
        st.inspector.result = ev;
        if (ev.passed) float(st.inspector.x + 10, H - 120, 'PASS', '#7dffa3');
      }
    } else if (ev.kind === 'rebellion') {
      st.rebel = { id: ev.robot, t: 0 };
    }
  }

  // ---------------------------------------------------------------- update (dt is already speed-scaled)
  function update(dt) {
    st.time += dt;
    st.belt += dt * 70;
    st.display += (shift.score - st.display) * Math.min(1, dt * 4);
    st.flash = Math.max(0, st.flash - dt * 2.5);
    st.crateFlash = Math.max(0, st.crateFlash - dt);

    st.histT += dt;
    if (st.histT >= 0.67) {
      st.history.push((shift.score - st.histScore) / st.histT);
      st.histScore = shift.score;
      st.histT = 0;
      if (st.history.length > 60) st.history.shift();
    }

    const e = shift.event;
    const active = e.state === 'active' ? e.id : null;

    shift.robots.forEach((r, i) => {
      const v = views[i];
      const down = r.cycleProg > 0.62 && r.fx !== 'halt' && !st.rebel && r.coolT <= 0;
      v.arm += ((down ? 1 : 0) - v.arm) * Math.min(1, dt * (r.oc ? 22 : 14));
      v.flash = Math.max(0, v.flash - dt);
      if (v.say) {
        v.say.t -= dt;
        if (v.say.t <= 0) v.say = null;
      }
      if (r.oc && !st.rebel) {
        if (Math.random() < dt * 12) burst(stationX(v) + rand(8, 40), FLOOR - 40, '#ffb43a', 1, 90, 0.35);
        if (Math.random() < dt * 5) st.parts.push({ x: v.x + rand(-8, 8), y: FLOOR - 130, vx: rand(-8, 8), vy: -rand(20, 40), g: -10, life: 0.9, max: 0.9, color: 'rgba(255,200,120,0.5)', size: rand(3, 6) });
      }
    });

    if (active === 'surge') {
      st.boltT -= dt;
      if (st.boltT <= 0) {
        st.boltT = rand(0.15, 0.5);
        const x0 = lamps[Math.floor(Math.random() * lamps.length)];
        const target = views[Math.floor(Math.random() * n)];
        const x1 = target.x + rand(-14, 14);
        const y1 = FLOOR - rand(110, 150);
        const pts = [{ x: x0, y: 14 }];
        for (let k = 1; k < 7; k += 1) {
          const f = k / 7;
          pts.push({ x: x0 + (x1 - x0) * f + rand(-16, 16), y: 14 + (y1 - 14) * f });
        }
        pts.push({ x: x1, y: y1 });
        st.bolts.push({ pts, life: 0.14 });
        if (!reduceMotion) st.flash = 0.45;
        burst(x1, y1, '#bfe1ff', 8, 130, 0.4);
      }
    }
    if (active === 'coolant' && Math.random() < dt * 14) {
      const vx = vents[Math.floor(Math.random() * vents.length)];
      st.parts.push({ x: vx + rand(-14, 14), y: 20, vx: rand(-12, 12), vy: rand(24, 46), g: 0, life: 2.6, max: 2.6, color: 'rgba(120,230,255,0.16)', size: rand(14, 28) });
    }

    // packets ride the conveyor into storage
    for (const p of st.packets) {
      if (!p.landed) {
        p.vy += 500 * dt;
        p.y += p.vy * dt;
        if (p.y >= BELT_TOP - 12) {
          p.y = BELT_TOP - 12;
          p.landed = true;
        }
      } else p.x += 110 * dt;
    }
    st.packets = st.packets.filter((p) => {
      if (p.x < BELT_END + 6) return true;
      burst(BELT_END + 10, BELT_TOP - 6, p.oc ? '#ffb43a' : '#7dffa3', 3, 60, 0.35);
      st.crateFlash = 0.15;
      return false;
    });

    // inspector
    const ins = st.inspector;
    if (ins) {
      if (ins.phase === 'walk') ins.x = Math.min(ins.target, ins.x + ins.vx * dt);
      else if (ins.phase === 'inspect') {
        ins.timer -= dt;
        if (ins.timer <= 0) {
          ins.phase = 'leave';
          ins.dir = -1;
        }
      } else {
        ins.x -= 130 * dt;
        if (ins.x < -50) st.inspector = null;
      }
    }

    // supply drone and parachute crate
    const d = st.drone;
    if (d) {
      if (d.phase === 'in') {
        d.x -= ((W + 30 - 830) / 0.9) * dt;
        if (d.x <= 830) {
          d.x = 830;
          d.phase = 'out';
          d.carrying = false;
          st.chute = { x: 830, y: 70, vy: 55, bonus: d.bonus };
        }
      } else {
        d.x += 240 * dt;
        d.y -= 30 * dt;
        if (d.x > W + 60) st.drone = null;
      }
    }
    if (st.chute) {
      const spot = nextCrateSpot(crateCount());
      st.chute.x += (spot.x + 15 - st.chute.x) * Math.min(1, dt * 3);
      st.chute.y += st.chute.vy * dt;
      if (st.chute.y >= spot.y - 20) {
        burst(spot.x + 15, spot.y, '#d6ffe4', 14, 120, 0.7);
        float(spot.x + 15, spot.y - 20, `+${st.chute.bonus}`, '#d6ffe4');
        st.crateFlash = 0.4;
        st.chute = null;
      }
    }

    if (st.rebel) {
      st.rebel.t += dt;
      const v = views[st.rebel.id];
      if (Math.random() < dt * 25) burst(v.x, FLOOR - 100, '#ff4d4d', 2, 140, 0.5);
    }

    // particles, floats, bolts
    for (const p of st.parts) {
      p.vy += p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    st.parts = st.parts.filter((p) => p.life > 0);
    for (const f of st.floats) {
      f.y -= 38 * dt;
      f.life -= dt;
    }
    st.floats = st.floats.filter((f) => f.life > 0);
    for (const b of st.bolts) b.life -= dt;
    st.bolts = st.bolts.filter((b) => b.life > 0);
  }

  // ---------------------------------------------------------------- draw
  function draw() {
    const k = canvas.width / W;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const e = shift.event;
    const active = e.state === 'active' ? e.id : null;
    const storm = active === 'storm';

    drawBackground(ctx, {
      t: st.time,
      belt: st.belt,
      lamps,
      vents,
      history: st.history,
      flicker: active === 'surge' ? 0.4 : 0,
      doorAlarm: e.state === 'warn' || (st.inspector && st.inspector.phase !== 'leave'),
    });
    drawStorage(ctx, { crates: crateCount(), display: st.display, pulse: st.crateFlash });

    // mist behind the robots
    for (const p of st.parts) {
      if (p.size < 10) continue;
      ctx.fillStyle = p.color;
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    const rebelIdx = st.rebel ? st.rebel.id : -1;
    shift.robots.forEach((r, i) => {
      const v = views[i];
      const isRebel = rebelIdx === i || r.rebelled;
      const kind = isRebel || r.tantrum ? 'rebel' : r.coolT > 0 ? 'cool' : r.fx === 'halt' ? 'halt' : r.oc ? 'oc' : 'ok';
      let dx = 0;
      let dy = 0;
      let lean = 0;
      let armsUp = false;
      if (r.fx === 'twitch') {
        dx = rand(-3, 3);
        dy = rand(-2, 0);
      }
      if (r.tantrum) {
        dx = Math.sin(st.time * 45) * 5;
        dy = -Math.abs(Math.sin(st.time * 9 + i)) * 10;
        armsUp = true;
      }
      if (r.fx === 'shake') dx = Math.sin(st.time * 50) * 4;
      if (storm) dx += rand(-3, 3);
      if (r.rebelled && !st.rebel) {
        armsUp = true;
        dy = -Math.abs(Math.sin(st.time * 7 + i)) * 20;
      }
      if (st.rebel) {
        armsUp = true;
        if (isRebel) dy = -Math.abs(Math.sin(st.rebel.t * 7)) * 26;
        else lean = (i < rebelIdx ? -1 : 1) * 0.14;
      }
      drawStation(ctx, { x: stationX(v), flash: v.flash, kind, progress: r.cycleProg });
      const armAngle = st.rebel || r.rebelled
        ? -1.3 + Math.sin(st.time * 12) * 0.3
        : r.fx === 'halt'
          ? 1.25
          : -1.1 + (0.75 + 1.1) * v.arm;
      drawRobot(ctx, { x: v.x, dx, dy, lean, armsUp, armAngle, r, v, t: st.time, mood: moodFor(r.unrest, isRebel), kind, fx: r.fx });

      drawStress(ctx, v.x + 20, FLOOR + 22, r.unrest, r.coolT > 0);
      if (r.coolT > 0) {
        ctx.font = '11px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#5fe6ff';
        ctx.fillText('COOLING', v.x + 20, FLOOR - 125);
        ctx.textAlign = 'left';
      }

      if (r.tantrum) {
        ctx.font = 'bold 13px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ff4d4d';
        ctx.fillText(`SOOTHE! [${i + 1}] ${r.tantrum.hits}/${r.tantrum.need}`, v.x + 20, FLOOR - 135 - Math.abs(Math.sin(st.time * 8)) * 4);
        ctx.fillStyle = 'rgba(255,77,77,0.8)';
        ctx.fillRect(v.x - 15, FLOOR - 128, 70 * (r.tantrum.t / 3), 3);
        ctx.textAlign = 'left';
      }

      // name plate on the floor
      ctx.font = '11px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = r.oc ? '#ffb43a' : 'rgba(125,255,163,0.75)';
      ctx.fillText(r.name, v.x + 20, H - 14);
      if (r.oc) {
        ctx.fillStyle = '#ffb43a';
        ctx.fillText(`OVERCLOCK x${comboMul(r).toFixed(1)}`, v.x + 20, H - 2);
      }
      ctx.textAlign = 'left';
    });

    for (const p of st.packets) drawPacket(ctx, p);

    // sparks and dust
    for (const p of st.parts) {
      if (p.size >= 10) continue;
      ctx.fillStyle = p.color;
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillRect(p.x, p.y, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    for (const b of st.bolts) drawBolt(ctx, b.pts, Math.min(1, b.life / 0.1));

    // inspector, beam and verdict markers
    const ins = st.inspector;
    if (ins) {
      const ahead = views.find((v) => v.x + 20 > ins.x) || views[n - 1];
      if (ins.phase !== 'leave') drawScanBeam(ctx, ins.x + 22, ins.y - 55, ahead.x, FLOOR - 40, 0.1 + 0.05 * Math.sin(st.time * 10));
      drawInspector(ctx, { x: ins.x, y: ins.y, dir: ins.dir, t: st.time, moving: ins.phase !== 'inspect' && !(ins.phase === 'walk' && ins.x >= ins.target) });
      if (ins.phase === 'inspect' && ins.result && !ins.result.passed) {
        ctx.font = 'bold 20px ui-monospace, monospace';
        ctx.textAlign = 'center';
        for (const id of ins.result.flagged) {
          const bounce = Math.abs(Math.sin(st.time * 8)) * 8;
          ctx.fillStyle = '#ff4d4d';
          ctx.fillText('! FLAGGED', views[id].x + 18, FLOOR - 175 - bounce);
        }
        ctx.textAlign = 'left';
      }
    }

    if (st.chute) drawParachuteCrate(ctx, st.chute);
    if (st.drone) drawDrone(ctx, st.drone);

    // floating numbers
    ctx.font = 'bold 15px ui-monospace, monospace';
    ctx.textAlign = 'center';
    for (const f of st.floats) {
      ctx.globalAlpha = Math.min(1, f.life / 0.5);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';

    // speech bubbles on top
    shift.robots.forEach((r, i) => {
      const v = views[i];
      if (v.say) drawBubble(ctx, v.x, FLOOR - 160, v.say.text, Math.min(1, v.say.t / 0.6));
    });

    // whole-scene tints per event
    if (active === 'surge') {
      ctx.fillStyle = `rgba(150,200,255,${0.06 + st.flash * 0.25})`;
      ctx.fillRect(0, 0, W, H);
    } else if (active === 'coolant') {
      ctx.fillStyle = 'rgba(95,230,255,0.07)';
      ctx.fillRect(0, 0, W, H);
    } else if (storm) {
      for (let i = 0; i < 70; i += 1) {
        ctx.fillStyle = `rgba(255,255,255,${rand(0.02, 0.14)})`;
        ctx.fillRect(rand(0, W), rand(0, H), rand(2, 70), rand(1, 3));
      }
      ctx.fillStyle = 'rgba(255,0,80,0.09)';
      ctx.fillRect(0, rand(0, H), W, rand(4, 16));
      ctx.fillStyle = 'rgba(0,255,255,0.09)';
      ctx.fillRect(0, rand(0, H), W, rand(4, 16));
      if (Math.floor(st.time * 3) % 2 === 0) {
        ctx.fillStyle = '#ff4d4d';
        ctx.font = 'bold 18px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillText('SIGNAL LOST', W / 2, 60);
        ctx.textAlign = 'left';
      }
    }
    if (st.rebel) {
      ctx.fillStyle = `rgba(255,0,0,${0.1 + 0.08 * Math.sin(st.time * 12)})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  return { update, draw, onEvent, destroy: () => observer?.disconnect() };
}
