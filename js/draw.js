import { W, NET_X, NET_TOP, BALL_R, clamp } from '../shared/sim.js';
import { t } from './i18n.js';

/* ------------------------------------------------------------------ utils */

function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rrect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

const lerp = (a, b, t) => a + (b - a) * t;

const THEMES = [
  {
    skin: '#f1c39b',
    skinD: '#cf9a6c',
    hair: '#241511',
    hairHi: '#4a2a1d',
    suit: '#ff4d6d',
    suitD: '#c22b4b',
    trim: '#ffe066',
    shoe: '#1b1930',
  },
  {
    skin: '#f4cba6',
    skinD: '#d09f78',
    hair: '#3b1f14',
    hairHi: '#6f3c22',
    suit: '#37e8c4',
    suitD: '#0fa889',
    trim: '#ff7aa8',
    shoe: '#241f38',
  },
];

/* ------------------------------------------------------------------ view */

export function computeView(canvas) {
  const w = window.innerWidth || canvas.clientWidth || 360;
  const h = window.innerHeight || canvas.clientHeight || 640;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const groundY = h * 0.84;
  const scale = Math.min(w / W, groundY / 500);
  return {
    w,
    h,
    dpr,
    scale,
    ox: w / 2 - (W / 2) * scale,
    groundY,
    horizon: groundY * 0.735,
  };
}

/* ------------------------------------------------------------------ background */

export function buildBackground(view) {
  const { w, h, dpr, groundY, horizon } = view;
  const cv = document.createElement('canvas');
  cv.width = Math.max(2, Math.round(w * dpr));
  cv.height = Math.max(2, Math.round(h * dpr));
  const c = cv.getContext('2d');
  c.scale(dpr, dpr);

  const rnd = mulberry32(987654321);
  const sunX = w * 0.685;
  const sunR = Math.min(w, h) * 0.145;
  const sunY = horizon - sunR * 0.45;

  const sky = c.createLinearGradient(0, 0, 0, groundY);
  sky.addColorStop(0, '#0d0722');
  sky.addColorStop(0.28, '#37124f');
  sky.addColorStop(0.48, '#7b2560');
  sky.addColorStop(0.66, '#cf3f5f');
  sky.addColorStop(0.8, '#ff7a4a');
  sky.addColorStop(0.92, '#ffb968');
  sky.addColorStop(1, '#ffd98d');
  c.fillStyle = sky;
  c.fillRect(0, 0, w, groundY + 2);

  // stars
  for (let i = 0; i < 130; i++) {
    const x = rnd() * w;
    const y = rnd() * groundY * 0.55;
    const a = 0.12 + rnd() * 0.6 * (1 - y / (groundY * 0.6));
    c.fillStyle = `rgba(255,244,220,${a.toFixed(3)})`;
    c.beginPath();
    c.arc(x, y, rnd() * 1.3 + 0.35, 0, 7);
    c.fill();
  }
  for (let i = 0; i < 6; i++) {
    const x = rnd() * w;
    const y = rnd() * groundY * 0.4;
    c.strokeStyle = 'rgba(255,245,225,0.5)';
    c.lineWidth = 0.8;
    c.beginPath();
    c.moveTo(x - 4, y);
    c.lineTo(x + 4, y);
    c.moveTo(x, y - 4);
    c.lineTo(x, y + 4);
    c.stroke();
  }

  // sun glow
  const glow = c.createRadialGradient(sunX, sunY, sunR * 0.5, sunX, sunY, sunR * 3.4);
  glow.addColorStop(0, 'rgba(255,196,120,0.42)');
  glow.addColorStop(0.45, 'rgba(255,140,100,0.16)');
  glow.addColorStop(1, 'rgba(255,120,90,0)');
  c.fillStyle = glow;
  c.fillRect(0, 0, w, groundY);

  // sun disc + synthwave stripes
  c.save();
  c.beginPath();
  c.arc(sunX, sunY, sunR, 0, 7);
  c.clip();
  const sg = c.createLinearGradient(0, sunY - sunR, 0, sunY + sunR);
  sg.addColorStop(0, '#fff5c2');
  sg.addColorStop(0.45, '#ffd36b');
  sg.addColorStop(0.75, '#ff9d5c');
  sg.addColorStop(1, '#ff6b7a');
  c.fillStyle = sg;
  c.fillRect(sunX - sunR, sunY - sunR, sunR * 2, sunR * 2);
  c.fillStyle = sky;
  for (let i = 0; i < 8; i++) {
    const t = i / 8;
    const yy = sunY + sunR * 0.05 + t * sunR * 1.2;
    c.fillRect(sunX - sunR, yy, sunR * 2, 2 + t * 5.5);
  }
  c.restore();
  c.strokeStyle = 'rgba(255,240,190,0.35)';
  c.lineWidth = 1.5;
  c.beginPath();
  c.arc(sunX, sunY, sunR, 0, 7);
  c.stroke();

  // clouds
  const puffs = [
    [0.1, 0.16, 0.2],
    [0.3, 0.1, 0.14],
    [0.55, 0.2, 0.18],
    [0.78, 0.11, 0.22],
    [0.92, 0.24, 0.13],
    [0.42, 0.3, 0.1],
  ];
  for (const [px, py, pr] of puffs) {
    const cx = px * w;
    const cy = py * groundY;
    const r = pr * Math.min(w, h);
    for (let k = 0; k < 3; k++) {
      c.save();
      c.translate(cx + (k - 1) * r * 0.7, cy + (k % 2) * r * 0.12);
      c.scale(1, 0.3);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
      g.addColorStop(0, 'rgba(255,206,190,0.2)');
      g.addColorStop(0.6, 'rgba(255,180,170,0.09)');
      g.addColorStop(1, 'rgba(255,170,160,0)');
      c.fillStyle = g;
      c.beginPath();
      c.arc(0, 0, r, 0, 7);
      c.fill();
      c.restore();
    }
  }

  // sea
  const sea = c.createLinearGradient(0, horizon, 0, groundY);
  sea.addColorStop(0, '#ffb076');
  sea.addColorStop(0.18, '#d4586b');
  sea.addColorStop(0.55, '#71305f');
  sea.addColorStop(1, '#2a1440');
  c.fillStyle = sea;
  c.fillRect(0, horizon, w, groundY - horizon);

  // sun reflection
  c.save();
  c.beginPath();
  c.rect(0, horizon, w, groundY - horizon);
  c.clip();
  for (let i = 0; i < 26; i++) {
    const t = i / 26;
    const yy = horizon + t * (groundY - horizon);
    const wid = sunR * (1.1 - t * 0.55) * (0.55 + rnd() * 0.7);
    const a = 0.35 * (1 - t) + 0.05;
    c.fillStyle = `rgba(255,206,140,${a.toFixed(3)})`;
    c.fillRect(sunX - wid / 2 + (rnd() - 0.5) * 30, yy, wid, 1.2 + rnd() * 1.6);
  }
  for (let i = 0; i < 60; i++) {
    const yy = horizon + rnd() * (groundY - horizon);
    const xx = rnd() * w;
    c.fillStyle = `rgba(255,220,190,${(0.03 + rnd() * 0.1).toFixed(3)})`;
    c.fillRect(xx, yy, 8 + rnd() * 34, 0.9);
  }
  c.restore();

  // horizon line
  c.fillStyle = 'rgba(255,224,170,0.6)';
  c.fillRect(0, horizon - 1, w, 1.6);

  // distant island
  c.save();
  c.fillStyle = 'rgba(52,22,62,0.82)';
  c.beginPath();
  c.moveTo(w * 0.02, horizon + 1);
  c.bezierCurveTo(w * 0.09, horizon - h * 0.055, w * 0.16, horizon - h * 0.05, w * 0.24, horizon + 1);
  c.closePath();
  c.fill();
  // tiny palms on island
  c.strokeStyle = 'rgba(42,16,52,0.9)';
  c.lineWidth = 1.6;
  for (let i = 0; i < 3; i++) {
    const bx = w * (0.1 + i * 0.045);
    const by = horizon - h * 0.02;
    c.beginPath();
    c.moveTo(bx, by);
    c.quadraticCurveTo(bx + 3, by - 12, bx + 7, by - 20);
    c.stroke();
    for (let f = 0; f < 4; f++) {
      c.beginPath();
      c.moveTo(bx + 7, by - 20);
      c.quadraticCurveTo(bx + 7 + Math.cos(f * 1.6) * 10, by - 26, bx + 7 + Math.cos(f * 1.6) * 16, by - 19 + Math.sin(f * 1.6) * 5);
      c.stroke();
    }
  }
  c.restore();

  // palm trees (silhouettes)
  function palm(bx, by, height, dir, alpha) {
    c.save();
    c.globalAlpha = alpha;
    c.strokeStyle = '#1a0a2b';
    c.fillStyle = '#1a0a2b';
    c.lineCap = 'round';
    const topX = bx + dir * height * 0.16;
    const topY = by - height;
    c.lineWidth = Math.max(7, height * 0.055);
    c.beginPath();
    c.moveTo(bx, by);
    c.bezierCurveTo(bx + dir * height * 0.04, by - height * 0.4, topX - dir * height * 0.04, by - height * 0.75, topX, topY);
    c.stroke();
    // fronds
    c.lineWidth = Math.max(3.5, height * 0.026);
    for (let i = 0; i < 8; i++) {
      const a = -Math.PI * 0.95 + (i / 7) * Math.PI * 0.95;
      const len = height * (0.3 + (i % 3) * 0.05);
      const ex = topX + Math.cos(a) * len * (i < 4 ? 1 : 0.75) * dir;
      const ey = topY + Math.sin(a) * len * 0.5 + len * 0.28;
      c.beginPath();
      c.moveTo(topX, topY);
      c.quadraticCurveTo(topX + (ex - topX) * 0.55, topY - Math.abs(ey - topY) * 0.55 - 8, ex, ey);
      c.stroke();
    }
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.arc(topX + (i - 1) * 5, topY + 7, 4, 0, 7);
      c.fill();
    }
    c.restore();
  }
  palm(w * 0.055, groundY + 24, Math.min(h * 0.6, groundY * 0.86), 1, 0.92);
  palm(w * 0.985, groundY + 20, Math.min(h * 0.44, groundY * 0.6), -1, 0.75);

  // sand
  const sand = c.createLinearGradient(0, groundY, 0, h);
  sand.addColorStop(0, '#f7d9a5');
  sand.addColorStop(0.18, '#eec38c');
  sand.addColorStop(0.6, '#d8a66f');
  sand.addColorStop(1, '#b17d4c');
  c.fillStyle = sand;
  c.fillRect(0, groundY, w, h - groundY);

  // wet edge highlight
  const edge = c.createLinearGradient(0, groundY, 0, groundY + 22);
  edge.addColorStop(0, 'rgba(255,246,214,0.95)');
  edge.addColorStop(1, 'rgba(255,246,214,0)');
  c.fillStyle = edge;
  c.fillRect(0, groundY, w, 22);

  // speckles
  for (let i = 0; i < 320; i++) {
    const x = rnd() * w;
    const y = groundY + 6 + rnd() * (h - groundY);
    const r = 0.6 + rnd() * 1.9;
    const dark = rnd() < 0.62;
    c.fillStyle = dark
      ? `rgba(120,72,32,${(0.05 + rnd() * 0.15).toFixed(3)})`
      : `rgba(255,244,210,${(0.1 + rnd() * 0.3).toFixed(3)})`;
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.fill();
  }

  // shells & starfish
  function starfish(cx, cy, r, rot, col) {
    c.save();
    c.translate(cx, cy);
    c.rotate(rot);
    c.fillStyle = col;
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const rr = i % 2 === 0 ? r : r * 0.44;
      if (i === 0) c.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    c.closePath();
    c.fill();
    c.restore();
  }
  starfish(w * 0.075, h * 0.955, Math.min(16, h * 0.03), -0.4, 'rgba(226,110,110,0.85)');
  starfish(w * 0.925, h * 0.93, Math.min(11, h * 0.022), 0.7, 'rgba(255,190,140,0.8)');
  c.fillStyle = 'rgba(255,250,240,0.9)';
  c.beginPath();
  c.ellipse(w * 0.84, h * 0.965, 9, 6, -0.3, 0, 7);
  c.fill();

  // foreground shade
  const fg = c.createLinearGradient(0, h * 0.9, 0, h);
  fg.addColorStop(0, 'rgba(54,22,50,0)');
  fg.addColorStop(1, 'rgba(40,14,44,0.32)');
  c.fillStyle = fg;
  c.fillRect(0, h * 0.9, w, h * 0.1);

  // vignette
  const vig = c.createRadialGradient(w / 2, h * 0.48, Math.min(w, h) * 0.3, w / 2, h * 0.5, Math.max(w, h) * 0.78);
  vig.addColorStop(0, 'rgba(10,2,24,0)');
  vig.addColorStop(1, 'rgba(10,2,24,0.5)');
  c.fillStyle = vig;
  c.fillRect(0, 0, w, h);

  return cv;
}

/* ------------------------------------------------------------------ players */

function drawPlayer(ctx, view, p, t, theme, opts = {}) {
  const S = view.scale;
  const sx = view.ox + p.x * S;
  const sy = view.groundY - p.y * S;
  const face = p.side === 0 ? 1 : -1;
  const air = Math.max(0, p.y);
  const alpha = opts.alpha != null ? opts.alpha : p.invis > 0 ? 0.15 : 1;

  // ready-to-use ability aura
  if (p.energy >= 100) {
    const pulse = 0.5 + 0.5 * Math.sin(t * 0.006 + p.side);
    ctx.save();
    ctx.globalAlpha = 0.35 + pulse * 0.35;
    ctx.strokeStyle = '#ffd66b';
    ctx.lineWidth = 2 * S;
    ctx.beginPath();
    ctx.ellipse(sx, view.groundY + 4 * S, (34 + pulse * 6) * S, (10 + pulse * 3) * S, 0, 0, 7);
    ctx.stroke();
    ctx.restore();
  }

  // shadow
  const k = clamp(1 - air / 520, 0.25, 1);
  ctx.save();
  ctx.globalAlpha = 0.3 * k;
  ctx.fillStyle = '#3b1c24';
  ctx.beginPath();
  ctx.ellipse(sx, view.groundY + 3 * S, (24 + 10 * k) * S, 7 * S * k, 0, 0, 7);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(sx, sy + 1);
  ctx.rotate(clamp(-p.vx * face / 430, -1, 1) * 0.07);
  ctx.scale(S * face, S);

  if (opts.ghost) {
    ctx.globalAlpha = alpha * 0.9;
  }

  const moving = p.onGround && Math.abs(p.vx) > 24;
  const bob = moving ? Math.abs(Math.sin(p.anim * 5.5)) * 2.4 : Math.sin(t * 2.2) * 0.9;
  ctx.translate(0, -bob);

  const jumping = !p.onGround;
  const hit = clamp((p.hitAnim || 0) / 0.3, 0, 1);
  const swing = moving ? Math.sin(p.anim * 6.5) : 0;
  const swing2 = moving ? Math.sin(p.anim * 6.5 + Math.PI) : 0;

  const lw = 9;

  // ---- back leg
  const hipX = -4;
  const hipY = -44;
  const blFootX = jumping ? hipX - 8 : hipX + swing2 * 13;
  const blFootY = jumping ? -16 : 0;
  ctx.strokeStyle = theme.skinD;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(hipX, hipY);
  ctx.lineTo(blFootX, blFootY - 4);
  ctx.stroke();
  ctx.fillStyle = theme.shoe;
  ctx.beginPath();
  ctx.ellipse(blFootX + 3, jumping ? blFootY - 6 : -3, 7, 4, 0, 0, 7);
  ctx.fill();

  // ---- back arm
  const shX = 2;
  const shY = -76;
  let handX, handY;
  if (jumping) {
    handX = lerp(10, 16, hit);
    handY = lerp(-100, -112, hit);
  } else {
    handX = 12 + swing * 5 + hit * 12;
    handY = -50 + Math.abs(swing) * 4 - hit * 40;
  }
  ctx.strokeStyle = theme.skinD;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.moveTo(shX, shY);
  ctx.quadraticCurveTo(handX - 4, (shY + handY) / 2 + 4, handX, handY);
  ctx.stroke();
  ctx.fillStyle = theme.skinD;
  ctx.beginPath();
  ctx.arc(handX, handY, 4.8, 0, 7);
  ctx.fill();

  // ---- front leg
  const flFootX = jumping ? hipX + 14 : hipX + swing * 13;
  const flFootY = jumping ? -10 : 0;
  ctx.strokeStyle = theme.skin;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.moveTo(hipX + 3, hipY);
  ctx.lineTo(flFootX, flFootY - 4);
  ctx.stroke();
  ctx.fillStyle = theme.shoe;
  ctx.beginPath();
  ctx.ellipse(flFootX + 3, jumping ? flFootY - 6 : -3, 7.5, 4.2, 0, 0, 7);
  ctx.fill();

  // ---- shorts
  ctx.fillStyle = theme.suitD;
  rrect(ctx, -11, -50, 22, 13, 6);
  ctx.fill();

  // ---- torso
  const grad = ctx.createLinearGradient(0, -82, 0, -42);
  grad.addColorStop(0, theme.suit);
  grad.addColorStop(1, theme.suitD);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-11, -80);
  ctx.quadraticCurveTo(0, -84, 13, -79);
  ctx.quadraticCurveTo(15, -60, 11, -45);
  ctx.quadraticCurveTo(0, -40, -10, -45);
  ctx.quadraticCurveTo(-14, -62, -11, -80);
  ctx.closePath();
  ctx.fill();

  // suit detail
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-6, -75);
  ctx.quadraticCurveTo(2, -70, 9, -74);
  ctx.stroke();
  ctx.fillStyle = theme.trim;
  ctx.beginPath();
  ctx.arc(6, -64, 2.6, 0, 7);
  ctx.fill();

  // ---- front arm
  ctx.strokeStyle = theme.skin;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.moveTo(shX + 3, shY);
  ctx.quadraticCurveTo(handX + 2, (shY + handY) / 2 + 1, handX + 3, handY + 1);
  ctx.stroke();
  ctx.fillStyle = theme.skin;
  ctx.beginPath();
  ctx.arc(handX + 3, handY + 1, 5, 0, 7);
  ctx.fill();

  // ---- head
  const hx = 3;
  const hy = -93;

  // long hair (behind)
  if (p.side === 1) {
    ctx.fillStyle = theme.hair;
    ctx.beginPath();
    ctx.moveTo(hx - 10, hy - 10);
    ctx.quadraticCurveTo(hx - 26, hy - 2, hx - 20, hy + 24);
    ctx.quadraticCurveTo(hx - 14, hy + 30, hx - 8, hy + 26);
    ctx.quadraticCurveTo(hx - 12, hy + 8, hx + 2, hy - 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = theme.hairHi;
    ctx.beginPath();
    ctx.ellipse(hx - 15, hy + 8, 3.2, 9, 0.3, 0, 7);
    ctx.fill();
  }

  // neck
  ctx.fillStyle = theme.skinD;
  ctx.fillRect(hx - 4, hy + 12, 9, 8);

  // face
  ctx.fillStyle = theme.skin;
  ctx.beginPath();
  ctx.arc(hx, hy, 15, 0, 7);
  ctx.fill();

  // ear
  ctx.fillStyle = theme.skinD;
  ctx.beginPath();
  ctx.arc(hx - 12, hy + 1, 3.6, 0, 7);
  ctx.fill();

  // hair
  ctx.fillStyle = theme.hair;
  ctx.beginPath();
  if (p.side === 1) {
    ctx.moveTo(hx - 15, hy - 2);
    ctx.quadraticCurveTo(hx - 14, hy - 18, hx + 2, hy - 16);
    ctx.quadraticCurveTo(hx + 14, hy - 15, hx + 14, hy - 5);
    ctx.quadraticCurveTo(hx + 6, hy - 10, hx - 2, hy - 8);
    ctx.quadraticCurveTo(hx - 10, hy - 7, hx - 15, hy - 2);
  } else {
    ctx.moveTo(hx - 15, hy - 1);
    ctx.quadraticCurveTo(hx - 15, hy - 19, hx + 1, hy - 16);
    ctx.quadraticCurveTo(hx + 12, hy - 15, hx + 15, hy - 7);
    ctx.quadraticCurveTo(hx + 6, hy - 13, hx - 4, hy - 9);
    ctx.quadraticCurveTo(hx - 12, hy - 7, hx - 15, hy - 1);
  }
  ctx.closePath();
  ctx.fill();

  if (p.side === 1) {
    // flower
    ctx.fillStyle = '#fff4e0';
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(hx + 12 + Math.cos(a) * 3.4, hy - 12 + Math.sin(a) * 3.4, 2.4, 1.7, a, 0, 7);
      ctx.fill();
    }
    ctx.fillStyle = '#ffcf4d';
    ctx.beginPath();
    ctx.arc(hx + 12, hy - 12, 1.7, 0, 7);
    ctx.fill();
  } else {
    // quiff highlight
    ctx.strokeStyle = theme.hairHi;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(hx - 8, hy - 13);
    ctx.quadraticCurveTo(hx + 1, hy - 17, hx + 9, hy - 12);
    ctx.stroke();
  }

  // sunglasses
  ctx.fillStyle = 'rgba(22,16,40,0.92)';
  rrect(ctx, hx - 4, hy - 6.5, 17, 7.5, 3.2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(hx - 1, hy - 5.2);
  ctx.lineTo(hx + 8, hy - 5.2);
  ctx.stroke();

  // smile + blush
  ctx.strokeStyle = 'rgba(150,60,60,0.8)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(hx + 8, hy + 3.5, 3.4, 0.15, Math.PI - 0.5);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,120,130,0.35)';
  ctx.beginPath();
  ctx.arc(hx + 1, hy + 4, 3.2, 0, 7);
  ctx.fill();

  if (p.invis > 0) {
    ctx.globalAlpha = 0.1 + 0.08 * Math.sin(t * 0.02);
    ctx.fillStyle = '#9fe8ff';
    ctx.beginPath();
    ctx.ellipse(2, -62, 22, 42, 0, 0, 7);
    ctx.fill();
  }

  ctx.restore();
}

/* ------------------------------------------------------------------ net & ball */

function drawNet(ctx, view, now, wobble) {
  const S = view.scale;
  const cx = view.ox + NET_X * S;
  const groundY = view.groundY;
  const topY = groundY - NET_TOP * S;
  const half = 33 * S;
  const sway = Math.sin(now * 0.004) * 1.2 * S;
  const hitWob = wobble || 0;

  // shadow
  ctx.save();
  ctx.globalAlpha = 0.18;
  ctx.fillStyle = '#3b1c24';
  ctx.beginPath();
  ctx.ellipse(cx, groundY + 4 * S, half * 1.15, 6 * S, 0, 0, 7);
  ctx.fill();
  ctx.restore();

  // poles
  for (const side of [-1, 1]) {
    const px = cx + side * (half + 3 * S);
    const poleTop = topY - 18 * S;
    const g = ctx.createLinearGradient(px - 4 * S, 0, px + 4 * S, 0);
    g.addColorStop(0, '#1b1028');
    g.addColorStop(0.45, '#4a3358');
    g.addColorStop(1, '#170d22');
    ctx.fillStyle = g;
    rrect(ctx, px - 4.5 * S, poleTop, 9 * S, groundY - poleTop, 4 * S);
    ctx.fill();
    // striped top
    ctx.save();
    rrect(ctx, px - 4.5 * S, poleTop, 9 * S, groundY - poleTop, 4 * S);
    ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (let i = 0; i < 3; i++) ctx.fillRect(px - 5 * S, poleTop + 4 * S + i * 9 * S, 10 * S, 4 * S);
    ctx.restore();
    // knob
    ctx.fillStyle = '#2a1838';
    ctx.beginPath();
    ctx.arc(px, poleTop, 6 * S, 0, 7);
    ctx.fill();
  }

  // mesh
  ctx.save();
  const mTop = topY + sway - hitWob * 10 * S;
  ctx.beginPath();
  ctx.moveTo(cx - half, mTop);
  ctx.lineTo(cx + half, mTop);
  ctx.lineTo(cx + half, groundY);
  ctx.lineTo(cx - half, groundY);
  ctx.closePath();
  ctx.fillStyle = 'rgba(226,244,255,0.07)';
  ctx.fill();
  ctx.clip();

  ctx.strokeStyle = 'rgba(232,246,255,0.4)';
  ctx.lineWidth = 1;
  const cols = 6;
  for (let i = 1; i < cols; i++) {
    const x = cx - half + (i / cols) * half * 2;
    const sag = Math.sin((i / cols) * Math.PI) * (2 * S + hitWob * 7 * S);
    ctx.beginPath();
    ctx.moveTo(x, mTop);
    ctx.quadraticCurveTo(x, (mTop + groundY) / 2, x + sag, groundY);
    ctx.stroke();
  }
  for (let i = 1; i < 13; i++) {
    const y = mTop + (i / 13) * (groundY - mTop);
    const sag = Math.sin((i / 13) * Math.PI) * (2 * S + hitWob * 6 * S);
    ctx.beginPath();
    ctx.moveTo(cx - half, y);
    ctx.quadraticCurveTo(cx, y + sag, cx + half, y);
    ctx.stroke();
  }
  ctx.restore();

  // top band
  ctx.save();
  const bandG = ctx.createLinearGradient(0, mTop - 7 * S, 0, mTop + 7 * S);
  bandG.addColorStop(0, '#ffffff');
  bandG.addColorStop(0.5, '#f3f7ff');
  bandG.addColorStop(1, '#c9d6ea');
  ctx.fillStyle = bandG;
  rrect(ctx, cx - half - 2 * S, mTop - 7 * S, half * 2 + 4 * S, 14 * S, 4 * S);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,140,180,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

function drawBall(ctx, view, b, trail, opts = {}) {
  const S = view.scale;
  const x = view.ox + b.x * S;
  const y = view.groundY - b.y * S;
  const r = BALL_R * S;
  const hot = (b.fire || 0) > 0;
  const ghost = !!opts.ghost;
  const alpha = opts.alpha != null ? opts.alpha : 1;

  // shadow on sand
  if (!ghost) {
    const k = clamp(1 - b.y / 500, 0.2, 1);
    ctx.save();
    ctx.globalAlpha = 0.22 * k;
    ctx.fillStyle = '#4a1f28';
    ctx.beginPath();
    ctx.ellipse(x, view.groundY + 3 * S, r * (1.4 - k * 0.4), r * 0.38, 0, 0, 7);
    ctx.fill();
    ctx.restore();
  }

  // fire glow
  if (hot && !ghost) {
    const gl = ctx.createRadialGradient(x, y, r * 0.3, x, y, r * 3.2);
    gl.addColorStop(0, 'rgba(255,190,90,0.5)');
    gl.addColorStop(0.45, 'rgba(255,110,40,0.28)');
    gl.addColorStop(1, 'rgba(255,80,20,0)');
    ctx.fillStyle = gl;
    ctx.beginPath();
    ctx.arc(x, y, r * 3.2, 0, 7);
    ctx.fill();
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9 + (b.spin || 0) * 2;
      const rr = r * (1.15 + 0.35 * Math.sin(a * 3.1));
      ctx.globalAlpha = 0.5 + 0.35 * Math.sin(a * 2.3);
      ctx.fillStyle = i % 2 ? '#ffb347' : '#ff6a3d';
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * rr, y + Math.sin(a) * rr, r * 0.28, 0, 7);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // trail
  if (!ghost) {
    for (let i = 0; i < trail.length; i++) {
      const t = trail[i];
      const a = ((i + 1) / trail.length) * (hot ? 0.26 : 0.16);
      ctx.fillStyle = hot
        ? `rgba(255,150,60,${a.toFixed(3)})`
        : `rgba(255,246,225,${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(view.ox + t.x * S, view.groundY - t.y * S, r * (0.35 + 0.5 * ((i + 1) / trail.length)), 0, 7);
      ctx.fill();
    }
  }

  ctx.save();
  if (ghost) ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate((b.spin || 0) * 0.35);

  if (hot) {
    ctx.shadowColor = 'rgba(255,130,40,0.9)';
    ctx.shadowBlur = 18;
  }

  const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r * 1.15);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.55, '#f3f6ff');
  g.addColorStop(1, '#c8d3ea');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, 7);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, 7);
  ctx.clip();

  // yellow panels
  ctx.fillStyle = '#ffcf3d';
  ctx.beginPath();
  ctx.moveTo(-r * 0.18, -r);
  ctx.quadraticCurveTo(-r * 1.05, -r * 0.1, -r * 0.2, r);
  ctx.lineTo(r * 0.05, r);
  ctx.quadraticCurveTo(-r * 0.45, 0, r * 0.02, -r);
  ctx.closePath();
  ctx.fill();

  // blue seams
  ctx.strokeStyle = '#2f5cff';
  ctx.lineWidth = r * 0.15;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-r * 0.2, -r * 1.05);
  ctx.bezierCurveTo(-r * 0.9, -r * 0.5, -r * 0.9, r * 0.5, -r * 0.2, r * 1.05);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(r * 0.35, -r * 0.95);
  ctx.bezierCurveTo(r * 0.95, -r * 0.3, r * 0.95, r * 0.3, r * 0.35, r * 0.95);
  ctx.stroke();

  // highlight
  const hl = ctx.createRadialGradient(-r * 0.35, -r * 0.45, 0, -r * 0.3, -r * 0.4, r * 0.7);
  hl.addColorStop(0, 'rgba(255,255,255,0.75)');
  hl.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = hl;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, 7);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = 'rgba(40,30,70,0.25)';
  ctx.lineWidth = Math.max(1, r * 0.06);
  ctx.beginPath();
  ctx.arc(0, 0, r - 0.5, 0, 7);
  ctx.stroke();
  ctx.restore();
}

/* ------------------------------------------------------------------ fx */

export class Fx {
  constructor() {
    this.parts = [];
    this.rings = [];
    this.texts = [];
    this.emojis = [];
    this.confetti = [];
    this.netWobble = 0;
    this.flash = 0;
  }

  sand(x, y, n = 12, power = 1) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI;
      const sp = (60 + Math.random() * 260) * power;
      this.parts.push({
        x,
        y: y + Math.random() * 6,
        vx: Math.cos(a) * sp * (Math.random() < 0.5 ? -1 : 1),
        vy: Math.sin(a) * sp + 60,
        life: 0.4 + Math.random() * 0.5,
        max: 0.9,
        r: 1.2 + Math.random() * 2.6,
        col: Math.random() < 0.6 ? '245,215,165' : '205,160,105',
        g: 700,
      });
    }
  }

  spark(x, y, n = 10, col = '255,214,120') {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 100 + Math.random() * 320;
      this.parts.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0.25 + Math.random() * 0.3,
        max: 0.55,
        r: 1 + Math.random() * 2.2,
        col,
        g: 500,
      });
    }
  }

  ring(x, y, col = '255,255,255', size = 34) {
    this.rings.push({ x, y, r: size * 0.25, max: size, life: 0.38, maxLife: 0.38, col });
  }

  text(x, y, str, col = '#fff', size = 34) {
    this.texts.push({ x, y, str, col, size, life: 1.1, max: 1.1 });
  }

  emoji(side, x, y, e) {
    this.emojis.push({ x, y, e, life: 1.9, max: 1.9, drift: (Math.random() - 0.5) * 30 });
  }

  celebrate() {
    for (let i = 0; i < 120; i++) {
      this.confetti.push({
        x: Math.random() * W,
        y: 420 + Math.random() * 300,
        vx: (Math.random() - 0.5) * 160,
        vy: 40 + Math.random() * 120,
        rot: Math.random() * 6,
        vr: (Math.random() - 0.5) * 14,
        w: 4 + Math.random() * 7,
        h: 3 + Math.random() * 5,
        col: ['#ff5f9e', '#ffd66b', '#3ee8c2', '#ff9d4d', '#b06bff'][Math.floor(Math.random() * 5)],
        life: 3.4,
        max: 3.4,
      });
    }
  }

  update(dt) {
    for (const p of this.parts) {
      p.life -= dt;
      p.vy -= p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.y < 0) {
        p.y = 0;
        p.vy *= -0.3;
        p.vx *= 0.7;
      }
    }
    this.parts = this.parts.filter((p) => p.life > 0);

    for (const r of this.rings) {
      r.life -= dt;
      r.r = lerp(r.r, r.max, Math.min(1, dt * 16));
    }
    this.rings = this.rings.filter((r) => r.life > 0);

    for (const t of this.texts) {
      t.life -= dt;
      t.y += dt * 42;
    }
    this.texts = this.texts.filter((t) => t.life > 0);

    for (const e of this.emojis) {
      e.life -= dt;
      e.y += dt * 34;
      e.x += e.drift * dt;
    }
    this.emojis = this.emojis.filter((e) => e.life > 0);

    for (const c of this.confetti) {
      c.life -= dt;
      c.vy -= 60 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.rot += c.vr * dt;
    }
    this.confetti = this.confetti.filter((c) => c.life > 0);

    this.netWobble *= Math.pow(0.0015, dt);
    if (this.netWobble < 0.01) this.netWobble = 0;
    this.flash = Math.max(0, this.flash - dt * 2.6);
  }

  draw(ctx, view) {
    const S = view.scale;
    const px = (x) => view.ox + x * S;
    const py = (y) => view.groundY - y * S;

    for (const p of this.parts) {
      const a = clamp(p.life / p.max, 0, 1);
      ctx.fillStyle = `rgba(${p.col},${(a * 0.9).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(px(p.x), py(p.y), p.r * S, 0, 7);
      ctx.fill();
    }

    for (const r of this.rings) {
      const a = clamp(r.life / r.maxLife, 0, 1);
      ctx.strokeStyle = `rgba(${r.col},${(a * 0.75).toFixed(3)})`;
      ctx.lineWidth = 3 * S * a + 0.5;
      ctx.beginPath();
      ctx.arc(px(r.x), py(r.y), r.r * S, 0, 7);
      ctx.stroke();
    }

    for (const c of this.confetti) {
      const a = clamp(c.life / c.max, 0, 1);
      ctx.save();
      ctx.translate(px(c.x), py(c.y));
      ctx.rotate(c.rot);
      ctx.globalAlpha = a;
      ctx.fillStyle = c.col;
      ctx.fillRect(-c.w * S * 0.5, -c.h * S * 0.5, c.w * S, c.h * S);
      ctx.restore();
    }

    for (const t of this.texts) {
      const a = clamp(t.life / t.max, 0, 1);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = `900 ${Math.round(t.size * Math.min(1.3, view.scale * 1.6 + 0.35))}px -apple-system, "Segoe UI", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(30,10,40,0.55)';
      ctx.strokeText(t.str, px(t.x), py(t.y));
      ctx.fillStyle = t.col;
      ctx.fillText(t.str, px(t.x), py(t.y));
      ctx.restore();
    }

    for (const e of this.emojis) {
      const a = clamp(e.life / e.max, 0, 1);
      ctx.save();
      ctx.globalAlpha = Math.min(1, a * 2);
      ctx.font = `${Math.round(30 * Math.min(1.4, view.scale * 1.5 + 0.4))}px "Apple Color Emoji","Segoe UI Emoji",system-ui,sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(e.e, px(e.x), py(e.y));
      ctx.restore();
    }
  }
}

function drawServeCue(ctx, view, ball, phaseT, now) {
  const S = view.scale;
  const x = view.ox + ball.x * S;
  const y = view.groundY - ball.y * S;
  const pulse = 0.5 + 0.5 * Math.sin(now * 0.006);
  const r = BALL_R * S;

  ctx.save();
  ctx.globalAlpha = 0.22 + pulse * 0.12;
  ctx.strokeStyle = 'rgba(255,236,190,0.9)';
  ctx.setLineDash([4, 9]);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x, y + r + 8);
  ctx.lineTo(x, view.groundY);
  ctx.stroke();
  ctx.restore();

  // countdown ring
  const frac = clamp((phaseT || 0) / 4, 0, 1);
  ctx.save();
  ctx.globalAlpha = 0.65;
  ctx.strokeStyle = 'rgba(255,214,107,0.95)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(x, y, r + 13 + pulse * 3, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = 0.55 + pulse * 0.35;
  ctx.strokeStyle = 'rgba(255,240,200,0.8)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(x, y, r + 20 + pulse * 5, 0, 7);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.font = `800 ${Math.round(10 * Math.min(1.6, S * 1.4 + 0.3))}px -apple-system, system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,235,190,0.75)';
  ctx.letterSpacing = '2px';
  ctx.fillText(t('serve'), x, y - r - 26);
  ctx.restore();
}

/* ------------------------------------------------------------------ scene */

export function render(ctx, view, bg, world, fx, ui, now, shake) {
  const { w, h } = view;

  ctx.save();
  if (shake > 0.1) {
    ctx.translate(w / 2, h / 2);
    ctx.scale(1.02, 1.02);
    ctx.translate(-w / 2 + (Math.random() - 0.5) * shake, -h / 2 + (Math.random() - 0.5) * shake);
  } else {
    ctx.translate(w / 2, h / 2);
    ctx.scale(1.005, 1.005);
    ctx.translate(-w / 2, -h / 2);
  }

  ctx.drawImage(bg, 0, 0, w, h);

  drawNet(ctx, view, now, fx.netWobble);

  for (const p of world.players) drawPlayer(ctx, view, p, now, THEMES[p.side]);

  drawBall(ctx, view, world.ball, world.trail);

  for (const d of world.decoys || []) {
    if (!d || d.life <= 0) continue;
    const gx = view.ox + d.x * view.scale;
    const gy = view.groundY - d.y * view.scale;
    const gr = BALL_R * view.scale * 2.7;
    const gl = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
    gl.addColorStop(0, 'rgba(140,225,255,0.25)');
    gl.addColorStop(1, 'rgba(140,225,255,0)');
    ctx.fillStyle = gl;
    ctx.beginPath();
    ctx.arc(gx, gy, gr, 0, 7);
    ctx.fill();
    const a = Math.min(1, d.life * 1.35) * 0.62;
    drawBall(ctx, view, { x: d.x, y: d.y, spin: d.spin || 0, fire: 0 }, [], {
      ghost: true,
      alpha: a,
    });
  }

  if (world.phase === 'serve') drawServeCue(ctx, view, world.ball, world.phaseT, now);

  fx.draw(ctx, view);

  // serve / countdown flashes
  if (world.banner) {
    const b = world.banner;
    ctx.save();
    ctx.globalAlpha = clamp(b.life, 0, 1);
    ctx.font = `900 ${Math.round(Math.min(46, view.w * 0.07))}px -apple-system, "Segoe UI", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(25,8,30,0.5)';
    ctx.strokeText(b.text, w / 2, h * 0.26);
    const g = ctx.createLinearGradient(w * 0.3, 0, w * 0.7, 0);
    g.addColorStop(0, '#ffe284');
    g.addColorStop(0.5, '#ff9d4d');
    g.addColorStop(1, '#ff5f9e');
    ctx.fillStyle = g;
    ctx.fillText(b.text, w / 2, h * 0.26);
    ctx.restore();
  }

  ctx.restore();

  // subtle hit flash on the whole frame
  if (fx.flash > 0.01) {
    ctx.save();
    ctx.globalAlpha = fx.flash * 0.1;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  if (ui && ui.playing) drawControls(ctx, view, ui, now);
}

/* ------------------------------------------------------------------ controls */

export function drawControls(ctx, view, ui, now) {
  const { w, h } = view;
  const base = Math.min(66, Math.max(46, w * 0.052));
  const stick = ui.stick;
  const active = stick.active;
  const jx = active ? stick.ox : w * 0.105;
  const jy = active ? stick.oy : h * 0.8;
  const alpha = active ? 1 : 0.34;

  ctx.save();
  ctx.globalAlpha = alpha;

  // joystick base
  const g = ctx.createRadialGradient(jx, jy, base * 0.2, jx, jy, base);
  g.addColorStop(0, 'rgba(20,10,36,0.24)');
  g.addColorStop(1, 'rgba(20,10,36,0.52)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(jx, jy, base, 0, 7);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.34)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // arrows
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(jx + s * base * 0.62, jy - 7);
    ctx.lineTo(jx + s * base * 0.76, jy);
    ctx.lineTo(jx + s * base * 0.62, jy + 7);
    ctx.stroke();
  }

  // knob
  const kx = jx + (stick.mx || 0) * base * 0.42;
  const kg = ctx.createRadialGradient(kx - 5, jy - 6, 2, kx, jy, base * 0.58);
  kg.addColorStop(0, 'rgba(255,255,255,0.92)');
  kg.addColorStop(1, 'rgba(255,190,220,0.55)');
  ctx.fillStyle = kg;
  ctx.beginPath();
  ctx.arc(kx, jy, active ? base * 0.44 : base * 0.38, 0, 7);
  ctx.fill();

  // jump button
  const jr = Math.min(58, Math.max(40, w * 0.045)) * (ui.jumpPress > 0 ? 1.07 : 1);
  const bx = w - jr - Math.max(24, w * 0.035);
  const by = h * 0.78;
  const jg = ctx.createRadialGradient(bx, by, jr * 0.2, bx, by, jr);
  jg.addColorStop(0, 'rgba(255,157,77,0.85)');
  jg.addColorStop(1, 'rgba(255,79,139,0.8)');
  ctx.globalAlpha = active ? 0.85 : 0.78;
  ctx.fillStyle = jg;
  ctx.beginPath();
  ctx.arc(bx, by, jr, 0, 7);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = 'rgba(255,255,255,0.96)';
  ctx.font = `900 ${Math.round(jr * 0.66)}px -apple-system, system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('▲', bx, by - jr * 0.04);

  ctx.globalAlpha = 0.75;
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.font = `700 ${Math.round(Math.min(12, w * 0.02))}px -apple-system, system-ui, sans-serif`;
  ctx.textBaseline = 'top';
  ctx.fillText(t('jump'), bx, by + jr + 7);
  ctx.restore();
}
