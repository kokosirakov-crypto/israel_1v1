// Двата героя: карикатурен Бенямин Нетаняху в тъмносин костюм и измисленият му бодигард в черен. Главата и сакото са изваяни с формули, лицето е нарисувано в canvas.
import * as THREE from './vendor/three.module.min.js';

export const SKINS = [
  { name: 'Bibi', skin: '#dba583', suit: '#1d2a49', lap: '#26365c', seam: '#0f172b', pin: true, jaw: .1, chin: .07, nose: 1, fold: 1, neck: 1 },
  { name: 'Bodyguard', skin: '#b97f5c', suit: '#17181c', lap: '#24262c', seam: '#08090b', pin: false, jaw: .17, chin: .11, nose: .72, fold: 0, neck: 1.16 },
];
let K = SKINS[0];   // по кой герой се вае в момента
const V = (x, y, z) => new THREE.Vector3(x, y, z), sq = x => x * x, bump = (x, w) => Math.exp(-sq(x / w)), smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const std = (color, rough = .7, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, ...o });

/* Знамето: 220×160, като в img/flag.svg. kind 'tube' е завъртяно за цилиндър */
const flags = {};
export function flagTex(kind = 'flat') {
  if (flags[kind]) return flags[kind]; const c = document.createElement('canvas'), g = c.getContext('2d'), K = 2.4; c.width = kind === 'tube' ? 768 : 528; c.height = kind === 'tube' ? 528 : 384;
  const draw = () => { g.fillStyle = '#fff'; g.fillRect(0, 0, 220, 160); g.fillStyle = g.strokeStyle = '#0038b8'; g.fillRect(0, 15, 220, 25); g.fillRect(0, 120, 220, 25); g.lineWidth = 5.5; g.lineJoin = 'miter'; for (const s of [1, -1]) { g.beginPath(); for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3 - s * Math.PI / 2; g.lineTo(110 + Math.cos(a) * 27.8, 80 + Math.sin(a) * 27.8); } g.closePath(); g.stroke(); } };
  if (kind === 'tube') for (const k of [0, 1]) { g.save(); g.translate(k * 384, k ? 0 : 528); g.rotate(k ? Math.PI / 2 : -Math.PI / 2); if (k) g.translate(0, -384); g.scale(K, K); draw(); g.restore(); } else { g.scale(K, K); draw(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (kind === 'tube') { t.wrapT = THREE.RepeatWrapping; t.repeat.y = 2; } return flags[kind] = t;
}

/* ---------- глава: единична сфера, изваяна по посока (x, y, z); лицето гледа към -Z ---------- */
function radius(x, y, z) {
  const f = z < 0 ? 1 : 0, ax = Math.abs(x); let r = 1;
  r += K.jaw * Math.exp(-(sq(ax - .56) + sq(y + .56) + sq(z + .55)) / .15);              // бузи и долна челюст
  r += K.chin * Math.exp(-(sq(x) + sq(y + .86) + sq(z + .5)) / .06);                       // брадичка
  r -= .05 * Math.exp(-(sq(ax - .86) + sq(y - .3) + sq(z + .4)) / .08);                 // слепоочия
  if (f) {
    r += .045 * bump(ax - .3, .24) * bump(y - .26, .09) - .075 * bump(ax - .32, .17) * bump(y - .1, .1);   // вежди и очни кухини
    r += .055 * bump(ax - .46, .2) * bump(y + .16, .17) - .02 * K.fold * bump(ax - .34 - (-.2 - y) * .35, .05) * smooth(-.1, -.2, y) * smooth(-.62, -.45, y);   // скули и гънки до устата
    r += .16 * K.nose * bump(x, .135) * bump(y + .15, .125) + .085 * K.nose * bump(x, .095) * bump(y - .06, .17) + .05 * bump(ax - .11, .06) * bump(y + .2, .06);           // нос
    r += .035 * bump(x, .3) * bump(y + .47, .15) - .03 * bump(x, .27) * bump(y + .455 - x * x * .25, .022) - .02 * bump(x, .2) * bump(y + .62, .05);     // уста
  }
  return r;
}
const SX = .1, SY = .153, SZ = .124, at = (x, y, z, k = 1) => { const l = Math.hypot(x, y, z), r = radius(x / l, y / l, z / l) * k; return V(x / l * r * SX, y / l * r * SY, z / l * r * SZ); };
const face = (x, y, k) => at(x, y, -Math.sqrt(Math.max(0, 1 - x * x - y * y)), k);
function sculpt(f, w = 96, h = 72) {   // шевът е на тила
  const g = new THREE.SphereGeometry(1, w, h).rotateY(Math.PI / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const q = f(p.getX(i), p.getY(i), p.getZ(i)); p.setXYZ(i, q.x, q.y, q.z); }
  g.computeVertexNormals(); const n = g.attributes.normal; for (let j = 0; j <= h; j++) { const a = j * (w + 1), b = a + w, m = V(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, m.x, m.y, m.z); n.setXYZ(b, m.x, m.y, m.z); }
  return g;
}
const faceT = []; function faceTex() {
  const id = SKINS.indexOf(K), young = id === 1; if (faceT[id]) return faceT[id]; const S = 1024, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); g.fillStyle = K.skin; g.fillRect(0, 0, S, S);
  const P = (x, y) => [S * (.5 - Math.atan2(x, Math.sqrt(Math.max(1e-4, 1 - x * x - y * y))) / (2 * Math.PI)), S * Math.acos(y) / Math.PI];
  const soft = (x, y, r, col, sy = 1) => { const [u, v] = P(x, y); g.save(); g.translate(u, v); g.scale(1, sy); const q = g.createRadialGradient(0, 0, 0, 0, 0, r); q.addColorStop(0, col); q.addColorStop(1, col.replace(/[\d.]+\)$/, '0)')); g.fillStyle = q; g.fillRect(-r, -r, 2 * r, 2 * r); g.restore(); };
  const line = (pts, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], i) => { const q = P(x, y); i ? g.lineTo(...q) : g.moveTo(...q); }); g.stroke(); };
  const arc = (f, a, b, n = 14) => Array.from({ length: n + 1 }, (_, i) => f(a + (b - a) * i / n));
  for (const s of [-1, 1]) { soft(s * .5, -.2, 90, 'rgba(206,110,86,.38)'); soft(s * .33, .1, 62, 'rgba(128,72,58,.5)', .75); soft(s * .34, -.05, 46, 'rgba(150,88,74,.38)', .5); soft(s * .6, -.62, 80, 'rgba(120,96,88,.22)'); }
  soft(0, -.17, 44, 'rgba(208,112,90,.4)'); soft(0, -.62, 70, 'rgba(130,100,92,.25)');
  if (young) { g.fillStyle = 'rgba(60,42,34,.16)'; let r = 5; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 9000; i++) { const u = rnd() * S, a = Math.abs(Math.PI - u / S * 2 * Math.PI - 0) , v = rnd() * S * .62; const q = Math.cos(v / S * Math.PI); if (q > hairline(Math.min(Math.PI, a)) + .04) g.fillRect(u, v, 2, 2); } line(arc(x => [x, .46 + Math.cos(x * 7) * .012], -.26, .26), 3, 'rgba(90,52,38,.4)'); }   // бръсната глава
  else for (const [y, w] of [[.5, .36], [.6, .32], [.41, .26]]) line(arc(x => [x, y + Math.cos(x * 7) * .012], -w, w), 3.5, 'rgba(140,84,66,.42)');       // бръчки на челото
  if (!young) for (const s of [-1, 1]) {
    line(arc(t => [s * (.17 + t * .24 - t * t * .02), -.17 - t * .42], 0, 1), 6, 'rgba(140,78,62,.55)');                                               // гънки нос–уста
    line(arc(t => [s * (.18 + t * .3), -.035 - Math.sin(t * Math.PI) * .07], 0, 1), 4, 'rgba(140,84,72,.5)');                                          // торбички
    for (let k = 0; k < 3; k++) line([[s * .57, .1 - k * .03], [s * .68, .15 - k * .07]], 3, 'rgba(140,84,68,.4)');
    line([[s * .05, .24], [s * .06, .36]], 3.5, 'rgba(140,84,66,.45)'); soft(s * .075, -.265, 11, 'rgba(80,36,30,.8)', .6);
    line(arc(t => [s * (.34 + t * .06), -.6 - t * .14], 0, 1), 4, 'rgba(140,84,70,.4)');
  }
  g.fillStyle = young ? '#a05c4c' : '#b9685c'; g.beginPath(); [...arc(x => [x, -.455 + x * x * .3 + (.27 - Math.abs(x)) * .13 - bump(x, .04) * .008], -.27, .27), ...arc(x => [-x, -.455 + x * x * .3 - Math.sqrt(Math.max(0, 1 - sq(x / .27))) * .055], -.27, .27)].forEach(([x, y], i) => { const q = P(x, y); i ? g.lineTo(...q) : g.moveTo(...q); }); g.fill();
  line(arc(x => [x, -.455 + x * x * .3], -.29, .29), 5, '#6d2f2b');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return faceT[id] = t;
}
let hairT; function hairTex() {
  if (hairT) return hairT; const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); g.fillStyle = '#c9cac9'; g.fillRect(0, 0, S, S); let r = 3; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 1500; i++) { const x = rnd() * S, y = rnd() * S, l = 30 + rnd() * 80, k = rnd(); g.strokeStyle = k < .45 ? `rgba(120,122,126,${.12 + rnd() * .25})` : `rgba(255,255,255,${.1 + rnd() * .3})`; g.lineWidth = 1 + rnd() * 1.6; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l * .5, y - 10 + rnd() * 8, x + l, y + rnd() * 16); g.stroke(); }
  hairT = new THREE.CanvasTexture(c); hairT.colorSpace = THREE.SRGBColorSpace; return hairT;
}
const HL = [[0, .74], [.3, .75], [.58, .7], [.85, .48], [1.05, .3], [1.2, .02], [1.42, -.02], [1.6, .12], [1.85, -.1], [2.2, -.38], [Math.PI, -.46]];   // линия на косата: ъгъл от челото → височина
const hairline = a => { let i = 1; while (HL[i][0] < a) i++; const [a0, y0] = HL[i - 1], [a1, y1] = HL[i], t = (a - a0) / (a1 - a0); return y0 + (y1 - y0) * t * t * (3 - 2 * t); };

// брада на бодигарда: слой около челюстта с дупка за устата
const BL = [[0, -.3], [.3, -.3], [.55, -.42], [.9, -.34], [1.15, -.2], [1.32, .1], [1.5, .12]];
const beardTop = a => { if (a >= 1.5) return .12; let i = 1; while (BL[i][0] < a) i++; const [a0, y0] = BL[i - 1], [a1, y1] = BL[i]; return y0 + (y1 - y0) * smooth(a0, a1, a); };
const beard = (x, y, z) => { const l = Math.hypot(x, y, z); x /= l; y /= l; z /= l; const a = Math.abs(Math.atan2(x, -z)), m = Math.hypot(x / .34, (y + .47) / .085);
  const d = smooth(0, .07, beardTop(a) - y) * smooth(1.56, 1.42, a) * smooth(.95, 1.35, m) * smooth(-.97, -.86, y); return at(x, y, z, .95 + (.075 + Math.sin(x * 60 + y * 31) * .004 + .03 * bump(x, .3) * smooth(-.6, -.8, y)) * d); };
const partsOf = [];
function geo() {
  const id = SKINS.indexOf(K); if (partsOf[id]) return partsOf[id]; const G = {};
  G.skull = sculpt((x, y, z) => at(x, y, z));
  if (id === 1) G.beard = sculpt(beard, 160, 120); else G.hair = sculpt((x, y, z) => {
    const l = Math.hypot(x, y, z); x /= l; y /= l; z /= l; const a = Math.abs(Math.atan2(x, -z)), d = smooth(0, .11, y - hairline(a));
    const wave = Math.sin(x * 26 + z * 9 + y * 6) * .006 + Math.sin(x * 53 - z * 17) * .0035, part = -.05 * bump(x + .42, .035) * smooth(.4, .6, y) * smooth(.5, -.2, z);
    const vol = .085 + .05 * smooth(.3, 1, y) + .045 * bump(x - .15, .5) * smooth(-.1, -.6, z) * smooth(.5, .8, y) + part + wave;
    return at(x, y, z, 1 - .07 + (.07 + vol) * d);
  }, 128, 90);
  G.ear = new THREE.SphereGeometry(1, 20, 16); const p = G.ear.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), rimv = Math.hypot(y, z); p.setXYZ(i, x * .011 * (1 + .7 * smooth(.55, .85, rimv)), y * .036 * (1 - .12 * (y < 0 ? 1 : 0)), z * .022 * (y < 0 ? .8 : 1)); } G.ear.computeVertexNormals();
  return partsOf[id] = G;
}
export function buildHead(rim = m => m, id = 0) {
  K = SKINS[id];
  const g = new THREE.Group(), H = new THREE.Group(), P = geo(); H.position.y = .13; g.add(H);
  const skin = rim(std(K.skin, .6)), brow = rim(std(id ? '#1d1613' : '#8d8d8c', .9));
  const add = (geom, m, pos, o = H) => { const q = new THREE.Mesh(geom, m); if (pos) q.position.copy(pos); q.castShadow = true; o.add(q); return q; };
  add(P.skull, rim(std('#ffffff', .58, { map: faceTex() }))); if (P.hair) add(P.hair, rim(std('#ffffff', .75, { map: hairTex() }))); if (P.beard) add(P.beard, rim(std('#231a16', .95)));
  add(new THREE.CylinderGeometry(.062 * K.neck, .072 * Math.min(1.02, K.neck), .13, 22), skin, V(0, -.012, .012), g);
  const wh = std('#f4f1ec', .25), ir = std('#4a3423', .2), pu = new THREE.MeshBasicMaterial({ color: '#0d0a09' }), gl = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  for (const s of [-1, 1]) {
    const c = face(s * .325, .1, .93), e = new THREE.Group(); e.position.copy(c); e.rotation.y = -s * .16; H.add(e);
    add(new THREE.SphereGeometry(.0165, 20, 14), wh, null, e); add(new THREE.CircleGeometry(.0076, 20).rotateY(Math.PI), ir, V(-s * .0015, 0, -.0166), e); add(new THREE.CircleGeometry(.0038, 16).rotateY(Math.PI), pu, V(-s * .0015, 0, -.017), e); add(new THREE.CircleGeometry(.0014, 8).rotateY(Math.PI), gl, V(-s * .0015 - .0025, .003, -.0173), e);
    const lid = add(new THREE.SphereGeometry(.0183, 22, 12, 0, Math.PI * 2, 0, Math.PI * .5), skin, null, e); lid.rotation.x = .24; lid.rotation.z = -s * .14; const low = add(new THREE.SphereGeometry(.018, 22, 12, 0, Math.PI * 2, Math.PI * .67, Math.PI * .33), skin, null, e); low.rotation.x = .2;
    for (let i = 0; i < 15; i++) { const t = i / 14, q = add(new THREE.CapsuleGeometry(.0043 * (1.1 - t * .5), .011, 3, 7), brow, face(s * (.12 + t * .46), .285 + Math.sin(t * 3) * .03 - t * .05, 1.008)); q.rotation.set(-.3, 0, -s * (1.15 + t * .75)); }   // вежди
    const ear = add(P.ear, skin, at(s * 1, -.02, .12, 1.02)); ear.rotation.set(.12, s * .42, -s * .1);
  }
  if (id === 1) {   // тъмни очила и слушалка със спирален кабел
    const gl2 = std('#07080a', .08, { metalness: .6 }), fr = std('#0c0d10', .35), sh = new THREE.Shape(); sh.moveTo(-.031, .013); sh.quadraticCurveTo(0, .021, .031, .015); sh.quadraticCurveTo(.034, -.012, .017, -.02); sh.quadraticCurveTo(-.004, -.026, -.021, -.017); sh.quadraticCurveTo(-.031, -.006, -.031, .013);
    for (const s of [-1, 1]) {
      const geom = new THREE.ExtrudeGeometry(sh, { depth: .004, bevelEnabled: true, bevelSize: .0022, bevelThickness: .0015, bevelSegments: 3, curveSegments: 14 }); const l = add(geom, gl2, V(s * .04, .017, -.134)); l.rotation.y = -s * .3; if (s < 0) { l.scale.x = -1; gl2.side = THREE.DoubleSide; }
      const a = V(s * .069, .027, -.123), b = V(s * .106, .018, .005), t = add(new THREE.BoxGeometry(.004, .009, a.distanceTo(b)), fr, a.clone().lerp(b, .5)); t.lookAt(b.clone().applyMatrix4(H.matrixWorld)); t.quaternion.setFromUnitVectors(V(0, 0, 1), b.clone().sub(a).normalize());
    }
    add(new THREE.BoxGeometry(.024, .006, .005), fr, V(0, .026, -.139));
    const pts = Array.from({ length: 90 }, (_, i) => { const t = i / 89, a = t * 60, r = .0042 * smooth(0, .15, t); return V(.112 - t * .036 + Math.cos(a) * r, -.004 - t * .15, .012 + t * .045 + Math.sin(a) * r); });
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 260, .0017, 6), std('#e9ebee', .4)); add(new THREE.SphereGeometry(.0085, 14, 10), std('#e9ebee', .4), V(.111, -.002, .008));
  }
  return g;
}

/* ---------- костюм: сакото е тяло от пръстени, реверите, ризата и вратовръзката лежат върху него ---------- */
const RINGS = [[-.17, .212, .14, .004], [-.05, .203, .138, 0], [.08, .19, .134, -.004], [.2, .194, .138, -.004], [.34, .212, .136, 0], [.44, .212, .122, .003], [.5, .176, .102, .006], [.545, .11, .083, .008], [.575, .076, .07, .01]], N = 2.5;
const ring = y => { let i = 1; while (i < RINGS.length - 1 && RINGS[i][0] < y) i++; const A = RINGS[i - 1], B = RINGS[i], t = smooth(A[0], B[0], y); return [A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t, A[3] + (B[3] - A[3]) * t]; };
const front = (x, y) => { const [w, d, z] = ring(y); return z - d * Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, Math.abs(x / w)), N)), 1 / N); };
function torso() {
  const n = 40, m = 34, p = [], idx = []; for (let j = 0; j <= m; j++) { const y = -.17 + .745 * j / m, [w, d, z] = ring(y); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), e = 2 / N; p.push(Math.sign(c) * Math.abs(c) ** e * w, y, z + Math.sign(s) * Math.abs(s) ** e * d); if (j < m) { const q = j * n + i, r = j * n + (i + 1) % n; idx.push(q, q + n, r, r, q + n, r + n); } } }
  const c = p.length / 3; p.push(0, -.17, 0); for (let i = 0; i < n; i++) idx.push(c, i, (i + 1) % n);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function patch(l, r, y0, y1, eps, rows = 22, cols = 6) {   // плат върху предницата между x = l(y) и x = r(y)
  const p = [], uv = [], idx = []; for (let j = 0; j <= rows; j++) { const y = y0 + (y1 - y0) * j / rows, a = l(y), b = r(y); for (let i = 0; i <= cols; i++) { const x = a + (b - a) * i / cols; p.push(x, y, front(x, y) - eps); uv.push(1 - i / cols, j / rows); if (i < cols && j < rows) { const q = j * (cols + 1) + i; idx.push(q, q + cols + 1, q + 1, q + 1, q + cols + 1, q + cols + 2); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
export function buildSuit(tie, rim = m => m, id = 0) {
  K = SKINS[id];
  const g = new THREE.Group(), D = { side: THREE.DoubleSide }, suit = rim(std(K.suit, .85, D)), lap = rim(std(K.lap, .7, D)), seam = std(K.seam, .9, D), shirt = rim(std('#f3f4f6', .75, D)), tm = rim(std(tie, .5, D)), td = std(new THREE.Color(tie).multiplyScalar(.62), .5, D);
  const add = (geom, m) => { const q = new THREE.Mesh(geom, m); q.castShadow = q.receiveShadow = true; g.add(q); return q; };
  const Y = .19, v = y => Math.min(.002 + .082 * Math.pow(Math.max(0, (y - Y) / .37), .85), ring(y)[0] * .62);
  add(torso(), suit); add(patch(y => -v(y), v, Y, .553, .006, 26, 12), shirt);
  const tw = y => y > .5 ? .017 + (y - .5) * .12 : .013 + (.5 - y) * .055; add(patch(y => -Math.min(tw(y), v(y) * .9), y => Math.min(tw(y), v(y) * .9), Y + .01, .545, .009, 22, 4), tm);
  for (let k = 0; k < 6; k++) { const y0 = .24 + k * .048; add(patch(y => -Math.min(tw(y), v(y) * .9) * .98, y => Math.min(tw(y), v(y) * .9) * .98, y0, y0 + .009, .0105, 2, 4), td); }
  for (const s of [-1, 1]) {
    const o = y => v(y) + (y < .43 ? .062 * smooth(Y, .4, y) : y < .455 ? .062 - (y - .43) * 1.1 : .03 + .012 * smooth(.455, .5, y) - .02 * smooth(.5, .56, y));
    const O = y => Math.min(o(y), ring(y)[0] * .86), L = patch(s > 0 ? v : y => -O(y), s > 0 ? O : y => -v(y), Y, .535, .0115, 34, 5); add(L, lap); add(patch(s > 0 ? O : y => -O(y) - .003, s > 0 ? y => O(y) + .003 : y => -O(y), Y, .5, .005, 34, 1), seam);
    add(patch(s > 0 ? () => .098 : () => -.165, s > 0 ? () => .165 : () => -.098, -.035, -.027, .003, 2, 5), seam);                      // джобове
    const ci = y => .014 + (.556 - y) * .62, co = y => Math.max(ci(y) + .0005, .062 - (.556 - y) * .3); add(patch(s > 0 ? ci : y => -co(y), s > 0 ? co : y => -ci(y), .505, .556, .014, 10, 8), shirt);          // яка
  }
  add(new THREE.CylinderGeometry(.0735, .079, .05, 26, 1, true), shirt).position.set(0, .567, .009);
  add(patch(() => -.0015, () => .0015, -.165, Y, .002, 14, 1), seam);
  for (const y of [.15, .05]) { const b = add(new THREE.CylinderGeometry(.0095, .0095, .006, 14).rotateX(Math.PI / 2), seam); b.position.set(.012, y, front(.012, y) - .004); }
  add(patch(() => -.165, () => -.108, .335, .357, .0045, 3, 5), shirt);                                                                     // кърпичка
  if (K.pin) add(patch(() => -.108, () => -.078, .398, .42, .0165, 2, 3), new THREE.MeshStandardMaterial({ map: flagTex(), roughness: .4, side: THREE.DoubleSide }));
  return g;
}
