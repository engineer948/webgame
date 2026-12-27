// Tramplinlər və tryuklar: uçuş, havada fırlanma, trafikə sürtünmədən yaxın keçmək. Hamısı pul verir.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { finish, partsMaterial, tube } from '../lib/shape.js';
export default {
  id: 'stunts', optional: true,
  requires: ['city', 'physics', 'vehicles', 'player', 'render', 'traffic', 'money'],
  init(core) {
    this.core = core; this.air = 0; this.turn = 0; this.spin = 0; this.near = new Map(); this.best = Number(localStorage.getItem('jump.best') || 0);
    const city = core.get('city'), { world, CANNON } = core.get('physics'), { scene } = core.get('render'), geo = this.shape(city.ramps[0]), mat = partsMaterial(), n = new THREE.Vector3();
    for (const r of city.ramps) {
      const m = new THREE.Mesh(geo, mat); city.normal(r.x + r.dx * 20, r.z + r.dz * 20, n); const pitch = Math.atan2(city.ground(r.x + r.dx * r.L / 2, r.z + r.dz * r.L / 2) - city.ground(r.x - r.dx * r.L / 2, r.z - r.dz * r.L / 2), r.L), y = city.ground(r.x, r.z); m.position.set(r.x, y, r.z); m.rotation.set(-pitch, r.a, 0, 'YXZ'); m.castShadow = m.receiveShadow = true; scene.add(m);
      const q = new THREE.Quaternion().setFromEuler(m.rotation); // yanları və arxası bərkdir, üstü isə yolun davamıdır
      for (let i = 1; i < 6; i++) { const u = (i + 0.5) / 6, h = r.T * u * (0.55 + 0.45 * u) - 0.4; if (h < 0.2) continue; const b = new CANNON.Body({ type: CANNON.Body.STATIC, shape: new CANNON.Box(new CANNON.Vec3(r.W / 2 - 0.1, h / 2, r.L / 12)) }), o = new THREE.Vector3(0, h / 2, (u - 0.5) * r.L).applyQuaternion(q); b.position.set(r.x + o.x, y + o.y, r.z + o.z); b.quaternion.set(q.x, q.y, q.z, q.w); world.addBody(b); }
    }
    core.on('crash', ({ vehicle }) => { if (vehicle === core.get('player').vehicle) { this.near.clear(); this.quiet = 1; } }); this.quiet = 0; return this;
  },
  shape({ L, W, T }) { // polad çərçivə, taxta döşəmə, xəbərdarlıq zolaqları
    const h = (t) => T * t * (0.55 + 0.45 * t), g = [], N = 30;
    for (let i = 0; i < N; i++) { const t = (i + 0.5) / N, a = Math.atan2(h(t + 0.01) - h(t - 0.01), 0.02 * L), z = (t - 0.5) * L; g.push(finish(new THREE.BoxGeometry(W, 0.05, L / N - 0.02, 8, 1, 2).rotateX(-a).translate(0, h(t) - 0.02, z), [0x9a7148, 0x8b6540, 0xa57c52][i % 3], 0, 0.8)); if (i > N - 5) g.push(finish(new THREE.BoxGeometry(W, 0.012, L / N - 0.03).rotateX(-a).translate(0, h(t) + 0.012, z), i % 2 ? 0xf2b01e : 0x17181a, 0, 0.5)); for (const s of [1, -1]) for (const k of [0.3, 1, 1.7]) g.push(finish(new THREE.CylinderGeometry(0.018, 0.018, 0.02, 10).translate(s * k, h(t) + 0.008, z), 0xc9ccd0, 1, 0.3)); }
    for (const s of [1, -1]) { const x = s * (W / 2 - 0.05), P = []; for (let i = 0; i <= 10; i++) P.push([x, h(i / 10) - 0.06, (i / 10 - 0.5) * L]); g.push(finish(tube(P, 0.05, 40, 14), 0xb8322a, 0.5, 0.4), finish(tube([[x, 0.05, -L / 2 + 0.3], [x, 0.05, L / 2]], 0.05, 8, 14), 0xb8322a, 0.5, 0.4)); for (let i = 2; i <= 8; i++) { const z = (i / 8 - 0.5) * L, z1 = ((i - 1) / 8 - 0.5) * L; g.push(finish(tube([[x, 0.03, z], [x, h(i / 8) - 0.06, z]], 0.035, 4, 12), 0xb8322a, 0.5, 0.4), finish(tube([[x, 0.05, z1], [x, h(i / 8) - 0.08, z]], 0.025, 4, 10), 0xb8322a, 0.5, 0.4)); } }
    for (let i = 3; i <= 8; i++) g.push(finish(tube([[-W / 2, h(i / 8) - 0.1, (i / 8 - 0.5) * L], [W / 2, h(i / 8) - 0.1, (i / 8 - 0.5) * L]], 0.03, 4, 10), 0x3a3d42, 0.7, 0.4)); return mergeGeometries(g);
  },
  fixed(dt) {
    const v = this.core.get('player').vehicle; if (!v) { this.air = 0; return; } const b = v.body, p = b.position, money = this.core.get('money'); this.quiet -= dt;
    if (v.wheelsDown === 0) {
      if (!this.air) { this.from = { x: p.x, z: p.z }; this.spin = this.flip = 0; } this.air += dt; this.spin += b.angularVelocity.y * dt; const s = Math.sin(v.heading), c = Math.cos(v.heading); this.flip += Math.hypot(b.angularVelocity.x, b.angularVelocity.z) * dt;
    } else if (this.air && v.wheelsDown > 1) {
      const t = this.air, d = Math.hypot(p.x - this.from.x, p.z - this.from.z); this.air = 0;
      if (t > 0.55 && d > 7) { let win = Math.round(d * 1.5 + t * 10), text = `Uçuş ${d.toFixed(0)} m`; const k = Math.round(Math.abs(this.spin) / Math.PI); if (k) { win += k * 40; text += `, ${k * 180}° dönüş`; } if (this.flip > 5) { win += 150; text += ', SALTO!'; } if (d > this.best) { this.best = d; localStorage.setItem('jump.best', d); text += '. Yeni rekord'; } this.core.emit('toast', text); this.core.emit('jump', { distance: d, time: t }); money.add(win, 'tryuk'); }
    }
    if (Math.abs(v.speed) > 17 && this.quiet < 0) for (const c of this.core.get('traffic').cars) { // yanından ləp yaxın keçmək
      const dx = c.x - p.x, dz = c.z - p.z, d = Math.hypot(dx, dz); if (c.parked || d > 6) { this.near.delete(c); continue; } const sn = Math.sin(v.heading), cs = Math.cos(v.heading), f = dx * sn + dz * cs, side = Math.abs(dx * cs - dz * sn);
      if (this.near.get(c) === undefined) this.near.set(c, f > 0 ? 1 : 0); else if (this.near.get(c) === 1 && f < 0) { this.near.set(c, 0); if (side < 2.7) money.add(10, 'az qala!'); }
    }
  },
};
