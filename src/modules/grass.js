// Oyunçunun ətrafındakı parklarda həqiqi ot. Kamera ilə birlikdə yerdəyişmə edir.
import * as THREE from 'three';
import { attribute, positionLocal, uniform, sin, vec3, positionWorld, instanceIndex, float, mix, normalViewGeometry } from 'three/tsl';
import { gfx, on } from '../lib/gfx.js';
const CELL = 0.72, R = 46;
export default {
  id: 'grass', optional: true,
  requires: ['render', 'city', 'player'],
  init(core) {
    this.core = core; const { scene } = core.get('render'), pos = [], tip = [], nor = [];
    for (let i = 0; i < 15; i++) { const a = i * 2.4, r = 0.4 * Math.sqrt(i / 15), x = Math.cos(a) * r, z = Math.sin(a) * r, b = i * 1.7, w = 0.028, h = 0.16 + (i % 4) * 0.05, dx = Math.cos(b) * w, dz = Math.sin(b) * w, lx = Math.sin(b * 3) * 0.08, lz = Math.cos(b * 3) * 0.08;
      pos.push(x - dx, 0, z - dz, x + dx, 0, z + dz, x + lx, h, z + lz); tip.push(0, 0, 1); for (let k = 0; k < 3; k++) nor.push(0, 1, 0); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('tip', new THREE.Float32BufferAttribute(tip, 1));
    this.t = uniform(0); const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.95 }), tp = attribute('tip', 'float'), ph = float(instanceIndex).mul(0.37);
    m.normalNode = normalViewGeometry.normalize(); m.colorNode = mix(vec3(0.17, 0.22, 0.075), vec3(0.36, 0.45, 0.16), tp); m.positionNode = positionLocal.add(vec3(sin(this.t.mul(2.1).add(ph)).mul(0.045), 0, sin(this.t.mul(1.7).add(ph)).mul(0.03)).mul(tp));
    this.max = Math.ceil((2 * R / CELL) ** 2); this.mesh = new THREE.InstancedMesh(g, m, this.max); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; scene.add(this.mesh); this.at = null;
    this.next = new Float32Array(this.max * 16); this.job = null; this.mesh.count = 0;
    on(['grass'], () => { this.mesh.visible = gfx.grass > 0; this.at = this.job = null; }, true); return this;
  },
  update(dt) {
    this.t.value += dt; if (!gfx.grass) return; const p = this.core.get('player').pos, city = this.core.get('city');
    if (!this.job) { if (this.at && Math.hypot(p.x - this.at.x, p.z - this.at.z) < 7) return; this.at = { x: p.x, z: p.z }; const n = Math.floor((gfx.grass === 1 ? 30 : R) / CELL); this.job = { i0: Math.floor(p.x / CELL), j0: Math.floor(p.z / CELL), n, i: -n, c: 0 }; }
    const J0 = this.job, { i0, j0, n } = J0, a = this.next, sparse = gfx.grass === 1, start = performance.now(); // bir neçə kadra yayılır
    for (; J0.i < n && performance.now() - start < 0.8; J0.i++) for (let i = J0.i, j = -n; j < n; j++) { if (i * i + j * j > n * n) continue; const I = i0 + i, J = j0 + j; if (sparse && (I + J) & 1) continue; const h = Math.abs(Math.sin(I * 127.1 + J * 311.7) * 43758.5) % 1, x = (I + h) * CELL, z = (J + ((h * 7.3) % 1)) * CELL; if (!city.isGreen(x, z)) continue;
      const s = 0.75 + h * 0.7, r = h * 6.28, k = J0.c++ * 16; a[k] = Math.cos(r) * s; a[k + 1] = 0; a[k + 2] = -Math.sin(r) * s; a[k + 3] = 0; a[k + 4] = 0; a[k + 5] = s; a[k + 6] = 0; a[k + 7] = 0; a[k + 8] = Math.sin(r) * s; a[k + 9] = 0; a[k + 10] = Math.cos(r) * s; a[k + 11] = 0; a[k + 12] = x; a[k + 13] = city.height(x, z) - 0.16; a[k + 14] = z; a[k + 15] = 1; }
    if (J0.i < n) return; this.mesh.instanceMatrix.array.set(a.subarray(0, J0.c * 16)); this.mesh.count = J0.c; this.mesh.instanceMatrix.needsUpdate = true; this.job = null;
  },
};
