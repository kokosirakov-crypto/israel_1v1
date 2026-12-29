// Небе и осветление според часа (0–24). Лампите се палят сами на смрачаване.
import * as THREE from './vendor/three.module.min.js';

const K = [ // час, зенит, хоризонт, слънце/луна, сила, небесна светлина, земна, сила, лампи
  [0, '#070b1f', '#1b2747', '#8fb0ff', 0.75, '#4a62a8', '#2a2638', 1.0, 1],
  [4.8, '#0b1230', '#2c3560', '#8fb0ff', 0.6, '#4a62a8', '#2a2638', 1.0, 1],
  [6, '#36508f', '#f0a084', '#ffb489', 0.25, '#8f94c8', '#5a4a4a', 1.2, 0.7],
  [7.5, '#5b9be0', '#ffd9b0', '#ffd2a0', 2.3, '#bcd3ff', '#8a7360', 1.6, 0],
  [11, '#3d8fe6', '#cfe8fb', '#fff2dc', 3.1, '#cfe4ff', '#b09a80', 1.95, 0],
  [15.5, '#3d8fe6', '#d6e9f7', '#ffeccb', 3.0, '#cfe4ff', '#b09a80', 1.95, 0],
  [18, '#4b6fc4', '#ffb374', '#ffa05a', 2.5, '#b9b6e6', '#94694f', 1.25, 0.15],
  [19.3, '#3a3f86', '#f4775a', '#ff7a4a', 0.9, '#8f86c8', '#6a4a52', 1.1, 0.75],
  [20.6, '#141a45', '#54407a', '#8fb0ff', 0.3, '#5a62ac', '#332a42', 1.0, 1],
  [22, '#080d24', '#1d294c', '#8fb0ff', 0.75, '#4a62a8', '#2a2638', 1.0, 1],
  [24, '#070b1f', '#1b2747', '#8fb0ff', 0.75, '#4a62a8', '#2a2638', 1.0, 1],
].map(k => k.map((v, i) => (typeof v === 'string' ? new THREE.Color(v) : v)));

export class Sky {
  constructor(scene, vmScene) {
    this.scene = scene;
    this.sun = new THREE.DirectionalLight('#fff', 3);
    this.sun.castShadow = true;
    const c = this.sun.shadow.camera; c.left = -18; c.right = 18; c.top = 18; c.bottom = -18; c.near = 1; c.far = 90;
    this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.03;
    this.hemi = new THREE.HemisphereLight('#fff', '#888', 1.4);
    scene.add(this.sun, this.sun.target, this.hemi);
    this.vmSun = new THREE.DirectionalLight('#fff', 2); this.vmHemi = new THREE.HemisphereLight('#fff', '#888', 1.4);
    vmScene.add(this.vmSun, this.vmHemi);
    scene.fog = new THREE.Fog('#cfe8fb', 45, 130);
    this.u = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunC: { value: new THREE.Color() }, dir: { value: new THREE.Vector3(0, 1, 0) }, night: { value: 0 } };
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(200, 32, 20), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.u,
      vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 d;uniform vec3 top,hor,sunC,dir;uniform float night;
        float h3(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}
        float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
        void main(){vec3 n=normalize(d);float y=max(n.y,0.);vec3 c=mix(hor,top,pow(smoothstep(0.,.75,y),.65));
          float s=max(dot(n,dir),0.);c+=sunC*(pow(s,900.)*3.*(1.-night*.4)+pow(s,14.)*.22*(1.-night*.8));
          vec2 q=n.xz/(n.y+.18)*2.;float cl=ns(q)*.5+ns(q*2.1+3.)*.3+ns(q*4.3)*.2;cl=smoothstep(.52,.8,cl)*smoothstep(.04,.3,n.y);
          c=mix(c,mix(hor*1.05+.12*(1.-night),sunC,.2),cl*mix(.65,.14,night));
          vec3 g=floor(n*190.);float st=step(.9975,h3(g))*smoothstep(.05,.3,n.y);c+=st*night*(.5+.5*h3(g+1.))*(1.-cl);
          gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
        }` }));
    this.dome.renderOrder = -10; scene.add(this.dome);
  }
  set(h) {
    h = ((h % 24) + 24) % 24; this.hour = h;
    let i = 0; while (K[i + 1][0] < h) i++;
    const a = K[i], b = K[i + 1], t = (h - a[0]) / (b[0] - a[0]);
    const col = n => a[n].clone().lerp(b[n], t), num = n => a[n] + (b[n] - a[n]) * t;
    const top = col(1), hor = col(2), sunC = col(3), day = h > 6 && h < 20;
    const ang = day ? (h - 5) / 15.5 * Math.PI : 1.0;
    const dir = new THREE.Vector3(-0.35, Math.max(0.2, Math.sin(ang)) , Math.cos(ang) * 0.95 + 0.12).normalize();
    this.u.top.value.copy(top); this.u.hor.value.copy(hor); this.u.sunC.value.copy(sunC); this.u.dir.value.copy(dir);
    this.u.night.value = THREE.MathUtils.clamp((num(8) - 0.5) * 2, 0, 1);
    this.sun.color.copy(sunC); this.sun.intensity = num(4); this.sun.position.copy(dir).multiplyScalar(45);
    this.hemi.color.copy(col(5)); this.hemi.groundColor.copy(col(6)); this.hemi.intensity = num(7);
    this.vmSun.color.copy(sunC); this.vmSun.intensity = Math.max(0.7, num(4) * 0.8); this.vmSun.position.set(0.5, 1, 0.6);
    this.vmHemi.color.copy(col(5)); this.vmHemi.groundColor.copy(col(6)); this.vmHemi.intensity = num(7) * 1.1;
    const warm = new THREE.Color('#ffe9d2'), lk = num(8) * .6; this.vmHemi.color.lerp(warm, lk); this.vmHemi.groundColor.lerp(new THREE.Color('#6b5a50'), lk); this.vmSun.color.lerp(new THREE.Color('#ffc890'), lk);
    this.scene.fog.color.copy(hor);
    this.lamps = num(8);
    return this.lamps;
  }
}
