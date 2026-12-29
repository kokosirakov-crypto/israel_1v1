// Моделите на оръжията и на героите: сглобени от прости форми, без външни файлове.
import * as THREE from './vendor/three.module.min.js';
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js';
import { flagTex, buildHead, buildSuit, SKINS } from './bibi.js';

export const cadence = v => 3 + v * 1.2;   // ход на краката (рад/с, една крачка е π); по него вървят и звуците на стъпките
export const TEAM = [{ name: 'Red', main: '#e2313c', dark: '#7d1822', glow: '#ff7a6b' }, { name: 'Blue', main: '#2a6ff0', dark: '#163a86', glow: '#6fc3ff' }];

const std = (color, rough = 0.55, metal = 0.15, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...o });
const G = { black: () => std('#24262d', .6), gun: () => std('#3a3e48', .45, .35), steel: () => std('#c6cad1', .35, .3), dark: () => std('#17191f', .7), lens: () => new THREE.MeshBasicMaterial({ color: '#7fd4ff', transparent: true, opacity: 0.07, depthWrite: false }) };
const rb = (w, h, d, r = 0.006) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, Math.min(w, h, d) * 0.45));
const tube = (r, len, r2 = r, seg = 18) => new THREE.CylinderGeometry(r2, r, len, seg).rotateX(-Math.PI / 2);
function put(g, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; g.add(m); return m;
}
function optic(g, y, z, m, w = 0.074, h = 0.06) {   // отворена рамка, през която се вижда точката
  const t = 0.005, d = 0.022;
  put(g, rb(w, t, d, .002), m, 0, y + h / 2, z); put(g, rb(w, t, d, .002), m, 0, y - h / 2, z);
  put(g, rb(t, h, d, .002), m, -w / 2, y, z); put(g, rb(t, h, d, .002), m, w / 2, y, z);
  put(g, new THREE.PlaneGeometry(w, h), G.lens(), 0, y, z).castShadow = false;
}

/* Начало на координатите: дясната ръка. Дулото сочи към -Z. */
function rifle(acc) {
  const g = new THREE.Group(), gun = G.gun(), blk = G.black(), dk = G.dark(), a = std(acc, .5), lt = std('#b4b3b2', .6);
  put(g, rb(.036, .115, .05, .012), dk, 0, -.05, .015, .32);
  put(g, rb(.044, .055, .25), blk, 0, .025, -.075); put(g, rb(.04, .044, .3, .01), lt, 0, .074, -.15);
  put(g, rb(.05, .012, .3, .003), a, 0, .056, -.11);
  put(g, rb(.024, .03, .2), blk, 0, .055, .13); put(g, rb(.04, .125, .05, .012), blk, 0, .035, .245, -.08);
  put(g, rb(.05, .06, .25, .012), blk, 0, .07, -.39); put(g, rb(.034, .014, .26, .003), gun, 0, .106, -.38);
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) put(g, rb(.004, .018, .034, .001), a, s * .0255, .072, -.31 - i * .05);
  put(g, tube(.011, .2), gun, 0, .075, -.6); put(g, tube(.018, .075), dk, 0, .075, -.69); put(g, tube(.0195, .01), a, 0, .075, -.66);
  put(g, rb(.012, .006, .06, .002), dk, 0, -.028, -.06); put(g, rb(.012, .03, .006, .002), dk, 0, -.014, -.09); put(g, rb(.006, .024, .008, .002), gun, 0, -.006, -.055, -.3);
  const mag = new THREE.Group(); put(mag, rb(.028, .09, .068, .006), blk, 0, -.04, 0, -.1); put(mag, rb(.028, .08, .066, .006), blk, 0, -.115, -.016, -.32); put(mag, rb(.03, .014, .07, .004), a, 0, -.15, -.03, -.36);
  mag.position.set(0, .0, -.145); g.add(mag);
  put(g, rb(.024, .03, .06, .004), dk, 0, .108, -.1); optic(g, .154, -.1, dk);
  put(g, rb(.03, .03, .03, .006), blk, 0, .03, -.44);
  return { g, mag, gripL: [0, .035, -.36], muzzle: [0, .075, -.75], sight: .154, dist: .27, hip: [.145, -.175, -.37] };
}
function smg(acc) {
  const g = new THREE.Group(), blk = G.black(), dk = G.dark(), gun = G.gun(), a = std(acc, .5), lt = std('#8b93a1', .5, .25);
  put(g, rb(.036, .11, .046, .012), dk, 0, -.05, .012, .22);
  put(g, rb(.048, .075, .27, .012), blk, 0, .05, -.09); put(g, rb(.05, .026, .2, .006), lt, 0, .078, -.08); put(g, rb(.052, .01, .1, .002), a, 0, .056, -.05);
  put(g, tube(.026, .2), dk, 0, .06, -.32); for (let i = 0; i < 4; i++) put(g, tube(.0275, .012), gun, 0, .06, -.25 - i * .045);
  put(g, rb(.04, .03, .1, .008), blk, 0, .018, -.24); put(g, rb(.026, .07, .034, .01), dk, 0, -.025, -.25, .12);
  put(g, tube(.006, .16), gun, .016, .045, .11); put(g, tube(.006, .16), gun, -.016, .045, .11); put(g, rb(.046, .09, .022, .008), blk, 0, .02, .19);
  put(g, rb(.012, .006, .055, .002), dk, 0, -.022, -.05); put(g, rb(.012, .025, .006, .002), dk, 0, -.01, -.078);
  const mag = new THREE.Group(); put(mag, rb(.024, .17, .04, .005), gun, 0, -.08, 0, -.06); put(mag, rb(.028, .014, .046, .004), a, 0, -.165, .005, -.06); mag.position.set(0, .02, -.135); g.add(mag);
  put(g, rb(.024, .026, .05, .004), dk, 0, .098, -.09); optic(g, .139, -.09, dk, .07, .056);
  return { g, mag, gripL: [0, .0, -.25], muzzle: [0, .06, -.43], sight: .139, dist: .26, hip: [.14, -.165, -.35] };
}
function pistol() {   // светъл затвор, тъмна дръжка и дълъг заглушител
  const g = new THREE.Group(), st = G.steel(), blk = G.black(), dk = G.dark(), gun = G.gun(), mid = std('#878c96', .45, .3);
  put(g, rb(.031, .11, .05, .012), dk, 0, -.047, .014, .26); for (let i = 0; i < 5; i++) put(g, rb(.033, .005, .036, .002), blk, 0, -.022 - i * .015, .008 + i * .004, .26);
  put(g, rb(.029, .026, .185, .005), mid, 0, .016, -.07); put(g, rb(.033, .038, .215, .008), st, 0, .047, -.068);
  put(g, rb(.035, .012, .1, .003), mid, 0, .04, -.12); for (let i = 0; i < 6; i++) put(g, rb(.0345, .026, .004, .001), mid, 0, .049, .006 + i * .0068);
  put(g, rb(.0345, .012, .035, .002), dk, 0, .056, -.055);
  put(g, tube(.0195, .185, .0185, 24), gun, 0, .045, -.27); put(g, tube(.021, .014), st, 0, .045, -.183); put(g, tube(.0205, .01), dk, 0, .045, -.345); put(g, tube(.0125, .004), dk, 0, .045, -.3635);
  for (let i = 0; i < 3; i++) put(g, tube(.0202, .006), dk, 0, .045, -.225 - i * .03);
  put(g, rb(.01, .005, .055, .002), dk, 0, -.028, -.045); put(g, rb(.01, .034, .006, .002), dk, 0, -.012, -.073); put(g, rb(.005, .022, .007, .002), dk, 0, -.006, -.042, -.25);
  for (const s of [-1, 1]) put(g, rb(.007, .01, .008, .001), dk, s * .0085, .07, .028); put(g, rb(.005, .01, .008, .001), dk, 0, .07, -.165);
  const mag = new THREE.Group(); put(mag, rb(.024, .1, .036, .004), blk, 0, -.05, 0); put(mag, rb(.032, .012, .052, .004), mid, 0, -.102, .002); mag.position.set(0, -.002, .0); mag.rotation.x = .26; g.add(mag);
  return { g, mag, gripL: [-.022, -.05, .0], muzzle: [0, .045, -.38], sight: .088, dist: .36, hip: [.125, -.135, -.4] };
}
function knife(acc) {
  const g = new THREE.Group(), dk = G.dark(), a = std(acc, .5), st = std('#dfe3e8', .25, .35);
  put(g, rb(.026, .034, .13, .01), dk, 0, 0, .01); for (let i = 0; i < 4; i++) put(g, rb(.028, .036, .008, .003), a, 0, 0, -.025 + i * .024);
  put(g, rb(.02, .07, .014, .005), a, 0, 0, -.062); put(g, rb(.02, .03, .02, .006), a, 0, 0, .083);
  const s = new THREE.Shape(); s.moveTo(0, -.017); s.lineTo(.15, -.019); s.quadraticCurveTo(.2, -.012, .232, .02); s.lineTo(.15, .017); s.lineTo(.13, .012); s.lineTo(0, .015);
  const geo = new THREE.ExtrudeGeometry(s, { depth: .003, bevelEnabled: true, bevelSize: .0015, bevelThickness: .002, bevelSegments: 1 }).rotateY(Math.PI / 2).translate(-.0015, 0, -.066);
  put(g, geo, st);
  return { g, mag: null, gripL: null, muzzle: [0, 0, -.3], sight: 0, dist: .4, hip: [.17, -.15, -.36] };
}
function rpg() {   // тръба на рамото, ракета отпред и знамето на Израел върху нея
  const g = new THREE.Group(), od = std('#5d6548', .75, .05), dk = G.dark(), wd = std('#8a5a33', .7, 0), wh = std('#f4f6fa', .5, .05), bl = std('#0038b8', .5, .05);
  put(g, rb(.034, .11, .046, .012), wd, 0, -.05, .014, .28); put(g, rb(.03, .09, .04, .01), wd, 0, -.03, -.26, .1);
  put(g, tube(.034, .95), od, 0, .085, .05); put(g, tube(.07, .12, .036), od, 0, .085, .57); put(g, tube(.042, .16), wd, 0, .085, .3);
  put(g, new THREE.CylinderGeometry(.0465, .0465, .48, 28, 1, true).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: flagTex('tube'), roughness: .55 }), 0, .085, -.09);
  for (const z of [-.335, .155]) put(g, tube(.049, .014), dk, 0, .085, z);
  put(g, rb(.014, .06, .02, .003), dk, 0, .145, .1); put(g, new THREE.CylinderGeometry(.0045, .0045, .25, 8), wd, 0, .235, -.35);
  const cloth = new THREE.PlaneGeometry(.21, .1527, 14, 4), p = cloth.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + .105; p.setXYZ(i, x + .004, p.getY(i) - x * .08, Math.sin(x * 34) * .012 * Math.min(1, x * 12)); } cloth.computeVertexNormals();
  put(g, cloth, new THREE.MeshStandardMaterial({ map: flagTex(), roughness: .9, side: THREE.DoubleSide }), 0, .28, -.35);   // знаменце на прът
  const mag = new THREE.Group(); mag.add(rocketMesh(wh, bl, dk)); mag.position.set(0, .085, -.52); g.add(mag);
  return { g, mag: null, rocket: mag, gripL: [0, -.05, -.26], muzzle: [0, .085, -.75], sight: .16, dist: .3, hip: [.13, -.215, -.6] };
}
export function rocketMesh(wh = std('#f4f6fa', .5, .05), bl = std('#0038b8', .5, .05), dk = G.dark()) {   // носът сочи към -Z
  const g = new THREE.Group(); put(g, tube(.02, .2), dk, 0, 0, .08); put(g, tube(.03, .07, .056), wh, 0, 0, -.035); put(g, tube(.056, .05), bl, 0, 0, -.095); put(g, tube(.056, .03), wh, 0, 0, -.135); put(g, tube(.056, .15, .008), wh, 0, 0, -.225); put(g, tube(.0305, .03, .0185), bl, 0, 0, -.265);
  for (let i = 0; i < 4; i++) { const f = put(g, rb(.004, .07, .06, .002), bl, 0, 0, .16); f.rotation.z = i * Math.PI / 2; f.translateY(.04); } return g;
}
export const buildWeapon = (i, acc = '#ff8a3c') => [rifle, smg, pistol, knife, rpg][i](acc);

/* Крайник между две точки */
const UP = new THREE.Vector3(0, 1, 0), tmp = new THREE.Vector3();
function span(m, a, b) { tmp.subVectors(b, a); m.position.addVectors(a, b).multiplyScalar(.5); m.quaternion.setFromUnitVectors(UP, tmp.normalize()); }
const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const W0 = v(), kv = v(), pv = v(), md = v();
function bend(S, T, l1, l2, pole, out) {   // обратна кинематика с две кости
  kv.subVectors(T, S); let d = kv.length(); const mx = l1 + l2 - 1e-3;
  if (d > mx) { kv.multiplyScalar(mx / d); T.copy(S).add(kv); d = mx; } kv.normalize();
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  pv.copy(pole).addScaledVector(kv, -pole.dot(kv)).normalize(); return out.copy(S).addScaledVector(kv, a).addScaledVector(pv, h);
}

/* Оръжие в ръцете на играча (от първо лице) */
export function buildViewmodel(team) {
  const root = new THREE.Group(), T = TEAM[team], guns = [], slv = std(SKINS[0].suit, .85, 0), slvD = slv, links = [], glove = std(SKINS[0].skin, .6, 0), pad = std('#f3f4f6', .7, 0);
  for (let i = 0; i < 5; i++) {
    const w = buildWeapon(i, T.main), h = new THREE.Group(); h.add(w.g); root.add(h); h.visible = false;
    const link = std(T.main, .35, .3);
    const arm = (from, to, right) => {
      const a = v(...from), b = v(...to), k = b.clone().lerp(a, .3), L = a.distanceTo(k), g = new THREE.Group();
      const m = new THREE.Mesh(new THREE.CylinderGeometry(.04, .058, L, 16), slv); span(m, a, k); g.add(m);
      const cf = k.clone().lerp(b, .62), c = new THREE.Mesh(new THREE.CylinderGeometry(.0335, .036, .05, 18), pad); span(c, cf, k.clone().lerp(b, .82)); g.add(c); const cl = new THREE.Mesh(new THREE.SphereGeometry(.008, 10, 8), link); cl.position.copy(k).lerp(b, .72).add(v(right ? -.02 : .02, .03, 0)); g.add(cl); links.push(cl);
      const f = new THREE.Mesh(new THREE.CylinderGeometry(.036, .04, k.distanceTo(b) * .68, 16), slvD); span(f, k, k.clone().lerp(b, .68)); const wr = new THREE.Mesh(new THREE.CylinderGeometry(.025, .027, k.distanceTo(b) * .3, 14), glove); span(wr, k.clone().lerp(b, .72), b); g.add(wr); g.add(f);
      const hand = new THREE.Group(); hand.position.copy(b);
      if (right) {
        put(hand, rb(.062, .085, .07, .022), glove, .004, .002, .022, .25);
        for (let q = 0; q < 3; q++) put(hand, rb(.066, .021, .05, .01), glove, -.004, .012 - q * .023, -.014 + q * .006, .2);
        put(hand, rb(.016, .02, .062, .008), glove, .022, .042, -.034); put(hand, rb(.018, .02, .055, .008), glove, -.024, .042, -.008);
      } else {
        put(hand, rb(.07, .036, .08, .016), glove, 0, -.018, 0); for (let q = 0; q < 4; q++) put(hand, rb(.018, .05, .018, .008), glove, .034, .008, -.03 + q * .02);
        put(hand, rb(.018, .052, .024, .008), glove, -.036, .008, .012);
      }
      g.add(hand); return g;
    };
    h.add(arm([.13, -.3, .42], [0, -.045, .02], true));
    let left = null;
    if (w.gripL) { const q = w.gripL; left = arm([-.26, -.34, q[2] + .42], [q[0], q[1] - .005, q[2]], false); h.add(left); }
    h.traverse(o => { o.castShadow = false; o.frustumCulled = false; });
    const mz = new THREE.Object3D(); mz.position.set(...w.muzzle); h.add(mz);
    guns.push({ ...w, holder: h, left, muzzleObj: mz });
  }
  return { root, guns, setSkin(id) { const k = SKINS[id]; slv.color.set(k.polo ? k.skin : k.suit); glove.color.set(k.skin); links.forEach(l => { l.visible = !k.polo; }); } };   // Pete е с къси ръкави и накитник
}

/* Герой */
export class Character {
  constructor(team) {
    const T = TEAM[team]; this.team = team; this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body);
    const rim = m => { m.onBeforeCompile = s => { s.uniforms.rc = { value: new THREE.Color(T.glow) }; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 rc;').replace('#include <opaque_fragment>', 'outgoingLight+=rc*pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.)*.18;\n#include <opaque_fragment>'); }; return m; };
    const suit = this.mSuit = rim(std(SKINS[0].suit, .85, 0)), fore = this.mFore = rim(std(SKINS[0].suit, .85, 0)), legs = this.mLegs = rim(std(SKINS[0].suit, .85, 0)), skin = this.mSkin = rim(std(SKINS[0].skin, .6, 0)), white = rim(std('#f3f4f6', .75, 0)), shoe = rim(std('#121216', .3, .1));
    const cap = (r, l, m, r2 = r) => { const g = new THREE.Group(); const c = new THREE.Mesh(new THREE.CylinderGeometry(r2, r, l, 18), m); g.add(c); for (const [s, R] of [[1, r2], [-1, r]]) { const b = new THREE.Mesh(new THREE.SphereGeometry(R, 18, 12), m); b.position.y = s * l / 2; g.add(b); } g.traverse(o => { o.castShadow = true; }); this.body.add(g); return g; };
    const hand = s => { const g = new THREE.Group(); this.body.add(g); put(g, rb(.07, .085, .08, .026), skin); for (let i = 0; i < 4; i++) put(g, rb(.072, .02, .045, .009), skin, -s * .004, .03 - i * .021, -.03); put(g, rb(.02, .024, .06, .009), skin, -s * .036, .03, -.02); put(g, new THREE.CylinderGeometry(.044, .044, .035, 16).rotateX(Math.PI / 2), white, 0, 0, .05); return g; };

    const tor = this.torso = new THREE.Group(); this.body.add(tor); const hd = this.head = new THREE.Group(); tor.add(hd); hd.position.set(0, .56, 0);
    this.looks = SKINS.map((_, i) => { const s = buildSuit(T.main, rim, i, team), h = buildHead(rim, i); tor.add(s); hd.add(h); s.visible = h.visible = !i; return [s, h]; }); this.skin = 0;

    this.gun = new THREE.Group(); tor.add(this.gun); this.gun.position.set(.07, .4, -.3);
    this.guns = [0, 1, 2, 3, 4].map(i => { const w = buildWeapon(i, T.main); w.g.visible = false; if (i === 2) w.g.position.z = -.12; if (i === 3) { w.g.position.set(.1, -.06, -.06); } if (i === 4) { w.g.position.set(.1, .02, .1); } this.gun.add(w.g); return w; });
    this.arms = [1, -1].map(s => ({ s, up: cap(.082, .24, suit, .062), lo: cap(.062, .2, fore, .05), hand: hand(s) }));
    this.legs = [1, -1].map(s => { const f = new THREE.Group(); this.body.add(f); put(f, rb(.092, .075, .25, .034), shoe, 0, .045, -.05); put(f, rb(.096, .016, .27, .007), shoe, 0, .009, -.05); put(f, new THREE.CylinderGeometry(.066, .078, .13, 16), legs, 0, .115, .015); return { s, up: cap(.106, .4, legs, .082), lo: cap(.081, .34, legs, .068), foot: f }; });
    this.ph = 0; this.dead = 0; this.w = -1; this.kick = 0; this.air = 0; this.step = -1; this.root.traverse(o => { o.frustumCulled = false; });
  }
  setSkin(id) { if (id === this.skin) return; this.skin = id; this.looks.forEach((l, i) => l.forEach(o => { o.visible = i === id; })); const k = SKINS[id]; this.mSuit.color.set(k.polo ? k.suit[this.team] : k.suit); this.mFore.color.set(k.polo ? k.skin : k.suit); this.mLegs.color.set(k.legs || k.suit); this.mSkin.color.set(k.skin); }
  // p: {x,y,z,yaw,pitch,crouch,weapon,vx,vz,ground,alive,reload}
  update(p, dt) {
    const r = this.root, c = p.crouch || 0; r.position.set(p.x, p.y, p.z); r.rotation.y = p.yaw;
    this.dead = p.alive ? 0 : Math.min(1, this.dead + dt * 2.4); this.kick *= Math.exp(-dt * 16);
    this.air += ((p.ground ? 0 : 1) - this.air) * Math.min(1, dt * 12);
    const e = this.dead * this.dead * (3 - 2 * this.dead); this.body.rotation.x = e * 1.45; this.body.position.set(0, e * .14, e * .1); this.body.rotation.z = e * .25;
    if (p.weapon !== this.w) { this.w = p.weapon; this.guns.forEach((g, i) => { g.g.visible = i === p.weapon; }); }
    const cy = Math.cos(p.yaw), sy = Math.sin(p.yaw), lx = (p.vx || 0) * cy - (p.vz || 0) * sy, lz = (p.vx || 0) * sy + (p.vz || 0) * cy, sp = Math.hypot(lx, lz);
    const half = Math.floor(this.ph / Math.PI); this.ph += dt * (sp > .2 ? cadence(sp) : 0);
    const now = Math.floor(this.ph / Math.PI); this.step = now !== half && p.ground ? (now % 2 ? 0 : 1) : -1;   // кой крак току-що докосна пода: 0 ляв, 1 десен
    const mv = Math.min(1, sp / 2.5) * (1 - this.air) * (1 - this.dead);
    const hip = .92 - .42 * c - Math.cos(this.ph) ** 2 * .038 * mv, pit = p.pitch * (1 - this.dead), run = Math.min(1, sp / 6);
    this.torso.position.set(0, hip, .02 * c); this.torso.rotation.set(-.1 - .22 * c - run * .1 * (lz < 0 ? 1 : -.4) + pit * .3, 0, -lx * .012);
    this.head.rotation.x = pit * .55 - this.torso.rotation.x * .8 + pit * .15;
    this.gun.rotation.set(pit - this.torso.rotation.x + (p.reload ? -.45 : 0) + this.kick * .12, 0, p.reload ? .35 : 0); this.gun.position.z = -.3 + this.kick * .05 + (p.weapon === 0 ? .06 : 0); this.gun.position.y = .4 + pit * .08;
    this.torso.updateMatrix(); this.gun.updateMatrix(); const W = this.guns[p.weapon]; W.g.updateMatrix();
    const toBody = (x, y, z) => v(x, y, z).applyMatrix4(W.g.matrix).applyMatrix4(this.gun.matrix).applyMatrix4(this.torso.matrix);
    for (const A of this.arms) {
      const S = v(A.s * .215, .47, 0).applyMatrix4(this.torso.matrix);
      const Q = A.s > 0 ? toBody(0, -.045, .02) : W.gripL ? toBody(...W.gripL) : v(-.17, .3, -.3).applyMatrix4(this.torso.matrix);
      const E = bend(S, Q, .27, .27, v(A.s * .7, -1, .25), md); span(A.up, S, E); span(A.lo, E, W0.copy(E).lerp(Q, .84)); A.hand.position.copy(Q); A.hand.rotation.x = this.torso.rotation.x + this.gun.rotation.x;
    }
    const dx = sp > .1 ? lx / sp : 0, dz = sp > .1 ? lz / sp : 0, st = Math.min(.38, .1 + sp * .052) * mv;
    for (const L of this.legs) {
      const a = this.ph + (L.s > 0 ? 0 : Math.PI), H = v(L.s * .105, hip - .03, .01), ac = this.air;
      const F = v(L.s * (.12 + .03 * c) + dx * Math.cos(a) * st, .09 + Math.max(0, -Math.sin(a)) * .17 * mv + ac * .16, (L.s > 0 ? -.06 : .1) * (1 - mv) * (1 + c * 1.6) + dz * Math.cos(a) * st + ac * .1 * L.s);
      const N = bend(H, F, .43, .43, v(L.s * .15, 0, -1), md); span(L.up, H, N); span(L.lo, N, F); L.foot.position.set(F.x, F.y - .09, F.z); L.foot.rotation.x = Math.max(0, -Math.sin(a)) * .5 * mv + ac * .5;
    }
  }
  muzzleWorld(out) { const W = this.guns[this.w < 0 ? 0 : this.w]; this.root.updateMatrixWorld(true); return out.set(...W.muzzle).applyMatrix4(W.g.matrixWorld); }
}
