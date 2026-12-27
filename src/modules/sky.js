// Səma, günəş, buludlar, ulduzlar. Eyni səmadan ətraf işığı və maşınların üstündəki əkslər alınır.
import * as THREE from 'three';
import { uniform, positionWorld, positionLocal, cameraPosition, normalize, mix, smoothstep, vec3, float, pow, max, dot, mx_fractal_noise_float, mx_noise_float, Fn, atan, floor, fract, step } from 'three/tsl';
import { CSMShadowNode } from 'three/addons/csm/CSMShadowNode.js';
import { shared } from '../lib/still.js';
import { gfx, on } from '../lib/gfx.js';
const DAY_SECONDS = 600;
const KEYS = [ // saat, zenit, üfüq, işıq rəngi, günəş, mühit, ekspozisiya
  [0, 0x02040c, 0x0a1026, 0x90a8ff, 0.35, 0.55, 1.15], [5.4, 0x0a1130, 0x2c2a4a, 0x90a8ff, 0.35, 0.6, 1.15], [6.8, 0x35588f, 0xffa56b, 0xffa968, 2.6, 0.8, 1], [9, 0x2a68b8, 0xb9d3e6, 0xfff0d6, 5, 0.9, 0.82],
  [16, 0x2a66b4, 0xc0d4e2, 0xffebc8, 5, 1.05, 0.85], [18.2, 0x34588f, 0xf2a878, 0xffa35c, 4, 1.15, 1.05], [19.4, 0x1b2350, 0xc8593f, 0xff7a4a, 0.9, 0.95, 1.12], [20.4, 0x050817, 0x171b3a, 0x90a8ff, 0.35, 0.55, 1.15], [24, 0x02040c, 0x0a1026, 0x90a8ff, 0.35, 0.55, 1.15],
];
export default {
  id: 'sky',
  requires: ['render', 'input'],
  init(core) {
    const { scene, camera, renderer } = core.get('render'); this.core = core; this.scene = scene; this.renderer = renderer;
    this.u = { zen: shared(uniform(new THREE.Color())), hor: shared(uniform(new THREE.Color())), sunC: shared(uniform(new THREE.Color())), sun: shared(uniform(new THREE.Vector3(0, 1, 0))), night: shared(uniform(0)), t: shared(uniform(0)), rain: shared(uniform(0)) }; this.lit = mix(float(1), float(0.22), this.u.night);
    const dome = (local) => { const u = this.u, m = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false, fog: false });
      m.colorNode = Fn(() => {
        const d = local ? normalize(positionLocal) : normalize(positionWorld.sub(cameraPosition)), up = max(d.y, 0), s = max(dot(d, u.sun), 0);
        const c = mix(u.hor, u.zen, pow(up, 0.45)).toVar(); c.addAssign(u.sunC.mul(pow(s, 7).mul(0.28).add(pow(s, 90).mul(0.7))).mul(float(1).sub(u.night)));
        c.addAssign(u.sunC.mul(smoothstep(0.99965, 0.9998, s)).mul(mix(float(local ? 12 : 26), 5, u.night)));
        const q = d.xz.div(up.add(0.12)), n = mx_fractal_noise_float(vec3(q.mul(1.1).add(u.t.mul(0.006)), u.t.mul(0.004)), 5), cl = smoothstep(0.05, 0.55, n).mul(smoothstep(0.02, 0.22, up));
        c.assign(mix(c, mix(u.hor.mul(0.75).add(u.sunC.mul(0.35)), u.hor.mul(0.5), smoothstep(0.2, 0.8, n)), cl.mul(0.72)));
        if (!local) c.addAssign(smoothstep(0.72, 0.86, mx_noise_float(d.mul(190))).mul(u.night).mul(float(1).sub(cl)).mul(smoothstep(0, 0.2, d.y)).mul(1.6));
        c.assign(mix(c, mix(u.hor, u.zen, 0.35).mul(0.62), u.rain.mul(smoothstep(-0.05, 0.1, d.y)).mul(0.86)));
        if (local) { // əkslərdə şəhər silueti: binalar, gecə yanan pəncərələr, tünd asfalt
          const az = atan(d.z, d.x).div(6.2832).add(0.5), id = floor(az.mul(46)), top = mx_noise_float(vec3(id.mul(3.7), 1.5, 0)).mul(0.17).add(0.2), wall = smoothstep(0.004, 0, d.y.sub(top)), fx = fract(az.mul(46 * 7)), fy = fract(d.y.mul(34)), pane = step(0.32, fx).mul(step(0.38, fy)), on = step(0.12, mx_noise_float(vec3(floor(az.mul(46 * 7)).mul(1.9), floor(d.y.mul(34)).mul(2.3), 5))), toSun = dot(d.xz.normalize(), u.sun.xz.normalize()).mul(-0.5).add(0.5);
          const stone = vec3(0.5, 0.46, 0.41).mul(u.hor.mul(0.5).add(u.sunC.mul(toSun).mul(0.4).mul(float(1).sub(u.night)))), glass = mix(mix(u.zen, u.hor, 0.4).mul(0.5), vec3(2.6, 1.7, 0.8).mul(on), u.night); c.assign(mix(c, mix(stone, glass, pane.mul(mix(float(0.3), float(1), u.night))), wall));
          return mix(vec3(0.075, 0.072, 0.07).mul(u.hor.mul(2).add(u.sunC.mul(0.7).mul(float(1).sub(u.night)))), c, smoothstep(-0.012, 0.004, d.y));
        }
        return mix(mix(u.hor, vec3(0.32, 0.29, 0.25).mul(u.hor), 0.8), c, smoothstep(-0.06, 0.0, d.y)); // üfüqdən aşağı: yerdən qayıdan işıq
      })(); return m; };
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(4600, 48, 24), dome(false)); this.dome.frustumCulled = false; this.dome.renderOrder = -10; scene.add(this.dome);
    this.envScene = new THREE.Scene(); this.envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 48, 24), dome(true))); this.pmrem = new THREE.PMREMGenerator(renderer); this.envHour = -9;
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = true; this.sun.shadow.camera.layers.set(0); this.sun.shadow.camera.layers.enable(1); Object.assign(this.sun.shadow.camera, { near: 1, far: 900 }); this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.06; this.sun.shadow.radius = 2.5;
    const csm = new CSMShadowNode(this.sun, { cascades: 3, maxFar: 420, mode: 'practical', lightMargin: 260 }); csm.fade = true; this.sun.shadow.shadowNode = csm; this.csm = csm;
    addEventListener('resize', () => csm.mainFrustum && csm.updateFrustums());
    const range = () => { const q = gfx.shadow; this.sun.castShadow = q > 0; csm.maxFar = [130, 110, 200, 320, 460][q]; for (const h of [this.sun.shadow, ...csm.lights.map((l) => l.shadow)]) h.mapSize.setScalar([1024, 1024, 1536, 2048, 2048][q]); if (csm.mainFrustum) csm.updateFrustums(); }; range(); on(['shadow'], range); this.n = 0;
    scene.add(this.sun, this.sun.target); scene.fog = new THREE.Fog(0xffffff, 380, 4300);
    this.a = new THREE.Color(); this.b = new THREE.Color(); this.api = { hour: 17.7, night: 0, rain: 0, sun: this.u.sun.value, sunColor: this.u.sunC.value, focus: new THREE.Vector3(), camera }; this.update(0); return this.api;
  },
  update(dt) {
    const s = this.api, u = this.u; if (this.core.get('input').pressed('time')) s.hour += 3;
    s.hour = (s.hour + (dt * 24) / DAY_SECONDS) % 24; u.t.value += dt;
    let i = 0; while (KEYS[i + 1][0] <= s.hour) i++; const p = KEYS[i], q = KEYS[i + 1], t = (s.hour - p[0]) / (q[0] - p[0]), n = (k) => p[k] + (q[k] - p[k]) * t, c = (k, o) => o.copy(this.a.setHex(p[k]).lerp(this.b.setHex(q[k]), t));
    c(1, u.zen.value); c(2, u.hor.value); c(3, u.sunC.value); this.scene.fog.color.copy(u.hor.value).multiplyScalar(0.92); this.sun.color.copy(u.sunC.value); u.rain.value = s.rain ?? 0; this.sun.color.lerp(u.hor.value, u.rain.value * 0.6); this.sun.intensity = n(4) * (1 - 0.82 * u.rain.value); this.scene.environmentIntensity = n(5) * (1 + 0.25 * u.rain.value); this.scene.fog.far = 4300 - 2900 * u.rain.value; this.scene.fog.near = 380 - 320 * u.rain.value; this.renderer.toneMappingExposure = n(6);
    s.night = u.night.value = s.hour < 12 ? 1 - THREE.MathUtils.smoothstep(s.hour, 5.4, 7) : THREE.MathUtils.smoothstep(s.hour, 18.4, 20); this.core.get('render').glow.value = 0.16 + s.night * 0.42;
    const day = s.hour > 5.9 && s.hour < 19.6, a = day ? ((s.hour - 5.9) / 13.7) * Math.PI : 1.05; u.sun.value.set(Math.cos(a), Math.max(0.07, Math.sin(a) * 0.95), 0.48).normalize();
    this.sun.position.copy(s.focus).addScaledVector(u.sun.value, 300); this.sun.target.position.copy(s.focus); this.dome.position.copy(s.camera.position);
    this.n++; this.csm.lights.forEach((l, i) => { l.shadow.autoUpdate = false; if (!i || (i === 1 ? this.n % 2 === 0 : this.n % 4 === 1) || this.n < 9) l.shadow.needsUpdate = true; }); // uzaq kölgələr hər kadr yox, növbə ilə çəkilir
    if (Math.abs(s.hour - this.envHour) > 0.35 || Math.abs(s.rain - (this.envRain ?? 0)) > 0.2) { this.envHour = s.hour; this.envRain = s.rain; const rt = this.pmrem.fromScene(this.envScene, 0, 0.1, 100, this.env ? { renderTarget: this.env } : {}); this.env = rt; this.scene.environment = rt.texture; }
  },
};
