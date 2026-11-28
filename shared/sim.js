// Shared deterministic beach-volleyball simulation.
// Used by the Node server (authoritative) and by the browser (prediction / solo play).

export const W = 1200;
export const NET_X = W / 2;
export const NET_TOP = 172;
export const NET_HALF = 7;

export const GRAV = 1240;
export const BALL_R = 20;

export const PL_HALF = 30;
export const PL_H = 106;
export const RUN = 430;
export const PL_GRAV = 2000;
export const JUMP_V = 790;
export const HIT_R = 44;

export const MAX_SCORE = 7;
export const CEIL = 470;
export const SPAWN = [330, W - 330];

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export function createPlayer(side) {
  return {
    side,
    x: SPAWN[side],
    y: 0,
    vx: 0,
    vy: 0,
    onGround: true,
    face: side === 0 ? 1 : -1,
    cd: 0,
    hitAnim: 0,
    anim: Math.random() * 6,
    energy: 0,
    fire: false,
    invisT: 0,
  };
}

export function createState(server = 0) {
  const st = {
    ball: { x: 0, y: 300, vx: 0, vy: 0, spin: 0, fire: 0 },
    players: [createPlayer(0), createPlayer(1)],
    clones: [],
    score: [0, 0],
    phase: 'play',
    phaseT: 0,
    server,
    lastHit: -1,
    winner: -1,
    events: [],
    t: 0,
  };
  resetRally(st, server);
  st.phaseT = 5;
  st.events.length = 0;
  return st;
}

export function resetRally(st, server) {
  st.server = server;
  for (const p of st.players) {
    p.x = SPAWN[p.side];
    p.y = 0;
    p.vx = 0;
    p.vy = 0;
    p.onGround = true;
    p.cd = 0;
    p.hitAnim = 0;
    p.invisT = 0;
  }
  st.clones = [];
  const dir = server === 0 ? 1 : -1;
  st.ball.x = SPAWN[server] + dir * 34;
  st.ball.y = 320;
  st.ball.vx = 0;
  st.ball.vy = 0;
  st.ball.spin = 0;
  st.ball.fire = 0;
  st.lastHit = -1;
  st.phase = 'serve';
  st.phaseT = 4;
}

export function updatePlayer(p, inp, dt, events) {
  const mx = clamp((inp && inp.mx) || 0, -1, 1);
  const jump = !!(inp && inp.jump);
  if (inp) inp.jump = false;

  if (p.cd > 0) p.cd -= dt;
  if (p.hitAnim > 0) p.hitAnim -= dt;
  if (p.invisT > 0) p.invisT -= dt;

  const target = mx * RUN;
  const resp = p.onGround ? 18 : 7;
  p.vx += (target - p.vx) * Math.min(1, dt * resp);
  p.x += p.vx * dt;

  const minX = p.side === 0 ? 54 : NET_X + 54;
  const maxX = p.side === 0 ? NET_X - 54 : W - 54;
  if (p.x < minX) {
    p.x = minX;
    if (p.vx < 0) p.vx = 0;
  } else if (p.x > maxX) {
    p.x = maxX;
    if (p.vx > 0) p.vx = 0;
  }

  if (jump && p.onGround) {
    p.vy = JUMP_V;
    p.onGround = false;
    if (events) events.push({ k: 'jump', s: p.side, x: p.x });
  }

  if (!p.onGround) {
    p.vy -= PL_GRAV * dt;
    p.y += p.vy * dt;
    if (p.y <= 0) {
      p.y = 0;
      p.vy = 0;
      p.onGround = true;
      if (events) events.push({ k: 'planding', s: p.side, x: p.x });
    }
  }

  p.anim += Math.abs(p.vx) * dt * 0.03;
}

function tryHit(st, p) {
  if (p.cd > 0) return;
  const b = st.ball;
  const ballSide = b.x < NET_X ? 0 : 1;
  if (ballSide !== p.side) return;

  const hx = p.x + p.face * 4;
  const hy = p.y + (p.onGround ? 76 : 90);
  const dx = b.x - hx;
  const dy = b.y - hy;
  const rr = BALL_R + HIT_R;
  if (dx * dx + dy * dy > rr * rr) return;

  const spike =
    !p.onGround && hy > NET_TOP + 4 && Math.abs(p.x - NET_X) < 330;
  shoot(st, p, spike);
}

function shoot(st, p, spike, cloneShot = false) {
  const b = st.ball;
  const dir = p.side === 0 ? 1 : -1;
  const opp = st.players[1 - p.side];
  const fiery = !!p.fire && !cloneShot;
  if (fiery) p.fire = false;
  const block = !p.onGround && b.y > NET_TOP + 6;

  const lo = dir === 1 ? NET_X + 110 : 110;
  const hi = dir === 1 ? W - 110 : NET_X - 110;
  const rel = clamp((opp.x - lo) / (hi - lo), 0, 1);

  let tx;
  if (Math.random() < 0.2) {
    tx = lo + Math.random() * (hi - lo);
  } else {
    const span = Math.min(280, hi - lo);
    tx = rel > 0.5 ? lo + Math.random() * span : hi - Math.random() * span;
  }

  const sx = b.x;
  const sy = Math.max(b.y, 70);
  let T = spike ? 0.66 + Math.random() * 0.13 : 1.2 + Math.random() * 0.3;
  let vx = (tx - sx) / T;
  let maxV = spike ? 1060 : 820;
  const minV = spike ? 360 : 190;
  if (fiery) {
    T *= 0.66;
    maxV *= 1.4;
  }

  if (Math.abs(vx) > maxV) vx = Math.sign(vx) * maxV;
  if (Math.abs(vx) < minV) vx = Math.sign(vx) * minV;
  if (vx * dir <= 0) vx = dir * minV;

  T = (tx - sx) / vx;
  if (!(T > 0.05)) T = 0.6;

  let vy = (0 - sy) / T + 0.5 * GRAV * T;

  // Guarantee the trajectory clears the net.
  const tn = (NET_X - sx) / vx;
  if (tn > 0.001 && tn < T * 1.1) {
    const need = (NET_TOP + 34 - sy + 0.5 * GRAV * tn * tn) / tn;
    if (vy < need) vy = need;
  }
  if (!spike && vy < 260) vy = 260;

  b.x = sx;
  b.y = sy;
  b.vx = vx;
  b.vy = vy;
  b.spin *= 0.2;
  if (fiery) b.fire = 1.3;
  st.justHit = true;
  p.cd = 0.34;
  p.hitAnim = 0.3;
  st.lastHit = p.side;

  if (!cloneShot) {
    p.energy = Math.min(100, (p.energy || 0) + (block ? 26 : 16));
    if (block) st.events.push({ k: 'block', s: p.side, x: sx, y: sy });
  }

  st.events.push({
    k: 'hit',
    s: p.side,
    x: sx,
    y: sy,
    sp: spike ? 1 : 0,
    f: fiery ? 1 : 0,
    g: cloneShot ? 1 : 0,
  });
}

function updateCloneHits(st) {
  if (st.justHit) return;
  if (!st.clones || !st.clones.length) return;
  const b = st.ball;
  const ballSide = b.x < NET_X ? 0 : 1;
  for (const c of st.clones) {
    if (c.cd > 0 || c.life <= 0) continue;
    if (c.side !== ballSide) continue;
    const hy = c.y + 74;
    const dx = b.x - c.x;
    const dy = b.y - hy;
    const rr = BALL_R + 52;
    if (dx * dx + dy * dy > rr * rr) continue;
    const ghost = {
      side: c.side,
      x: c.x,
      y: c.y,
      onGround: true,
      face: c.side === 0 ? 1 : -1,
      cd: 0,
      hitAnim: 0,
      energy: 0,
      fire: false,
    };
    shoot(st, ghost, false, true);
    c.cd = 0.5;
    c.hitAnim = 0.3;
  }
}

export function useAbility(st, side, kind) {
  const p = st.players[side];
  if (!p || st.phase === 'over') return false;
  if (p.energy < 100) return false;
  const dir = side === 0 ? 1 : -1;
  if (kind === 'fire') {
    p.fire = true;
  } else if (kind === 'invis') {
    p.invisT = 3.8;
  } else if (kind === 'clone') {
    st.clones = (st.clones || []).filter((c) => c.side !== side);
    const cx = clamp(
      p.x + dir * 135,
      side === 0 ? 70 : NET_X + 70,
      side === 0 ? NET_X - 70 : W - 70,
    );
    st.clones.push({ side, x: cx, y: 0, life: 7, cd: 0, hitAnim: 0 });
  } else {
    return false;
  }
  p.energy = 0;
  st.events.push({ k: 'ability', s: side, a: kind, x: p.x });
  return true;
}

function updateBall(st, dt) {
  const b = st.ball;
  if (b.fire > 0) b.fire -= dt;
  b.vy -= GRAV * dt;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.spin += (b.vx * 0.0016 + Math.abs(b.vy) * 0.0006) * dt * 60;

  if (b.y > CEIL) {
    b.y = CEIL;
    if (b.vy > 0) b.vy = -b.vy * 0.4;
  }
  if (b.x < BALL_R) {
    b.x = BALL_R;
    if (b.vx < 0) b.vx = -b.vx * 0.55;
  } else if (b.x > W - BALL_R) {
    b.x = W - BALL_R;
    if (b.vx > 0) b.vx = -b.vx * 0.55;
  }

  // Net: solid from the sand up to the top band.
  const dxn = b.x - NET_X;
  if (Math.abs(dxn) < BALL_R + NET_HALF && b.y - BALL_R < NET_TOP) {
    if (dxn < 0) {
      b.x = NET_X - BALL_R - NET_HALF;
      if (b.vx > 0) b.vx = -b.vx * 0.4;
    } else {
      b.x = NET_X + BALL_R + NET_HALF;
      if (b.vx < 0) b.vx = -b.vx * 0.4;
    }
    if (b.vy > 0) b.vy *= 0.55;
    st.events.push({ k: 'net', x: b.x, y: b.y });
  }

  if (b.y - BALL_R <= 0) {
    b.y = BALL_R;
    const landSide = b.x < NET_X ? 0 : 1;
    const scorer = 1 - landSide;
    st.score[scorer]++;
    st.phase = 'point';
    st.phaseT = 1.6;
    b.vx = 0;
    b.vy = 0;
    st.events.push({ k: 'land', x: b.x, s: landSide });
    st.events.push({ k: 'point', s: scorer, sc: [st.score[0], st.score[1]] });
    if (st.score[scorer] >= MAX_SCORE) {
      st.phase = 'over';
      st.winner = scorer;
      st.events.push({ k: 'over', s: scorer, sc: [st.score[0], st.score[1]] });
    }
  }
}

export function step(st, inputs, dt) {
  st.events.length = 0;
  st.justHit = false;
  st.t += dt;
  const live = st.phase === 'play' || st.phase === 'serve';

  for (let i = 0; i < 2; i++) {
    const inp = live ? inputs[i] || { mx: 0, jump: false } : { mx: 0, jump: false };
    updatePlayer(st.players[i], inp, dt, st.events);
  }

  if (st.clones && st.clones.length) {
    for (const c of st.clones) {
      c.life -= dt;
      if (c.cd > 0) c.cd -= dt;
      if (c.hitAnim > 0) c.hitAnim -= dt;
    }
    st.clones = st.clones.filter((c) => c.life > 0);
  }

  if (st.phase === 'serve') {
    st.phaseT -= dt;
    if (st.phaseT <= 0) releaseServe(st);
    return st.events;
  }

  if (live) {
    for (const p of st.players) tryHit(st, p);
    updateCloneHits(st);
    updateBall(st, dt);
  } else if (st.phase === 'point') {
    st.phaseT -= dt;
    const b = st.ball;
    if (b.y > BALL_R) {
      b.vy -= GRAV * dt * 0.5;
      b.y += b.vy * dt;
      if (b.y < BALL_R) b.y = BALL_R;
    }
    if (st.phaseT <= 0) {
      resetRally(st, st.server);
      st.events.push({ k: 'serve', s: st.server });
    }
  }

  return st.events;
}

export function releaseServe(st) {
  if (st.phase !== 'serve') return false;
  st.phase = 'play';
  st.phaseT = 0;
  st.ball.vy = 60;
  st.events.push({ k: 'go' });
  return true;
}
