import * as THREE from 'three';
const DAY_SECONDS = 480; // tam sutka 8 dəqiqə çəkir
const KEYS = [ // saat, səma, işıq rəngi, günəş gücü, mühit gücü
  [0, 0x0b1230, 0x8fa8ff, 0.35, 0.55], [5.5, 0x1c2547, 0x9fb0ff, 0.35, 0.6], [7, 0xf0b48a, 0xffc48a, 1.6, 1.1],
  [9.5, 0xa9cfe8, 0xfff1da, 2.9, 1.5], [16, 0xa5cbe6, 0xffeccd, 2.9, 1.5], [18.6, 0xf29a6b, 0xff9d5c, 1.9, 1.1],
  [20.3, 0x2a2b55, 0x9aa6ff, 0.45, 0.65], [24, 0x0b1230, 0x8fa8ff, 0.35, 0.55],
];
export default {
  id: 'sky',
  requires: ['render', 'input'],
  init(core) {
    const { scene } = core.get('render');
    this.core = core; this.scene = scene;
    this.sun = new THREE.DirectionalLight(0xffffff, 3);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 1, far: 420 });
    this.sun.shadow.normalBias = 0.12; this.sun.shadow.bias = -0.0004;
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x8a8172, 1.4);
    scene.add(this.sun, this.sun.target, this.hemi);
    scene.background = new THREE.Color(); scene.fog = new THREE.Fog(0xffffff, 260, 1900);
    this.a = new THREE.Color(); this.b = new THREE.Color();
    this.api = { hour: 17.2, night: 0, focus: new THREE.Vector3() };
    this.update(0);
    return this.api;
  },
  update(dt) {
    const s = this.api;
    if (this.core.get('input').pressed('time')) s.hour += 3;
    s.hour = (s.hour + (dt * 24) / DAY_SECONDS) % 24;
    let i = 0; while (KEYS[i + 1][0] <= s.hour) i++;
    const p = KEYS[i], q = KEYS[i + 1], t = (s.hour - p[0]) / (q[0] - p[0]), mix = (n) => p[n] + (q[n] - p[n]) * t;
    this.scene.background.copy(this.a.setHex(p[1]).lerp(this.b.setHex(q[1]), t));
    this.scene.fog.color.copy(this.a);
    this.sun.color.copy(this.a.setHex(p[2]).lerp(this.b.setHex(q[2]), t));
    this.sun.intensity = mix(3); this.hemi.intensity = mix(4);
    s.night = s.hour < 12 ? 1 - THREE.MathUtils.smoothstep(s.hour, 5.5, 7.5) : THREE.MathUtils.smoothstep(s.hour, 18.2, 20);
    // Gecə günəşin yerini ay tutur, ona görə işıq həmişə üfüqdən yuxarıdır
    const day = s.hour > 6 && s.hour < 19.5, a = day ? ((s.hour - 6) / 13.5) * Math.PI : 1.1;
    this.sun.position.set(Math.cos(a) * 160, Math.max(28, Math.sin(a) * 190), 90).add(s.focus);
    this.sun.target.position.copy(s.focus);
  },
};
