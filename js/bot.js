// Противник за тренировка: обикаля картата, чува стъпки, прицелва се със закъснение и грешка.
import { colliders, HX, HZ } from './map.js';
import { makeBody, moveBody, dirOf, eyeY, rayMap, rayPlayer, losClear, headAt } from './physics.js';
import { WEAPONS, damageOf, HP } from './weapons.js';

const C = 0.5, NX = HX * 2 / C, NZ = HZ * 2 / C; let grid;
function build() { grid = new Uint8Array(NX * NZ); for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const x = -HX + (i + .5) * C, z = -HZ + (j + .5) * C; if (colliders.some(c => c.y1 > .45 && c.y0 < 1.7 && x + .38 > c.x0 && x - .38 < c.x1 && z + .38 > c.z0 && z - .38 < c.z1)) grid[j * NX + i] = 1; } }
const cell = (x, z) => { const i = Math.max(0, Math.min(NX - 1, Math.floor((x + HX) / C))), j = Math.max(0, Math.min(NZ - 1, Math.floor((z + HZ) / C))); let best = j * NX + i, bd = 1e9; if (!grid[best]) return best; for (let b = Math.max(0, j - 5); b <= Math.min(NZ - 1, j + 5); b++) for (let a = Math.max(0, i - 5); a <= Math.min(NX - 1, i + 5); a++) { const d = (a - i) ** 2 + (b - j) ** 2; if (!grid[b * NX + a] && d < bd) { bd = d; best = b * NX + a; } } return best; };
export function findPath(x0, z0, x1, z1) {
  if (!grid) build(); const s = cell(x0, z0), g = cell(x1, z1), gi = g % NX, gj = g / NX | 0, cost = new Float32Array(NX * NZ).fill(1e9), from = new Int32Array(NX * NZ).fill(-1), open = [[0, s]]; cost[s] = 0;
  while (open.length) {
    let m = 0; for (let k = 1; k < open.length; k++) if (open[k][0] < open[m][0]) m = k; const [, u] = open.splice(m, 1)[0]; if (u === g) break; const i = u % NX, j = u / NX | 0;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { if (!a && !b) continue; const p = i + a, q = j + b; if (p < 0 || q < 0 || p >= NX || q >= NZ) continue; const n = q * NX + p; if (grid[n] || (a && b && (grid[j * NX + p] || grid[q * NX + i]))) continue; const c = cost[u] + (a && b ? 1.414 : 1); if (c < cost[n]) { cost[n] = c; from[n] = u; open.push([c + Math.hypot(p - gi, q - gj), n]); } }
  }
  const out = []; if (from[g] < 0 && g !== s) return out; for (let u = g; u !== s && u >= 0; u = from[u]) out.push({ x: -HX + (u % NX + .5) * C, z: -HZ + ((u / NX | 0) + .5) * C }); return out.reverse();
}
const LEVEL = [{ react: .62, err: 4.2, turn: 5, hs: .06 }, { react: .4, err: 2.5, turn: 8, hs: .2 }, { react: .24, err: 1.4, turn: 13, hs: .42 }];
const POI = [[-9.5, -7.7], [-4.8, -6.4], [0, 0], [4.8, 0.6], [-4.8, 0.6], [0, 4], [0, -4], [9.5, 7.7], [4.8, 6.4], [12.8, 3.5], [-12.8, -3.5], [10.6, -7], [-10.6, 7.5], [-7.7, 7], [7.7, -7], [14.3, 7.7], [-0.5, 7.6], [0.5, -7.6]];

export class Bot {
  constructor(level, cb) { this.L = LEVEL[level]; this.level = level; this.cb = cb; this.b = makeBody(); this.ready = true; this.alive = true; this.hp = HP; this.yaw = this.pitch = 0; this.weapon = 0; }
  spawn(s, round) { Object.assign(this.b, makeBody(), { x: s.x, z: s.z }); this.yaw = s.yaw; this.pitch = 0; this.alive = true; this.hp = HP; this.weapon = [0, 1, 0, 2][round % 4]; this.ammo = WEAPONS[this.weapon].mag; this.path = []; this.seen = 0; this.last = null; this.cool = 0; this.rel = 0; this.dome = 0; this.domed = false; this.burst = 0; this.strafe = 0; this.st = 0; this.err = { a: 0, b: 0, t: 0 }; this.crouchT = 0; this.aimHead = false; }
  get shield() { return this.dome > 0; }
  get x() { return this.b.x; } get y() { return this.b.y; } get z() { return this.b.z; } get vx() { return this.b.vx; } get vz() { return this.b.vz; } get ground() { return this.b.ground; } get crouch() { return this.b.crouch; } get reload() { return this.rel > 0; }
  update(dt, P, live) {   // P: играчът {x,y,z,yaw,crouch,alive,noisy}
    if (!this.alive) return; this.dome = Math.max(0, this.dome - dt); const b = this.b, w = WEAPONS[this.weapon], me = { x: b.x, y: eyeY(b), z: b.z };
    let wx = 0, wz = 0, sp = w.speed, jump = false, crouch = false, ty = this.yaw, tp = 0;
    if (this.rel > 0 && (this.rel -= dt) <= 0) { this.rel = 0; this.ammo = w.mag; }
    if (live) {
      const h = headAt(P), dx = P.x - b.x, dz = P.z - b.z, dist = Math.hypot(dx, dz), to = Math.atan2(-dx, -dz), dA = Math.atan2(Math.sin(to - this.yaw), Math.cos(to - this.yaw));
      const vis = P.alive && (Math.abs(dA) < 1.05 || dist < 2.5 || this.seen > 0) && (losClear(me, h) || losClear(me, { x: P.x, y: P.y + 1, z: P.z }));
      if (P.alive && (vis || (P.noisy && dist < 15))) { if (!vis && !this.seen && (!this.last || Math.hypot(this.last.x - P.x, this.last.z - P.z) > 3)) this.path = []; this.last = { x: P.x, z: P.z }; }
      this.seen = vis ? this.seen + dt : Math.max(0, this.seen - dt * 1.5);
      if (vis) {
        const aimY = this.aimHead ? h.y : P.y + 1.15 - .35 * (P.crouch || 0); this.err.t -= dt;
        if (this.err.t <= 0) { const e = this.L.err * (1 + 1.6 * Math.exp(-this.seen * 1.6)) * Math.min(1, 6 / Math.max(3, dist)) * Math.PI / 180 * 1.6; this.err = { a: (Math.random() - .5) * 2 * e, b: (Math.random() - .5) * e, t: .16 + Math.random() * .2 }; }
        ty = to + this.err.a; tp = Math.atan2(aimY - me.y, dist) + this.err.b;
        this.st -= dt; if (this.st <= 0) { this.st = .35 + Math.random() * .7; this.strafe = Math.random() < .3 ? 0 : Math.random() < .5 ? -1 : 1; this.crouchT = Math.random() < .2 ? .7 : 0; this.aimHead = Math.random() < this.L.hs; }
        if (this.crouchT > 0) { this.crouchT -= dt; crouch = true; }
        const push = dist > 14 ? .5 : dist < 4 ? -.4 : 0; wx = Math.cos(to) * this.strafe - Math.sin(to) * push; wz = -Math.sin(to) * this.strafe - Math.cos(to) * push; const l = Math.hypot(wx, wz) || 1; wx /= l; wz /= l; if (!this.strafe && !push) wx = wz = 0; sp *= .72; this.path = [];
      } else {
        if (!this.path.length) { let g = this.last; this.last = null; if (!g || Math.hypot(g.x - b.x, g.z - b.z) < 1.5) { const p = POI[Math.random() * POI.length | 0]; g = { x: p[0], z: p[1] }; } this.path = findPath(b.x, b.z, g.x, g.z); this.slow = Math.random() < .3; this.stuck = 0; }
        const n = this.path[0]; if (n) { const X = n.x - b.x, Z = n.z - b.z, l = Math.hypot(X, Z); if (l < .35) this.path.shift(); else { wx = X / l; wz = Z / l; } const a = this.path[Math.min(5, this.path.length - 1)] || n; ty = Math.atan2(-(a.x - b.x), -(a.z - b.z)); if (this.last) ty = Math.atan2(-(this.last.x - b.x), -(this.last.z - b.z)); }
        this.stuck = Math.hypot(b.vx, b.vz) < .4 ? (this.stuck || 0) + dt : 0; if (this.stuck > .6) { this.path = []; this.stuck = 0; }
        if (this.slow) sp *= .55; if (this.ammo < w.mag * .4 && !this.rel) this.rel = w.reload;
      }
      this.cool -= dt;
      if (vis && this.seen > this.L.react && !this.rel && this.cool <= 0) {
        if (this.ammo <= 0) { this.rel = w.reload; } else {
          this.ammo--; this.burst++; this.cool = 60 / w.rpm; if (!w.auto) this.cool += .12; if (this.burst >= 4) { this.burst = 0; this.cool += .22 + Math.random() * .25; }
          const s = w.spread.stand * .012 + Math.hypot(b.vx, b.vz) * .003, d = dirOf(this.yaw + (Math.random() - .5) * s, this.pitch + (Math.random() - .5) * s), m = rayMap(me, d), p = rayPlayer(me, d, P), hit = p && P.alive && (!m || p.t < m.t), t = hit ? p.t : m ? m.t : 60;
          this.cb.shot(this.weapon, { x: me.x + d.x * t, y: me.y + d.y * t, z: me.z + d.z * t }, hit ? null : m); if (hit) this.cb.hit(damageOf(w, p.zone, p.t), p.zone, this.weapon);
        }
      }
    }
    const r = Math.min(1, dt * this.L.turn); this.yaw += Math.atan2(Math.sin(ty - this.yaw), Math.cos(ty - this.yaw)) * r; this.pitch += (tp - this.pitch) * r;
    this.walk = !!this.slow && !this.seen; moveBody(b, wx, wz, sp * (crouch ? .5 : 1), jump, crouch, dt);
  }
  hurt(d, w) { if (!this.alive || (this.dome > 0 && w !== 3)) return false; this.hp -= d; if (this.hp <= 0) { this.hp = 0; this.alive = false; return true; } if (!this.domed && Math.random() < [.3, .6, .9][this.level]) { this.domed = true; this.dome = 4; this.cb.dome?.(); } return false; }
}
