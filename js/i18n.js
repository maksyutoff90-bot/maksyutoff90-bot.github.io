// Tiny i18n layer. English is the default; Russian is one tap away.
const DICT = {
  en: {
    brand1: 'BEACH',
    brand2: 'VOLLEYBALL',
    tagline: 'Sunset duel · first to 7',
    nameLabel: 'Your name',
    namePlaceholder: 'Player',
    create: 'Create a game for two',
    bot: 'Practice vs bot',
    botName: 'Bot',
    orJoin: 'or join with a code',
    codePlaceholder: 'CODE',
    join: 'Join',
    waitTitle: 'Room is ready',
    waitSub: 'Send the link to your partner',
    copy: 'Copy',
    share: 'Share link',
    waiting: 'Waiting for the other player…',
    cancel: 'Cancel',
    inviteTitle: "🎉 You're invited to a game!",
    roomLabel: 'Room',
    joinNameLabel: "What's your name?",
    play: 'Play',
    back: 'Back',
    footHint:
      'Landscape on the phone. Move with the stick on the left, tap the right side to jump.<br>You hit the ball automatically — just get under it and time your jump.',
    energy: 'BLOCK ENERGY',
    chooseAbility: 'CHOOSE AN ABILITY',
    energyReady: 'ENERGY READY',
    abFire: 'Fire',
    abClone: 'Ball clone',
    abInvis: 'Ghost',
    abFireTitle: 'Fast fireball',
    abCloneTitle: 'Split the ball in two',
    abInvisTitle: 'Invisibility',
    serveTitle: 'Your serve',
    serveSub: 'tap the screen or the button',
    resultWin: 'You win!',
    resultLose: 'Not this time',
    resNoteOnline: '"Play again" starts a new match for both players.',
    resNoteBot: 'Go again — the bot is warmed up.',
    again: 'Play again',
    menu: 'Main menu',
    pauseTitle: 'Paused',
    pauseNote: "Online matches don't pause — your rival keeps playing.",
    resume: 'Continue',
    quit: 'Quit to menu',
    rotateTitle: 'Rotate your phone',
    rotateSub: 'The game feels better in landscape',
    rotateOk: 'Play anyway',
    you: 'You',
    rival: 'Rival',
    jump: 'JUMP',
    serve: 'SERVE',
    bannerMatch: 'MATCH!',
    bannerPoint: 'YOUR POINT!',
    bannerRival: "RIVAL'S POINT",
    bannerBot: 'BOT SCORED',
    fxEnergy: '+ENERGY',
    fxFire: 'FIRE!',
    fxInvis: 'INVISIBLE!',
    fxClone: 'BALL CLONE!',
    hintStick: 'Stick on the left · tap right to jump',
    hintHost: "You're left · rival is right",
    hintLeft: "You're on the left · good luck!",
    hintRight: "You're on the right · good luck!",
    connLost: 'Connection lost',
    peerJoined: 'Opponent joined!',
    peerLeft: 'Opponent left',
    roomFull: 'Room is already full',
    copyManual: 'Copy the link manually',
    copied: 'Link copied 📋',
    enterCode: 'Enter the room code',
    newMatch: 'New match…',
    shareTitle: 'Beach Volleyball',
    shareText: 'Fancy a match? Open the link 🏐',
    connecting: 'Connecting…',
    creating: 'Creating room…',
    createFail: "Couldn't create a room. Check your connection.",
    joinFail: "Couldn't connect. Check the code or ask for a new link.",
    createFailRetry: "Couldn't create a room, try again",
    peerDisc: 'Opponent disconnected',
    noPeer: 'Network module failed to load',
    cloneServe: 'Ball clone works during the rally.',
    fsTitle: 'Fullscreen on iPhone',
    fsSteps: 'Safari cannot hide its toolbars inside a tab. Tap <b>Share</b> ⬆️ → <b>Add to Home Screen</b>, then open the game from the icon — it launches full screen.',
    fsOk: 'Got it',
    fsAlready: 'Already fullscreen',
    fsBtn: 'Fullscreen',
    fsUnavailable: 'Fullscreen is not available here',
  },
  ru: {
    brand1: 'ПЛЯЖНЫЙ',
    brand2: 'ВОЛЕЙБОЛ',
    tagline: 'Дуэль на закате · до 7 очков',
    nameLabel: 'Твоё имя',
    namePlaceholder: 'Игрок',
    create: 'Создать игру для двоих',
    bot: 'Тренировка с ботом',
    botName: 'Бот',
    orJoin: 'или войти по коду',
    codePlaceholder: 'КОД',
    join: 'Войти',
    waitTitle: 'Комната готова',
    waitSub: 'Отправь ссылку второму игроку',
    copy: 'Копировать',
    share: 'Отправить ссылку',
    waiting: 'Ждём второго игрока…',
    cancel: 'Отмена',
    inviteTitle: '🎉 Тебя пригласили в игру!',
    roomLabel: 'Комната',
    joinNameLabel: 'Как тебя зовут?',
    play: 'Играть',
    back: 'На главную',
    footHint:
      'На телефоне — лендскейп. Ходи джойстиком слева, прыгай тапом справа.<br>Мяч отбивается сам — главное успей встать под него.',
    energy: 'ЭНЕРГИЯ БЛОКА',
    chooseAbility: 'ВЫБЕРИ СПОСОБНОСТЬ',
    energyReady: 'ЭНЕРГИЯ ГОТОВА',
    abFire: 'Огонь',
    abClone: 'Клон мяча',
    abInvis: 'Невидимка',
    abFireTitle: 'Огненный быстрый мяч',
    abCloneTitle: 'Раздвоение мяча',
    abInvisTitle: 'Невидимость',
    serveTitle: 'Твоя подача',
    serveSub: 'нажми на экран или кнопку',
    resultWin: 'Победа!',
    resultLose: 'В этот раз нет',
    resNoteOnline: '«Ещё раз» начнёт новый матч у обоих игроков.',
    resNoteBot: 'Сыграй ещё — бот уже размялся.',
    again: 'Ещё раз',
    menu: 'В меню',
    pauseTitle: 'Пауза',
    pauseNote: 'В сетевой игре матч не останавливается — соперник продолжает играть.',
    resume: 'Продолжить',
    quit: 'Выйти в меню',
    rotateTitle: 'Поверни телефон',
    rotateSub: 'Играть удобнее в горизонтальном положении',
    rotateOk: 'Всё равно играть',
    you: 'Ты',
    rival: 'Соперник',
    jump: 'ПРЫЖОК',
    serve: 'ПОДАЧА',
    bannerMatch: 'МАТЧ!',
    bannerPoint: 'ТВОЁ ОЧКО!',
    bannerRival: 'ОЧКО СОПЕРНИКУ',
    bannerBot: 'БОТ ЗАБИЛ',
    fxEnergy: '+ЭНЕРГИЯ',
    fxFire: 'ОГОНЬ!',
    fxInvis: 'НЕВИДИМКА!',
    fxClone: 'КЛОН МЯЧА!',
    hintStick: 'Джойстик слева · прыжок тапом справа',
    hintHost: 'Ты слева · соперник справа',
    hintLeft: 'Ты слева · удачи!',
    hintRight: 'Ты справа · удачи!',
    connLost: 'Соединение потеряно',
    peerJoined: 'Соперник подключился!',
    peerLeft: 'Соперник вышел',
    roomFull: 'Комната уже заполнена',
    copyManual: 'Скопируй ссылку вручную',
    copied: 'Ссылка скопирована 📋',
    enterCode: 'Введи код комнаты',
    newMatch: 'Новый матч…',
    shareTitle: 'Пляжный волейбол',
    shareText: 'Сыграем? Открой ссылку 🏐',
    connecting: 'Подключаемся…',
    creating: 'Создаём комнату…',
    createFail: 'Не удалось создать комнату. Проверь интернет.',
    joinFail: 'Не удалось подключиться. Проверь код или попроси новую ссылку.',
    createFailRetry: 'Не удалось создать комнату, попробуй ещё раз',
    peerDisc: 'Соперник отключился',
    noPeer: 'Не удалось загрузить сетевой модуль',
    cloneServe: 'Клон мяча доступен в розыгрыше.',
    fsTitle: 'Полный экран на iPhone',
    fsSteps: 'Safari не скрывает панели внутри вкладки. Нажми <b>Поделиться</b> ⬆️ → <b>На экран «Домой»</b>, затем открой игру с иконки — она запустится на весь экран.',
    fsOk: 'Понятно',
    fsAlready: 'Уже на весь экран',
    fsBtn: 'Во весь экран',
    fsUnavailable: 'Полный экран здесь недоступен',
  },
};

let lang = 'en';
try {
  const saved = localStorage.getItem('vb.lang');
  if (saved === 'ru' || saved === 'en') lang = saved;
} catch {}

export function getLang() {
  return lang;
}

export function t(key) {
  const d = DICT[lang] || DICT.en;
  return d[key] != null ? d[key] : DICT.en[key] != null ? DICT.en[key] : key;
}

export function applyDom() {
  document.documentElement.lang = lang;
  for (const el of document.querySelectorAll('[data-i18n]')) {
    el.textContent = t(el.dataset.i18n);
  }
  for (const el of document.querySelectorAll('[data-i18n-html]')) {
    el.innerHTML = t(el.dataset.i18nHtml);
  }
  for (const el of document.querySelectorAll('[data-i18n-ph]')) {
    el.placeholder = t(el.dataset.i18nPh);
  }
  for (const el of document.querySelectorAll('[data-i18n-title]')) {
    el.title = t(el.dataset.i18nTitle);
  }
  const btn = document.getElementById('btnLang');
  if (btn) btn.textContent = lang === 'en' ? 'RU' : 'EN';
}

export function setLang(next) {
  lang = next === 'ru' ? 'ru' : 'en';
  try {
    localStorage.setItem('vb.lang', lang);
  } catch {}
  applyDom();
}
