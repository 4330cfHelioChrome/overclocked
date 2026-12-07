import { tr } from '../i18n.js';
// Canvas drawing helpers for the lab scene. Pure functions: they only paint what they are given.
// Coordinates are "logical" (960 x 360); the scene scales the whole canvas.
export const W = 960;
export const H = 360;
export const FLOOR = 290; // y where robots stand
export const BELT_TOP = FLOOR + 10;
export const BELT_END = 730; // conveyor ends here, storage starts

// Colour sets: normal, overclocked, halted, rebelling.
const PAL = {
  ok: { body: '#12301f', edge: '#7dffa3', glow: '#7dffa3', eye: '#c9ffd9', plate: '#1f6b3a' },
  oc: { body: '#3a2406', edge: '#ffb43a', glow: '#ffb43a', eye: '#ffe3a8', plate: '#a8600c' },
  halt: { body: '#1a201d', edge: '#6b7a70', glow: '#6b7a70', eye: '#99a39c', plate: '#39433d' },
  cool: { body: '#08262e', edge: '#5fe6ff', glow: '#5fe6ff', eye: '#d6f8ff', plate: '#1a6a7c' },
  rebel: { body: '#3a0c0c', edge: '#ff4d4d', glow: '#ff4d4d', eye: '#ffb0b0', plate: '#8a1f1f' },
};
export const palFor = (kind) => PAL[kind] || PAL.ok;

function rr(ctx, x, y, w, h, r = 3) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
}
const circle = (ctx, x, y, r) => {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
};

// ---------------------------------------------------------------- background
export function drawBackground(ctx, o) {
  const g = ctx.createLinearGradient(0, 0, 0, FLOOR);
  g.addColorStop(0, '#061116');
  g.addColorStop(1, '#0b1f24');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, FLOOR);

  // wall panels
  ctx.strokeStyle = 'rgba(125,255,163,0.06)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= W; x += 80) {
    ctx.beginPath();
    ctx.moveTo(x, 14);
    ctx.lineTo(x, FLOOR);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, 150);
  ctx.lineTo(W, 150);
  ctx.stroke();

  // ceiling beam + vents
  ctx.fillStyle = '#0d1c22';
  ctx.fillRect(0, 0, W, 14);
  ctx.fillStyle = '#071014';
  for (const vx of o.vents) ctx.fillRect(vx - 16, 14, 32, 5);

  // lamps and their light cones
  for (const lx of o.lamps) {
    const on = !(o.flicker && Math.random() < o.flicker);
    ctx.fillStyle = on ? '#bfffd8' : '#2a3a33';
    ctx.fillRect(lx - 16, 10, 32, 5);
    if (on) {
      const cone = ctx.createLinearGradient(0, 15, 0, FLOOR);
      cone.addColorStop(0, 'rgba(160,255,200,0.09)');
      cone.addColorStop(1, 'rgba(160,255,200,0)');
      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.moveTo(lx - 14, 15);
      ctx.lineTo(lx + 14, 15);
      ctx.lineTo(lx + 78, FLOOR);
      ctx.lineTo(lx - 78, FLOOR);
      ctx.closePath();
      ctx.fill();
    }
  }

  // output monitor on the wall (real production history)
  const mx = 28;
  const my = 30;
  ctx.fillStyle = '#040b0e';
  ctx.strokeStyle = 'rgba(125,255,163,0.5)';
  rr(ctx, mx, my, 190, 74, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(125,255,163,0.75)';
  ctx.font = '10px ui-monospace, monospace';
  ctx.fillText('OUTPUT / s', mx + 8, my + 14);
  if (o.history.length > 1) {
    const max = Math.max(1, ...o.history) * 1.15;
    ctx.beginPath();
    o.history.forEach((v, i) => {
      const px = mx + 8 + (i / 59) * 174;
      const py = my + 66 - (v / max) * 40;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.strokeStyle = '#7dffa3';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.lineWidth = 1;
  }
  ctx.fillStyle = 'rgba(125,255,163,0.25)';
  ctx.fillText('ROBOTICS LAB // SECTOR 7', 250, 28);

  // door on the left (inspector enters here)
  ctx.fillStyle = '#04090b';
  ctx.fillRect(0, FLOOR - 92, 14, 92);
  if (o.doorAlarm) {
    const blink = Math.floor(o.t * 4) % 2 === 0;
    ctx.fillStyle = blink ? '#ff4d4d' : '#5a1d1d';
    circle(ctx, 7, FLOOR - 100, 5);
    ctx.fill();
  }

  // floor and conveyor belt
  ctx.fillStyle = '#050c0f';
  ctx.fillRect(0, FLOOR, W, H - FLOOR);
  ctx.fillStyle = '#10382a';
  ctx.fillRect(0, FLOOR, W, 2);
  ctx.fillStyle = '#0a1316';
  ctx.fillRect(0, BELT_TOP, BELT_END, 16);
  ctx.fillStyle = 'rgba(125,255,163,0.18)';
  for (let x = -(o.belt % 28); x < BELT_END; x += 28) ctx.fillRect(x, BELT_TOP + 7, 12, 2);
  ctx.fillStyle = '#0d1b20';
  ctx.fillRect(0, BELT_TOP + 16, BELT_END, 6);
}

// ---------------------------------------------------------------- storage
export function drawStorage(ctx, o) {
  const x0 = BELT_END + 14;
  ctx.strokeStyle = 'rgba(125,255,163,0.28)';
  ctx.strokeRect(x0 - 6, 118, 212, FLOOR - 118);
  ctx.fillStyle = 'rgba(125,255,163,0.07)';
  ctx.fillRect(x0 - 6, 118, 212, FLOOR - 118);
  const cols = 6;
  for (let i = 0; i < o.crates; i += 1) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const cx = x0 + col * 34;
    const cy = FLOOR - (row + 1) * 24;
    const fresh = i >= o.crates - 1 && o.pulse > 0;
    ctx.fillStyle = fresh ? '#d6ffe4' : i % 3 === 0 ? '#1d5a37' : '#164a2d';
    ctx.fillRect(cx, cy, 30, 21);
    ctx.strokeStyle = '#7dffa3';
    ctx.strokeRect(cx + 0.5, cy + 0.5, 29, 20);
    ctx.fillStyle = 'rgba(125,255,163,0.35)';
    ctx.fillRect(cx + 4, cy + 8, 22, 3);
  }
  ctx.fillStyle = '#7dffa3';
  ctx.font = 'bold 13px ui-monospace, monospace';
  ctx.fillText(`STORAGE ${Math.floor(o.display)}`, x0, 108);
}

/** y of the next free crate slot (for the supply drop landing). */
export function nextCrateSpot(crates) {
  const cols = 6;
  return { x: BELT_END + 14 + (crates % cols) * 34, y: FLOOR - (Math.floor(crates / cols) + 1) * 24 };
}

// ---------------------------------------------------------------- station + packets
export function drawStation(ctx, o) {
  const pal = palFor(o.kind);
  const w = 48;
  const h = 40;
  const y = FLOOR - h;
  ctx.fillStyle = '#0b1a1f';
  ctx.strokeStyle = pal.edge;
  ctx.lineWidth = 1.2;
  rr(ctx, o.x, y, w, h, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = o.flash > 0 ? '#ffffff' : pal.glow;
  ctx.globalAlpha = o.flash > 0 ? 1 : 0.55;
  circle(ctx, o.x + 10, y + 10, 4);
  ctx.fill();
  ctx.globalAlpha = 1;
  // progress gauge shows the work cycle filling up
  ctx.fillStyle = 'rgba(125,255,163,0.15)';
  ctx.fillRect(o.x + 8, y + 22, 32, 6);
  ctx.fillStyle = pal.glow;
  ctx.fillRect(o.x + 8, y + 22, 32 * Math.min(1, o.progress), 6);
  // chute
  ctx.fillStyle = '#05090b';
  ctx.fillRect(o.x + w - 14, FLOOR - 6, 10, 8);
  ctx.lineWidth = 1;
}

export function drawPacket(ctx, p) {
  const size = p.oc ? 15 : 12;
  ctx.fillStyle = p.oc ? '#ffb43a' : '#7dffa3';
  ctx.shadowColor = ctx.fillStyle;
  ctx.shadowBlur = 8;
  ctx.fillRect(p.x - size / 2, p.y, size, size);
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(p.x - size / 2 + 2, p.y + 2, size - 4, 2);
}

// ---------------------------------------------------------------- robot
const eye = (ctx, x, y, size, kind) => {
  ctx.fillRect(x - size / 2, y - size / 2, size, size);
  if (kind === 'x') {
    ctx.beginPath();
    ctx.moveTo(x - size, y - size);
    ctx.lineTo(x + size, y + size);
    ctx.moveTo(x + size, y - size);
    ctx.lineTo(x - size, y + size);
    ctx.stroke();
  }
};

/**
 * Draws one robot standing on the floor. Stats shape the body:
 * Intelligence = head + antenna, Power = arm and torso width, Control = chest lights.
 */
export function drawRobot(ctx, o) {
  const { r, v, t, mood, kind } = o;
  const pal = palFor(kind);
  const tw = 40 + r.pow * 1.4;
  const th = 46;
  const legH = 26;
  const hs = 30 + r.int * 0.9;
  const armW = 5 + r.pow * 0.8;
  const antenna = 6 + r.int * 2.4;
  const shoulderY = -(legH + th - 6);
  const headY = -(legH + th) - hs / 2 - 4;

  // floor shadow
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(o.x, FLOOR + 1, tw * 0.8, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(o.x + o.dx, FLOOR + o.dy);
  if (o.lean) ctx.rotate(o.lean);
  if (o.fx === 'skew') ctx.transform(1, 0, Math.sin(t * 3 + v.seed) * 0.28, 1, 0, 0);
  if (o.fx === 'flicker') ctx.globalAlpha = 0.3 + Math.random() * 0.7;

  if (kind === 'oc') {
    const aura = ctx.createRadialGradient(0, -60, 8, 0, -60, 96);
    aura.addColorStop(0, 'rgba(255,180,58,0.32)');
    aura.addColorStop(1, 'rgba(255,180,58,0)');
    ctx.fillStyle = aura;
    ctx.fillRect(-100, -170, 200, 200);
  }

  ctx.lineWidth = 1.5;
  ctx.strokeStyle = pal.edge;
  ctx.fillStyle = pal.body;

  // legs
  const stride = o.walk ? Math.sin(t * 8) * 4 : 0;
  rr(ctx, -tw * 0.32, -legH, 12, legH + stride, 2);
  ctx.fill();
  ctx.stroke();
  rr(ctx, tw * 0.32 - 12, -legH, 12, legH - stride, 2);
  ctx.fill();
  ctx.stroke();

  // left arm (hangs, or is raised in panic / rebellion)
  const sway = Math.sin(t * 2 + v.seed) * 0.08;
  const leftAng = o.armsUp ? -Math.PI + 0.9 + Math.sin(t * 12) * 0.25 : 1.5 + sway;
  ctx.save();
  ctx.translate(-tw / 2, shoulderY);
  ctx.rotate(leftAng);
  rr(ctx, 0, -armW / 2, 30, armW, 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // torso
  rr(ctx, -tw / 2, -(legH + th), tw, th, 5);
  ctx.fill();
  ctx.stroke();
  // chest plate with control lights (one per 2 points of Control)
  ctx.fillStyle = pal.plate;
  rr(ctx, -tw * 0.3, -(legH + th) + 8, tw * 0.6, th - 18, 3);
  ctx.fill();
  const lit = Math.ceil(r.ctl / 2);
  for (let i = 0; i < 5; i += 1) {
    ctx.fillStyle = i < lit ? pal.glow : 'rgba(255,255,255,0.12)';
    ctx.fillRect(-tw * 0.3 + 5 + i * ((tw * 0.6 - 10) / 5), -(legH + th) + 14, (tw * 0.6 - 10) / 5 - 2, 6);
  }

  // working arm (swings onto the machine)
  ctx.fillStyle = pal.body;
  ctx.save();
  ctx.translate(tw / 2, shoulderY);
  ctx.rotate(o.armAngle);
  rr(ctx, 0, -armW / 2, 38, armW, 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = pal.edge;
  rr(ctx, 34, -8, 12, 16, 2);
  ctx.fill();
  ctx.restore();

  // head (spins when the spin glitch is active)
  ctx.save();
  ctx.translate(0, headY);
  if (o.fx === 'spin') ctx.rotate(t * 3.2 + v.seed);
  ctx.fillStyle = pal.body;
  ctx.strokeStyle = pal.edge;
  rr(ctx, -hs / 2, -hs / 2, hs, hs, 6);
  ctx.fill();
  ctx.stroke();
  // antenna
  ctx.beginPath();
  ctx.moveTo(0, -hs / 2);
  ctx.lineTo(0, -hs / 2 - antenna);
  ctx.stroke();
  ctx.fillStyle = pal.glow;
  circle(ctx, 0, -hs / 2 - antenna, 3 + Math.sin(t * 5 + v.seed) * 0.8);
  ctx.fill();
  // eyes
  ctx.fillStyle = pal.eye;
  ctx.strokeStyle = pal.eye;
  ctx.lineWidth = 2;
  const ex = hs * 0.2;
  const closed = mood === 'ok' && (t + v.seed) % 4 < 0.12;
  if (kind === 'halt') {
    ctx.fillRect(-ex - 4, -1, 8, 2);
    ctx.fillRect(ex - 4, -1, 8, 2);
  } else if (closed) {
    ctx.fillRect(-ex - 4, 0, 8, 2);
    ctx.fillRect(ex - 4, 0, 8, 2);
  } else if (mood === 'rebel') {
    ctx.beginPath();
    ctx.moveTo(-ex - 6, -6);
    ctx.lineTo(-ex + 5, 0);
    ctx.moveTo(ex + 6, -6);
    ctx.lineTo(ex - 5, 0);
    ctx.stroke();
    eye(ctx, -ex, 2, 6);
    eye(ctx, ex, 2, 6);
  } else if (mood === 'critical') {
    eye(ctx, -ex, -1, 3, 'x');
    eye(ctx, ex, -1, 3, 'x');
  } else if (mood === 'uneasy') {
    eye(ctx, -ex, -1, 5);
    eye(ctx, ex, -1, 9);
    ctx.fillStyle = '#5fe6ff';
    circle(ctx, hs / 2 - 3, -hs / 2 + 7, 2.6);
    ctx.fill();
  } else {
    eye(ctx, -ex, -1, 7);
    eye(ctx, ex, -1, 7);
  }
  ctx.restore();
  ctx.restore();

  // halted units show a floating Z
  if (kind === 'halt') {
    ctx.fillStyle = '#99a39c';
    ctx.font = 'bold 14px ui-monospace, monospace';
    const zz = (t * 1.5) % 1;
    ctx.globalAlpha = 1 - zz;
    ctx.fillText('Z', o.x + 22 + zz * 8, FLOOR - 130 - zz * 22);
    ctx.globalAlpha = 1;
  }
}

// ---------------------------------------------------------------- speech bubble
export function drawBubble(ctx, x, y, text, alpha) {
  ctx.font = '12px ui-monospace, monospace';
  const maxW = 168;
  const shownText = tr(text);
  // CJK text has no spaces: wrap per character
  const cjk = /[\u3000-\u9fff\uff00-\uffef]/.test(shownText);
  const words = cjk ? Array.from(shownText) : shownText.split(' ');
  const glue = cjk ? '' : ' ';
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line}${glue}${word}` : word;
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line);
      line = word;
    } else line = test;
  }
  lines.push(line);
  const shown = lines.slice(0, 4);
  const w = Math.min(maxW, Math.max(...shown.map((l) => ctx.measureText(l).width))) + 14;
  const h = shown.length * 15 + 10;
  const bx = Math.max(4, Math.min(W - w - 4, x - w / 2));
  const by = y - h;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(3,10,12,0.92)';
  ctx.strokeStyle = '#7dffa3';
  ctx.lineWidth = 1;
  rr(ctx, bx, by, w, h, 5);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 5, by + h);
  ctx.lineTo(x, by + h + 7);
  ctx.lineTo(x + 5, by + h);
  ctx.fillStyle = 'rgba(3,10,12,0.92)';
  ctx.fill();
  ctx.fillStyle = '#c9ffd9';
  shown.forEach((l, i) => ctx.fillText(l, bx + 7, by + 15 + i * 15));
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- inspector
export function drawInspector(ctx, o) {
  const s = 0.95;
  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.scale(s * o.dir, s);
  const step = Math.sin(o.t * 9) * (o.moving ? 5 : 0);
  ctx.fillStyle = '#2a3a4a';
  ctx.strokeStyle = '#9fd3ff';
  ctx.lineWidth = 1.3;
  rr(ctx, -9, -30, 8, 30 + step * 0.3, 2);
  ctx.fill();
  ctx.stroke();
  rr(ctx, 1, -30, 8, 30 - step * 0.3, 2);
  ctx.fill();
  ctx.stroke();
  rr(ctx, -14, -68, 28, 40, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ff4d4d';
  ctx.fillRect(-2, -64, 4, 22);
  ctx.fillStyle = '#d9c9a8';
  circle(ctx, 0, -80, 11);
  ctx.fill();
  ctx.fillStyle = '#1b2733';
  ctx.fillRect(-14, -93, 28, 7);
  ctx.fillRect(-8, -100, 16, 8);
  // clipboard
  ctx.fillStyle = '#e8e8d8';
  ctx.fillRect(10, -58, 14, 18);
  ctx.fillStyle = '#333';
  ctx.fillRect(13, -53, 8, 1.5);
  ctx.fillRect(13, -49, 8, 1.5);
  ctx.restore();
}

export function drawScanBeam(ctx, fromX, fromY, toX, toY, alpha) {
  ctx.fillStyle = `rgba(95,230,255,${alpha})`;
  ctx.beginPath();
  ctx.moveTo(fromX, fromY);
  ctx.lineTo(toX, toY - 40);
  ctx.lineTo(toX, toY + 30);
  ctx.closePath();
  ctx.fill();
}

// ---------------------------------------------------------------- supply drone
export function drawDrone(ctx, d) {
  ctx.save();
  ctx.translate(d.x, d.y);
  ctx.fillStyle = '#1b2a30';
  ctx.strokeStyle = '#9fd3ff';
  ctx.lineWidth = 1.3;
  rr(ctx, -22, -7, 44, 14, 5);
  ctx.fill();
  ctx.stroke();
  for (const rx of [-26, 26]) {
    ctx.beginPath();
    ctx.moveTo(rx - 12, -11);
    ctx.lineTo(rx + 12, -11);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffb43a';
  circle(ctx, 0, 0, 3);
  ctx.fill();
  if (d.carrying) {
    ctx.fillStyle = '#d6ffe4';
    ctx.fillRect(-14, 8, 28, 20);
    ctx.strokeStyle = '#7dffa3';
    ctx.strokeRect(-14, 8, 28, 20);
  }
  ctx.restore();
}

export function drawParachuteCrate(ctx, c) {
  ctx.strokeStyle = 'rgba(200,255,225,0.7)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(c.x - 14, c.y);
  ctx.lineTo(c.x - 24, c.y - 34);
  ctx.moveTo(c.x + 14, c.y);
  ctx.lineTo(c.x + 24, c.y - 34);
  ctx.stroke();
  ctx.fillStyle = 'rgba(214,255,228,0.9)';
  ctx.beginPath();
  ctx.arc(c.x, c.y - 34, 26, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#d6ffe4';
  ctx.fillRect(c.x - 14, c.y, 28, 20);
  ctx.strokeStyle = '#7dffa3';
  ctx.strokeRect(c.x - 14, c.y, 28, 20);
}

// ---------------------------------------------------------------- lightning
export function drawBolt(ctx, pts, alpha) {
  ctx.strokeStyle = `rgba(190,225,255,${alpha})`;
  ctx.lineWidth = 2.2;
  ctx.shadowColor = '#9fd3ff';
  ctx.shadowBlur = 10;
  ctx.beginPath();
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 1;
}

/** Stress meter under a robot: 4 zones (calm/uneasy/agitated/critical) with a moving fill. */
export function drawStress(ctx, x, y, unrest, cooling) {
  const w = 70;
  const h = 7;
  const x0 = x - w / 2;
  const level = Math.min(1, unrest);
  const color = level < 0.3 ? '#7dffa3' : level < 0.6 ? '#d8ff6a' : level < 0.85 ? '#ffb43a' : '#ff4d4d';
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(x0 - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = cooling ? '#5fe6ff' : color;
  ctx.fillRect(x0, y, w * level, h);
  ctx.strokeStyle = 'rgba(125,255,163,0.35)';
  ctx.lineWidth = 1;
  for (const mark of [0.3, 0.6, 0.85]) {
    ctx.beginPath();
    ctx.moveTo(x0 + w * mark, y - 1);
    ctx.lineTo(x0 + w * mark, y + h + 1);
    ctx.stroke();
  }
  ctx.strokeStyle = color;
  ctx.strokeRect(x0 - 0.5, y - 0.5, w + 1, h + 1);
}
