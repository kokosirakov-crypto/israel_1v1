// Движение, сблъсъци и лъчи. Ползва се и от играча, и от бота.
import { colliders } from './map.js';

export const STAND = 1.78, CROUCH = 1.22, EYE_S = 1.62, EYE_C = 1.06, RAD = 0.32, STEP = 0.45, G = 18, JUMP = 6.85;

const hit = (x, y, z, h) => {
  for (const c of colliders) if (x + RAD > c.x0 && x - RAD < c.x1 && z + RAD > c.z0 && z - RAD < c.z1 && y + h > c.y0 + 1e-4 && y < c.y1 - 1e-4) return c;
  return null;
};

export const makeBody = () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, ground: true, crouch: 0, stepOff: 0, landed: 0 });
const approach = (v, t, d) => (v < t ? Math.min(v + d, t) : Math.max(v - d, t));

function slide(b, axis, d) {
  const h = STAND + (CROUCH - STAND) * b.crouch, old = b[axis];
  b[axis] += d;
  const c = hit(b.x, b.y, b.z, h);
  if (!c) return;
  const rise = c.y1 - b.y;
  if (b.ground && rise <= STEP && !hit(b.x, c.y1 + 1e-3, b.z, h)) { b.stepOff -= rise; b.y = c.y1; return; }
  // допира се до стената вместо да спира по-рано
  b[axis] = d > 0 ? c[axis + '0'] - RAD - 1e-4 : c[axis + '1'] + RAD + 1e-4;
  if (hit(b.x, b.y, b.z, h)) b[axis] = old;
  b['v' + axis] = 0;
}

// wx, wz: желана посока (единичен вектор или нула), speed: м/с
export function moveBody(b, wx, wz, speed, jump, crouch, dt) {
  const wantC = crouch ? 1 : 0;
  if (wantC > b.crouch || !hit(b.x, b.y, b.z, STAND)) b.crouch = approach(b.crouch, wantC, dt * 7);
  b.landed = 0;
  const n = Math.max(1, Math.ceil(dt / (1 / 120))), s = dt / n;
  for (let i = 0; i < n; i++) {
    const tx = wx * speed, tz = wz * speed, dx = tx - b.vx, dz = tz - b.vz, l = Math.hypot(dx, dz), a = (b.ground ? 62 : 14) * s;
    if (l > 1e-6) { const k = Math.min(1, a / l); b.vx += dx * k; b.vz += dz * k; }
    if (jump && b.ground) { b.vy = JUMP; b.ground = false; jump = false; }
    slide(b, 'x', b.vx * s); slide(b, 'z', b.vz * s);
    b.vy -= G * s; b.y += b.vy * s;
    const h = STAND + (CROUCH - STAND) * b.crouch;
    if (b.y <= 0) { if (!b.ground && b.vy < -3) b.landed = -b.vy; b.y = 0; b.vy = 0; b.ground = true; }
    else {
      const c = hit(b.x, b.y, b.z, h);
      if (c && b.vy <= 0 && b.y > c.y1 - 0.5) { if (!b.ground && b.vy < -3) b.landed = -b.vy; b.y = c.y1; b.vy = 0; b.ground = true; }
      else if (c) { b.vy = Math.min(0, b.vy); b.y = Math.min(b.y, Math.max(0, c.y0 - h)); }
      else if (b.vy < -0.5) b.ground = false;
      else if (b.ground && !hit(b.x, b.y - 0.05, b.z, h)) b.ground = false;
    }
  }
  b.stepOff *= Math.exp(-dt * 14);
}
export const eyeY = b => b.y + b.stepOff + EYE_S + (EYE_C - EYE_S) * b.crouch;

export function dirOf(yaw, pitch) { const c = Math.cos(pitch); return { x: -Math.sin(yaw) * c, y: Math.sin(pitch), z: -Math.cos(yaw) * c }; }

const AX = ['x', 'y', 'z'];
export function rayMap(o, d, max = 100) {
  let best = max, res = null;
  for (const c of colliders) {
    let t0 = 0, t1 = best, ax = null, sg = 0;
    for (const a of AX) {
      const inv = 1 / (d[a] || 1e-9); let n = (c[a + '0'] - o[a]) * inv, f = (c[a + '1'] - o[a]) * inv;
      if (n > f) { const q = n; n = f; f = q; }
      if (n > t0) { t0 = n; ax = a; sg = d[a] > 0 ? -1 : 1; }
      if (f < t1) t1 = f;
      if (t0 > t1) { ax = null; break; }
    }
    if (ax && t0 < best) { best = t0; res = { t: t0, axis: ax, sign: sg, mat: c.mat }; }
  }
  if (d.y < 0) { const t = -o.y / d.y; if (t < best) res = { t, axis: 'y', sign: 1, mat: 'floor' }; }
  return res;
}
export function losClear(a, b) {
  const d = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }, l = Math.hypot(d.x, d.y, d.z) || 1e-6;
  d.x /= l; d.y /= l; d.z /= l; const h = rayMap(a, d, l); return !h || h.t >= l - 1e-3;
}
function sphere(o, d, x, y, z, r) {
  const X = o.x - x, Y = o.y - y, Z = o.z - z, b = X * d.x + Y * d.y + Z * d.z, c = X * X + Y * Y + Z * Z - r * r, q = b * b - c;
  if (q < 0) return Infinity; const t = -b - Math.sqrt(q); return t > 0 ? t : Infinity;
}
function cyl(o, d, x, z, r, y0, y1) {
  const X = o.x - x, Z = o.z - z, a = d.x * d.x + d.z * d.z; if (a < 1e-9) return Infinity;
  const b = X * d.x + Z * d.z, c = X * X + Z * Z - r * r, q = b * b - a * c; if (q < 0) return Infinity;
  const t = (-b - Math.sqrt(q)) / a, y = o.y + d.y * t; return t > 0 && y >= y0 && y <= y1 ? t : Infinity;
}
export const rayDome = (o, d, p) => sphere(o, d, p.x, p.y + .95, p.z, 1.35);   // куполът на щита
// Къде е главата спрямо краката; същите числа ползва и моделът на героя
export const headAt = p => { const c = p.crouch || 0, f = 0.05 + 0.1 * c; return { x: p.x - Math.sin(p.yaw) * f, y: p.y + 1.6 - 0.5 * c, z: p.z - Math.cos(p.yaw) * f }; };
export function rayPlayer(o, d, p) {
  const h = headAt(p), c = p.crouch || 0, hip = p.y + 0.92 - 0.42 * c, f = 0.06 * c;
  const cx = p.x - Math.sin(p.yaw) * f, cz = p.z - Math.cos(p.yaw) * f;
  const tH = sphere(o, d, h.x, h.y, h.z, 0.165), tB = cyl(o, d, cx, cz, 0.27, hip, h.y - 0.13), tL = cyl(o, d, p.x, p.z, 0.22, p.y, hip);
  const t = Math.min(tH, tB, tL); if (t === Infinity) return null;
  return { t, zone: t === tH ? 'head' : t === tB ? 'body' : 'legs' };
}
