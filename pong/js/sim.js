// Pong simulation. The host runs this at a fixed 60 Hz; the guest renders
// snapshots and sends its paddle target. Pure logic — no DOM, no network.

export const W = 1000;
export const H = 600;
export const WIN_SCORE = 7;
export const PADDLE = Object.freeze({ w: 16, h: 108, margin: 34, speed: 1080 });
export const BALL_R = 10;
export const START_SPEED = 480;
export const MAX_SPEED = 1180;

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export const paddleX = (side) => (side === 0 ? PADDLE.margin : W - PADDLE.margin - PADDLE.w);

function makePaddle() {
  return { y: (H - PADDLE.h) / 2, vy: 0 };
}

export function createState(server = 0) {
  return {
    phase: 'serve', // serve | play | point | over
    timer: 2.2,
    server,
    scores: [0, 0],
    paddles: [makePaddle(), makePaddle()],
    ball: { x: W / 2, y: H / 2, vx: 0, vy: 0, r: BALL_R, speed: 0 },
    rally: 0,
    winner: -1,
    events: [],
  };
}

export function takeEvents(st) {
  if (!st.events.length) return [];
  const out = st.events;
  st.events = [];
  return out;
}

function launch(st) {
  st.phase = 'play';
  st.ball.speed = START_SPEED;
  const dir = st.server === 0 ? 1 : -1;
  const angle = (Math.random() * 2 - 1) * 0.4;
  st.ball.vx = dir * START_SPEED * Math.cos(angle);
  st.ball.vy = START_SPEED * Math.sin(angle);
  st.events.push({ e: 'serve', s: st.server });
}

function resetServe(st, server) {
  st.server = server;
  st.phase = 'serve';
  st.timer = 1.15;
  st.ball.x = W / 2;
  st.ball.y = H / 2;
  st.ball.vx = 0;
  st.ball.vy = 0;
  st.ball.speed = 0;
}

function scorePoint(st, scorer) {
  st.scores[scorer] += 1;
  st.rally = 0;
  st.events.push({ e: 'score', s: scorer, x: st.ball.x, y: st.ball.y });
  if (st.scores[scorer] >= WIN_SCORE) {
    st.phase = 'over';
    st.winner = scorer;
    st.timer = 0;
    st.events.push({ e: 'win', s: scorer });
    return;
  }
  st.phase = 'point';
  st.timer = 0.9;
  st.server = 1 - scorer;
}

function movePaddles(st, inputs, dt) {
  for (let i = 0; i < 2; i += 1) {
    const p = st.paddles[i];
    const raw = inputs && inputs[i] ? Number(inputs[i].y) : 0.5;
    const ny = Number.isFinite(raw) ? clamp(raw, 0, 1) : 0.5;
    const target = clamp(ny * H - PADDLE.h / 2, 0, H - PADDLE.h);
    const diff = target - p.y;
    const maxStep = PADDLE.speed * dt;
    const move = clamp(diff, -maxStep, maxStep);
    p.vy = dt > 0 ? move / dt : 0;
    p.y += move;
  }
}

function bounceOffPaddle(st, side) {
  const p = st.paddles[side];
  const dir = side === 0 ? 1 : -1;
  st.ball.x = side === 0
    ? paddleX(0) + PADDLE.w + st.ball.r + 0.01
    : paddleX(1) - st.ball.r - 0.01;

  const rel = clamp((st.ball.y - (p.y + PADDLE.h / 2)) / (PADDLE.h / 2), -1, 1);
  const angle = rel * 1.0; // up to ~57°
  const speed = Math.min(MAX_SPEED, Math.max(START_SPEED, st.ball.speed) * 1.055 + 8);
  st.ball.speed = speed;

  let vx = dir * speed * Math.cos(angle);
  let vy = speed * Math.sin(angle) + p.vy * 0.12;
  const len = Math.hypot(vx, vy) || 1;
  st.ball.vx = (vx / len) * speed;
  st.ball.vy = (vy / len) * speed;

  st.rally += 1;
  st.events.push({ e: 'hit', s: side, x: st.ball.x, y: st.ball.y, sp: speed, r: st.rally });
}

function moveBall(st, dt) {
  const b = st.ball;
  const dist = Math.hypot(b.vx, b.vy) * dt;
  const steps = Math.max(1, Math.ceil(dist / (BALL_R * 0.8)));
  const sdt = dt / steps;

  for (let i = 0; i < steps; i += 1) {
    b.x += b.vx * sdt;
    b.y += b.vy * sdt;

    if (b.y - b.r < 0) {
      b.y = b.r;
      b.vy = Math.abs(b.vy);
      st.events.push({ e: 'wall', x: b.x, y: 0 });
    } else if (b.y + b.r > H) {
      b.y = H - b.r;
      b.vy = -Math.abs(b.vy);
      st.events.push({ e: 'wall', x: b.x, y: H });
    }

    for (let side = 0; side < 2; side += 1) {
      const px = paddleX(side);
      const p = st.paddles[side];
      const overlaps =
        b.x + b.r > px &&
        b.x - b.r < px + PADDLE.w &&
        b.y + b.r > p.y &&
        b.y - b.r < p.y + PADDLE.h;
      const toward = side === 0 ? b.vx < 0 : b.vx > 0;
      if (overlaps && toward) bounceOffPaddle(st, side);
    }

    if (b.x < -b.r * 4) {
      scorePoint(st, 1);
      return;
    }
    if (b.x > W + b.r * 4) {
      scorePoint(st, 0);
      return;
    }
  }
}

export function step(st, inputs, dt) {
  if (!st || st.phase === 'over') return;
  movePaddles(st, inputs, dt);

  if (st.phase === 'serve') {
    st.timer -= dt;
    if (st.timer <= 0) launch(st);
    return;
  }

  if (st.phase === 'point') {
    st.timer -= dt;
    if (st.timer <= 0) resetServe(st, st.server);
    return;
  }

  moveBall(st, dt);
}

// Simple paddle AI. Returns a normalised target for the paddle centre.
export function botInput(st, side, skill = 0.8) {
  const center = (st.paddles[side].y + PADDLE.h / 2) / H;
  if (st.phase !== 'play') return { y: 0.5 };
  const toward = side === 0 ? st.ball.vx < 0 : st.ball.vx > 0;
  if (!toward) {
    // Drift back to the middle between exchanges.
    return { y: clamp(center + (0.5 - center) * 0.03, 0.1, 0.9) };
  }

  const px = paddleX(side) + (side === 0 ? PADDLE.w : 0);
  const t = (px - st.ball.x) / (st.ball.vx || 1);
  let y = st.ball.y + st.ball.vy * Math.max(0, t);

  const lo = BALL_R;
  const hi = H - BALL_R;
  const span = hi - lo;
  let k = ((y - lo) % (2 * span) + 2 * span) % (2 * span);
  if (k > span) k = 2 * span - k;
  y = lo + k;

  const error = (Math.random() - 0.5) * (1 - skill) * 190;
  return { y: clamp((y + error) / H, 0.04, 0.96) };
}
