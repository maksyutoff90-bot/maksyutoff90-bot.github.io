import {
  W,
  NET_X,
  NET_TOP,
  BALL_R,
  MAX_SCORE,
  SPAWN,
  clamp,
  createState,
  createPlayer,
  step,
  updatePlayer,
  releaseServe,
  useAbility,
} from '../shared/sim.js';
import { createBot, botInput } from '../shared/bot.js';
import { makeSnapshot } from '../shared/proto.js';
import { computeView, buildBackground, render, Fx } from './draw.js';
import { Sfx } from './sound.js';
import { t, applyDom, setLang, getLang } from './i18n.js';
import { P2P, randomCode } from './p2p.js';
import { Lobby } from './lobby.js';

const $ = (id) => document.getElementById(id);
const DT = 1 / 60;

// Local Node server speaks WebSocket; static hosting (GitHub Pages) uses WebRTC P2P.
const IS_WS =
  !/[?&]p2p=1/.test(location.search) &&
  (/^(localhost|127\.0\.0\.1|\[::1\])$/i.test(location.hostname) ||
    /[?&]ws=1/.test(location.search));

const cv = $('cv');
const ctx = cv.getContext('2d', { alpha: false });

const el = {
  hud: $('hud'),
  menu: $('menu'),
  result: $('result'),
  pause: $('pause'),
  cardMain: $('cardMain'),
  cardWait: $('cardWait'),
  cardJoin: $('cardJoin'),
  name0: $('name0'),
  name1: $('name1'),
  score0: $('score0'),
  score1: $('score1'),
  matchHint: $('matchHint'),
  inName: $('inName'),
  inName2: $('inName2'),
  inCode: $('inCode'),
  codeView: $('codeView'),
  linkView: $('linkView'),
  joinCode: $('joinCode'),
  resEmoji: $('resEmoji'),
  resTitle: $('resTitle'),
  resScore: $('resScore'),
  resNote: $('resNote'),
  btnSound: $('btnSound'),
  toast: $('toast'),
  btnFsMenu: $('btnFsMenu'),
  btnFsHud: $('btnFsHud'),
  fsHint: $('fsHint'),
  fsOk: $('fsOk'),
  btnLobby: $('btnLobby'),
  ovLobby: $('ovLobby'),
  lobbyList: $('lobbyList'),
  lobbyEmpty: $('lobbyEmpty'),
  serveCue: $('serveCue'),
  powerActs: $('powerActs'),
  powerFill: $('powerFill'),
  powerBar: $('powerBar'),
  powerLabel: $('powerLabel'),
};

const sfx = new Sfx();

const lobby = new Lobby((rooms) => {
  if (!el.ovLobby.classList.contains('hidden')) renderLobby(rooms);
});

let view = null;
let bg = null;
let mode = 'menu'; // menu | solo | online
let paused = false;
let solo = null;
let bot = null;
let world = emptyWorld();
let fx = new Fx();
let shake = 0;
let trailClock = 0;
let resultShown = false;
let banner = null;

const S = {
  input: { mx: 0, jump: false },
  names: ['You', 'Rival'],
};

const ui = {
  playing: false,
  stick: { active: false, ox: 0, oy: 0, mx: 0 },
  jumpPress: 0,
};

const keys = { l: false, r: false };
const power = { shown: 0, energy: 0 };

const p2p = new P2P();
let p2pHosting = false;
let pendingRoom = '';
let hostName = 'Player';
let guestName = 'Rival';
let hostTick = 0;
let hostEv = [];
const remote = { input: { mx: 0, jump: false }, ack: 0 };

/* ---------------------------------------------------------------- world */

function emptyWorld() {
  return {
    players: [
      {
        side: 0,
        x: SPAWN[0],
        y: 0,
        vx: 0,
        vy: 0,
        onGround: true,
        anim: 0,
        hitAnim: 0,
        invis: 0,
        energy: 0,
      },
      {
        side: 1,
        x: SPAWN[1],
        y: 0,
        vx: 0,
        vy: 0,
        onGround: true,
        anim: 0,
        hitAnim: 0,
        invis: 0,
        energy: 0,
      },
    ],
    extra: [],
    ball: { x: NET_X, y: 300, spin: 0, fire: 0 },
    trail: [],
    score: [0, 0],
    phase: 'play',
    phaseT: 0,
    server: 0,
    winner: -1,
    banner: null,
  };
}

function syncFromSolo() {
  for (let i = 0; i < 2; i++) {
    const sp = solo.players[i];
    const wp = world.players[i];
    wp.x = sp.x;
    wp.y = sp.y;
    wp.vx = sp.vx;
    wp.vy = sp.vy;
    wp.onGround = sp.onGround;
    wp.anim = sp.anim;
    wp.hitAnim = sp.hitAnim;
    wp.invis = sp.invisT;
    wp.energy = sp.energy;
  }
  world.ball.x = solo.ball.x;
  world.ball.y = solo.ball.y;
  world.ball.spin = solo.ball.spin;
  world.ball.fire = solo.ball.fire || 0;
  world.extra = solo.extra || [];
  world.score = solo.score;
  world.phase = solo.phase;
  world.phaseT = solo.phaseT;
  world.server = solo.server;
  world.winner = solo.winner;
}

/* ---------------------------------------------------------------- net */

const net = {
  ws: null,
  open: false,
  side: 0,
  code: '',
  names: ['You', 'Rival'],
  pred: null,
  pending: [],
  seq: 0,
  corr: { x: 0, y: 0 },
  ball: { x: NET_X, y: 300 },
  ballT: { x: NET_X, y: 300 },
  ballV: { x: 0, y: 0 },
  opp: { x: SPAWN[1], y: 0, vx: 0 },
  oppT: { x: SPAWN[1], y: 0, vx: 0 },
  anim: [
    { anim: 0, hitAnim: 0 },
    { anim: 0, hitAnim: 0 },
  ],
  phase: 'play',
  lastSend: 0,
  jumpQueued: false,
  lastSnap: 0,
  intentional: false,
  mine: { energy: 0, invis: 0 },
  oppInfo: { energy: 0, invis: 0 },
  extra: [],
  extraT: [],
  ballFire: 0,
};

function wsUrl() {
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  return `${proto}://${location.host}/ws`;
}

function disconnect() {
  if (net.ws) {
    net.intentional = true;
    try {
      if (net.ws.readyState === 1) net.ws.send(JSON.stringify({ t: 'bye' }));
      net.ws.close();
    } catch {}
  }
  net.ws = null;
  net.open = false;
  net.connected = false;
  net.pred = null;
  net.pending = [];
  p2p.onMsg = null;
  p2p.onClose = null;
  p2p.onError = null;
  try {
    p2p.send({ t: 'bye' });
  } catch {}
  p2p.destroy();
  p2pHosting = false;
}

function connect(roomCode, name) {
  disconnect();
  net.intentional = false;
  S.names[0] = name || 'Player';
  const ws = new WebSocket(wsUrl());
  net.ws = ws;
  net.open = false;

  ws.onopen = () => {
    net.open = true;
    try {
      ws.send(JSON.stringify({ t: 'hello', room: roomCode || '', name: name || 'Player' }));
    } catch {}
    toast(t('connecting'));
  };

  ws.onmessage = (e) => {
    let m;
    try {
      m = JSON.parse(e.data);
    } catch {
      return;
    }
    onNet(m);
  };

  ws.onclose = () => {
    net.open = false;
    if (!net.intentional && mode === 'online') {
      toast(t('connLost'));
      goMenu();
    }
  };
  ws.onerror = () => {};
}

function send(obj) {
  if (IS_WS) {
    if (net.ws && net.ws.readyState === 1) {
      try {
        net.ws.send(JSON.stringify(obj));
      } catch {}
    }
  } else if (p2p.ready) {
    p2p.send(obj);
  }
}

function onNet(m) {
  switch (m.t) {
    case 'welcome': {
      net.side = m.side;
      net.code = m.code;
      net.names = m.names;
      showWait(m.code);
      break;
    }
    case 'peer': {
      net.names = m.names;
      S.names = m.names.slice();
      toast(t('peerJoined'));
      break;
    }
    case 'start': {
      startOnline(m);
      break;
    }
    case 's': {
      onSnapshot(m);
      break;
    }
    case 'emoji': {
      const p = world.players[m.s];
      if (p) fx.emoji(m.s, p.x, p.y + 150, m.e);
      sfx.pop();
      break;
    }
    case 'left': {
      toast(t('peerLeft'));
      break;
    }
    case 'menu': {
      if (mode === 'online') goMenu();
      break;
    }
    case 'full': {
      toast(t('roomFull'));
      goMenu();
      break;
    }
    case 'error': {
      toast(m.msg || t('connLost'));
      break;
    }
  }
}

/* ---------------------------------------------------------------- matches */

function startSolo(opts = {}) {
  const host = !!opts.host;
  sfx.init();
  sfx.click();
  mode = 'solo';
  paused = false;
  p2pHosting = host;
  solo = createState(0);
  bot = host ? null : createBot(0.62, 1);
  S.names = opts.names || (host ? [hostName, guestName] : [t('you'), t('botName')]);
  remote.input.mx = 0;
  remote.input.jump = false;
  remote.ack = 0;
  hostEv = [];
  hostTick = 0;
  S.input.mx = 0;
  S.input.jump = false;
  world = emptyWorld();
  syncFromSolo();
  fx = new Fx();
  shake = 0;
  power.shown = 0;
  resultShown = false;
  showMatchUi();
  setNames();
  setScore([0, 0], false);
  banner = { text: t('bannerMatch'), life: 1.3 };
  hint(
    host ? t('hintHost') : t('hintStick'),
    3600,
  );
}

function startOnline(m) {
  sfx.init();
  lobby.clearRoom();
  mode = 'online';
  paused = false;
  net.side = m.side;
  S.names = (m.names || net.names || []).slice();
  net.names = S.names.slice();
  net.pred = null;
  net.pending = [];
  net.seq = 0;
  net.corr = { x: 0, y: 0 };
  net.ballT = { x: -9999, y: -9999 };
  net.ball = { x: NET_X, y: 300 };
  net.oppT = { x: SPAWN[1 - m.side], y: 0, vx: 0 };
  net.opp = { x: SPAWN[1 - m.side], y: 0, vx: 0 };
  net.anim = [
    { anim: 0, hitAnim: 0 },
    { anim: 0, hitAnim: 0 },
  ];
  net.phase = 'play';
  net.lastSnap = 0;
  net.mine = { energy: 0, invis: 0 };
  net.oppInfo = { energy: 0, invis: 0 };
  net.extra = [];
  net.extraT = [];
  net.ballFire = 0;
  net.connected = true;
  S.input.mx = 0;
  S.input.jump = false;
  world = emptyWorld();
  fx = new Fx();
  shake = 0;
  power.shown = 0;
  resultShown = false;
  showMatchUi();
  setNames();
  setScore([0, 0], false);
  banner = { text: t('bannerMatch'), life: 1.3 };
  hint(m.side === 0 ? t('hintLeft') : t('hintRight'), 3000);
}

function showMatchUi() {
  el.menu.classList.add('hidden');
  el.result.classList.add('hidden');
  el.pause.classList.add('hidden');
  el.hud.classList.remove('hidden');
  ui.playing = true;
  document.body.classList.add('playing');
  document.body.classList.remove('rotate-ok');
}

function goMenu() {
  lobby.clearRoom();
  disconnect();
  mode = 'menu';
  paused = false;
  ui.playing = false;
  el.hud.classList.add('hidden');
  el.result.classList.add('hidden');
  el.pause.classList.add('hidden');
  el.menu.classList.remove('hidden');
  el.cardMain.classList.remove('hidden');
  el.cardWait.classList.add('hidden');
  el.cardJoin.classList.add('hidden');
  document.body.classList.remove('playing', 'rotate-ok');
  world = emptyWorld();
  fx = new Fx();
  shake = 0;
  banner = null;
  power.shown = 0;
  el.matchHint.classList.remove('show');
}

/* ---------------------------------------------------------------- p2p hosting */

async function createRoomP2P(name) {
  hostName = name;
  toast(t('creating'), 2500);
  for (let i = 0; i < 5; i++) {
    const code = randomCode(5);
    try {
      await p2p.host(code);
      p2p.onMsg = onHostMsg;
      p2p.onClose = onPeerClosed;
      p2p.onError = (e) => console.warn('p2p', e && e.type);
      p2pHosting = true;
      showWait(code);
      return;
    } catch (e) {
      if (e && (e.type === 'unavailable-id' || String(e).includes('unavailable'))) continue;
      console.warn(e);
      toast(t('createFail'));
      goMenu();
      return;
    }
  }
  toast(t('createFailRetry'));
  goMenu();
}

async function joinRoomP2P(code, name) {
  guestName = name;
  toast(t('connecting'), 6000);
  try {
    await p2p.join(code);
    p2p.onMsg = (m) => onNet(m);
    p2p.onClose = onPeerClosed;
    p2p.onError = (e) => console.warn('p2p', e && e.type);
    p2p.send({ t: 'hello', name });
  } catch (e) {
    console.warn(e);
    toast(t('joinFail'));
    goMenu();
  }
}

function onHostMsg(m) {
  if (!m || typeof m !== 'object') return;
  switch (m.t) {
    case 'hello': {
      guestName = String(m.name || 'Rival').slice(0, 16) || 'Rival';
      startHostMatch();
      break;
    }
    case 'i': {
      const mx = Number(m.mx);
      remote.input.mx = Number.isFinite(mx) ? Math.max(-1, Math.min(1, mx)) : 0;
      if (m.j) remote.input.jump = true;
      const a = Number(m.q);
      if (Number.isFinite(a)) remote.ack = Math.max(remote.ack, a | 0);
      break;
    }
    case 'serve': {
      if (solo && solo.phase === 'serve' && solo.server === 1) releaseServe(solo);
      break;
    }
    case 'ability': {
      if (solo && mode === 'solo') useAbility(solo, 1, String(m.a || ''));
      break;
    }
    case 'emoji': {
      const p = world.players[1];
      const e2 = String(m.e || '').slice(0, 4);
      if (p) fx.emoji(1, p.x, p.y + 150, e2);
      sfx.pop();
      break;
    }
    case 'rematch': {
      if (solo && solo.phase === 'over') startHostMatch();
      break;
    }
    case 'bye': {
      toast(t('peerLeft'));
      goMenu();
      break;
    }
  }
}

function startHostMatch() {
  lobby.clearRoom();
  startSolo({ host: true, names: [hostName, guestName] });
  p2p.send({ t: 'start', side: 1, names: [hostName, guestName] });
}

function onPeerClosed() {
  if (mode === 'menu') return;
  toast(t('peerDisc'));
  goMenu();
}

function setNames() {
  el.name0.textContent = S.names[0] || 'Player 1';
  el.name1.textContent = S.names[1] || 'Player 2';
}

function setScore(sc, bump = true) {
  const a = String(sc[0]);
  const b = String(sc[1]);
  const changed0 = el.score0.textContent !== a;
  const changed1 = el.score1.textContent !== b;
  el.score0.textContent = a;
  el.score1.textContent = b;
  if (bump && changed0) bumpEl(el.score0);
  if (bump && changed1) bumpEl(el.score1);
}

function bumpEl(node) {
  node.classList.remove('bump');
  void node.offsetWidth;
  node.classList.add('bump');
}

let hintTimer = 0;
function hint(text, ms = 2600) {
  el.matchHint.textContent = text;
  el.matchHint.classList.add('show');
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => el.matchHint.classList.remove('show'), ms);
}

function toast(msg, ms = 2200) {
  el.toast.textContent = msg;
  el.toast.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.toast.classList.remove('show'), ms);
}

/* ---------------------------------------------------------------- snapshot */

function onSnapshot(m) {
  if (mode !== 'online') return;
  net.snap = m;
  net.lastSnap = performance.now();
  net.phase = m.ph;

  const my = net.side;
  const ap = m.p[my];
  if (!net.pred) {
    net.pred = createPlayer(my);
    net.pred.x = ap[0];
    net.pred.y = ap[1];
  }
  const prevX = net.pred.x;
  const prevY = net.pred.y;

  net.pred.x = ap[0];
  net.pred.y = ap[1];
  net.pred.vx = ap[2];
  net.pred.vy = ap[3];
  net.pred.onGround = !!ap[4];
  net.pred.side = my;

  net.pending = net.pending.filter((e) => e.q > m.a);
  for (const e of net.pending) {
    updatePlayer(net.pred, { mx: e.mx, jump: e.j }, DT, null);
  }

  const dx = prevX - net.pred.x;
  const dy = prevY - net.pred.y;
  if (Math.abs(dx) < 140 && Math.abs(dy) < 140) {
    net.corr.x = dx;
    net.corr.y = dy;
  } else {
    net.corr.x = 0;
    net.corr.y = 0;
  }

  const op = m.p[1 - my];
  net.oppT.x = op[0];
  net.oppT.y = op[1];
  net.oppT.vx = op[2];
  net.mine.energy = ap[5] || 0;
  net.mine.invis = ap[6] || 0;
  net.oppInfo.energy = op[5] || 0;
  net.oppInfo.invis = op[6] || 0;
  net.extraT = (m.xb || []).map((b) => ({ x: b[0], y: b[1], vx: b[2], vy: b[3], spin: b[4] }));
  if (net.extra.length !== net.extraT.length) {
    net.extra = net.extraT.map((b) => ({ ...b }));
  }
  net.ballFire = m.b[4] || 0;
  world.server = m.srv;
  world.phaseT = m.pt;

  const b = m.b;
  const jumpDist = Math.hypot(b[0] - net.ballT.x, b[1] - net.ballT.y);
  if (jumpDist > 320 || net.ballT.x < -1000) {
    net.ball.x = b[0];
    net.ball.y = b[1];
    world.trail.length = 0;
  }
  net.ballT.x = b[0];
  net.ballT.y = b[1];
  net.ballV.x = b[2];
  net.ballV.y = b[3];

  if (m.sc[0] !== world.score[0] || m.sc[1] !== world.score[1]) {
    setScore(m.sc, true);
  }
  world.score = m.sc;
  world.winner = m.w;

  for (const ev of m.ev || []) handleEvent(ev);

  if (m.ph === 'over' && !resultShown) {
    const w = m.w;
    resultShown = true;
    setTimeout(() => showResult(w), 800);
  }
}

function showResult(winnerSide) {
  if (mode === 'menu') return;
  const mySide = mode === 'solo' ? 0 : net.side;
  const won = winnerSide === mySide;
  ui.playing = false;
  el.hud.classList.add('hidden');
  el.resEmoji.textContent = won ? '🏆' : '💔';
  el.resTitle.textContent = won ? t('resultWin') : t('resultLose');
  el.resScore.textContent = `${world.score[0]} : ${world.score[1]}`;
  el.resNote.textContent =
    mode === 'solo' && !p2pHosting ? t('resNoteBot') : t('resNoteOnline');
  el.result.classList.remove('hidden');
  document.body.classList.remove('playing');
  if (won) {
    sfx.win();
    fx.celebrate();
    shake = 7;
  } else {
    sfx.lose();
  }
}

/* ---------------------------------------------------------------- events */

function handleEvent(ev) {
  switch (ev.k) {
    case 'hit': {
      const power = ev.sp ? 1 : 0.55;
      const fire = !!ev.f;
      const ghost = !!ev.g;
      const col = fire ? '255,150,60' : ghost ? '140,240,255' : ev.sp ? '255,205,110' : '255,255,255';
      fx.ring(ev.x, ev.y, col, ev.sp ? 56 : 42);
      fx.spark(ev.x, ev.y, fire ? 26 : ev.sp ? 18 : 10, col);
      if (fire) {
        for (let i = 0; i < 8; i++) fx.sand(ev.x, Math.max(20, ev.y - 30), 1, 0.5);
      }
      sfx.hit(power);
      shake = Math.max(shake, fire ? 14 : ev.sp ? 11 : 5);
      fx.flash = Math.max(fx.flash, fire ? 0.6 : ev.sp ? 0.45 : 0.2);
      if (net.anim[ev.s]) net.anim[ev.s].hitAnim = 0.3;
      break;
    }
    case 'jump': {
      sfx.jump();
      fx.sand(ev.x, 0, 7, 0.5);
      break;
    }
    case 'planding': {
      fx.sand(ev.x, 0, 9, 0.55);
      break;
    }
    case 'net': {
      sfx.net();
      fx.netWobble = 1;
      fx.sand(ev.x, Math.max(0, ev.y - 30), 6, 0.45);
      break;
    }
    case 'land': {
      fx.sand(ev.x, 0, 30, 1.4);
      fx.ring(ev.x, 6, '255,236,180', 76);
      shake = Math.max(shake, 9);
      sfx.land();
      break;
    }
    case 'point': {
      const mySide = mode === 'solo' ? 0 : net.side;
      const good = ev.s === mySide;
      if (mode === 'solo') {
        banner = {
          text: good ? t('bannerPoint') : p2pHosting ? t('bannerRival') : t('bannerBot'),
          life: 1.5,
        };
      } else {
        banner = { text: good ? t('bannerPoint') : t('bannerRival'), life: 1.5 };
      }
      if (ev.sc) {
        setScore(ev.sc, true);
        world.score = ev.sc;
      }
      sfx.point(good);
      if (good) fx.spark(NET_X, 320, 14, '255,220,140');
      break;
    }
    case 'block': {
      fx.ring(ev.x, ev.y, '120,235,255', 64);
      fx.spark(ev.x, ev.y, 16, '140,240,255');
      fx.text(ev.x, ev.y + 40, t('fxEnergy'), '#7de8ff', 20);
      shake = Math.max(shake, 8);
      sfx.block();
      break;
    }
    case 'ability': {
      const p = world.players[ev.s];
      const px = p ? p.x : ev.x;
      if (ev.a === 'fire') {
        fx.ring(px, 150, '255,160,70', 90);
        fx.spark(px, 150, 22, '255,150,60');
        fx.text(px, 200, t('fxFire'), '#ffb347', 26);
      } else if (ev.a === 'invis') {
        fx.ring(px, 90, '190,160,255', 80);
        fx.spark(px, 100, 16, '200,170,255');
        fx.text(px, 200, t('fxInvis'), '#c9a6ff', 24);
      } else {
        fx.ring(px, 90, '120,235,255', 84);
        fx.spark(px, 100, 16, '140,240,255');
        fx.text(px, 200, t('fxClone'), '#7de8ff', 24);
      }
      sfx.power(ev.a);
      break;
    }
    case 'over': {
      break;
    }
  }
}

/* ---------------------------------------------------------------- loop */

function fixedStep(dt) {
  if (mode === 'solo') {
    if (paused) return;
    const second = p2pHosting ? remote.input : botInput(solo, bot, dt);
    const ev = step(solo, [S.input, second], dt);
    syncFromSolo();
    for (const e of ev) handleEvent(e);
    if (p2pHosting) {
      hostEv.push(...ev);
      hostTick++;
      if (hostTick % 2 === 0) {
        const snap = makeSnapshot(solo, remote.ack);
        snap.ev = hostEv;
        p2p.send(snap);
        hostEv = [];
      }
    }
    if (solo.phase === 'serve' && solo.server === 1 && !p2pHosting) {
      botServeT -= dt;
      if (botServeT <= 0) {
        releaseServe(solo);
        botServeT = 1.1;
      }
    } else if (solo.phase !== 'serve') {
      botServeT = 1.1;
    }
    if (solo.phase === 'over' && !resultShown) {
      resultShown = true;
      setTimeout(() => showResult(solo.winner), 700);
    }
  } else if (mode === 'online') {
    if (paused) return;
    const live = net.phase === 'play' || net.phase === 'serve';
    const inp = {
      mx: live ? S.input.mx : 0,
      jump: live ? S.input.jump : false,
    };
    S.input.jump = false;
    net.seq++;
    net.pending.push({ q: net.seq, mx: inp.mx, j: inp.jump });
    if (net.pending.length > 300) net.pending.splice(0, net.pending.length - 300);
    if (!net.pred) net.pred = createPlayer(net.side);
    updatePlayer(net.pred, inp, dt, null);
  }
}

function updateVisual(dt, now) {
  // shake decay
  shake *= Math.pow(0.0025, dt);
  if (shake < 0.15) shake = 0;
  if (ui.jumpPress > 0) ui.jumpPress = Math.max(0, ui.jumpPress - dt);
  if (banner) {
    banner.life -= dt;
    if (banner.life <= 0) banner = null;
  }

  if (mode === 'menu') {
    const t = now / 1000;
    world.players[0].vx = 0;
    world.players[1].vx = 0;
    world.players[0].anim = t * 1.6;
    world.players[1].anim = t * 1.6 + 1.2;
    world.ball.x = NET_X + Math.sin(t * 0.62) * 270;
    world.ball.y = 235 + Math.abs(Math.sin(t * 0.85)) * 130;
    world.ball.spin = t * 1.1;
    world.banner = null;
  } else if (mode === 'solo') {
    world.banner = banner;
  } else if (mode === 'online') {
    world.banner = banner;
    const my = net.side;
    const other = 1 - my;
    const pr = net.pred;
    if (pr) {
      const wp = world.players[my];
      wp.x = pr.x + net.corr.x;
      wp.y = Math.max(0, pr.y + net.corr.y);
      wp.vx = pr.vx;
      wp.vy = pr.vy;
      wp.onGround = pr.onGround;
      wp.anim = pr.anim;
      wp.hitAnim = net.anim[my].hitAnim;
    }
    const k = Math.exp(-dt * 15);
    net.corr.x *= k;
    net.corr.y *= k;
    world.players[my].invis = net.mine.invis;
    world.players[my].energy = net.mine.energy;

    const opw = world.players[other];
    const s = 1 - Math.exp(-dt * 16);
    opw.x += (net.oppT.x - opw.x) * s;
    opw.y += (net.oppT.y - opw.y) * s;
    opw.vx = net.oppT.vx;
    opw.onGround = net.oppT.y <= 0.5;
    opw.invis = net.oppInfo.invis;
    opw.energy = net.oppInfo.energy;
    net.anim[other].anim += Math.abs(net.oppT.vx) * dt * 0.03;
    opw.anim = net.anim[other].anim;
    net.anim[other].hitAnim = Math.max(0, net.anim[other].hitAnim - dt);
    net.anim[my].hitAnim = Math.max(0, net.anim[my].hitAnim - dt);

    const bs = 1 - Math.exp(-dt * 30);
    net.ball.x += (net.ballT.x - net.ball.x) * bs;
    net.ball.y += (net.ballT.y - net.ball.y) * bs;
    world.ball.x = net.ball.x;
    world.ball.y = net.ball.y;
    world.ball.fire = net.ballFire;
    if (net.extra.length !== net.extraT.length) {
      net.extra = net.extraT.map((b) => ({ ...b }));
    }
    const exK = 1 - Math.exp(-dt * 34);
    for (let i = 0; i < net.extra.length; i++) {
      const r = net.extra[i];
      const tg = net.extraT[i];
      if (!tg) continue;
      r.x += (tg.x - r.x) * exK;
      r.y += (tg.y - r.y) * exK;
      r.vx = tg.vx;
      r.vy = tg.vy;
      r.spin = tg.spin;
    }
    world.extra = net.extra;
    world.ball.spin += (net.ballV.x * 0.0016 + Math.abs(net.ballV.y) * 0.0006) * dt * 60;
  }

  // serve hover + hud
  if (world.phase === 'serve') {
    world.ball.y += Math.sin(now * 0.005) * 6;
  }
  updateHudState(dt);

  // trail
  trailClock += dt;
  if (trailClock >= 0.016) {
    trailClock = 0;
    const b = world.ball;
    const last = world.trail[world.trail.length - 1];
    if (!last || Math.hypot(b.x - last.x, b.y - last.y) > 6) {
      world.trail.push({ x: b.x, y: b.y });
      if (world.trail.length > 9) world.trail.shift();
    }
  }

  // input pump
  if (mode === 'online' && net.connected) {
    if (now - net.lastSend > 32 || net.jumpQueued) {
      net.lastSend = now;
      send({ t: 'i', q: net.seq, mx: S.input.mx, j: net.jumpQueued });
      net.jumpQueued = false;
    }
  }
}

function draw(now) {
  if (!view || !bg) return;
  render(ctx, view, bg, world, fx, ui, now, shake);
}

function myEnergy() {
  if (mode === 'solo') return solo ? solo.players[0].energy : 0;
  if (mode === 'online') return net.mine.energy;
  return 0;
}

function canServe() {
  if (!ui.playing || paused) return false;
  if (mode === 'solo') return !!solo && solo.phase === 'serve' && solo.server === 0;
  if (mode === 'online') return net.phase === 'serve' && world.server === net.side;
  return false;
}

function doServe() {
  if (!canServe()) return;
  sfx.click();
  el.serveCue.classList.add('hidden');
  if (mode === 'solo') releaseServe(solo);
  else send({ t: 'serve' });
}

function usePower(kind) {
  if (!ui.playing || paused) return;
  if (kind === 'clone') {
    const ph = mode === 'solo' ? (solo ? solo.phase : 'play') : net.phase;
    if (ph !== 'play') {
      toast(t('cloneServe'));
      return;
    }
  }
  if (mode === 'solo') {
    if (useAbility(solo, 0, kind)) sfx.pop();
  } else {
    send({ t: 'ability', a: kind });
    sfx.pop();
  }
  el.powerActs.classList.add('hidden');
}

function updateHudState(dt) {
  const playing = ui.playing && mode !== 'menu';
  const energy = playing ? myEnergy() : 0;
  power.energy = energy;
  power.shown += (energy - power.shown) * Math.min(1, dt * 9);
  if (power.shown < 0.3) power.shown = 0;
  el.powerFill.style.width = `${power.shown.toFixed(1)}%`;
  const ready = playing && !paused && energy >= 100;
  el.powerActs.classList.toggle('hidden', !ready);
  el.powerBar.classList.toggle('ready', ready);
  el.powerLabel.classList.toggle('ready', ready);
  el.powerLabel.textContent = ready
    ? t('chooseAbility')
    : energy >= 100
      ? t('energyReady')
      : t('energy');
  el.serveCue.classList.toggle('hidden', !(playing && !paused && canServe()));
}

let lastT = performance.now();
let acc = 0;
let botServeT = 1.1;

function frame(now) {
  requestAnimationFrame(frame);
  if (
    view &&
    (Math.abs(window.innerWidth - view.w) > 1 || Math.abs(window.innerHeight - view.h) > 1)
  ) {
    resize();
  }
  const dt = Math.min(0.08, Math.max(0, (now - lastT) / 1000));
  lastT = now;
  acc += dt;
  let guard = 0;
  while (acc >= DT && guard < 5) {
    fixedStep(DT);
    acc -= DT;
    guard++;
  }
  if (guard >= 5) acc = 0;
  fx.update(dt);
  updateVisual(dt, now);
  draw(now);
}

/* ---------------------------------------------------------------- input */

let movePointer = null;

function queueJump() {
  if (!ui.playing || paused) return;
  S.input.jump = true;
  if (mode === 'online') net.jumpQueued = true;
}

function onDown(e) {
  sfx.init();
  if (!ui.playing || paused) return;
  e.preventDefault();
  if (canServe()) {
    doServe();
    return;
  }
  if (e.clientX < window.innerWidth * 0.5) {
    movePointer = e.pointerId;
    ui.stick.active = true;
    ui.stick.ox = e.clientX;
    ui.stick.oy = e.clientY;
    ui.stick.mx = 0;
    try {
      cv.setPointerCapture(e.pointerId);
    } catch {}
  } else {
    queueJump();
    ui.jumpPress = 0.18;
  }
}

function onMove(e) {
  if (e.pointerId !== movePointer) return;
  const dx = e.clientX - ui.stick.ox;
  const mx = clamp(dx / 58, -1, 1);
  ui.stick.mx = mx;
  S.input.mx = Math.abs(mx) < 0.14 ? 0 : mx;
}

function endMove(e) {
  if (e.pointerId !== movePointer) return;
  movePointer = null;
  ui.stick.active = false;
  ui.stick.mx = 0;
  S.input.mx = 0;
  keysToInput();
}

function keysToInput() {
  if (ui.stick.active) return;
  S.input.mx = (keys.r ? 1 : 0) - (keys.l ? 1 : 0);
}

/* ---------------------------------------------------------------- fullscreen */

const isIOS =
  /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

function isStandalone() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches ||
    navigator.standalone === true
  );
}

function fsElement() {
  return document.fullscreenElement || document.webkitFullscreenElement || null;
}

function canNativeFs() {
  const el = document.documentElement;
  return !!(el.requestFullscreen || el.webkitRequestFullscreen);
}

async function toggleFullscreen() {
  sfx.init();
  if (fsElement()) {
    try {
      if (document.exitFullscreen) await document.exitFullscreen();
      else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
    } catch {}
    return;
  }
  if (isStandalone()) {
    toast(t('fsAlready'));
    return;
  }
  if (!canNativeFs()) {
    if (isIOS) showFsHint();
    else toast(t('fsUnavailable'));
    return;
  }
  try {
    const el = document.documentElement;
    if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' });
    else el.webkitRequestFullscreen();
    try {
      if (screen.orientation && screen.orientation.lock) {
        screen.orientation.lock('landscape').catch(() => {});
      }
    } catch {}
  } catch {
    if (isIOS) showFsHint();
    else toast(t('fsUnavailable'));
  }
}

function showFsHint() {
  if (isStandalone()) {
    toast(t('fsAlready'));
    return;
  }
  try {
    localStorage.setItem('vb.fsHint', '1');
  } catch {}
  el.fsHint.classList.remove('hidden');
}

function autoFullscreen() {
  if (isStandalone()) return;
  if (!window.matchMedia('(pointer: coarse)').matches) return;
  // iPhone cannot go fullscreen inside a tab; the ⛶ button shows the
  // "Add to Home Screen" instructions instead of interrupting a match.
  if (isIOS) return;
  toggleFullscreen();
}

function isTypingTarget(t) {
  return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
}

window.addEventListener('keydown', (e) => {
  if (isTypingTarget(e.target)) return;
  sfx.init();
  if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
    queueJump();
    e.preventDefault();
    return;
  }
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
    keys.l = true;
    keysToInput();
    e.preventDefault();
  }
  if (e.code === 'ArrowRight' || e.code === 'KeyD') {
    keys.r = true;
    keysToInput();
    e.preventDefault();
  }
});

window.addEventListener('keyup', (e) => {
  if (isTypingTarget(e.target)) return;
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.l = false;
  if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.r = false;
  keysToInput();
});

/* ---------------------------------------------------------------- ui wiring */

function hideScreens() {
  el.menu.classList.add('hidden');
  el.result.classList.add('hidden');
  el.pause.classList.add('hidden');
}

function savedName() {
  try {
    return localStorage.getItem('vb.name') || '';
  } catch {
    return '';
  }
}
function rememberName(n) {
  try {
    localStorage.setItem('vb.name', n);
  } catch {}
}

function nameFromInput(node) {
  const v = (node.value || '').trim().slice(0, 16);
  return v || 'Player';
}

function showWait(code) {
  el.cardMain.classList.add('hidden');
  el.cardJoin.classList.add('hidden');
  el.cardWait.classList.remove('hidden');
  el.codeView.textContent = code;
  const url = new URL(location.href);
  url.searchParams.set('room', code);
  el.linkView.value = url.toString();
  sfx.click();
  if (!IS_WS) lobby.publishRoom(code, hostName || S.names[0] || 'Player');
}

function showJoinCard(code) {
  pendingRoom = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  el.joinCode.textContent = pendingRoom || '····';
  el.cardMain.classList.add('hidden');
  el.cardWait.classList.add('hidden');
  el.cardJoin.classList.remove('hidden');
  el.menu.classList.remove('hidden');
  el.inName2.value = savedName();
}

function openLobby() {
  sfx.init();
  el.ovLobby.classList.remove('hidden');
  renderLobby(lobby.snapshot());
  lobby.connect();
}

function closeLobby() {
  el.ovLobby.classList.add('hidden');
}

function renderLobby(rooms) {
  el.lobbyList.textContent = '';
  if (lobby.failed) {
    el.lobbyEmpty.textContent = t('lobbyUnavailable');
    el.lobbyEmpty.classList.remove('hidden');
    return;
  }
  if (!rooms.length) {
    el.lobbyEmpty.textContent = t(lobby.connected ? 'lobbyEmpty' : 'lobbyLooking');
    el.lobbyEmpty.classList.remove('hidden');
    return;
  }
  el.lobbyEmpty.classList.add('hidden');
  const now = Date.now();
  for (const r of rooms) {
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'lobby-row';

    const ava = document.createElement('span');
    ava.className = 'lobby-ava';
    ava.textContent = '🏐';

    const info = document.createElement('span');
    info.className = 'lobby-info';
    const nm = document.createElement('b');
    nm.textContent = r.name;
    const sub = document.createElement('small');
    const sec = Math.max(0, Math.round((now - r.ts) / 1000));
    const age = sec < 15 ? t('lobbyJustNow') : `${sec} ${t('lobbyAgo')}`;
    sub.textContent = `${r.code} · 1/2 · ${age}`;
    info.append(nm, sub);

    const go = document.createElement('span');
    go.className = 'lobby-go';
    go.textContent = t('lobbyJoin');

    row.append(ava, info, go);
    row.addEventListener('click', () => {
      closeLobby();
      showJoinCard(r.code);
    });
    el.lobbyList.appendChild(row);
  }
}

function copyLink() {
  const url = el.linkView.value;
  const done = () => toast(t('copied'));
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url).then(done).catch(() => fallbackCopy(url, done));
  } else {
    fallbackCopy(url, done);
  }
}

function fallbackCopy(text, done) {
  try {
    el.linkView.select();
    document.execCommand('copy');
    done();
  } catch {
    toast(t('copyManual'));
  }
}

function shareLink() {
  const url = el.linkView.value;
  if (navigator.share) {
    navigator
      .share({
        title: t('shareTitle'),
        text: t('shareText'),
        url,
      })
      .catch(() => {});
  } else {
    copyLink();
  }
}

const STORE = {
  get room() {
    try {
      return new URLSearchParams(location.search).get('room') || '';
    } catch {
      return '';
    }
  },
};

function setup() {
  const saved = savedName();
  el.inName.value = saved;
  el.inName2.value = saved;

  const room = (STORE.room || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (room) pendingRoom = room;

  $('btnCreate').addEventListener('click', () => {
    sfx.init();
    autoFullscreen();
    const name = nameFromInput(el.inName);
    rememberName(name);
    if (IS_WS) {
      toast(t('creating'), 1400);
      connect('', name);
    } else {
      createRoomP2P(name);
    }
  });

  $('btnBot').addEventListener('click', () => {
    autoFullscreen();
    const name = nameFromInput(el.inName);
    rememberName(name);
    startSolo();
  });

  el.btnLobby.addEventListener('click', openLobby);
  $('lobbyClose').addEventListener('click', closeLobby);
  $('lobbyCreate').addEventListener('click', () => {
    closeLobby();
    $('btnCreate').click();
  });
  $('lobbyRefresh').addEventListener('click', () => {
    lobby.refresh();
    renderLobby(lobby.snapshot());
  });

  $('btnJoin').addEventListener('click', () => {
    const code = normalizeCode(el.inCode.value);
    if (code.length < 3) {
      toast(t('enterCode'));
      el.inCode.focus();
      return;
    }
    const name = nameFromInput(el.inName);
    rememberName(name);
    autoFullscreen();
    if (IS_WS) connect(code, name);
    else joinRoomP2P(code, name);
  });

  $('btnAccept').addEventListener('click', () => {
    const name = nameFromInput(el.inName2);
    rememberName(name);
    autoFullscreen();
    if (IS_WS) connect(pendingRoom, name);
    else joinRoomP2P(pendingRoom, name);
  });

  $('btnHome').addEventListener('click', () => {
    el.cardJoin.classList.add('hidden');
    el.cardMain.classList.remove('hidden');
    if (history.replaceState) history.replaceState(null, '', location.pathname);
  });

  $('btnCopy').addEventListener('click', copyLink);
  $('btnShare').addEventListener('click', shareLink);
  $('btnCancel').addEventListener('click', () => {
    goMenu();
  });
  $('btnRotateOk').addEventListener('click', () => {
    document.body.classList.add('rotate-ok');
  });

  const CYR = {
    А: 'A', В: 'B', С: 'C', Е: 'E', Н: 'H', К: 'K', М: 'M', О: 'O',
    Р: 'P', Т: 'T', Х: 'X', У: 'Y', З: '3', Б: 'B', Г: 'G', Д: 'D',
    Ж: 'J', И: 'I', Й: 'J', Л: 'L', П: 'P', Ф: 'F', Ц: 'C', Ч: '4',
    Ш: 'W', Щ: 'W', Ъ: '', Ы: 'Y', Ь: '', Э: 'E', Ю: 'U', Я: 'R',
  };
  const normalizeCode = (raw) =>
    [...String(raw || '').toUpperCase()]
      .map((ch) => (CYR[ch] != null ? CYR[ch] : ch))
      .join('')
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 6);

  el.inCode.addEventListener('input', () => {
    const v = normalizeCode(el.inCode.value);
    if (el.inCode.value !== v) el.inCode.value = v;
  });

  el.inCode.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      $('btnJoin').click();
    }
  });

  el.btnSound.addEventListener('click', () => {
    sfx.init();
    sfx.setOn(!sfx.on);
    el.btnSound.textContent = sfx.on ? '🔊' : '🔇';
    sfx.click();
  });
  el.btnSound.textContent = sfx.on ? '🔊' : '🔇';

  el.btnFsMenu.addEventListener('click', toggleFullscreen);
  el.btnFsHud.addEventListener('click', toggleFullscreen);
  el.fsOk.addEventListener('click', () => el.fsHint.classList.add('hidden'));

  $('btnLang').addEventListener('click', () => {
    setLang(getLang() === 'en' ? 'ru' : 'en');
    if (mode === 'solo' && !p2pHosting) {
      if (S.names[0] === 'You' || S.names[0] === 'Ты') S.names[0] = t('you');
      S.names[1] = t('botName');
      setNames();
    }
    if (mode === 'menu') S.names = [t('you'), t('rival')];
    if (!el.ovLobby.classList.contains('hidden')) renderLobby(lobby.snapshot());
    updateHudState(0);
    sfx.init();
    sfx.click();
  });

  el.serveCue.addEventListener('click', (e) => {
    e.stopPropagation();
    doServe();
  });

  el.powerActs.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-a]');
    if (!b) return;
    usePower(b.dataset.a);
  });

  $('btnPause').addEventListener('click', () => {
    sfx.init();
    if (mode === 'solo') paused = true;
    if (mode === 'online') send({ t: 'i', q: net.seq, mx: 0, j: false });
    S.input.mx = 0;
    ui.stick.active = false;
    el.pause.classList.remove('hidden');
  });
  $('btnResume').addEventListener('click', () => {
    paused = false;
    el.pause.classList.add('hidden');
  });
  $('btnLeave').addEventListener('click', () => {
    goMenu();
  });

  $('btnRematch').addEventListener('click', () => {
    el.result.classList.add('hidden');
    if (mode === 'solo') {
      if (p2pHosting) startHostMatch();
      else startSolo();
    } else if (mode === 'online') {
      send({ t: 'rematch' });
      toast(t('newMatch'), 1200);
    }
  });
  $('btnQuit').addEventListener('click', () => {
    goMenu();
  });

  $('emojiBar').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-e]');
    if (!b) return;
    const em = b.dataset.e;
    if (mode === 'online') {
      send({ t: 'emoji', e: em });
      if (!IS_WS) {
        const p = world.players[net.side];
        if (p) fx.emoji(net.side, p.x, p.y + 150, em);
        sfx.pop();
      }
    } else if (mode === 'solo') {
      const p = world.players[0];
      fx.emoji(0, p.x, p.y + 150, em);
      sfx.pop();
      if (p2pHosting) p2p.send({ t: 'emoji', s: 0, e: em });
    }
  });

  cv.addEventListener('pointerdown', onDown, { passive: false });
  cv.addEventListener('pointermove', onMove, { passive: false });
  cv.addEventListener('pointerup', endMove);
  cv.addEventListener('pointercancel', endMove);
  cv.addEventListener('lostpointercapture', endMove);
  cv.addEventListener('contextmenu', (e) => e.preventDefault());

  document.addEventListener(
    'pointerdown',
    () => {
      sfx.init();
    },
    { passive: true },
  );

  window.addEventListener('pagehide', () => lobby.clearRoom());
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 250));

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && mode === 'online') {
      send({ t: 'i', q: net.seq, mx: 0, j: false });
      S.input.mx = 0;
    }
  });
}

function resize() {
  view = computeView(cv);
  cv.width = Math.max(2, Math.round(view.w * view.dpr));
  cv.height = Math.max(2, Math.round(view.h * view.dpr));
  cv.style.width = `${view.w}px`;
  cv.style.height = `${view.h}px`;
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  bg = buildBackground(view);
}

/* ---------------------------------------------------------------- boot */

setup();
applyDom();
resize();
fx = new Fx();
world = emptyWorld();
requestAnimationFrame(frame);
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
if (STORE.room) showJoinCard(STORE.room);

// handy for debugging from the console
window.__vb = {
  get mode() {
    return mode;
  },
  get solo() {
    return solo;
  },
  get world() {
    return world;
  },
  net,
  power,
  usePower,
  doServe,
  startSolo,
  sfx,
  lobby,
  toggleFullscreen,
  showFsHint,
  isStandalone,
  tick(n = 60) {
    for (let i = 0; i < n; i++) fixedStep(DT);
  },
};
