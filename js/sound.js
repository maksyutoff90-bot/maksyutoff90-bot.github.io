// Tiny synthesised sound kit — no external assets, works offline.
const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);

export class Sfx {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.noiseBuf = null;
    this.on = true;
    this.music = null;
    this.musicTimer = null;
    this.musicStep = 0;
    this.musicNext = 0;
    try {
      this.on = localStorage.getItem('vb.mute') !== '1';
    } catch {}
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.on ? 0.55 : 0;
      this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 0.6;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
      if (this.ctx.state === 'suspended') this.ctx.resume();
      this.startMusic();
    } catch {
      this.ctx = null;
    }
  }

  /* ---------------------------------------------------------- music */

  startMusic() {
    if (!this.ctx || this.music) return;
    const ctx = this.ctx;
    const bus = ctx.createGain();
    bus.gain.setValueAtTime(0.0001, ctx.currentTime);
    bus.gain.exponentialRampToValueAtTime(0.62, ctx.currentTime + 3.5);
    bus.connect(this.master);

    const delay = ctx.createDelay(1.2);
    delay.delayTime.value = 0.36;
    const fb = ctx.createGain();
    fb.gain.value = 0.3;
    const damp = ctx.createBiquadFilter();
    damp.type = 'lowpass';
    damp.frequency.value = 1700;
    delay.connect(damp);
    damp.connect(fb);
    fb.connect(delay);
    const wet = ctx.createGain();
    wet.gain.value = 0.55;
    damp.connect(wet);
    wet.connect(bus);

    this.music = { bus, delay };
    this.musicStep = 0;
    this.musicNext = ctx.currentTime + 0.3;
    this.musicTimer = setInterval(() => this.scheduleMusic(), 140);
    this.scheduleMusic();
  }

  stopMusic() {
    if (this.musicTimer) clearInterval(this.musicTimer);
    this.musicTimer = null;
    this.music = null;
  }

  scheduleMusic() {
    const ctx = this.ctx;
    if (!ctx || !this.music) return;
    if (this.musicNext < ctx.currentTime - 0.5) this.musicNext = ctx.currentTime + 0.06;
    const stepDur = 60 / 76 / 2;
    while (this.musicNext < ctx.currentTime + 0.7) {
      this.musicStepAt(this.musicStep, this.musicNext, stepDur);
      this.musicNext += stepDur;
      this.musicStep++;
    }
  }

  musicStepAt(step, time, stepDur) {
    const CHORDS = [
      { bass: 48, notes: [55, 59, 64, 67] },
      { bass: 45, notes: [57, 60, 64, 69] },
      { bass: 41, notes: [53, 57, 60, 65] },
      { bass: 43, notes: [55, 59, 62, 67] },
    ];
    const PAT = [0, null, 2, null, 1, 3, null, 2, 0, null, 3, null, 1, 2, null, 3];
    const per = 16;
    const ch = CHORDS[Math.floor(step / per) % CHORDS.length];
    const s = step % per;
    const chordDur = stepDur * per;

    if (s === 0) {
      this.musicBass(midi(ch.bass), time, stepDur * 5.5, 0.075);
      this.musicPad(ch.notes.map(midi), time, chordDur * 1.03);
    }

    const tone = PAT[s];
    if (tone !== null) {
      const note = ch.notes[tone] + 12;
      this.musicPluck(midi(note), time, 0.6, 0.03, 0.5);
      if (s === 8) this.musicPluck(midi(note + 12), time, 0.7, 0.012, 0.65);
    }

    if (s === 4 || s === 12) this.musicShaker(time);
  }

  musicPluck(freq, time, dur, vol, sendAmt) {
    const ctx = this.ctx;
    if (!ctx || !this.music) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(vol, time + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    o.connect(g);
    g.connect(this.music.bus);
    if (sendAmt) {
      const send = ctx.createGain();
      send.gain.value = sendAmt;
      g.connect(send);
      send.connect(this.music.delay);
    }
    o.start(time);
    o.stop(time + dur + 0.05);
  }

  musicBass(freq, time, dur, vol) {
    const ctx = this.ctx;
    if (!ctx || !this.music) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(freq, time);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(vol, time + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    o.connect(g);
    g.connect(this.music.bus);
    o.start(time);
    o.stop(time + dur + 0.05);
  }

  musicPad(freqs, time, dur) {
    const ctx = this.ctx;
    if (!ctx || !this.music) return;
    for (const f of freqs) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = f;
      o.detune.value = (Math.random() - 0.5) * 7;
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(0.021, time + 0.95);
      g.gain.linearRampToValueAtTime(0.014, time + dur * 0.7);
      g.gain.linearRampToValueAtTime(0.0001, time + dur);
      o.connect(g);
      g.connect(this.music.bus);
      const send = ctx.createGain();
      send.gain.value = 0.18;
      g.connect(send);
      send.connect(this.music.delay);
      o.start(time);
      o.stop(time + dur + 0.1);
    }
  }

  musicShaker(time) {
    const ctx = this.ctx;
    if (!ctx || !this.music || !this.noiseBuf) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 6500;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.014, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.07);
    src.connect(f);
    f.connect(g);
    g.connect(this.music.bus);
    src.start(time);
    src.stop(time + 0.1);
  }

  setOn(v) {
    this.on = v;
    try {
      localStorage.setItem('vb.mute', v ? '0' : '1');
    } catch {}
    if (this.master) this.master.gain.value = v ? 0.55 : 0;
  }

  ready() {
    return this.ctx && this.on;
  }

  tone(freq, dur, opts = {}) {
    if (!this.ready()) return;
    const { type = 'sine', vol = 0.2, slide = 0, delay = 0 } = opts;
    const t0 = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(this.master);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }

  noise(dur, opts = {}) {
    if (!this.ready()) return;
    const { vol = 0.2, freq = 1200, q = 0.8, type = 'bandpass', delay = 0 } = opts;
    const t0 = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f).connect(g).connect(this.master);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  hit(power = 0.6) {
    this.noise(0.09, { vol: 0.28 * power, freq: 900 + power * 900, q: 0.9 });
    this.tone(150 + power * 90, 0.16, { vol: 0.3 * power, type: 'sine', slide: -70 });
    this.tone(320 + power * 160, 0.08, { vol: 0.09 * power, type: 'triangle' });
  }

  jump() {
    this.tone(300, 0.14, { vol: 0.08, type: 'sine', slide: 260 });
  }

  net() {
    this.noise(0.12, { vol: 0.2, freq: 420, q: 1.4 });
    this.tone(110, 0.14, { vol: 0.1, type: 'sine', slide: -30 });
  }

  land() {
    this.noise(0.32, { vol: 0.32, freq: 500, q: 0.7, type: 'lowpass' });
    this.tone(90, 0.26, { vol: 0.24, type: 'sine', slide: -40 });
  }

  point(good = true) {
    if (good) {
      this.tone(660, 0.14, { vol: 0.14, type: 'triangle' });
      this.tone(880, 0.2, { vol: 0.14, type: 'triangle', delay: 0.1 });
      this.tone(1320, 0.24, { vol: 0.1, type: 'triangle', delay: 0.2 });
    } else {
      this.tone(330, 0.16, { vol: 0.12, type: 'sine' });
      this.tone(247, 0.24, { vol: 0.12, type: 'sine', delay: 0.12 });
    }
  }

  win() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((n, i) => this.tone(n, 0.3, { vol: 0.12, type: 'triangle', delay: i * 0.11 }));
    this.tone(1568, 0.5, { vol: 0.1, type: 'sine', delay: 0.44 });
  }

  lose() {
    const notes = [392, 330, 262];
    notes.forEach((n, i) => this.tone(n, 0.32, { vol: 0.1, type: 'sine', delay: i * 0.14 }));
  }

  block() {
    this.tone(1180, 0.12, { vol: 0.13, type: 'triangle' });
    this.tone(1770, 0.16, { vol: 0.09, type: 'sine', delay: 0.05 });
    this.noise(0.08, { vol: 0.1, freq: 2400, q: 1.2 });
  }

  power(kind) {
    if (kind === 'fire') {
      this.noise(0.5, { vol: 0.3, freq: 900, q: 0.7, type: 'lowpass' });
      this.tone(140, 0.5, { vol: 0.22, type: 'sawtooth', slide: 90 });
      this.tone(420, 0.3, { vol: 0.1, type: 'triangle', slide: 300 });
    } else if (kind === 'invis') {
      this.tone(880, 0.3, { vol: 0.1, type: 'sine', slide: 500 });
      this.tone(1320, 0.4, { vol: 0.06, type: 'sine', slide: 400, delay: 0.06 });
    } else {
      this.tone(520, 0.18, { vol: 0.12, type: 'triangle', slide: 260 });
      this.tone(780, 0.22, { vol: 0.09, type: 'triangle', slide: 180, delay: 0.07 });
    }
    this.tone(660, 0.12, { vol: 0.08, type: 'sine', delay: 0.02 });
  }

  pop() {
    this.tone(520, 0.08, { vol: 0.1, type: 'sine', slide: 280 });
  }

  click() {
    this.tone(440, 0.05, { vol: 0.07, type: 'triangle' });
  }
}
