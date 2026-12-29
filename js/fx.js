// Следи от куршуми, искри, дупки и пламък от дулото. Всичко е в готови запаси, без нови обекти по време на игра.
import * as THREE from './vendor/three.module.min.js';
const A = new THREE.Vector3(), B = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), Mx = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3();
function tex(size, f) { const c = document.createElement('canvas'); c.width = c.height = size; f(c.getContext('2d'), size); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }

export class FX {
  constructor(scene, vmScene) {
    this.scene = scene;
    this.tr = []; this.ti = 0;
    for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(.018, .018, 1), new THREE.MeshBasicMaterial({ color: '#ffe3a6', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); m.visible = false; m.frustumCulled = false; scene.add(m); this.tr.push({ m, t: 9 }); }
    const hole = tex(64, (g, s) => { const q = g.createRadialGradient(32, 32, 2, 32, 32, 30); q.addColorStop(0, 'rgba(15,12,12,.95)'); q.addColorStop(.3, 'rgba(35,28,26,.8)'); q.addColorStop(.45, 'rgba(230,220,205,.35)'); q.addColorStop(1, 'rgba(120,110,100,0)'); g.fillStyle = q; g.fillRect(0, 0, s, s); });
    this.dec = new THREE.InstancedMesh(new THREE.PlaneGeometry(.17, .17), new THREE.MeshLambertMaterial({ map: hole, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), 90);
    this.dec.frustumCulled = false; this.di = 0; this.clearDecals(); scene.add(this.dec);
    const N = this.N = 260; this.pp = new Float32Array(N * 3); this.pc = new Float32Array(N * 3); this.pv = new Float32Array(N * 3); this.pl = new Float32Array(N); this.pi = 0; this.live = 0;
    const g = this.pg = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pp, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.pc, 3)); this.pp.fill(-99);
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: .055, vertexColors: true, transparent: true, map: tex(32, (c, s) => { c.fillStyle = '#fff'; c.beginPath(); c.arc(16, 16, 13, 0, 7); c.fill(); }), alphaTest: .4 })); pts.frustumCulled = false; scene.add(pts);
    const fl = tex(128, (c, s) => { c.translate(64, 64); const q = c.createRadialGradient(0, 0, 2, 0, 0, 62); q.addColorStop(0, '#fffbe6'); q.addColorStop(.25, 'rgba(255,205,110,.95)'); q.addColorStop(1, 'rgba(255,120,30,0)'); c.fillStyle = q; for (let i = 0; i < 6; i++) { c.rotate(Math.PI / 3); c.beginPath(); c.moveTo(-9, 0); c.lineTo(0, -62); c.lineTo(9, 0); c.fill(); } c.beginPath(); c.arc(0, 0, 26, 0, 7); c.fill(); });
    const mk = sc => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: fl, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); s.visible = false; sc.add(s); return s; };
    this.vf = mk(vmScene); this.wf = mk(scene); this.light = new THREE.PointLight('#ffb35c', 0, 9, 1.8); scene.add(this.light); this.vt = this.wt = 0;
  }
  clearDecals() { Mx.makeScale(0, 0, 0); for (let i = 0; i < 90; i++) this.dec.setMatrixAt(i, Mx); this.dec.instanceMatrix.needsUpdate = true; }
  tracer(a, b, strong) { const l = a.distanceTo(b); if (l < 1.5) return; const o = this.tr[this.ti = (this.ti + 1) % 14]; o.a = a.clone(); o.d = b.clone().sub(a).normalize(); o.l = l; o.t = 0; o.k = strong ? .9 : .3; o.m.visible = true; o.m.quaternion.setFromUnitVectors(Z, o.d); }
  decal(p, axis, sign) { A.set(axis === 'x' ? sign : 0, axis === 'y' ? sign : 0, axis === 'z' ? sign : 0); Q.setFromUnitVectors(Z, A); B.copy(p).addScaledVector(A, .008); Mx.compose(B, Q, S.setScalar(.8 + Math.random() * .4)); this.dec.setMatrixAt(this.di = (this.di + 1) % 90, Mx); this.dec.instanceMatrix.needsUpdate = true; }
  burst(p, n, color, speed, dir) { const c = new THREE.Color(color); for (let k = 0; k < n; k++) { const i = this.pi = (this.pi + 1) % this.N, j = i * 3, s = speed * (.3 + Math.random()); this.pp[j] = p.x; this.pp[j + 1] = p.y; this.pp[j + 2] = p.z; this.pv[j] = (Math.random() - .5) * s + (dir ? dir.x * s : 0); this.pv[j + 1] = (Math.random() - .2) * s + (dir ? dir.y * s : 0); this.pv[j + 2] = (Math.random() - .5) * s + (dir ? dir.z * s : 0); const q = .7 + Math.random() * .5; this.pc[j] = c.r * q; this.pc[j + 1] = c.g * q; this.pc[j + 2] = c.b * q; this.pl[i] = .25 + Math.random() * .35; } this.pg.attributes.color.needsUpdate = true; this.live = 1; }
  impact(p, axis, sign, mat) { this.decal(p, axis, sign); const d = { x: axis === 'x' ? sign : 0, y: axis === 'y' ? sign : 0, z: axis === 'z' ? sign : 0 }, c = { crate: '#c08a4e', metal: '#ffd27a', container: '#ffd27a', barrel: '#ffd27a' }[mat] || '#d8cbb5'; this.burst(p, 7, c, 2.6, d); }
  smoke(p) { this.burst(p, 2, '#d9d4cc', .5); }
  boom(p) {
    if (!this.fire) { this.fire = []; for (let i = 0; i < 7; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.ball ??= tex(128, (c, z) => { const q = c.createRadialGradient(64, 64, 2, 64, 64, 62); q.addColorStop(0, '#fff8dc'); q.addColorStop(.3, 'rgba(255,190,80,.95)'); q.addColorStop(.65, 'rgba(230,90,25,.6)'); q.addColorStop(1, 'rgba(120,40,20,0)'); c.fillStyle = q; c.fillRect(0, 0, z, z); }), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); s.visible = false; this.scene.add(s); this.fire.push(s); } this.bl = new THREE.PointLight('#ff9a45', 0, 16, 1.4); this.scene.add(this.bl); }
    this.bt = 0; this.fire.forEach((s, i) => { s.position.set(p.x + (Math.random() - .5) * (i ? 1.6 : 0), p.y + (i ? Math.random() * 1.1 : .1), p.z + (Math.random() - .5) * (i ? 1.6 : 0)); s.userData.r = i ? 1.4 + Math.random() * 1.2 : 4; s.userData.d = i * .025; s.material.rotation = Math.random() * 6; }); this.bl.position.set(p.x, p.y + .5, p.z);
    this.burst(p, 40, '#ffb35c', 9); this.burst(p, 40, '#6a625c', 6); this.burst(p, 24, '#ffffff', 7);
  }
  flash(view, pos, world, silent) { const s = view ? this.vf : this.wf; s.position.copy(pos); s.material.rotation = Math.random() * 6; s.scale.setScalar((view ? .2 : .55) * (silent ? .45 : 1) * (.8 + Math.random() * .4)); s.visible = true; view ? this.vt = .04 : this.wt = .045; if (!silent) { this.light.position.copy(world); this.light.intensity = 9; } }
  update(dt) {
    if (this.fire && this.bt < 1) { this.bt += dt; for (const s of this.fire) { const t = (this.bt - s.userData.d) / .55; s.visible = t > 0 && t < 1; if (s.visible) { s.scale.setScalar(s.userData.r * (.35 + .65 * Math.sqrt(t))); s.material.opacity = (1 - t) * (1 - t); } } this.bl.intensity = 60 * Math.max(0, 1 - this.bt * 2.4); }
    for (const o of this.tr) if (o.m.visible) { o.t += dt; const h = Math.min(o.l, o.t * 210), len = Math.min(3.2, h); o.m.position.copy(o.a).addScaledVector(o.d, h - len / 2); o.m.scale.z = Math.max(.01, len); o.m.material.opacity = o.k; if (h >= o.l) o.m.visible = false; }
    if (this.live) { this.live = 0; for (let i = 0; i < this.N; i++) if (this.pl[i] > 0) { this.live = 1; const j = i * 3; this.pl[i] -= dt; this.pv[j + 1] -= 9 * dt; for (let k = 0; k < 3; k++) this.pp[j + k] += this.pv[j + k] * dt; if (this.pl[i] <= 0) this.pp[j + 1] = -99; } this.pg.attributes.position.needsUpdate = true; }
    if (this.vt > 0 && (this.vt -= dt) <= 0) this.vf.visible = false; if (this.wt > 0 && (this.wt -= dt) <= 0) this.wf.visible = false; this.light.intensity *= Math.exp(-dt * 40);
  }
}
