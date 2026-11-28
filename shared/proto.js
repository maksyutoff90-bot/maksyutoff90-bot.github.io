// Wire format shared by the WebSocket server and the WebRTC host.
const q = (n) => Math.round(n * 10) / 10;

export function makeSnapshot(st, ack) {
  return {
    t: 's',
    a: ack,
    b: [
      q(st.ball.x),
      q(st.ball.y),
      q(st.ball.vx),
      q(st.ball.vy),
      q(st.ball.fire || 0),
    ],
    p: st.players.map((pl) => [
      q(pl.x),
      q(pl.y),
      q(pl.vx),
      q(pl.vy),
      pl.onGround ? 1 : 0,
      Math.round(pl.energy || 0),
      q(pl.invisT || 0),
      pl.fire ? 1 : 0,
    ]),
    dc: (st.decoys || []).map((d) => [q(d.x), q(d.y), q(d.life), q(d.spin), d.fire ? 1 : 0]),
    sc: st.score,
    ph: st.phase,
    pt: q(st.phaseT),
    srv: st.server,
    lh: st.lastHit,
    w: st.winner,
    ev: st.events,
  };
}
