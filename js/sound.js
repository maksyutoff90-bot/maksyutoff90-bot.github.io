// Tiny synthesised sound kit — no external assets, works offline.
export class Sfx {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.noiseBuf = null;
    this.on = true;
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
      this.master.gain.value = 0.55;
      this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 0.6;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
      if (this.ctx.state === 'suspended') this.ctx.resume();
    } catch {
      this.ctx = null;
    }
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
