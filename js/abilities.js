// Способности: Iron Dome (купол с летящи прехващачи около героя) и ракетата на RPG-то. Тук е само видимото; щетите са в main.js.
import * as THREE from './vendor/three.module.min.js';
import { rocketMesh } from './models.js';
export const DOME_T = 4, DOME_R = 1.35, DOME_Y = .95, ROCKET_V = 30, BLAST = 4, KILLS = 2;

export class Dome {
  constructor(scene, own) {
    const g = this.root = new THREE.Group(); g.visible = false; scene.add(g); this.t = 0; this.k = 0; this.hit = 0;
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 }, h: { value: 0 }, own: { value: own ? 1 : 0 } },
      vertexShader: 'varying vec3 n, e; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); n = normalMatrix * normal; e = -p.xyz; gl_Position = projectionMatrix * p; }',
      fragmentShader: 'varying vec3 n, e; uniform float k, h, own; void main(){ float f = pow(1. - abs(dot(normalize(n), normalize(e))), 2.2); gl_FragColor = vec4(mix(vec3(.12,.38,1.), vec3(.85,.94,1.), clamp(f * .7 + h, 0., 1.)), k * (own > .5 ? .05 + h * .25 : .1 + f * .6 + h * .4)); }' });
    const ball = new THREE.Mesh(new THREE.SphereGeometry(DOME_R, 40, 28), this.mat);
    this.wire = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(DOME_R * 1.004, 2), 1), new THREE.LineBasicMaterial({ color: '#8ec5ff', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); this.own = own;
    g.add(ball, this.wire); this.m = Array.from({ length: 9 }, (_, i) => {
      const r = rocketMesh(), fl = new THREE.Mesh(new THREE.ConeGeometry(.03, .22, 8).rotateX(Math.PI / 2).translate(0, 0, .3), new THREE.MeshBasicMaterial({ color: '#ffb35c', transparent: true, opacity: .85, blending: THREE.AdditiveBlending, depthWrite: false })); r.add(fl); r.scale.setScalar(.62); g.add(r);
      return { r, fl, a: i / 9 * Math.PI * 2, tilt: [-.35, .1, .5][i % 3], h: [-.35, .25, .0][i % 3], s: [2.6, -3.1, 3.5][i % 3] };
    });
  }
  ping() { this.hit = 1; }
  update(on, p, dt) {
    this.k += ((on ? 1 : 0) - this.k) * Math.min(1, dt * 12); this.root.visible = this.k > .02; if (!this.root.visible) return;
    this.t += dt; this.hit *= Math.exp(-dt * 7); this.root.position.set(p.x, p.y + DOME_Y, p.z); this.root.scale.setScalar(.7 + .3 * this.k); this.mat.uniforms.k.value = this.k; this.mat.uniforms.h.value = this.hit; this.wire.rotation.y = this.t * .25; this.wire.material.opacity = this.k * ((this.own ? .14 : .3) + this.hit * .5);
    for (const q of this.m) { const a = q.a + this.t * q.s, R = DOME_R * .97, y = q.h + Math.sin(a) * q.tilt, k = Math.sqrt(Math.max(.1, R * R - y * y)); q.r.position.set(Math.cos(a) * k, y, Math.sin(a) * k); const d = Math.sign(q.s); q.r.rotation.set(0, Math.atan2(Math.sin(a) * d, -Math.cos(a) * d), 0); q.fl.scale.z = .7 + Math.random() * .6; }
  }
}

export class Rocket {
  constructor(scene, fx) { this.fx = fx; this.g = new THREE.Group(); const r = rocketMesh(); r.scale.setScalar(1.25); this.g.add(r); const f = this.f = new THREE.Mesh(new THREE.ConeGeometry(.055, .5, 10).rotateX(Math.PI / 2).translate(0, 0, .5), new THREE.MeshBasicMaterial({ color: '#ffc46b', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); this.g.add(f); this.g.visible = false; scene.add(this.g); this.on = false; }
  fire(p, d, from) { this.p = p.clone(); this.d = d.clone(); this.off = from.clone().sub(p); this.t = 0; this.on = this.g.visible = true; this.g.lookAt(p.clone().sub(d)); this.g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), d); this.draw(); }
  draw() { this.g.position.copy(this.p).addScaledVector(this.off, Math.exp(-this.t * 9)); }
  stop() { this.on = this.g.visible = false; }
  // test(p, d, len) връща разстояние до удар или null
  update(dt, test, boom) {
    if (!this.on) return; const len = ROCKET_V * dt, h = test(this.p, this.d, len); this.t += dt;
    if (h !== null || this.t > 3) { this.p.addScaledVector(this.d, Math.max(0, (h ?? len) - .12)); this.stop(); return boom(this.p); }
    this.p.addScaledVector(this.d, len); this.f.scale.z = .7 + Math.random() * .6; this.draw(); this.fx.smoke(this.g.position);
  }
}
