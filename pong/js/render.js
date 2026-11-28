// Canvas renderer with neon visuals, sparks and screen shake.
// The playfield rotates depending on the device: on a phone in portrait the
// table is vertical and your own paddle is always at the bottom.

import { W, H, PADDLE } from './sim.js';
import { t } from './i18n.js';

export const CYAN = '#22d3ee';
export const PINK = '#f472b6';

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { fx: 0, fy: 0, fw: 0, fh: 0, scale: 1, orient: 'h' };
  const probe = document.createElement('div');
  probe.setAttribute('aria-hidden', 'true');
  probe.style.cssText =
    'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;' +
    'padding-top:env(safe-area-inset-top);padding-right:env(safe-area-inset-right);' +
    'padding-bottom:env(safe-area-inset-bottom);padding-left:env(safe-area-inset-left);';
  document.body.appendChild(probe);
  const particles = [];
  const floaters = [];
  let dpr = 1;
  let cw = 0;
  let ch = 0;
  let side = 0;
  let stars = [];
  let trail = [];
  let shake = 0;
  let flashA = 0;
  let flashColor = '255,255,255';
  let last = performance.now();
  let time = 0;

  function makeStars() {
    stars = [];
    const n = Math.min(90, Math.round((cw * ch) / 16000));
    for (let i = 0; i < n; i += 1) {
      stars.push({
        x: Math.random() * cw,
        y: Math.random() * ch,
        r: Math.random() < 0.85 ? 1 : 1.7,
        a: 0.06 + Math.random() * 0.16,
        p: Math.random() * Math.PI * 2,
      });
    }
  }

  function safeInsets() {
    const cs = getComputedStyle(probe);
    return {
      t: parseFloat(cs.paddingTop) || 0,
      r: parseFloat(cs.paddingRight) || 0,
      b: parseFloat(cs.paddingBottom) || 0,
      l: parseFloat(cs.paddingLeft) || 0,
    };
  }

  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    cw = window.innerWidth;
    ch = window.innerHeight;
    canvas.width = Math.max(1, Math.round(cw * dpr));
    canvas.height = Math.max(1, Math.round(ch * dpr));
    canvas.style.width = `${cw}px`;
    canvas.style.height = `${ch}px`;

    const insets = safeInsets();
    const vertical = ch > cw * 1.08;
    const topPad = (vertical ? 88 : Math.max(58, Math.min(76, ch * 0.16))) + insets.t;
    const bottomPad = (vertical ? 92 : 52) + insets.b;
    const safeW = Math.max(200, cw - insets.l - insets.r);
    const availW = safeW - (vertical ? 16 : 28);
    const availH = Math.max(120, ch - topPad - bottomPad);

    if (vertical) {
      view.orient = side === 1 ? 'v1' : 'v0';
      const s = Math.min(availW / H, availH / W);
      view.scale = s;
      view.fw = H * s;
      view.fh = W * s;
      view.fx = insets.l + (safeW - view.fw) / 2;
      view.fy = topPad + (availH - view.fh) / 2;
    } else {
      view.orient = 'h';
      const s = Math.min(availW / W, availH / H);
      view.scale = s;
      view.fw = W * s;
      view.fh = H * s;
      view.fx = insets.l + (safeW - view.fw) / 2;
      view.fy = topPad + (availH - view.fh) / 2;
    }
    makeStars();
  }

  function setSide(s) {
    side = s === 1 ? 1 : 0;
    resize();
  }

  function toScreen(x, y) {
    if (view.orient === 'h') {
      return { x: view.fx + x * view.scale, y: view.fy + y * view.scale };
    }
    if (view.orient === 'v0') {
      return { x: view.fx + y * view.scale, y: view.fy + W * view.scale - x * view.scale };
    }
    return { x: view.fx + H * view.scale - y * view.scale, y: view.fy + x * view.scale };
  }

  // Pointer position -> paddle centre along the logical Y axis.
  function pointToControl(px, py) {
    if (view.orient === 'h') return clamp((py - view.fy) / view.scale, 0, H);
    const nx = (px - view.fx) / view.scale;
    if (view.orient === 'v0') return clamp(nx, 0, H);
    return clamp(H - nx, 0, H);
  }

  function burst(x, y, color, count = 12, power = 260) {
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const sp = power * (0.25 + Math.random() * 0.9);
      particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0.35 + Math.random() * 0.45,
        max: 0.8,
        size: 1.6 + Math.random() * 3.2,
        color,
      });
    }
    if (particles.length > 500) particles.splice(0, particles.length - 500);
  }

  function confetti() {
    const colors = [CYAN, PINK, '#facc15', '#a78bfa', '#ffffff'];
    for (let i = 0; i < 90; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const sp = 120 + Math.random() * 520;
      particles.push({
        x: W / 2,
        y: H / 2,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0.8 + Math.random() * 0.9,
        max: 1.7,
        size: 2 + Math.random() * 4,
        color: colors[i % colors.length],
      });
    }
    if (particles.length > 600) particles.splice(0, particles.length - 600);
  }

  function emoji(e) {
    floaters.push({
      e: String(e).slice(0, 4),
      x: cw / 2 + (Math.random() - 0.5) * Math.min(cw * 0.5, 240),
      y: ch / 2 + (Math.random() - 0.5) * Math.min(ch * 0.25, 150),
      life: 1.9,
      max: 1.9,
      scale: 0.2,
    });
    if (floaters.length > 8) floaters.shift();
  }

  function kick(amount) {
    shake = Math.min(22, shake + amount);
  }

  function flash(amount = 0.4, color = '255,255,255') {
    flashA = Math.max(flashA, amount);
    flashColor = color;
  }

  function resetTrail() {
    trail = [];
  }

  function drawPaddle(x, y, color) {
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 22;
    const g = ctx.createLinearGradient(x, y, x + PADDLE.w, y + PADDLE.h);
    g.addColorStop(0, color);
    g.addColorStop(0.5, '#ffffff');
    g.addColorStop(1, color);
    ctx.fillStyle = g;
    roundRect(ctx, x, y, PADDLE.w, PADDLE.h, 7);
    ctx.fill();
    ctx.restore();
  }

  function drawBall(st) {
    const b = st.ball;
    if (st.phase === 'point') return;
    if (b.x < -80 || b.x > W + 80 || b.y < -80 || b.y > H + 80) return;

    if (st.phase === 'play') {
      trail.push({ x: b.x, y: b.y });
      if (trail.length > 16) trail.shift();
    } else {
      trail.length = 0;
    }

    for (let i = 0; i < trail.length; i += 1) {
      const p = trail[i];
      const k = i / trail.length;
      ctx.beginPath();
      ctx.fillStyle = `rgba(255,236,170,${k * 0.22})`;
      ctx.arc(p.x, p.y, b.r * (0.25 + k * 0.85), 0, Math.PI * 2);
      ctx.fill();
    }

    const glow = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r * 3.2);
    glow.addColorStop(0, 'rgba(255,246,190,0.55)');
    glow.addColorStop(0.5, 'rgba(255,220,130,0.16)');
    glow.addColorStop(1, 'rgba(255,220,130,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r * 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.shadowColor = '#ffe9a3';
    ctx.shadowBlur = 26;
    const core = ctx.createRadialGradient(b.x - b.r * 0.35, b.y - b.r * 0.35, 0, b.x, b.y, b.r);
    core.addColorStop(0, '#ffffff');
    core.addColorStop(0.65, '#fff4c7');
    core.addColorStop(1, '#ffce6b');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.985;
      p.vy = p.vy * 0.985 + 60 * dt;
    }
  }

  function drawParticles() {
    for (const p of particles) {
      const a = clamp(p.life / p.max, 0, 1);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.5 + a * 0.8), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function draw(st, opts = {}) {
    const now = performance.now();
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.06) dt = 0.06;
    if (dt < 0) dt = 0;
    time += dt;

    updateParticles(dt);
    for (let i = floaters.length - 1; i >= 0; i -= 1) {
      const f = floaters[i];
      f.life -= dt;
      if (f.life <= 0) {
        floaters.splice(i, 1);
        continue;
      }
      f.y -= 42 * dt;
      f.scale += (1 - f.scale) * Math.min(1, dt * 9);
    }
    shake = Math.max(0, shake - dt * 46);
    flashA = Math.max(0, flashA - dt * 1.9);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // ---------------------------------------------------------------- backdrop
    const bg = ctx.createLinearGradient(0, 0, 0, ch);
    bg.addColorStop(0, '#060a16');
    bg.addColorStop(0.55, '#080b19');
    bg.addColorStop(1, '#0d0718');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, cw, ch);

    const glowA = ctx.createRadialGradient(cw * 0.12, ch * 0.08, 0, cw * 0.12, ch * 0.08, cw * 0.75);
    glowA.addColorStop(0, 'rgba(34,211,238,0.13)');
    glowA.addColorStop(0.55, 'rgba(34,211,238,0.035)');
    glowA.addColorStop(1, 'rgba(34,211,238,0)');
    ctx.fillStyle = glowA;
    ctx.fillRect(0, 0, cw, ch);

    const glowB = ctx.createRadialGradient(cw * 0.9, ch * 0.92, 0, cw * 0.9, ch * 0.92, cw * 0.8);
    glowB.addColorStop(0, 'rgba(244,114,182,0.13)');
    glowB.addColorStop(0.55, 'rgba(244,114,182,0.03)');
    glowB.addColorStop(1, 'rgba(244,114,182,0)');
    ctx.fillStyle = glowB;
    ctx.fillRect(0, 0, cw, ch);

    for (const s of stars) {
      const tw = 0.65 + 0.35 * Math.sin(time * 1.4 + s.p);
      ctx.fillStyle = `rgba(210,230,255,${s.a * tw})`;
      ctx.fillRect(s.x, s.y, s.r, s.r);
    }

    // ---------------------------------------------------------------- playfield
    const sx = shake ? (Math.random() * 2 - 1) * shake : 0;
    const sy = shake ? (Math.random() * 2 - 1) * shake : 0;

    ctx.save();
    ctx.translate(sx, sy);

    if (view.orient === 'h') {
      ctx.translate(view.fx, view.fy);
      ctx.scale(view.scale, view.scale);
    } else if (view.orient === 'v0') {
      ctx.translate(view.fx, view.fy + W * view.scale);
      ctx.rotate(-Math.PI / 2);
      ctx.scale(view.scale, view.scale);
    } else {
      ctx.translate(view.fx + H * view.scale, view.fy);
      ctx.rotate(Math.PI / 2);
      ctx.scale(view.scale, view.scale);
    }

    roundRect(ctx, 0, 0, W, H, 26);
    ctx.save();
    ctx.clip();

    const fieldBg = ctx.createLinearGradient(0, 0, W, H);
    fieldBg.addColorStop(0, '#0a1326');
    fieldBg.addColorStop(0.5, '#080d1c');
    fieldBg.addColorStop(1, '#120a22');
    ctx.fillStyle = fieldBg;
    ctx.fillRect(0, 0, W, H);

    const centerGlow = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W * 0.55);
    centerGlow.addColorStop(0, 'rgba(90,150,255,0.07)');
    centerGlow.addColorStop(1, 'rgba(90,150,255,0)');
    ctx.fillStyle = centerGlow;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(130,180,255,0.05)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 50; x < W; x += 50) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
    }
    for (let y = 50; y < H; y += 50) {
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
    }
    ctx.stroke();

    ctx.save();
    ctx.setLineDash([15, 17]);
    ctx.strokeStyle = 'rgba(160,205,255,0.16)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(W / 2, 18);
    ctx.lineTo(W / 2, H - 18);
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = 'rgba(140,190,255,0.1)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, 74, 0, Math.PI * 2);
    ctx.stroke();

    if (st.phase === 'play') {
      const b = st.ball;
      const sp = Math.hypot(b.vx, b.vy);
      if (sp > 0) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255,240,180,0.16)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(b.x - b.vx * 0.045, b.y - b.vy * 0.045);
        ctx.stroke();
        ctx.restore();
      }
    }

    drawPaddle(paddleX(0), st.paddles[0].y, CYAN);
    drawPaddle(paddleX(1), st.paddles[1].y, PINK);
    drawBall(st);
    drawParticles();

    ctx.restore(); // clip

    ctx.save();
    ctx.shadowColor = 'rgba(90,200,255,0.35)';
    ctx.shadowBlur = 26;
    ctx.strokeStyle = 'rgba(150,215,255,0.3)';
    ctx.lineWidth = 2;
    roundRect(ctx, 0, 0, W, H, 26);
    ctx.stroke();
    ctx.restore();

    ctx.restore(); // playfield transform

    // ---------------------------------------------------------------- screen HUD
    const cx = view.fx + view.fw / 2;
    const cy = view.fy + view.fh / 2;

    if (st.phase === 'serve' && st.timer > 0.04) {
      const n = Math.max(1, Math.ceil(st.timer));
      const size = Math.max(42, Math.min(view.fw, view.fh) * 0.26);
      ctx.save();
      ctx.translate(cx, cy);
      const pulse = 1 + Math.sin(time * 7) * 0.045;
      ctx.scale(pulse, pulse);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `800 ${size}px Unbounded, system-ui, sans-serif`;
      ctx.shadowColor = 'rgba(34,211,238,0.75)';
      ctx.shadowBlur = 34;
      ctx.fillStyle = 'rgba(240,250,255,0.94)';
      ctx.fillText(String(n), 0, 0);
      ctx.shadowBlur = 0;
      ctx.font = `700 ${Math.max(11, size * 0.15)}px Manrope, system-ui, sans-serif`;
      ctx.fillStyle = 'rgba(160,205,255,0.7)';
      ctx.fillText(t('serve'), 0, size * 0.66);
      ctx.restore();
    }

    for (const f of floaters) {
      const a = clamp(f.life / f.max, 0, 1);
      ctx.save();
      ctx.globalAlpha = Math.min(1, a * 1.6);
      ctx.translate(f.x, f.y);
      ctx.scale(f.scale, f.scale);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `${Math.max(30, Math.min(cw, ch) * 0.075)}px "Segoe UI Emoji", "Apple Color Emoji", sans-serif`;
      ctx.fillText(f.e, 0, 0);
      ctx.restore();
    }

    if (flashA > 0.002) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = `rgba(${flashColor},${Math.min(0.55, flashA * 0.5)})`;
      ctx.fillRect(0, 0, cw, ch);
    }

    if (opts.dim) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = `rgba(4,7,16,${clamp(opts.dim, 0, 0.85)})`;
      ctx.fillRect(0, 0, cw, ch);
    }
  }

  resize();

  return {
    view,
    resize,
    setSide,
    pointToControl,
    draw,
    burst,
    confetti,
    emoji,
    kick,
    flash,
    resetTrail,
  };
}

function paddleX(side) {
  return side === 0 ? PADDLE.margin : W - PADDLE.margin - PADDLE.w;
}
