// Public "open games" lobby over MQTT (WebSocket).
// Hosts publish a retained message per room with a heartbeat; guests subscribe
// to the whole namespace. If the broker is unreachable the game still works
// with a code or a link.
export const LOBBY_PREFIX = 'vb10/lobby/';
const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
const STALE_MS = 50000;
const HEARTBEAT_MS = 13000;

export class Lobby {
  constructor(onUpdate) {
    this.onUpdate = onUpdate;
    this.client = null;
    this.connected = false;
    this.connecting = false;
    this.failed = false;
    this.rooms = new Map();
    this.myCode = null;
    this.name = '';
    this.hb = null;
    this.prune = null;
    this.brokerIdx = 0;
  }

  snapshot() {
    const now = Date.now();
    return [...this.rooms.values()]
      .filter((r) => now - r.ts < STALE_MS && r.code !== this.myCode)
      .sort((a, b) => b.ts - a.ts);
  }

  emit() {
    if (this.onUpdate) this.onUpdate(this.snapshot());
  }

  connect() {
    if (this.client || this.connecting) {
      this.emit();
      return;
    }
    if (typeof window.mqtt === 'undefined') {
      this.failed = true;
      this.emit();
      return;
    }
    this.connecting = true;
    this.failed = false;
    const url = BROKERS[this.brokerIdx % BROKERS.length];
    let settled = false;
    let client;
    try {
      client = window.mqtt.connect(url, {
        clientId: `vb_${Math.random().toString(16).slice(2, 10)}`,
        clean: true,
        reconnectPeriod: 0,
        connectTimeout: 7000,
        keepalive: 30,
      });
    } catch {
      this.fail();
      return;
    }
    this.client = client;

    const fail = () => {
      if (settled) return;
      settled = true;
      this.connecting = false;
      try {
        client.end(true);
      } catch {}
      this.client = null;
      this.brokerIdx += 1;
      if (this.brokerIdx < BROKERS.length * 2) {
        setTimeout(() => this.connect(), 400);
      } else {
        this.failed = true;
        this.emit();
      }
    };
    this.fail = fail;

    client.on('connect', () => {
      if (settled) return;
      settled = true;
      this.connecting = false;
      this.failed = false;
      this.connected = true;
      this.subscribeNow();
      setTimeout(() => {
        if (this.connected) this.subscribeNow();
      }, 2500);
      if (this.myCode) this.publishRoom(this.myCode, this.name);
      this.emit();
    });
    client.on('message', (topic, payload) => this.onMessage(topic, payload));
    client.on('error', fail);
    client.on('close', () => {
      this.connected = false;
      this.emit();
    });
    client.on('offline', () => {
      this.connected = false;
    });
    setTimeout(() => {
      if (!settled && !this.connected) fail();
    }, 7500);

    if (!this.prune) {
      this.prune = setInterval(() => this.emit(), 5000);
    }
  }

  subscribeNow() {
    if (!this.client || !this.connected) return;
    try {
      this.client.subscribe(`${LOBBY_PREFIX}+`, { qos: 0 });
    } catch {}
  }

  refresh() {
    if (!this.client || !this.connected) {
      this.connect();
      return;
    }
    this.subscribeNow();
    this.emit();
  }

  onMessage(topic, payload) {
    if (!topic || !topic.startsWith(LOBBY_PREFIX)) return;
    const code = topic.slice(LOBBY_PREFIX.length).toUpperCase();
    if (!/^[A-Z0-9]{3,6}$/.test(code)) return;
    const text = payload ? payload.toString() : '';
    if (!text) {
      if (this.rooms.delete(code)) this.emit();
      return;
    }
    if (text.length > 300) return;
    let o;
    try {
      o = JSON.parse(text);
    } catch {
      return;
    }
    if (!o || typeof o.n !== 'string') return;
    const ts = Number(o.t);
    if (!Number.isFinite(ts) || Math.abs(Date.now() - ts) > 600000) return;
    const name = o.n.replace(/[<>\n\r\t]/g, '').slice(0, 16) || 'Player';
    this.rooms.set(code, { code, name, ts });
    this.emit();
  }

  publishRoom(code, name) {
    this.myCode = code;
    if (name) this.name = String(name).slice(0, 16);
    if (!this.client || !this.connected) {
      this.connect();
      return;
    }
    this.pushRoom();
    if (!this.hb) {
      this.hb = setInterval(() => this.pushRoom(), HEARTBEAT_MS);
    }
  }

  pushRoom() {
    if (!this.client || !this.connected || !this.myCode) return;
    this.pubCount = (this.pubCount || 0) + 1;
    try {
      this.client.publish(
        LOBBY_PREFIX + this.myCode,
        JSON.stringify({ c: this.myCode, n: this.name, t: Date.now() }),
        { retain: true, qos: 0 },
      );
    } catch {}
  }

  clearRoom() {
    if (this.myCode && this.client && this.connected) {
      try {
        this.client.publish(LOBBY_PREFIX + this.myCode, '', { retain: true, qos: 0 });
      } catch {}
    }
    if (this.hb) {
      clearInterval(this.hb);
      this.hb = null;
    }
    this.myCode = null;
  }

  destroy() {
    this.clearRoom();
    if (this.prune) {
      clearInterval(this.prune);
      this.prune = null;
    }
    if (this.client) {
      try {
        this.client.end(true);
      } catch {}
    }
    this.client = null;
    this.connected = false;
    this.connecting = false;
  }
}
