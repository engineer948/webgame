// Gecə işıqları: yaxın fənərlər və sürülən maşının faraları həqiqi işıq saçır.
import * as THREE from 'three';
import { gfx, on } from '../lib/gfx.js';
export default {
  id: 'lights', optional: true,
  requires: ['render', 'city', 'sky', 'player', 'vehicles'],
  init(core) {
    this.core = core; const { scene } = core.get('render'); this.pool = []; on(['light'], () => { const n = [2, 4, 6, 10][gfx.light]; while (this.pool.length > n) this.pool.pop().l.removeFromParent(); while (this.pool.length < n) { const l = new THREE.PointLight(0xffc27a, 0, 30, 1.7); scene.add(l); this.pool.push({ l, spot: null, k: 0 }); } }, true);
    this.head = new THREE.SpotLight(0xfff1d6, 0, 75, 0.52, 0.65, 1.4); this.tail = new THREE.PointLight(0xff2a18, 0, 9, 2); scene.add(this.head, this.head.target, this.tail); this.timer = 0; return this;
  },
  update(dt) {
    const night = this.core.get('sky').night, p = this.core.get('player'), v = p.vehicle, spots = this.core.get('city').lampSpots;
    if ((this.timer -= dt) < 0) { this.timer = 0.2; const cam = this.core.get('render').camera, d = new THREE.Vector3(); cam.getWorldDirection(d); const cx = p.pos.x + d.x * 14, cz = p.pos.z + d.z * 14;
      const near = spots.map((s) => [(s[0] - cx) ** 2 + (s[2] - cz) ** 2, s]).filter((e) => e[0] < 4900).sort((a, b) => a[0] - b[0]).slice(0, this.pool.length).map((e) => e[1]);
      for (const e of this.pool) if (e.spot && !near.includes(e.spot)) e.out = true; for (const s of near) if (!this.pool.some((e) => e.spot === s)) { const f = this.pool.find((e) => !e.spot); if (f) { f.spot = s; f.out = false; f.k = 0; f.l.position.set(s[0], s[1], s[2]); } } else this.pool.find((e) => e.spot === s).out = false; }
    for (const e of this.pool) { e.k = Math.max(0, Math.min(1, e.k + (e.spot && !e.out ? dt * 3 : -dt * 4))); if (!e.k && e.out) { e.spot = null; e.out = false; } e.l.color.set(e.spot?.[3] ?? 0xffc27a); e.l.intensity = e.k * night * 130 * (e.spot?.[4] ?? 1); }
    if (v) { const h = v.heading, q = v.group; this.head.position.set(0, 0.15, v.spec.l / 2).applyQuaternion(q.quaternion).add(q.position); this.head.target.position.set(0, -1.2, v.spec.l / 2 + 18).applyQuaternion(q.quaternion).add(q.position); this.tail.position.set(0, 0.2, -v.spec.l / 2 - 0.5).applyQuaternion(q.quaternion).add(q.position); }
    this.head.intensity = v ? night * 420 : 0; this.tail.intensity = v ? night * 2 + (v.braking ? 6 : 0) : 0;
  },
};
