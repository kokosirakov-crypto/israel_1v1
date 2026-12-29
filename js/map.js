// Картата: стара плевня по идея на Skirmish A. Открита зала, сандъци по стените, тухлени блокове в средата.
// Всичко е от кутии по осите, затова сблъсъците и куршумите ползват същите данни.
import * as THREE from './vendor/three.module.min.js';

export const HX = 16.5, HZ = 10.5;           // половин дължина / ширина на арената
export const colliders = [];            // {x0,x1,y0,y1,z0,z1,mat}
export const SPAWNS = [
  { x: -14.8, y: 0, z: 0, yaw: -Math.PI / 2 },   // червен
  { x: 14.8, y: 0, z: 0, yaw: Math.PI / 2 },     // син
];

// [вид, x, z, ширина по x, дължина по z, височина, основа]. Всеки ред се повтаря завъртян на 180°.
const LAYOUT = [
  // купчина пред спауна: двамата не се виждат в началото на рунда
  ['crate', -11, -0.75, 1.5, 1.5, 1.5], ['crate', -11, 0.75, 1.5, 1.5, 1.5], ['crate', -11, -0.7, 1.3, 1.3, 1.3, 1.5], ['crate', -11.05, 0.65, 1.2, 1.2, 1.2, 1.5],
  ['brick', -3.3, -2.8, 1.7, 1.5, 1.25],                                   // тухлените блокове в средата
  // сандъци покрай стените
  ['crate', -7.3, -9.7, 1.5, 1.5, 1.5], ['crate', -5.75, -9.7, 1.5, 1.5, 1.5], ['crate', -6.6, -9.8, 1.3, 1.3, 1.3, 1.5], ['crate', -7.3, -8.25, 1.2, 1.2, 1.2],
  ['crate', -4.3, 9.6, 1.7, 1.7, 1.7], ['crate', -2.65, 9.7, 1.5, 1.5, 1.5], ['crate', -4.2, 9.7, 1.4, 1.4, 1.4, 1.7],
  // високи купчини, които режат дългите линии
  ['crate', -1.6, -6.3, 1.5, 1.5, 1.5], ['crate', -1.55, -6.3, 1.3, 1.3, 1.3, 1.5], ['crate', -3.5, 0.4, 1.5, 1.5, 1.5], ['crate', -3.5, 0.35, 1.3, 1.3, 1.3, 1.5],
  ['crate', -6.3, 3.4, 1.5, 1.5, 1.5], ['crate', -6.3, 3.4, 1.3, 1.3, 1.3, 1.5], ['crate', -5, 3.65, 1.1, 1.1, 1.1],
  ['wall', 1.05, -9.1, 0.6, 2.8, 3.2],                                      // порутена преградна стена
  // ъгли до спауна
  ['crate', -15.6, -9.6, 1.7, 1.7, 1.7], ['crate', -14, -9.7, 1.4, 1.4, 1.4], ['crate', -15.7, 9.7, 1.5, 1.5, 1.5], ['brick', -13.5, 6.4, 1.6, 1.4, 1.2],
  ['barrel', -16, -8.25, 0.7, 0.7, 1.05], ['barrel', -9.9, 10, 0.7, 0.7, 1.05],
  ['post', -8.8, -5.4, 0.36, 0.36, 5.2], ['post', -2.9, 5.4, 0.36, 0.36, 5.2],   // греди, които държат покрива
];
const CENTER = [];

// Лампи: [x, z, вид]; tube е висяща луминесцентна, lantern е фенер до арката
const LAMPS = [['tube', -8.3, -3], ['tube', -2.9, 3.3], ['tube', -9.2, 7.2], ['lantern', -16.3, -2.35]];

/* ---------- текстури, рисувани в canvas ---------- */
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function canvasTex(size, draw, repeat = true) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function speckle(g, s, n, a, dark = true) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = `rgba(${dark ? '40,30,30' : '255,250,235'},${rnd() * a})`;
    const r = 1 + rnd() * 5; g.fillRect(rnd() * s, rnd() * s, r, r * (0.4 + rnd()));
  }
}
function blotches(g, s, n, col, a) {
  for (let i = 0; i < n; i++) {
    const x = rnd() * s, y = rnd() * s, r = s * (0.06 + rnd() * 0.16);
    for (const dx of [-s, 0, s]) for (const dy of [-s, 0, s]) {
      const q = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
      q.addColorStop(0, `rgba(${col},${a})`); q.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = q; g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
    }
  }
}
const floorTex = () => canvasTex(1024, (g, s) => {
  g.fillStyle = '#b7a78f'; g.fillRect(0, 0, s, s);
  const n = 4, c = s / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const split = (i * 7 + j * 3) % 3 === 0;
    const cells = split ? [[0, 0, c, c / 2], [0, c / 2, c, c / 2]] : [[0, 0, c, c]];
    for (const [x, y, w, h] of cells) {
      const l = 63 + rnd() * 9;
      g.fillStyle = `hsl(${46 + rnd() * 14},${11 + rnd() * 7}%,${l}%)`;
      g.fillRect(i * c + x + 3, j * c + y + 3, w - 6, h - 6);
      g.fillStyle = 'rgba(255,248,230,.28)'; g.fillRect(i * c + x + 3, j * c + y + 3, w - 6, 3);
      g.fillStyle = 'rgba(60,40,40,.22)'; g.fillRect(i * c + x + 3, j * c + y + h - 6, w - 6, 3);
    }
  }
  blotches(g, s, 16, '70,55,60', 0.12); blotches(g, s, 10, '255,240,210', 0.14); speckle(g, s, 2600, 0.12);
});
const wallTex = () => canvasTex(1024, (g, s) => {
  g.fillStyle = '#dccbb0'; g.fillRect(0, 0, s, s);
  blotches(g, s, 26, '178,140,110', 0.16); blotches(g, s, 18, '255,246,226', 0.3);
  // места с паднала мазилка
  for (const [x, y, w, h] of [[90, 640, 9, 9], [600, 180, 6, 5]]) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      if ((i === 0 || j === 0 || i === w - 1 || j === h - 1) && rnd() < 0.6) continue;
      g.fillStyle = `hsl(${16 + rnd() * 8},${34 + rnd() * 10}%,${52 + rnd() * 10}%)`;
      g.fillRect(x + i * 30 + (j % 2) * 15, y + j * 15, 28, 13);
    }
  }
  speckle(g, s, 1800, 0.1);
});
const brickTex = () => canvasTex(512, (g, s) => {
  g.fillStyle = '#6d6a66'; g.fillRect(0, 0, s, s);
  for (let j = 0; j < 6; j++) for (let i = -1; i < 4; i++) {
    const w = s / 3.5, h = s / 6, x = i * w + (j % 2) * w / 2; g.fillStyle = `hsl(${40 + rnd() * 30},5%,${64 + rnd() * 12}%)`; g.fillRect(x + 4, j * h + 4, w - 8, h - 8);
    g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x + 4, j * h + 4, w - 8, 4);
  }
  blotches(g, s, 7, '70,80,60', 0.16); speckle(g, s, 700, 0.14);
}, false);
const plankTex = () => canvasTex(512, (g, s) => {
  for (let i = 0; i < 8; i++) { g.fillStyle = `hsl(${28 + rnd() * 10},${14 + rnd() * 8}%,${40 + rnd() * 14}%)`; g.fillRect(0, i * 64, s, 64); g.fillStyle = 'rgba(20,14,10,.6)'; g.fillRect(0, i * 64, s, 4); for (let k = 0; k < 12; k++) { g.fillStyle = `rgba(30,20,10,${rnd() * .2})`; g.fillRect(rnd() * s, i * 64 + rnd() * 60, 60 + rnd() * 160, 2); } }
});
const crateTex = () => canvasTex(512, (g, s) => {
  for (let i = 0; i < 6; i++) {
    g.fillStyle = `hsl(${36 + rnd() * 5},${27 + rnd() * 7}%,${54 + rnd() * 8}%)`; g.fillRect(0, i * s / 6, s, s / 6);
    for (let k = 0; k < 16; k++) { g.fillStyle = `rgba(70,35,10,${rnd() * 0.14})`; g.fillRect(rnd() * s, i * s / 6 + rnd() * s / 6, 60 + rnd() * 200, 2); }
    g.fillStyle = 'rgba(50,25,10,.55)'; g.fillRect(0, i * s / 6, s, 4);
  }
  g.save(); g.translate(s / 2, s / 2); g.rotate(Math.PI / 4);
  g.fillStyle = '#a08a63'; g.fillRect(-s, -34, s * 2, 68); g.fillStyle = 'rgba(40,20,5,.45)'; g.fillRect(-s, 32, s * 2, 5); g.fillRect(-s, -37, s * 2, 4);
  g.restore(); speckle(g, s, 500, 0.12);
}, false);
/* ---------- събиране на геометрия ---------- */
class Builder {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  // лице: ъгъл + два вектора, редове по височина за засенчване до пода
  quad(o, a, b, nrm, uv, rows, tint) {
    const base = this.p.length / 3;
    rows.forEach(([t, shade]) => {
      for (const s of [0, 1]) {
        this.p.push(o[0] + a[0] * s + b[0] * t, o[1] + a[1] * s + b[1] * t, o[2] + a[2] * s + b[2] * t);
        this.n.push(...nrm); this.u.push(...uv(s, t));
        this.c.push(tint[0] * shade, tint[1] * shade, tint[2] * shade);
      }
    });
    for (let r = 0; r < rows.length - 1; r++) { const k = base + r * 2; this.i.push(k, k + 1, k + 3, k, k + 3, k + 2); }
  }
  box(x0, y0, z0, x1, y1, z1, { fit = false, scale = 6.5, tint = [1, 1, 1], ao = true, bottom = false } = {}) {
    const w = x1 - x0, h = y1 - y0, d = z1 - z0;
    let rows = [[0, 1], [1, 1]];
    if (ao && h > 0.25) {
      rows = [[0, 0.55]];
      if (h > 0.5) rows.push([0.3 / h, 0.8]); if (h > 1.05) rows.push([0.9 / h, 1]);
      rows.push([1, 1]);
    }
    const flat = [[0, 1], [1, 1]];
    const uvS = (len, off) => fit ? (s, t) => [s, t] : (s, t) => [(off + s * len) / scale, (y0 + t * h) / scale];
    this.quad([x0, y0, z1], [w, 0, 0], [0, h, 0], [0, 0, 1], uvS(w, x0), rows, tint);
    this.quad([x1, y0, z0], [-w, 0, 0], [0, h, 0], [0, 0, -1], uvS(w, x0), rows, tint);
    this.quad([x1, y0, z1], [0, 0, -d], [0, h, 0], [1, 0, 0], uvS(d, z0), rows, tint);
    this.quad([x0, y0, z0], [0, 0, d], [0, h, 0], [-1, 0, 0], uvS(d, z0), rows, tint);
    const uvT = fit ? (s, t) => [s, t] : (s, t) => [(x0 + s * w) / scale, (z0 + t * d) / scale];
    this.quad([x0, y1, z1], [w, 0, 0], [0, 0, -d], [0, 1, 0], uvT, flat, tint);
    if (bottom) this.quad([x0, y0, z0], [w, 0, 0], [0, 0, d], [0, -1, 0], uvT, flat, tint);
  }
  // греда или плоскост между две точки; up задава накъде гледа дебелината
  beam(p, q, w, h, tint, up = [0, 1, 0], scale = 2.5) {
    const P = new THREE.Vector3(...p), D = new THREE.Vector3(...q).sub(P), L = D.length(), f = D.clone().normalize(), r = new THREE.Vector3().crossVectors(f, new THREE.Vector3(...up)).normalize(), u = new THREE.Vector3().crossVectors(r, f);
    const at = (a, b, c) => P.clone().addScaledVector(D, a).addScaledVector(r, b * w / 2).addScaledVector(u, c * h / 2).toArray(), R = [[0, 1], [1, 1]], V = (x, k) => x.clone().multiplyScalar(k).toArray();
    this.quad(at(0, -1, 1), V(r, w), D.toArray(), u.toArray(), (s, t) => [t * L / scale, s * w / scale], R, tint);
    this.quad(at(0, 1, -1), V(r, -w), D.toArray(), V(u, -1), (s, t) => [t * L / scale, s * w / scale], R, tint);
    this.quad(at(0, 1, 1), V(u, -h), D.toArray(), r.toArray(), (s, t) => [t * L / scale, s * h / scale], R, tint);
    this.quad(at(0, -1, -1), V(u, h), D.toArray(), V(r, -1), (s, t) => [t * L / scale, s * h / scale], R, tint);
    this.quad(at(0, -1, -1), V(r, w), V(u, h), V(f, -1), (s, t) => [s, t], R, tint); this.quad(at(1, 1, -1), V(r, -w), V(u, h), f.toArray(), (s, t) => [s, t], R, tint);
  }
  mesh(mat, shadow = true) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i);
    const m = new THREE.Mesh(g, mat); m.castShadow = shadow; m.receiveShadow = true; return m;
  }
}
const hex = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };

function collide(x, z, w, d, h, y, mat) {
  colliders.push({ x0: x - w / 2, x1: x + w / 2, y0: y, y1: y + h, z0: z - d / 2, z1: z + d / 2, mat });
}

export function buildMap() {
  const root = new THREE.Group();
  const lam = (map, o = {}) => new THREE.MeshLambertMaterial({ map, vertexColors: true, ...o });
  const plain = new THREE.MeshLambertMaterial({ vertexColors: true });
  const mats = { wall: lam(wallTex()), crate: lam(crateTex()), brick: lam(brickTex()), plank: lam(plankTex(), { side: THREE.DoubleSide }), };
  const B = { wall: new Builder(), crate: new Builder(), brick: new Builder(), plank: new Builder(), plain: new Builder() };
  const TRIM = hex('#77726c'), CAP = hex('#eee2cd'), RED = hex('#d8323d'), BLUE = hex('#2a66d9'), DARK = hex('#2b2a33'), WOOD = hex('#83704f'), BEAM = hex('#6f6255'), BEAMD = hex('#584c42');
  const team = x => (x < 0 ? RED : BLUE);

  const all = [...CENTER];
  for (const r of LAYOUT) { all.push(r); all.push([r[0], -r[1], -r[2], ...r.slice(3)]); }

  for (const [kind, x, z, w, d, h, y = 0] of all) {
    const X0 = x - w / 2, X1 = x + w / 2, Z0 = z - d / 2, Z1 = z + d / 2, Y1 = y + h;
    collide(x, z, w, d, h, y, kind);
    if (kind === 'wall') {
      B.wall.box(X0, y, Z0, X1, Y1 - 0.22, Z1);
      B.plain.box(X0 - 0.05, 0, Z0 - 0.05, X1 + 0.05, 0.28, Z1 + 0.05, { tint: TRIM });
      B.plain.box(X0 - 0.09, Y1 - 0.26, Z0 - 0.09, X1 + 0.09, Y1, Z1 + 0.09, { tint: CAP, ao: false, bottom: true });
      // цветна лента: показва от чия страна си
      B.plain.box(X0 - 0.012, 1.5, Z0 - 0.012, X1 + 0.012, 1.62, Z1 + 0.012, { tint: team(x), ao: false });
    } else if (kind === 'brick') {
      B.brick.box(X0, y, Z0, X1, Y1, Z1, { fit: true });
      for (const k of [0.28, 0.72]) { const cx = X0 + w * k; B.plain.box(cx - 0.045, y, Z0 - 0.015, cx + 0.045, Y1 + 0.015, Z1 + 0.015, { tint: DARK }); }
    } else if (kind === 'post') {
      B.plank.box(X0, y, Z0, X1, Y1, Z1, { scale: 1.6, tint: [0.95, 0.9, 0.85] });
      B.plain.box(X0 - 0.09, 0, Z0 - 0.09, X1 + 0.09, 0.32, Z1 + 0.09, { tint: TRIM });
      for (const s of [-1, 1]) { B.plank.beam([x, 3.9, z], [x + s * 1.1, 5.1, z], 0.16, 0.16, [0.9, 0.85, 0.8]); }
    } else if (kind === 'crate') {
      const fr = WOOD, e = Math.min(0.11, w * 0.08), p = 0.02;
      B[kind].box(X0 + p, y, Z0 + p, X1 - p, Y1 - p, Z1 - p, { fit: true });
      for (const cx of [X0, X1 - e]) for (const cz of [Z0, Z1 - e]) B.plain.box(cx, y, cz, cx + e, Y1, cz + e, { tint: fr });
      for (const cy of [y, Y1 - e]) {
        for (const cz of [Z0, Z1 - e]) B.plain.box(X0 + e, cy, cz, X1 - e, cy + e, cz + e, { tint: fr, ao: false, bottom: true });
        for (const cx of [X0, X1 - e]) B.plain.box(cx, cy, Z0 + e, cx + e, cy + e, Z1 - e, { tint: fr, ao: false, bottom: true });
      }
    } else if (kind === 'barrel') {
      const col = z * x < 0 ? '#3b7f86' : '#c9742f';
      const m = new THREE.MeshLambertMaterial({ color: col }), k = new THREE.MeshLambertMaterial({ color: '#2b2a33' });
      const c = new THREE.Mesh(new THREE.CylinderGeometry(w / 2, w / 2, h - 0.04, 20), m);
      c.position.set(x, h / 2, z); c.castShadow = c.receiveShadow = true; root.add(c);
      for (const yy of [0.04, 0.36, 0.7, h - 0.04]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(w / 2 + 0.018, w / 2 + 0.018, 0.045, 20), k); r.position.set(x, yy, z); r.castShadow = true; root.add(r); }
    }
  }

  /* плевнята: стени с гредоред, арки в краищата, продънен покрив */
  const T = 1, H = 5.2, RY = 8.1, W1 = [0.96, 0.9, 0.84], W2 = [0.8, 0.74, 0.68];
  for (const [x0, z0, x1, z1] of [[-HX - T, -HZ - T, HX + T, -HZ], [-HX - T, HZ, HX + T, HZ + T], [-HX - T, -HZ, -HX, HZ], [HX, -HZ, HX + T, HZ]]) {
    colliders.push({ x0, x1, y0: 0, y1: 40, z0, z1, mat: 'wall' }); B.wall.box(x0, 0, z0, x1, H, z1);
    B.plain.box(x0 - 0.05, 0, z0 - 0.05, x1 + 0.05, 0.4, z1 + 0.05, { tint: TRIM });
  }
  for (const s of [-1, 1]) {
    const z = s * (HZ - 0.06);                                              // дългите стени
    for (const y of [3.05, 5.05]) B.plank.beam([-HX, y, z], [HX, y, z], 0.14, 0.24, W1);
    for (let k = -3; k <= 3; k++) { const x = k * HX / 3; B.plank.beam([x, 0.3, z], [x, 5.1, z], 0.24, 0.14, W1, [0, 0, 1]); if (k < 3 && (k + s) % 2) { B.plank.beam([x + 0.2, 3.2, z], [x + 5.2, 4.95, z], 0.1, 0.18, W2); } else if (k < 3) for (const q of [1.83, 3.66]) B.plank.beam([x + q, 3.1, z], [x + q, 5, z], 0.16, 0.1, W2, [0, 0, 1]); }
    // късите стени: арка с врата в цвета на отбора, прозорец над нея и дъсчен фронтон
    const xi = s * HX, X = d => xi - s * d, bx = (d0, d1, y0, y1, z0, z1, tint, o = {}) => B.plain.box(Math.min(X(d0), X(d1)), y0, z0, Math.max(X(d0), X(d1)), y1, z1, { tint, ao: false, bottom: true, ...o });
    bx(0, 0.06, 0, 2.5, -1.5, 1.5, team(s).map(v => v * 0.5)); bx(0, 0.08, 0.4, 2.4, -0.03, 0.03, DARK); for (const q of [-0.75, 0.75]) bx(0, 0.1, 1.15, 1.3, q - 0.5, q + 0.5, team(s));
    for (const q of [-1.85, 1.5]) { B.brick.box(Math.min(X(0), X(0.35)), 0, q, Math.max(X(0), X(0.35)), 2.4, q + 0.35, { fit: true }); }
    bx(0, 0.5, 2.4, 2.68, -2.1, 2.1, CAP);
    B.plank.beam([X(0.06), 3.05, -HZ], [X(0.06), 3.05, HZ], 0.14, 0.24, W1); B.plank.beam([X(0.06), 5.05, -HZ], [X(0.06), 5.05, HZ], 0.14, 0.24, W1);
    for (const q of [-7.2, -3.4, 3.4, 7.2]) B.plank.beam([X(0.06), 0.3, q], [X(0.06), 5.1, q], 0.14, 0.24, W1, [0, 0, 1]);
    for (const q of [-1, 1]) B.plank.beam([X(0.06), 3.2, q * 3.6], [X(0.06), 4.95, q * 6.9], 0.1, 0.18, W2);
    bx(-0.02, 0.05, 3.35, 4.75, -1.25, 1.25, hex('#bfe2f2')); for (let q = -2; q <= 2; q++) bx(0, 0.09, 3.3, 4.8, q * 0.62 - 0.03, q * 0.62 + 0.03, BEAMD); for (const y of [3.3, 4.02, 4.75]) bx(0, 0.09, y - 0.03, y + 0.05, -1.3, 1.3, BEAMD);
    for (let k = 0; k < 6; k++) { const y0 = H + k * (RY - H) / 6, w0 = HZ * (1 - k / 6); B.plank.beam([xi + s * 0.1, y0 + 0.24, -w0], [xi + s * 0.1, y0 + 0.24, w0], 0.2, (RY - H) / 6 + 0.01, [0.75, 0.7, 0.66]); }
    for (const q of [-1, 1]) {                                             // знамена
      const z0 = q * 5.3; bx(0, 0.05, 1.0, 2.85, z0 - 0.55, z0 + 0.55, team(s)); const m = new THREE.Mesh(new THREE.RingGeometry(0.24, 0.34, 4, 1), new THREE.MeshLambertMaterial({ color: '#f5ead6', side: 2 })); m.position.set(X(0.065), 1.95, z0); m.rotation.y = -s * Math.PI / 2; root.add(m);
    }
  }
  for (const s of [-1, 1]) B.plain.box(s * 13 - 0.06, 0, -4.5, s * 13 + 0.06, 0.008, 4.5, { tint: team(s), ao: false });   // линия на спауна
  // покривни ферми и дъсчени платна; липсващите пускат небето и слънцето
  const roofY = z => RY - (RY - H) * Math.abs(z) / HZ, BAY = HX / 3;
  for (let k = 0; k <= 6; k++) {
    const x = -HX + k * BAY, e = k === 0 ? 0.15 : k === 6 ? -0.15 : 0;
    B.plank.beam([x + e, H, -HZ], [x + e, H, HZ], 0.2, 0.26, W2);
    for (const s of [-1, 1]) { B.plank.beam([x + e, H, s * HZ], [x + e, RY, 0], 0.18, 0.22, W2); B.plank.beam([x + e, H, s * 2.8], [x + e, roofY(5.4), s * 5.4], 0.14, 0.14, W2); }
    B.plank.beam([x + e, H, 0], [x + e, RY, 0], 0.16, 0.16, W2, [1, 0, 0]);
  }
  for (const z of [-7, -3.5, 0, 3.5, 7]) B.plank.beam([-HX, roofY(z) + 0.14, z], [HX, roofY(z) + 0.14, z], 0.14, 0.12, W2);
  const roof = ['110110', '100101', '010010', '010010', '101001', '011011'];    // 1 = здраво платно; редовете са от -z към +z, симетрично при завъртане
  roof.forEach((row, r) => [...row].forEach((c, k) => { if (c === '0') return; const z0 = -HZ + r * 3.5, x = -HX + (k + 0.5) * BAY; B.plank.beam([x, roofY(z0) + 0.24, z0], [x, roofY(z0 + 3.5) + 0.24, z0 + 3.5], BAY, 0.05, [0.82, 0.78, 0.74]); }));

  for (const k of ['wall', 'crate', 'brick', 'plank']) root.add(B[k].mesh(mats[k]));
  root.add(B.plain.mesh(plain));

  /* под със сенки около предметите */
  const step = 0.25, nx = HX * 2 / step, nz = HZ * 2 / step, fp = [], fu = [], fc = [], fi = [], fn = [];
  const solid = colliders.filter(c => c.y0 < 0.1);
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = -HX + i * step, z = -HZ + j * step; let ao = 1;
    for (const c of solid) {
      const dx = Math.max(c.x0 - x, 0, x - c.x1), dz = Math.max(c.z0 - z, 0, z - c.z1);
      const q = Math.hypot(dx, dz), r = Math.min(1.1, 0.35 + (c.y1 - c.y0) * 0.25);
      if (q < r) ao = Math.min(ao, 0.5 + 0.5 * (q / r));
    }
    const col = [ao, ao, ao];
    fp.push(x, 0, z); fn.push(0, 1, 0); fu.push(x / 5, z / 5); fc.push(...col);
    if (i < nx && j < nz) { const k = j * (nx + 1) + i; fi.push(k, k + nx + 1, k + 1, k + 1, k + nx + 1, k + nx + 2); }
  }
  const fb = new Builder(); fb.p = fp; fb.n = fn; fb.u = fu; fb.c = fc; fb.i = fi;
  root.add(fb.mesh(lam(floorTex()), false));

  /* лампи */
  const lamps = [], bulbMat = new THREE.MeshBasicMaterial({ color: '#ffe2ad' }), tubeMat = new THREE.MeshBasicMaterial({ color: '#fff6e0' }), iron = new THREE.MeshLambertMaterial({ color: '#3a3f47' });
  const glowTex = canvasTex(128, (g, s) => { const q = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); q.addColorStop(0, 'rgba(255,235,195,.9)'); q.addColorStop(.25, 'rgba(255,215,150,.3)'); q.addColorStop(1, 'rgba(255,190,110,0)'); g.fillStyle = q; g.fillRect(0, 0, s, s); }, false);
  const mk = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); root.add(m); return m; };
  for (const [kind, x, z] of LAMPS.flatMap(l => [l, [l[0], -l[1], -l[2]]])) {
    let ly = 3.95, lx = x;
    if (kind === 'tube') {
      mk(new THREE.BoxGeometry(0.34, 0.09, 1.9), iron, x, 4.1, z); for (const s of [-1, 1]) { mk(new THREE.CylinderGeometry(0.035, 0.035, 1.75, 8).rotateX(Math.PI / 2), tubeMat, x + s * 0.09, 4.03, z); mk(new THREE.CylinderGeometry(0.012, 0.012, 1.2, 5), iron, x, 4.7, z + s * 0.75); }
    } else {
      const s = Math.sign(x); ly = 2.1; lx = x - s * 0.12; mk(new THREE.BoxGeometry(0.3, 0.05, 0.05), iron, x, 2.42, z);
      mk(new THREE.BoxGeometry(0.16, 0.26, 0.16), bulbMat, lx, 2.2, z); mk(new THREE.ConeGeometry(0.17, 0.14, 4).rotateY(Math.PI / 4), iron, lx, 2.4, z); mk(new THREE.BoxGeometry(0.2, 0.04, 0.2), iron, lx, 2.06, z);
    }
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); glow.position.set(lx, ly + (kind === 'tube' ? 0.05 : 0.1), z); glow.scale.setScalar(kind === 'tube' ? 2.6 : 1.3); root.add(glow);
    const light = new THREE.PointLight(kind === 'tube' ? '#ffdcae' : '#ffb067', 0, 14, 1.5); light.position.set(lx, ly - 0.1, z); light.userData.k = kind === 'tube' ? 30 : 12; root.add(light); lamps.push({ light, glow });
  }

  /* сини платнища под покрива */
  const tarp = new THREE.MeshLambertMaterial({ color: '#2f6f8f', side: THREE.DoubleSide });
  for (const [x0, x1, z0, z1, sag] of [[-16.1, -11.4, -9, -3.4, 1.0], [-0.4, 5.1, -5.9, 0.4, 0.75], [-5.8, -0.3, 7.2, 10.3, 0.5]]) for (const s of [1, -1]) {
    const N = 14, g = new THREE.PlaneGeometry(1, 1, N, N), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const u = p.getX(i) + 0.5, v = p.getY(i) + 0.5; p.setXYZ(i, s * (x0 + (x1 - x0) * u), 5.05 + v * 0.35 - Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * sag + Math.sin(u * 17 + v * 5) * 0.035, s * (z0 + (z1 - z0) * v)); }
    g.computeVertexNormals(); const m = new THREE.Mesh(g, tarp); m.castShadow = m.receiveShadow = true; root.add(m);
  }

  /* бръшлян по гредите и стените */
  const leafG = new THREE.CircleGeometry(0.13, 5), leaves = [], q = new THREE.Quaternion(), e = new THREE.Euler();
  const clump = (x, y, z, wx, wz, drop, n) => { for (let i = 0; i < n; i++) { const a = rnd() - 0.5, d = rnd() * rnd() * drop * (0.35 + Math.abs(Math.cos(a * 7 + x)) * 0.8), S = 0.7 + rnd() * 0.9; leaves.push([new THREE.Matrix4().compose(new THREE.Vector3(x + a * wx + (rnd() - .5) * .16, y + 0.18 - d, z + a * wz + (rnd() - .5) * .16), q.setFromEuler(e.set(rnd() * 3, rnd() * 6, rnd() * 6)), new THREE.Vector3(S, S, S)), rnd()]); } };
  for (const s of [1, -1]) {
    clump(s * 16.25, 5.1, s * 3, 0, 4, 1.9, 180); clump(s * 16.2, 5.1, s * 8.9, 0, 2.8, 2.6, 160); clump(s * 11.2, 5.1, s * 10.2, 5, 0, 2.2, 200); clump(s * -4.1, 5.1, s * -10.2, 3.8, 0, 1.6, 130); clump(s * 5.5, 5.25, s * 2.4, 0, 4.4, 0.9, 120); clump(s * 1.05, 3.25, s * -8.9, 0.3, 2.2, 1.2, 70);
  }
  const lm = new THREE.InstancedMesh(leafG, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), leaves.length), c1 = new THREE.Color();
  leaves.forEach(([m, t], i) => { lm.setMatrixAt(i, m); lm.setColorAt(i, c1.set('#3f7a33').lerp(new THREE.Color('#9cc24a'), t * t)); }); lm.castShadow = true; root.add(lm);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(140, 40), new THREE.MeshLambertMaterial({ color: '#6f7a55' })); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.3; root.add(ground);

  // светлина на лампите: 0 = изгасени, 1 = нощ
  root.userData.setLamps = (k, quality) => {
    lamps.forEach(({ light, glow }, i) => {
      light.visible = k > 0.02 && (quality !== 'low' || i % 2 === 0 || i < 4);
      light.intensity = light.userData.k * k; glow.material.opacity = k; glow.visible = k > 0.02;
    });
    bulbMat.color.set('#6d675c').lerp(new THREE.Color('#ffd08a'), k); tubeMat.color.set('#a9adb0').lerp(new THREE.Color('#fff3d8'), k);
  };
  return root;
}
