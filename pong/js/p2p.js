// Peer-to-peer transport over WebRTC (PeerJS). Works on static hosting such as
// GitHub Pages: the public PeerJS broker is used only to introduce the two
// browsers, all gameplay then travels directly between them.

const ICE = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    {
      urls: [
        'turn:openrelay.metered.ca:80',
        'turn:openrelay.metered.ca:443',
        'turn:openrelay.metered.ca:443?transport=tcp',
      ],
      username: 'openrelayproject',
      credential: 'openrelayproject',
    },
  ],
};

const NS = 'ppduel-v1-';
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function randomCode(n = 5) {
  let s = '';
  for (let i = 0; i < n; i += 1) s += ABC[Math.floor(Math.random() * ABC.length)];
  return s;
}

function peerId(code) {
  return NS + String(code || '').toLowerCase();
}

export class P2P {
  constructor() {
    this.peer = null;
    this.conn = null;
    this.code = '';
    this.role = 'none';
    this.ready = false;
    this.onOpen = null;
    this.onMsg = null;
    this.onClose = null;
    this.onError = null;
  }

  host(code) {
    this.destroy();
    this.role = 'host';
    this.code = code;
    return new Promise((resolve, reject) => {
      if (!window.Peer) {
        reject(new Error('no-peerjs'));
        return;
      }
      const peer = new window.Peer(peerId(code), { config: ICE, debug: 0 });
      this.peer = peer;
      let settled = false;
      let opened = false;

      peer.on('open', () => {
        opened = true;
        this.ready = true;
        if (!settled) {
          settled = true;
          resolve(code);
        }
      });

      peer.on('error', (e) => {
        if (!settled) {
          settled = true;
          reject(e);
          return;
        }
        if (this.onError) this.onError(e);
      });

      peer.on('disconnected', () => {
        if (!opened) return;
        setTimeout(() => {
          try {
            peer.reconnect();
          } catch {
            /* ignore */
          }
        }, 1500);
      });

      peer.on('connection', (conn) => {
        if (this.conn && this.conn.open) {
          try {
            conn.close();
          } catch {
            /* ignore */
          }
          return;
        }
        this.attach(conn);
      });
    });
  }

  join(code) {
    this.destroy();
    this.role = 'guest';
    this.code = code;
    return new Promise((resolve, reject) => {
      if (!window.Peer) {
        reject(new Error('no-peerjs'));
        return;
      }
      const peer = new window.Peer({ config: ICE, debug: 0 });
      this.peer = peer;
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          reject(new Error('timeout'));
        }
      }, 20000);

      const fail = (e) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(e);
        } else if (this.onError) {
          this.onError(e);
        }
      };

      peer.on('error', fail);
      peer.on('open', () => {
        try {
          const conn = peer.connect(peerId(code), { reliable: true, serialization: 'json' });
          this.attach(conn, () => {
            if (!settled) {
              settled = true;
              clearTimeout(timer);
              resolve();
            }
          });
        } catch (e) {
          fail(e);
        }
      });
    });
  }

  attach(conn, openCb) {
    this.conn = conn;
    conn.on('open', () => {
      this.ready = true;
      if (openCb) openCb();
      if (this.onOpen) this.onOpen();
    });
    conn.on('data', (d) => {
      if (this.onMsg) this.onMsg(d);
    });
    conn.on('close', () => {
      this.ready = false;
      this.conn = null;
      if (this.onClose) this.onClose();
    });
    conn.on('error', (e) => {
      if (this.onError) this.onError(e);
    });
  }

  send(obj) {
    if (this.conn && this.conn.open) {
      try {
        this.conn.send(obj);
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }

  destroy() {
    if (this.conn) {
      try {
        this.conn.close();
      } catch {
        /* ignore */
      }
    }
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        /* ignore */
      }
    }
    this.conn = null;
    this.peer = null;
    this.ready = false;
    this.role = 'none';
  }
}
