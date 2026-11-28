import {
  W, H, BALL_R, PADDLE, WIN_SCORE,
  createState, step, takeEvents, botInput,
} from './sim.js';
import { createRenderer, CYAN, PINK } from './render.js';
import { sound } from './audio.js';
import { P2P, randomCode } from './p2p.js';
import { t, initLang, setLang, getLang } from './i18n.js';

const $ = (id) => document.getElementById(id);
const canvas = $('cv');
const renderer = createRenderer(canvas);
const p2p = new P2P();

const SCREENS = ['menu', 'wait', 'invite', 'result', 'disc'];
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const r1 = (v) => Math.round(v * 10) / 10;
const r2 = (v) => Math.round(v * 100) / 100;
const DEBUG = /[?&]debug=1/.test(location.search);
const log = (...args) => {
  if (DEBUG) console.info('[pong]', ...args);
};

/* ------------------------------------------------------------------ state */

let mode = 'menu'; // menu | bot | host | guest | dead
let mySide = 0;
let names = ['Player', 'Opponent'];
let hostName = 'Player';
let guestName = 'Opponent';
let hostCode = '';

let st = null;
let attract = createState(Math.random() < 0.5 ? 0 : 1);
let controlY = H / 2;
let guestInputY = 0.5;
let hostInputs = [{ y: 0.5 }, { y: 0.5 }];
let acc = 0;
let tick = 0;
let pendingEv = [];
let sendAcc = 0;

let guestLatest = null;
let guestSnaps = [];
let guestLocalY = H / 2;
let lastSnapAt = 0;
let lastSnapPhase = '';
let lastHostMsgAt = 0;
let lastGuestMsgAt = 0;

let resultShown = false;
let resultToken = 0;
let localReady = false;
let remoteReady = false;
let inviteCode = '';

const keys = new Set();
let dragging = false;
let activePointer = null;
let lastFrame = performance.now();
let toastTimer = 0;

/* ------------------------------------------------------------------ helpers */

function cleanName(value) {
  const s = String(value || '')
    .replace(/[<>\n\r\t]/g, '')
    .trim()
    .slice(0, 14);
  return s || t('defaultName');
}

function savedName() {
  try {
    return localStorage.getItem('pong.name') || '';
  } catch {
    return '';
  }
}

function rememberName(name) {
  try {
    localStorage.setItem('pong.name', cleanName(name));
  } catch {
    /* ignore */
  }
}

function roomLink(code) {
  const url = new URL(location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('room', code);
  return url.toString();
}

function toast(text, ms = 2600) {
  const el = $('toast');
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}

function showScreen(id) {
  for (const s of SCREENS) $(s).classList.toggle('hidden', s !== id);
  const tools = id === 'menu' || id === 'wait' || id === 'invite';
  $('topTools').classList.toggle('hidden', !tools);
}

function hideResult() {
  $('result').classList.add('hidden');
}

function hideScreens() {
  for (const s of SCREENS) $(s).classList.add('hidden');
  $('topTools').classList.add('hidden');
}

function refreshSoundBtn() {
  $('btnSound').textContent = sound.enabled ? '🔊' : '🔇';
}

let waitState = 'waiting';

function refreshWaitText() {
  $('waitText').textContent = t(waitState === 'connecting' ? 'opponentConnecting' : 'waiting');
}

function updateLangButton() {
  const btn = $('btnLang');
  btn.textContent = getLang() === 'en' ? 'RU' : 'EN';
  btn.title = t('language');
  btn.setAttribute('aria-label', t('language'));
}

function fsElement() {
  return document.fullscreenElement || document.webkitFullscreenElement || null;
}

function isStandalone() {
  return (
    (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
    window.navigator.standalone === true
  );
}

function isIOS() {
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

function updateFsButtons() {
  const active = !!fsElement();
  const icon = active ? '⤡' : '⤢';
  const label = t(active ? 'exitFullscreen' : 'fullscreen');
  for (const id of ['btnFull', 'btnFullGame']) {
    const btn = $(id);
    if (!btn) continue;
    btn.textContent = icon;
    btn.title = label;
    btn.setAttribute('aria-label', label);
  }
}

function requestFullscreen(silent = false) {
  log('request fullscreen', { silent, standalone: isStandalone(), hasApi: !!document.documentElement.requestFullscreen });
  if (isStandalone()) {
    if (!silent) toast(t('alreadyFullscreen'), 3000);
    return;
  }
  if (isIOS()) {
    if (!silent) toast(t('fsIos'), 5200);
    return;
  }
  const el = document.documentElement;
  const req = el.requestFullscreen || el.webkitRequestFullscreen;
  if (!req) {
    if (!silent) toast(t('fsIos'), 5200);
    return;
  }
  try {
    let settled = false;
    const fail = () => {
      if (settled) return;
      settled = true;
      if (!silent) toast(t('fsFailed'), 3000);
    };
    const timer = setTimeout(() => {
      if (!fsElement()) fail();
    }, 1800);
    const p = req.call(el);
    if (p && typeof p.then === 'function') {
      p.then(() => {
        settled = true;
        clearTimeout(timer);
      }).catch((err) => {
        clearTimeout(timer);
        log('fullscreen rejected', err && err.message);
        fail();
      });
    }
  } catch {
    if (!silent) toast(t('fsFailed'), 3000);
  }
}

function toggleFullscreen() {
  log('toggle fullscreen', !!fsElement());
  if (fsElement()) {
    const exit = document.exitFullscreen || document.webkitExitFullscreen;
    try {
      const p = exit.call(document);
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch {
      /* ignore */
    }
    return;
  }
  requestFullscreen(false);
}

function maybeAutoFullscreen() {
  // iOS Safari has no element fullscreen; Android/Chrome can hide the browser UI.
  if (!/Android/i.test(navigator.userAgent)) return;
  if (isStandalone() || fsElement()) return;
  requestFullscreen(true);
}

function refreshLangUI() {
  updateLangButton();
  refreshWaitText();
  updateFsButtons();
}

document.addEventListener('fullscreenchange', updateFsButtons);
document.addEventListener('webkitfullscreenchange', updateFsButtons);

function syncScores(sc) {
  if (!sc) return;
  const a = String(sc[0]);
  const b = String(sc[1]);
  if ($('s0').textContent !== a) $('s0').textContent = a;
  if ($('s1').textContent !== b) $('s1').textContent = b;
}

function setHud() {
  $('n0').textContent = names[0];
  $('n1').textContent = names[1];
  $('n0').title = names[0];
  $('n1').title = names[1];
  $('you0').classList.toggle('hidden', mySide !== 0);
  $('you1').classList.toggle('hidden', mySide !== 1);
}

function showGameChrome(withEmoji) {
  document.body.classList.add('playing');
  $('hud').classList.remove('hidden');
  $('emojiBar').classList.toggle('hidden', !withEmoji);
}

function hideGameChrome() {
  document.body.classList.remove('playing');
  $('hud').classList.add('hidden');
  $('emojiBar').classList.add('hidden');
}

/* ------------------------------------------------------------------ sound & input */

function initAudio() {
  sound.init();
}

document.addEventListener('pointerdown', initAudio, { once: true });
document.addEventListener('keydown', initAudio, { once: true });

function setControl(clientX, clientY) {
  if (mode !== 'bot' && mode !== 'host' && mode !== 'guest') return;
  controlY = renderer.pointToControl(clientX, clientY);
}

canvas.addEventListener('pointerdown', (e) => {
  if (mode !== 'bot' && mode !== 'host' && mode !== 'guest') return;
  dragging = true;
  activePointer = e.pointerId;
  try {
    canvas.setPointerCapture(e.pointerId);
  } catch {
    /* ignore */
  }
  setControl(e.clientX, e.clientY);
  e.preventDefault();
});

canvas.addEventListener('pointermove', (e) => {
  if (mode !== 'bot' && mode !== 'host' && mode !== 'guest') return;
  if (e.pointerType === 'mouse' || (dragging && e.pointerId === activePointer)) {
    setControl(e.clientX, e.clientY);
  }
});

function endPointer(e) {
  if (e.pointerId === activePointer) {
    dragging = false;
    activePointer = null;
  }
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('pointerleave', (e) => {
  if (e.pointerType === 'mouse') endPointer(e);
});

function updateKeys(dt) {
  if (mode !== 'bot' && mode !== 'host' && mode !== 'guest') return;
  const up = keys.has('ArrowUp') || keys.has('KeyW');
  const down = keys.has('ArrowDown') || keys.has('KeyS');
  const left = keys.has('ArrowLeft') || keys.has('KeyA');
  const right = keys.has('ArrowRight') || keys.has('KeyD');
  if (!up && !down && !left && !right) return;

  const orient = renderer.view.orient;
  if (orient === 'h') {
    controlY += (down - up) * PADDLE.speed * dt;
  } else {
    const d = (right ? 1 : 0) - (left ? 1 : 0);
    if (d) controlY += (orient === 'v0' ? d : -d) * PADDLE.speed * dt;
  }
  controlY = clamp(controlY, 0, H);
}

window.addEventListener('keydown', (e) => {
  const tag = document.activeElement ? document.activeElement.tagName : '';
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
    e.preventDefault();
  }
  if (e.code === 'Escape' && (mode === 'bot' || mode === 'host' || mode === 'guest')) {
    exitMatch();
    return;
  }
  keys.add(e.code);
});

window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => keys.clear());

/* ------------------------------------------------------------------ game events */

function handleEvents(evs) {
  for (const ev of evs) {
    if (!ev) continue;
    const side = ev.s === 1 ? 1 : 0;
    switch (ev.e) {
      case 'hit': {
        renderer.burst(ev.x, ev.y, side === 0 ? CYAN : PINK, 10, 250);
        renderer.kick(1.4);
        sound.play('hit', { rally: ev.r || 0 });
        break;
      }
      case 'wall': {
        renderer.burst(ev.x, ev.y, '#9bd6ff', 5, 150);
        sound.play('wall');
        break;
      }
      case 'serve': {
        sound.play('serve');
        break;
      }
      case 'score': {
        const color = side === 0 ? '34,211,238' : '244,114,182';
        renderer.burst(clamp(ev.x, 0, W), clamp(ev.y, 0, H), side === 0 ? CYAN : PINK, 30, 430);
        renderer.kick(8);
        renderer.flash(0.34, color);
        sound.play('score');
        break;
      }
      case 'win': {
        renderer.confetti();
        renderer.kick(14);
        renderer.flash(0.5, '255,255,255');
        sound.play(side === mySide ? 'win' : 'lose');
        break;
      }
      default:
        break;
    }
  }
}

/* ------------------------------------------------------------------ modes */

function resetMatchVars() {
  resultShown = false;
  resultToken += 1;
  localReady = false;
  remoteReady = false;
  acc = 0;
  tick = 0;
  pendingEv = [];
  sendAcc = 0;
  renderer.resetTrail();
}

function controlHint() {
  return renderer.view.orient === 'h' ? t('hintH') : t('hintV');
}

function startBot(name) {
  cleanupNet();
  log('start bot');
  maybeAutoFullscreen();
  mode = 'bot';
  mySide = 0;
  names = [cleanName(name), t('botName')];
  st = createState(Math.random() < 0.5 ? 0 : 1);
  st.timer = 2.0;
  controlY = H / 2;
  resetMatchVars();
  renderer.setSide(0);
  setHud();
  syncScores(st.scores);
  hideScreens();
  hideResult();
  showGameChrome(false);
  rememberName(names[0]);
  sound.play('start');
  toast(`🏓 ${controlHint()}`, 3800);
}

function startHostMatch() {
  mode = 'host';
  log('host match', hostName, guestName);
  lastGuestMsgAt = performance.now();
  mySide = 0;
  names = [hostName, guestName || t('opponent')];
  st = createState(Math.random() < 0.5 ? 0 : 1);
  st.timer = 1.9;
  guestInputY = 0.5;
  hostInputs = [{ y: controlY / H }, { y: guestInputY }];
  resetMatchVars();
  renderer.setSide(0);
  setHud();
  syncScores(st.scores);
  hideScreens();
  hideResult();
  showGameChrome(true);
  p2p.send({ t: 'welcome', names, side: 1, best: WIN_SCORE });
  sound.play('start');
  toast(`🏓 ${controlHint()}`, 3800);
}

function startGuestMatch(welcome) {
  mode = 'guest';
  log('guest match', welcome && welcome.names);
  lastHostMsgAt = performance.now();
  mySide = 1;
  if (welcome && Array.isArray(welcome.names) && welcome.names.length === 2) {
    names = [cleanName(welcome.names[0]), cleanName(welcome.names[1])];
  } else {
    names = [t('opponent'), t('defaultName')];
  }
  guestLatest = null;
  guestSnaps = [];
  guestLocalY = H / 2;
  controlY = H / 2;
  lastSnapPhase = '';
  lastSnapAt = 0;
  resetMatchVars();
  renderer.setSide(1);
  setHud();
  syncScores([0, 0]);
  hideScreens();
  hideResult();
  showGameChrome(true);
  sound.play('start');
  toast(`🏓 ${controlHint()}`, 3800);
}

function scheduleResult(winner, scores) {
  if (resultShown) return;
  resultShown = true;
  const token = ++resultToken;
  setTimeout(() => {
    if (token !== resultToken) return;
    if (mode !== 'bot' && mode !== 'host' && mode !== 'guest') return;
    const sc = mode === 'guest' && guestLatest ? guestLatest.sc : st ? st.scores : scores;
    showResult(winner, sc);
  }, 680);
}

function showResult(winner, sc) {
  const won = winner === mySide;
  $('resIcon').textContent = won ? '🏆' : '💔';
  $('resTitle').textContent = won ? t('wonTitle') : t('lostTitle');
  $('resTitle').classList.toggle('lose', !won);
  $('resScore').textContent = `${sc ? sc[0] : 0} : ${sc ? sc[1] : 0}`;
  $('btnRematch').classList.remove('hidden');
  $('btnRematch').disabled = false;
  $('btnRematch').textContent = mode === 'bot' ? t('oneMore') : t('rematch');
  $('resNote').textContent = '';

  if (mode === 'bot') {
    $('resSub').textContent = won ? t('botWonSub') : t('botLostSub');
  } else {
    $('resSub').textContent = won ? t('wonSub') : t('lostSub');
    if (remoteReady && !localReady) $('resNote').textContent = t('oppReadyNote');
  }
  showScreen('result');
}

/* ------------------------------------------------------------------ host loop */

function sendSnapshot() {
  if (!st || mode !== 'host') return;
  const b = st.ball;
  const payload = {
    t: 's',
    b: [r1(b.x), r1(b.y)],
    p: [r1(st.paddles[0].y), r1(st.paddles[1].y)],
    sc: [st.scores[0], st.scores[1]],
    ph: st.phase,
    tm: r2(st.timer),
    sv: st.server,
    w: st.winner,
    rl: st.rally,
  };
  if (pendingEv.length) {
    payload.ev = pendingEv.map((e) => ({
      e: e.e,
      s: e.s,
      x: r1(e.x || 0),
      y: r1(e.y || 0),
      r: e.r || 0,
      sp: r1(e.sp || 0),
    }));
  }
  p2p.send(payload);
  pendingEv = [];
}

function stepHost(dt) {
  acc = Math.min(acc + dt, 0.2);
  const FIXED = 1 / 60;
  let guard = 0;
  while (acc >= FIXED && guard < 8 && mode === 'host') {
    acc -= FIXED;
    guard += 1;
    hostInputs[0].y = clamp(controlY / H, 0, 1);
    hostInputs[1].y = clamp(guestInputY, 0, 1);
    step(st, hostInputs, FIXED);
    const evs = takeEvents(st);
    if (evs.length) {
      handleEvents(evs);
      pendingEv.push(...evs);
    }
    tick += 1;
    if (tick % 2 === 0) sendSnapshot();
    if (st.phase === 'over' && !resultShown) scheduleResult(st.winner, st.scores);
  }
  syncScores(st.scores);
}

/* ------------------------------------------------------------------ local bot loop */

function stepBot(dt) {
  acc = Math.min(acc + dt, 0.2);
  const FIXED = 1 / 60;
  let guard = 0;
  while (acc >= FIXED && guard < 8 && mode === 'bot') {
    acc -= FIXED;
    guard += 1;
    const i0 = { y: clamp(controlY / H, 0, 1) };
    const i1 = botInput(st, 1, 0.8);
    step(st, [i0, i1], FIXED);
    handleEvents(takeEvents(st));
    if (st.phase === 'over' && !resultShown) scheduleResult(st.winner, st.scores);
  }
  syncScores(st.scores);
}

/* ------------------------------------------------------------------ guest loop */

function updateGuest(dt) {
  const target = clamp(controlY, PADDLE.h / 2, H - PADDLE.h / 2);
  const max = PADDLE.speed * dt;
  guestLocalY += clamp(target - guestLocalY, -max, max);
  guestLocalY = clamp(guestLocalY, PADDLE.h / 2, H - PADDLE.h / 2);

  sendAcc += dt;
  if (sendAcc >= 1 / 30) {
    sendAcc = 0;
    p2p.send({ t: 'i', y: clamp(controlY / H, 0, 1) });
  }
}

function buildGuestView() {
  if (!guestLatest) return null;
  const now = performance.now();
  const latest = guestLatest;
  const ball = { x: latest.b[0], y: latest.b[1], r: BALL_R };
  let p0 = latest.p[0];

  if (latest.ph === 'play' && guestSnaps.length > 1) {
    const at = now - 75;
    let a = guestSnaps[0];
    let b = guestSnaps[guestSnaps.length - 1];
    for (let i = 0; i < guestSnaps.length - 1; i += 1) {
      if (guestSnaps[i].at <= at && guestSnaps[i + 1].at >= at) {
        a = guestSnaps[i];
        b = guestSnaps[i + 1];
        break;
      }
    }
    const span = Math.max(16, b.at - a.at);
    const k = clamp((at - a.at) / span, 0, 1);
    ball.x = a.d.b[0] + (b.d.b[0] - a.d.b[0]) * k;
    ball.y = a.d.b[1] + (b.d.b[1] - a.d.b[1]) * k;
    p0 = a.d.p[0] + (b.d.p[0] - a.d.p[0]) * k;
  }

  return {
    phase: latest.ph,
    timer: Math.max(0, latest.tm - (now - lastSnapAt) / 1000),
    server: latest.sv,
    scores: latest.sc,
    winner: latest.w,
    rally: latest.rl,
    ball,
    paddles: [{ y: p0 }, { y: guestLocalY - PADDLE.h / 2 }],
  };
}

/* ------------------------------------------------------------------ frame */

function checkLink(now) {
  if (!p2p.ready) return;
  if (mode === 'host' && lastGuestMsgAt && now - lastGuestMsgAt > 9000) {
    log('guest silent');
    onPeerLost('lost');
  } else if (mode === 'guest' && lastHostMsgAt && now - lastHostMsgAt > 9000) {
    log('host silent');
    onPeerLost('lost');
  }
}

function frame(now) {
  let dt = (now - lastFrame) / 1000;
  lastFrame = now;
  if (dt > 0.08) dt = 0.08;
  if (dt < 0) dt = 0;
  checkLink(now);
  updateKeys(dt);

  if (mode === 'menu') {
    if (attract.phase === 'over') attract = createState(Math.random() < 0.5 ? 0 : 1);
    const i0 = botInput(attract, 0, 0.72);
    const i1 = botInput(attract, 1, 0.72);
    step(attract, [i0, i1], dt);
    takeEvents(attract);
    renderer.draw(attract, { dim: 0.5 });
  } else if (mode === 'bot' && st) {
    stepBot(dt);
    renderer.draw(st);
  } else if (mode === 'host' && st) {
    stepHost(dt);
    renderer.draw(st);
  } else if (mode === 'guest') {
    updateGuest(dt);
    const v = buildGuestView();
    if (v) {
      renderer.draw(v);
      syncScores(v.scores);
      if (v.phase === 'over' && !resultShown) scheduleResult(v.winner, v.scores);
    }
  }

  requestAnimationFrame(frame);
}

/* ------------------------------------------------------------------ network */

function cleanupNet() {
  try {
    if (p2p.ready) p2p.send({ t: 'bye' });
  } catch {
    /* ignore */
  }
  p2p.onMsg = null;
  p2p.onClose = null;
  p2p.onError = null;
  p2p.onOpen = null;
  p2p.destroy();
}

function goMenu() {
  log('goMenu from', mode);
  resultToken += 1;
  cleanupNet();
  mode = 'menu';
  st = null;
  guestLatest = null;
  guestSnaps = [];
  pendingEv = [];
  resultShown = false;
  hideGameChrome();
  hideResult();
  showScreen('menu');
  renderer.setSide(0);
  renderer.resetTrail();
  attract = createState(Math.random() < 0.5 ? 0 : 1);
  refreshSoundBtn();
  try {
    history.replaceState({}, '', location.pathname);
  } catch {
    /* ignore */
  }
}

function onPeerLost(kind) {
  if (mode !== 'host' && mode !== 'guest') return;
  log('peer lost', kind, mode);
  mode = 'dead';
  $('discText').textContent = kind === 'left' ? t('discLeft') : t('discLost');
  $('emojiBar').classList.add('hidden');
  showScreen('disc');
  cleanupNet();
}

function onHostMsg(m) {
  if (!m || typeof m !== 'object') return;
  lastGuestMsgAt = performance.now();
  switch (m.t) {
    case 'hello': {
      if (mode !== 'menu') return;
      guestName = cleanName(m.name);
      startHostMatch();
      break;
    }
    case 'i': {
      if (mode !== 'host') return;
      const y = Number(m.y);
      if (Number.isFinite(y)) guestInputY = clamp(y, 0, 1);
      break;
    }
    case 'emoji': {
      if (mode !== 'host') return;
      renderer.emoji(String(m.e || '🔥').slice(0, 4));
      sound.play('emoji');
      break;
    }
    case 'rematch': {
      if (mode === 'host') onRemoteRematch();
      break;
    }
    case 'bye': {
      onPeerLost('left');
      break;
    }
    default:
      break;
  }
}

function onSnapshot(m) {
  if (mode !== 'guest' || !m || !Array.isArray(m.b) || !Array.isArray(m.p)) return;
  const now = performance.now();
  guestLatest = m;
  lastSnapAt = now;

  if (m.ph !== lastSnapPhase) {
    lastSnapPhase = m.ph;
    guestSnaps = [{ at: now, d: m }];
  } else {
    guestSnaps.push({ at: now, d: m });
    if (guestSnaps.length > 24) guestSnaps.shift();
  }

  if (m.ev && m.ev.length) handleEvents(m.ev);
  syncScores(m.sc);
  if (m.ph === 'over' && !resultShown) scheduleResult(m.w, m.sc);
}

function onGuestMsg(m) {
  if (!m || typeof m !== 'object') return;
  lastHostMsgAt = performance.now();
  switch (m.t) {
    case 'welcome': {
      if (mode !== 'menu') return;
      startGuestMatch(m);
      break;
    }
    case 's': {
      onSnapshot(m);
      break;
    }
    case 'restart': {
      if (mode === 'guest') restartGuest();
      break;
    }
    case 'emoji': {
      if (mode !== 'guest') return;
      renderer.emoji(String(m.e || '🔥').slice(0, 4));
      sound.play('emoji');
      break;
    }
    case 'rematch': {
      if (mode === 'guest') onRemoteRematch();
      break;
    }
    case 'bye': {
      onPeerLost('left');
      break;
    }
    default:
      break;
  }
}

/* ------------------------------------------------------------------ rematch */

function restartHost() {
  resultToken += 1;
  resultShown = false;
  localReady = false;
  remoteReady = false;
  st = createState(Math.random() < 0.5 ? 0 : 1);
  st.timer = 1.6;
  hostInputs = [{ y: controlY / H }, { y: guestInputY }];
  pendingEv = [];
  tick = 0;
  acc = 0;
  hideResult();
  syncScores(st.scores);
  p2p.send({ t: 'restart' });
  renderer.resetTrail();
  toast(t('rematchToast'), 1800);
  sound.play('start');
}

function restartGuest() {
  resultToken += 1;
  resultShown = false;
  localReady = false;
  remoteReady = false;
  guestLatest = null;
  guestSnaps = [];
  lastSnapPhase = '';
  guestLocalY = H / 2;
  controlY = H / 2;
  sendAcc = 0;
  hideResult();
  syncScores([0, 0]);
  renderer.resetTrail();
  toast(t('rematchToast'), 1800);
  sound.play('start');
}

function refreshRematch() {
  const btn = $('btnRematch');
  if (localReady) {
    btn.disabled = true;
    btn.textContent = t('waitingOpponent');
    $('resNote').textContent = t('oppNotPressed');
  } else if (remoteReady) {
    btn.disabled = false;
    btn.textContent = t('startRematch');
    $('resNote').textContent = t('oppReady');
  } else {
    btn.disabled = false;
    btn.textContent = mode === 'bot' ? t('oneMore') : t('rematch');
    $('resNote').textContent = '';
  }
}

function maybeHostRestart() {
  if (mode === 'host' && localReady && remoteReady) restartHost();
}

function onRemoteRematch() {
  remoteReady = true;
  refreshRematch();
  maybeHostRestart();
}

function pressRematch() {
  sound.play('ui');
  if (mode === 'bot') {
    startBot(names[0]);
    return;
  }
  if (mode !== 'host' && mode !== 'guest') return;
  if (localReady) return;
  localReady = true;
  p2p.send({ t: 'rematch' });
  refreshRematch();
  maybeHostRestart();
}

/* ------------------------------------------------------------------ rooms */

async function createRoom() {
  maybeAutoFullscreen();
  const name = cleanName($('inName').value);
  hostName = name;
  rememberName(name);
  sound.init();
  sound.play('ui');

  if (!window.Peer) {
    toast(t('netModuleFailed'), 4000);
    return;
  }

  const btn = $('btnCreate');
  btn.disabled = true;

  p2p.onMsg = onHostMsg;
  p2p.onError = (e) => console.warn('p2p', e && e.type);
  p2p.onClose = () => {
    log('host conn close', mode);
    if (mode === 'menu') return; // still waiting for a guest
    onPeerLost('lost');
  };
  p2p.onOpen = () => {
    log('host conn open');
    if (mode === 'menu' && !$('wait').classList.contains('hidden')) {
      waitState = 'connecting';
      refreshWaitText();
    }
  };

  try {
    let code = '';
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const candidate = randomCode(5);
      try {
        // eslint-disable-next-line no-await-in-loop
        await p2p.host(candidate);
        code = candidate;
        break;
      } catch (e) {
        if (!e || e.type !== 'unavailable-id') throw e;
      }
    }
    if (!code) throw new Error('no-code');
    hostCode = code;
    log('room created', code);
    waitState = 'waiting';
    showScreen('wait');
    $('codeView').textContent = code;
    $('linkView').value = roomLink(code);
    refreshWaitText();
  } catch (e) {
    console.warn(e);
    cleanupNet();
    toast(t('createFailed'), 4200);
  } finally {
    btn.disabled = false;
  }
}

async function joinRoom(code, name) {
  const clean = String(code || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
  if (clean.length < 4) {
    toast(t('enterCode'), 3000);
    return;
  }

  maybeAutoFullscreen();
  const player = cleanName(name);
  rememberName(player);
  sound.init();
  sound.play('ui');

  if (!window.Peer) {
    toast(t('netModuleFailed'), 4000);
    return;
  }

  const btnAccept = $('btnAccept');
  const btnJoin = $('btnJoin');
  btnAccept.disabled = true;
  btnJoin.disabled = true;
  toast(t('connecting'), 5000);

  p2p.onMsg = onGuestMsg;
  p2p.onError = (e) => console.warn('p2p', e && e.type);
  p2p.onClose = () => {
    log('guest conn close', mode);
    if (mode === 'host' || mode === 'guest') onPeerLost('lost');
    else if (p2p.role === 'guest') {
      cleanupNet();
      toast(t('connectionClosed'), 3500);
    }
  };
  p2p.onOpen = () => {
    log('guest conn open');
    p2p.send({ t: 'hello', name: player });
    toast(t('connected'), 1800);
  };

  try {
    await p2p.join(clean);
    log('joined', clean);
  } catch (e) {
    console.warn(e);
    cleanupNet();
    toast(
      e && e.message === 'timeout' ? t('roomNoAnswer') : t('joinFailed'),
      4600,
    );
  } finally {
    btnAccept.disabled = false;
    btnJoin.disabled = false;
  }
}

/* ------------------------------------------------------------------ misc UI */

function exitMatch() {
  if (mode === 'host' || mode === 'guest') {
    if (!window.confirm(t('confirmExit'))) return;
  }
  goMenu();
}

async function copyLink() {
  const link = $('linkView').value;
  try {
    await navigator.clipboard.writeText(link);
    toast(t('linkCopied'));
  } catch {
    try {
      $('linkView').select();
      document.execCommand('copy');
      toast(t('linkCopied'));
    } catch {
      toast(t('copyManual'));
    }
  }
}

async function shareLink() {
  const link = $('linkView').value;
  if (navigator.share) {
    try {
      await navigator.share({
        title: t('pageTitle'),
        text: t('shareText'),
        url: link,
      });
      return;
    } catch {
      /* user cancelled */
    }
  }
  copyLink();
}

function sendEmoji(e) {
  if (mode !== 'host' && mode !== 'guest') return;
  renderer.emoji(e);
  sound.play('emoji');
  p2p.send({ t: 'emoji', e });
}

/* ------------------------------------------------------------------ wiring */

$('btnCreate').addEventListener('click', createRoom);
$('btnBot').addEventListener('click', () => startBot($('inName').value));
$('btnJoin').addEventListener('click', () => joinRoom($('inCode').value, $('inName').value));
$('btnCopy').addEventListener('click', copyLink);
$('btnShare').addEventListener('click', shareLink);
$('btnCancel').addEventListener('click', goMenu);
$('btnAccept').addEventListener('click', () => joinRoom($('joinCode').textContent, $('inName2').value));
$('btnHome').addEventListener('click', goMenu);
$('btnRematch').addEventListener('click', pressRematch);
$('btnResultMenu').addEventListener('click', goMenu);
$('btnDiscMenu').addEventListener('click', goMenu);
$('btnExit').addEventListener('click', exitMatch);
$('btnSound').addEventListener('click', () => {
  const on = sound.toggle();
  refreshSoundBtn();
  if (on) sound.play('ui');
});

$('btnLang').addEventListener('click', () => {
  setLang(getLang() === 'en' ? 'ru' : 'en');
  refreshLangUI();
  sound.play('ui');
});

$('btnFull').addEventListener('click', toggleFullscreen);
$('btnFullGame').addEventListener('click', toggleFullscreen);

for (const btn of document.querySelectorAll('#emojiBar button')) {
  btn.addEventListener('click', () => sendEmoji(btn.dataset.e));
}

$('inCode').addEventListener('input', () => {
  $('inCode').value = $('inCode').value.toUpperCase().replace(/[^A-Z0-9]/g, '');
});

$('inCode').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') joinRoom($('inCode').value, $('inName').value);
});
$('inName').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') createRoom();
});
$('inName2').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') joinRoom($('joinCode').textContent, $('inName2').value);
});

window.addEventListener('resize', () => renderer.resize());
window.addEventListener('orientationchange', () => setTimeout(() => renderer.resize(), 250));

function farewell() {
  try {
    if (p2p.ready) p2p.send({ t: 'bye' });
  } catch {
    /* ignore */
  }
}
window.addEventListener('pagehide', farewell);
window.addEventListener('beforeunload', farewell);

/* ------------------------------------------------------------------ boot */

window.__pongDebug = () => ({
  mode,
  mySide,
  hostCode,
  ready: p2p.ready,
  role: p2p.role,
  scores: st ? st.scores.slice() : guestLatest ? guestLatest.sc.slice() : null,
  phase: st ? st.phase : guestLatest ? guestLatest.ph : null,
  resultShown,
  localReady,
  remoteReady,
  screen: SCREENS.find((s) => !$(s).classList.contains('hidden')) || null,
  orient: renderer.view.orient,
});

function boot() {
  initLang();
  updateLangButton();
  updateFsButtons();

  const params = new URLSearchParams(location.search);
  inviteCode = (params.get('room') || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);

  const name = savedName();
  $('inName').value = name;
  $('inName2').value = name;
  names = [t('defaultName'), t('opponent')];
  hostName = t('defaultName');
  guestName = t('opponent');

  refreshSoundBtn();
  refreshWaitText();
  renderer.setSide(0);
  renderer.resize();

  if (inviteCode.length >= 4) {
    $('joinCode').textContent = inviteCode;
    showScreen('invite');
  } else {
    showScreen('menu');
  }

  setHud();
  requestAnimationFrame(frame);
}

boot();

