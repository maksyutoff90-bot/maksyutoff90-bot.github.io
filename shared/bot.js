// Simple, beatable AI used for solo practice.
import {
  W,
  NET_X,
  NET_TOP,
  NET_HALF,
  BALL_R,
  GRAV,
  SPAWN,
  clamp,
} from './sim.js';

export function createBot(level = 0.62, side = 1) {
  return {
    level,
    side,
    targetX: SPAWN[side],
    think: 0,
    jumpCd: 0,
  };
}

function predictContactX(st) {
  const dt = 1 / 60;
  let x = st.ball.x;
  let y = st.ball.y;
  let vx = st.ball.vx;
  let vy = st.ball.vy;
  for (let i = 0; i < 240; i++) {
    vy -= GRAV * dt;
    x += vx * dt;
    y += vy * dt;
    if (y - BALL_R <= 0) break;
    if (y < 158 && vy < 0) break;
    if (Math.abs(x - NET_X) < BALL_R + NET_HALF && y - BALL_R < NET_TOP) {
      if ((x < NET_X && vx > 0) || (x > NET_X && vx < 0)) vx *= -0.4;
      x = x < NET_X ? NET_X - BALL_R - NET_HALF : NET_X + BALL_R + NET_HALF;
    }
    if (x < 30 || x > W - 30) break;
  }
  return x;
}

export function botInput(st, bot, dt) {
  const side = bot.side;
  const p = st.players[side];
  const b = st.ball;
  const out = { mx: 0, jump: false };
  bot.jumpCd = Math.max(0, bot.jumpCd - dt);
  if (st.phase !== 'play') return out;

  const dir = side === 0 ? 1 : -1;
  const home = side === 0 ? 430 : W - 430;
  const onMySide = (b.x < NET_X ? 0 : 1) === side;
  const leaving = b.vx * dir > 140 && b.y > NET_TOP - 40;

  bot.think -= dt;
  if (bot.think <= 0) {
    bot.think = 0.08 + (1 - bot.level) * 0.17;
    if (onMySide && !leaving) {
      const tx = predictContactX(st);
      const err = (Math.random() - 0.5) * (1 - bot.level) * 250;
      bot.targetX = clamp(
        tx + err,
        side === 0 ? 70 : NET_X + 70,
        side === 0 ? NET_X - 70 : W - 70,
      );
    } else {
      bot.targetX = home + (Math.random() - 0.5) * 60;
    }
  }

  const dx = bot.targetX - p.x;
  if (Math.abs(dx) > 14) out.mx = clamp(dx / 36, -1, 1);

  const nearNet = Math.abs(p.x - NET_X) < 300;
  const high = b.y > 200 && b.y < 350 && b.vy < 0;
  const near = Math.abs(b.x - p.x) < 120;
  if (onMySide && nearNet && near && high && p.onGround && bot.jumpCd <= 0) {
    if (Math.random() < 0.2 + bot.level * 0.45) {
      out.jump = true;
      bot.jumpCd = 1.1;
    } else {
      bot.jumpCd = 0.55;
    }
  }

  return out;
}
