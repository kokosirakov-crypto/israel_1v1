// Мрежа за двама. Един и същ протокол върви по два пътя:
//  • PeerTransport: директна връзка браузър–браузър (WebRTC), когато играта е качена на обикновен сайт;
//  • RoomTransport: когато страницата е отворена като артефакт в Claude.
// Всеки пакет носи пълното състояние и всички непотвърдени събития, затова изгубен пакет не пречи.
import { headAt } from './physics.js';

const PREFIX = 'dvuboi-1v1-', now = () => performance.now();
const sid = () => Math.random().toString(36).slice(2, 9);
export const newCode = () => Array.from({ length: 5 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[Math.random() * 31 | 0]).join('');
export const inClaude = () => typeof window.claude?.use === 'function';

class PeerTransport {
  constructor(cb) { this.cb = cb; this.dead = false; this.tries = 0; }
  async start(role, code) {
    this.role = role; this.code = code;
    if (!window.Peer) await new Promise((res, rej) => { const s = document.createElement('script'); s.src = new URL('./vendor/peerjs.min.js', import.meta.url); s.onload = res; s.onerror = rej; document.head.append(s); }).catch(() => {});
    if (this.dead) return; if (!window.Peer) return this.cb.error('The network module did not load. Reload the page.');
    const opt = window.DUEL_PEER || undefined;       // собствен сървър за запознаване, ако има такъв
    const p = this.peer = role === 'host' ? new window.Peer(PREFIX + code, opt) : new window.Peer(opt);
    p.on('open', () => { this.cb.ready(); if (role === 'guest') this.dial(); });
    p.on('connection', c => { if (role !== 'host') return c.close(); if (this.conn?.open && this.last && now() - this.last < 6000) { c.on('open', () => { c.send({ full: 1 }); setTimeout(() => c.close(), 500); }); } else this.wire(c); });
    p.on('disconnected', () => { if (!this.dead) setTimeout(() => { if (!this.dead && !p.destroyed && p.disconnected) p.reconnect(); }, 1500); });
    p.on('error', e => {
      if (this.dead) return;
      if (e.type === 'peer-unavailable') { this.cb.status('The host is not in the game yet. Trying again…'); this.retry(() => this.dial()); }
      else if (e.type === 'unavailable-id') { p.destroy(); if (++this.tries > 8) this.cb.error('This code is taken. Create a new game.'); else this.retry(() => this.start(role, code)); }
      else if (/network|server|socket/.test(e.type)) { this.cb.status('Can’t reach the matchmaking server. Trying again…'); if (!this.conn?.open) { p.destroy(); this.retry(() => this.start(role, code)); } }
      else if (e.type === 'browser-incompatible') this.cb.error('This browser does not support WebRTC. Try Chrome, Edge or Firefox.');
    });
  }
  retry(f) { clearTimeout(this.rt); this.rt = setTimeout(() => { if (!this.dead) f(); }, 2500); }
  dial() { if (this.dead || this.conn?.open) return; const c = this.peer.connect(PREFIX + this.code, { reliable: false, serialization: 'json' }); this.wire(c); clearTimeout(this.dt); this.dt = setTimeout(() => { if (!this.dead && !c.open) { c.close(); this.dial(); } }, 12000); }
  wire(c) {
    this.conn = c; c.on('open', () => { this.last = now(); this.cb.up(); });
    c.on('data', d => { if (c !== this.conn) return; if (d?.full) { this.cb.error('This game already has two players.'); return; } this.last = now(); this.cb.packet(d); });
    c.on('close', () => { if (c !== this.conn || this.dead) return; this.conn = null; this.cb.down(); if (this.role === 'guest') this.retry(() => this.dial()); });
  }
  send(p) { if (this.conn?.open && (this.conn.dataChannel?.bufferedAmount || 0) < 60000) this.conn.send(p); }
  close() { this.dead = true; clearTimeout(this.rt); clearTimeout(this.dt); this.peer?.destroy(); }
}

class RoomTransport {
  constructor(cb) { this.cb = cb; this.opp = null; this.dead = false; this.pkt = null; }
  async start(role, code) {
    this.role = role; this.code = code;
    const slow = setTimeout(() => this.cb.status('Connecting…'), 1500);
    const room = this.room = await window.claude.use('room').catch(() => null); clearTimeout(slow); if (this.dead) return;
    if (!room) return this.cb.error('Here, players can connect only if they are signed in to Claude and invited to this page.');
    const fail = () => { if (!this.dead) this.cb.error('Here, players can connect only if they are signed in to Claude and invited to this page.'); };
    this.push(); this.off = room.onPeers(ch => this.peers(ch), fail);
    this.offC = room.onConnection(c => { if (c) this.cb.ready(); }, fail);
  }
  push() { this.room?.presence({ k: { c: this.code, r: this.role, to: this.opp, p: this.pkt } }).catch(() => {}); }
  peers({ peers }) {
    const me = peers.find(p => p.sameTab), key = p => p.presence.k, mine = peers.filter(p => !p.sameTab && key(p)?.c === this.code && key(p)?.r === (this.role === 'host' ? 'guest' : 'host'));
    let o = this.opp && mine.find(p => p.peer === this.opp);
    if (this.opp && !o) { this.opp = null; this.up = false; this.push(); this.cb.down(); }
    if (!o) {
      o = this.role === 'host' ? mine[0] : mine.find(p => me && key(p).to === me.peer);
      if (!o) { if (this.role === 'guest') { if (mine.some(p => key(p).to && me && key(p).to !== me.peer)) this.cb.status('This game already has two players. Waiting for a free spot…'); else this.cb.status('Waiting for the host…'); } return; }
      this.opp = o.peer; this.push();
    }
    if (!this.up && key(o).to === me?.peer) { this.up = true; this.cb.up(); }
    const p = key(o).p; if (this.up && p && p !== this.lp) { this.lp = p; this.cb.packet(p); }
  }
  send(p) { this.pkt = p; this.push(); }
  close() { this.dead = true; this.off?.(); this.offC?.(); this.room?.presence({ k: null }).catch(() => {}); }
}

export class Link {
  constructor(cb) { this.cb = cb; this.id = sid(); this.q = []; this.seq = 0; this.ack = 0; this.their = null; this.open = false; this.ping = 0; this.lastRx = 0; this.lt = 0; }
  start(role, code) {
    const cb = this.cb; this.role = role;
    this.tr = new (inClaude() ? RoomTransport : PeerTransport)({
      ready: () => cb.ready?.(), status: t => cb.status?.(t), error: t => cb.error?.(t),
      up: () => { this.lastRx = now(); this.open = true; cb.up?.(); }, down: () => { this.open = false; cb.down?.(); }, packet: p => this.rx(p),
    });
    this.tr.start(role, code);
  }
  emit(...e) { this.q.push([++this.seq, ...e]); if (this.q.length > 60) this.q.shift(); }
  send(state, match) { if (!this.open) return; const n = now(); this.tr.send({ i: this.id, t: Math.round(n), s: state, m: match || null, e: this.q.slice(0, 24), a: this.ack, o: this.their, q: this.lt ? [this.lt, Math.round(n - this.lastRx)] : null }); }
  rx(p) {
    if (!p || typeof p !== 'object' || !Array.isArray(p.s) || p.s.length < 11 || !p.s.every(Number.isFinite) || !Array.isArray(p.e)) return;
    if (p.i !== this.their) { this.their = p.i; this.ack = 0; this.lt = 0; this.q = []; this.cb.session?.(); }
    if (p.t <= this.lt) return; this.lt = p.t; this.lastRx = now();
    if (p.o === this.id) this.q = this.q.filter(e => e[0] > p.a);
    if (Array.isArray(p.q)) { const r = now() - p.q[0] - p.q[1]; if (r >= 0 && r < 5000) this.ping = this.ping ? this.ping * .9 + r * .1 : r; }
    this.cb.state?.(p.s, p.t, p.m);
    for (const e of p.e) if (Array.isArray(e) && e[0] > this.ack) { this.ack = e[0]; this.cb.event?.(e[1], e.slice(2)); }
  }
  silent() { return now() - this.lastRx; }
  close() { this.tr?.close(); this.open = false; }
}

// Плавно движение на противника: показва го с малко закъснение между два получени кадъра.
export class Remote {
  constructor() { this.reset(); }
  reset() { this.b = []; this.off = null; this.gap = 35; this.jit = 8; this.la = 0; this.delay = 80; Object.assign(this, { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, crouch: 0, vx: 0, vz: 0, ground: true, alive: true, weapon: 0, hp: 200, shield: false, deadRid: 0, ads: false, walk: false, reload: false, ready: false }); }
  push(s, t) {
    const n = now(), o = n - t; this.off = this.off === null ? o : o < this.off ? o : this.off + Math.min(.4, (o - this.off) * .01);
    if (this.la) { const g = Math.min(250, n - this.la); this.gap += (g - this.gap) * .06; this.jit += (Math.abs(g - this.gap) - this.jit) * .06; } this.la = n;
    const L = this.b[this.b.length - 1]; if (L && Math.hypot(s[0] - L.s[0], s[2] - L.s[2]) > 5) this.b = [];
    this.b.push({ t, s }); if (this.b.length > 40) this.b.shift(); this.ready = true;
    this.weapon = Math.max(0, Math.min(4, s[7] | 0)); this.hp = s[8]; this.deadRid = s[9]; this.tele = s[10];
  }
  update(dt) {
    if (!this.b.length) return; const want = Math.min(220, Math.max(45, this.gap * 1.5 + this.jit * 2)); this.delay += (want - this.delay) * Math.min(1, dt * 2);
    const T = now() - this.off - this.delay, b = this.b; while (b.length > 2 && b[1].t <= T) b.shift();
    const A = b[0], B = b[1] || A, d = B.t - A.t, k = d > 0 ? Math.max(0, Math.min(1.8, (T - A.t) / d)) : 0, a = A.s, c = B.s, m = (i, K = k) => a[i] + (c[i] - a[i]) * K;
    const dy = Math.atan2(Math.sin(c[3] - a[3]), Math.cos(c[3] - a[3])), k1 = Math.min(1, k);
    this.x = m(0); this.y = Math.max(0, m(1, k1)); this.z = m(2); this.yaw = a[3] + dy * k1; this.pitch = m(4, k1); this.crouch = m(5, k1);
    const f = (k > .5 ? c : a)[6]; this.ground = !!(f & 1); this.ads = !!(f & 2); this.walk = !!(f & 4); this.reload = !!(f & 8); this.shield = !!(f & 16);
    const q = Math.min(1, dt * 14), vx = d > 0 && k < 1.8 ? (c[0] - a[0]) / d * 1000 : 0, vz = d > 0 && k < 1.8 ? (c[2] - a[2]) / d * 1000 : 0; this.vx += (vx - this.vx) * q; this.vz += (vz - this.vz) * q;
  }
  head() { return headAt(this); }
}
