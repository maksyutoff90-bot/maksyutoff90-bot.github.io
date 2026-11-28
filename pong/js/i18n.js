// Tiny UI dictionary. English is the default; Russian can be selected from the
// top-right button and is remembered in localStorage.

const STORAGE_KEY = 'pong.lang';

const DICT = {
  en: {
    pageTitle: 'PING PONG — two-player duel',
    metaDescription:
      'Neon ping pong for two players over the internet. Create a room, share the link, and play from your phone or computer.',
    tagline: 'Two-player duel · first to 7',
    nameLabel: 'Your name',
    namePlaceholder: 'Player',
    create: 'Create a game for two',
    practice: 'Practice vs bot',
    orJoin: 'or join with a code',
    codePlaceholder: 'CODE',
    join: 'Join',
    menuHint:
      'Create a room and send the link to your partner — the match runs directly between your devices.',
    credit: 'WebRTC · no install · works on your phone',
    race: 'to 7',
    you: 'you',

    waitTitle: 'Room is ready',
    waitSub: 'Send the link to the other player',
    copy: 'Copy',
    share: 'Share link',
    shareText: "Let's play ping pong! Open the link:",
    waiting: 'Waiting for the other player…',
    opponentConnecting: 'Opponent is connecting…',
    cancel: 'Cancel',

    inviteTitle: "🎮 You're invited to a game",
    room: 'Room',
    joinNameLabel: "What's your name?",
    play: 'Play',
    back: 'Back',
    inviteNote: "Connecting directly to the host's device.",

    waitingOpponent: 'Waiting for opponent…',
    rematch: 'Rematch',
    startRematch: 'Start rematch',
    oneMore: 'One more',
    menu: 'Main menu',
    oppReady: 'Opponent is ready!',
    oppNotPressed: "Opponent hasn't pressed rematch yet",
    oppReadyNote: 'Opponent is ready for a rematch',

    discTitle: 'Opponent disconnected',
    discLeft: 'The other player left the match. You can create a new room.',
    discLost: 'Connection lost. Check your internet and create a new room.',

    serve: 'SERVE',
    sound: 'Sound',
    exit: 'Exit',
    fullscreen: 'Fullscreen',
    exitFullscreen: 'Exit fullscreen',
    language: 'Switch language',
    kiss: 'Kiss',
    laugh: 'Laugh',
    fire: 'Fire',
    cry: 'Cry',

    defaultName: 'Player',
    botName: 'Bot',
    opponent: 'Opponent',
    wonTitle: 'You win!',
    lostTitle: 'You lose',
    botWonSub: 'The bot is beaten. Nice!',
    botLostSub: 'The bot was trickier. One more?',
    wonSub: 'You were faster. Great game!',
    lostSub: 'Better luck next time!',
    paddleBlue: 'Your paddle is blue.',
    paddlePink: 'Your paddle is pink.',
    hintH: 'Move with your mouse or finger up and down.',
    hintV: 'Drag left and right with your finger.',
    rematchToast: 'Rematch!',

    linkCopied: 'Link copied',
    copyManual: 'Copy the link manually',
    connecting: 'Connecting to the room…',
    connected: 'Connected!',
    createFailed: 'Could not create a room. Check your internet and try again.',
    enterCode: 'Enter the room code — 5 characters.',
    roomNoAnswer: "The room isn't answering. Check the code and that the host hasn't closed the tab.",
    joinFailed: 'Could not connect. Try again.',
    netModuleFailed: "The network module didn't load. Reload the page.",
    connectionClosed: 'The connection closed. Try connecting again.',
    confirmExit: 'Leave the match?',

    fsUnsupported: "Fullscreen isn't available here.",
    fsIos: 'On iPhone: Share → Add to Home Screen — the game opens fullscreen.',
    alreadyFullscreen: "You're already in fullscreen mode.",
    fsFailed: "Couldn't switch to fullscreen.",
  },

  ru: {
    pageTitle: 'PING PONG — дуэль на двоих',
    metaDescription:
      'Неоновый пинг-понг для двоих через интернет. Создай комнату, отправь ссылку и играй с телефона или компьютера.',
    tagline: 'Дуэль на двоих · первый до 7',
    nameLabel: 'Твоё имя',
    namePlaceholder: 'Игрок',
    create: 'Создать игру для двоих',
    practice: 'Тренировка с ботом',
    orJoin: 'или войти по коду',
    codePlaceholder: 'КОД',
    join: 'Войти',
    menuHint:
      'Создай комнату и отправь ссылку второму игроку — игра пойдёт напрямую между устройствами.',
    credit: 'WebRTC · без установки · работает на телефоне',
    race: 'до 7',
    you: 'ты',

    waitTitle: 'Комната готова',
    waitSub: 'Отправь ссылку второму игроку',
    copy: 'Копировать',
    share: 'Поделиться ссылкой',
    shareText: 'Сыграем в пинг-понг? Открой ссылку:',
    waiting: 'Ждём второго игрока…',
    opponentConnecting: 'Соперник подключается…',
    cancel: 'Отмена',

    inviteTitle: '🎮 Тебя пригласили в игру',
    room: 'Комната',
    joinNameLabel: 'Как тебя зовут?',
    play: 'Играть',
    back: 'Назад',
    inviteNote: 'Соединяемся напрямую с телефоном создателя комнаты.',

    waitingOpponent: 'Ждём соперника…',
    rematch: 'Реванш',
    startRematch: 'Начать реванш',
    oneMore: 'Ещё раз',
    menu: 'В меню',
    oppReady: 'Соперник готов!',
    oppNotPressed: 'Соперник ещё не нажал реванш',
    oppReadyNote: 'Соперник готов к реваншу',

    discTitle: 'Соперник отключился',
    discLeft: 'Другой игрок вышел из матча. Можно создать новую комнату.',
    discLost: 'Связь оборвалась. Проверь интернет и создай новую комнату.',

    serve: 'ПОДАЧА',
    sound: 'Звук',
    exit: 'Выйти',
    fullscreen: 'Во весь экран',
    exitFullscreen: 'Выйти из полноэкранного режима',
    language: 'Переключить язык',
    kiss: 'Поцелуй',
    laugh: 'Смех',
    fire: 'Огонь',
    cry: 'Плачу',

    defaultName: 'Игрок',
    botName: 'Бот',
    opponent: 'Соперник',
    wonTitle: 'Победа!',
    lostTitle: 'Поражение',
    botWonSub: 'Бот повержен. Красиво!',
    botLostSub: 'Бот оказался хитрее. Ещё разок?',
    wonSub: 'Ты был быстрее. Отличная игра!',
    lostSub: 'В следующий раз повезёт!',
    paddleBlue: 'Твоя ракетка — голубая.',
    paddlePink: 'Твоя ракетка — розовая.',
    hintH: 'Веди мышью или пальцем вверх-вниз.',
    hintV: 'Веди пальцем влево-вправо.',
    rematchToast: 'Реванш!',

    linkCopied: 'Ссылка скопирована',
    copyManual: 'Скопируй ссылку вручную',
    connecting: 'Подключаемся к комнате…',
    connected: 'Соединение установлено!',
    createFailed: 'Не удалось создать комнату. Проверь интернет и попробуй ещё раз.',
    enterCode: 'Введи код комнаты — 5 символов.',
    roomNoAnswer: 'Комната не отвечает. Проверь код и что создатель не закрыл вкладку.',
    joinFailed: 'Не удалось подключиться. Попробуй ещё раз.',
    netModuleFailed: 'Сетевой модуль не загрузился. Обнови страницу.',
    connectionClosed: 'Соединение закрылось. Попробуй подключиться ещё раз.',
    confirmExit: 'Выйти из матча?',

    fsUnsupported: 'Полноэкранный режим здесь недоступен.',
    fsIos: 'На iPhone: «Поделиться» → «На экран Домой» — игра откроется без браузера.',
    alreadyFullscreen: 'Ты уже в полноэкранном режиме.',
    fsFailed: 'Не удалось включить полноэкранный режим.',
  },
};

let lang = 'en';

export function getLang() {
  return lang;
}

export function initLang() {
  let saved = '';
  try {
    saved = localStorage.getItem(STORAGE_KEY) || '';
  } catch {
    /* ignore */
  }
  lang = saved === 'ru' ? 'ru' : 'en';
  document.documentElement.lang = lang;
  applyDom();
  updateMeta();
}

export function setLang(next) {
  lang = next === 'ru' ? 'ru' : 'en';
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    /* ignore */
  }
  document.documentElement.lang = lang;
  applyDom();
  updateMeta();
}

export function t(key, vars) {
  let str = DICT[lang][key];
  if (str == null) str = DICT.en[key];
  if (str == null) str = key;
  if (vars) {
    for (const k of Object.keys(vars)) {
      str = str.replaceAll(`{${k}}`, String(vars[k]));
    }
  }
  return str;
}

export function applyDom(root = document) {
  for (const el of root.querySelectorAll('[data-i18n]')) {
    el.textContent = t(el.dataset.i18n);
  }
  for (const el of root.querySelectorAll('[data-i18n-ph]')) {
    el.placeholder = t(el.dataset.i18nPh);
  }
  for (const el of root.querySelectorAll('[data-i18n-title]')) {
    el.title = t(el.dataset.i18nTitle);
  }
  for (const el of root.querySelectorAll('[data-i18n-aria]')) {
    el.setAttribute('aria-label', t(el.dataset.i18nAria));
  }
}

function updateMeta() {
  document.title = t('pageTitle');
  const meta = document.querySelector('meta[name="description"]');
  if (meta) meta.setAttribute('content', t('metaDescription'));
}
