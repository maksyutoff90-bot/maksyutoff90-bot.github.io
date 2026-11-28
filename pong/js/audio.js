// Tiny WebAudio sound engine: all effects are synthesised, no assets needed.

const STORE_KEY = 'pong.sound';

class Sound {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    try {
      const saved = localStorage.getItem(STORE_KEY);
      if (saved !== null) this.enabled = saved === '1';
    } catch {
      /* ignore */
    }
  }

  init() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC();
      } catch {
        return;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggle() {
    this.enabled = !this.enabled;
    try {
      localStorage.setItem(STORE_KEY, this.enabled ? '1' : '0');
    } catch {
      /* ignore */
    }
    if (this.enabled) this.init();
    return this.enabled;
  }

  tone(freq, dur = 0.08, type = 'square', vol = 0.07, slide = 0, delay = 0) {
    if (!this.enabled || !this.ctx) return;
    const c = this.ctx;
    const t0 = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(30, freq), t0);
    if (slide) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, slide), t0 + dur);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  play(name, data = {}) {
    if (!this.enabled) return;
    this.init();
    switch (name) {
      case 'hit':
        this.tone(330 + Math.min(12, data.rally || 0) * 26, 0.065, 'square', 0.075, 0);
        this.tone(660 + Math.min(12, data.rally || 0) * 40, 0.04, 'triangle', 0.035, 0);
        break;
      case 'wall':
        this.tone(220, 0.05, 'sine', 0.05, 150);
        break;
      case 'score':
        this.tone(420, 0.12, 'triangle', 0.08, 180);
        this.tone(220, 0.22, 'sine', 0.06, 110, 0.08);
        break;
      case 'serve':
        this.tone(620, 0.05, 'square', 0.05);
        break;
      case 'win':
        [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.28, 'triangle', 0.08, 0, i * 0.1));
        break;
      case 'lose':
        [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.22, 'sine', 0.07, 0, i * 0.09));
        break;
      case 'start':
        this.tone(523, 0.09, 'triangle', 0.06);
        this.tone(784, 0.16, 'triangle', 0.07, 0, 0.1);
        break;
      case 'ui':
        this.tone(760, 0.035, 'triangle', 0.035);
        break;
      case 'emoji':
        this.tone(880, 0.1, 'sine', 0.05, 1400);
        break;
      default:
        break;
    }
  }
}

export const sound = new Sound();
