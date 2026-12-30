// Mühit işığı və küçə döşəməsi: metal və daş göyü, ocağı əks etdirir; cığırda hər daş ayrıca modeldir.
import * as THREE from 'three';
import { many } from './gfx.js';
import { vec3, vec4, positionLocal, smoothstep, mix, pow, max, dot } from 'three/tsl';
import { height } from './world.js';
// Kiçik virtual səma: üst soyuq göy, küçənin sonu isti, yer qar kimi açıq
export function ambience(renderer) {
  const s = new THREE.Scene(), m = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide }), d = positionLocal.normalize(), up = smoothstep(-0.25, 0.6, d.y), warm = pow(max(dot(d, vec3(0, 0.16, -0.987)), 0), 6), cool = pow(max(dot(d, vec3(0.55, 0.6, 0.58)), 0), 5);
  m.colorNode = vec4(mix(vec3(0.13, 0.17, 0.25), vec3(0.09, 0.14, 0.24), up).add(vec3(2.6, 0.95, 0.3).mul(warm)).add(vec3(0.75, 0.95, 1.3).mul(cool)), 1); s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), m)); const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, 0.02).texture; return t;
}
let sd = 91; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, R = (a, b) => a + rnd() * (b - a);
function sett(n) { // bir küçə daşı: köhnəlmiş, kənarları yumru, üstü azca əyri
  const g = new THREE.BoxGeometry(1, 1, 1, n, Math.ceil(n / 2), n), p = g.attributes.position, a = R(0, 9), b = R(0, 9), v = new THREE.Vector3(), c = new THREE.Vector3(), r = 0.24, k = [R(-0.06, 0.06), R(-0.06, 0.06), R(-0.05, 0.05)];
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); c.copy(v).clampScalar(-0.5 + r, 0.5 - r); v.sub(c).normalize().multiplyScalar(r).add(c); const w = Math.sin(v.x * 9 + a) * Math.sin(v.z * 8 + b) * 0.035 + Math.sin(v.x * 23 + b) * Math.sin(v.z * 21 + a) * 0.012; v.x += v.z * k[0]; v.z += v.x * k[1]; v.y += (v.y > 0 ? w : 0) + v.x * k[2]; p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); const col = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const t = Math.min(1, Math.max(0.35, p.getY(i) + 0.75)); col.fill(t, i * 3, i * 3 + 3); } g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
}
export function setts(material) { // yelpik cərgələr; qar yalnız tapdanan yerdə nazikdir
  const V = 4, geo = Array.from({ length: V }, () => sett(5)), low = Array.from({ length: V }, () => sett(2)), cells = {}, O = new THREE.Object3D(), C = new THREE.Color(), out = new THREE.Group(), put = (x, z, a, lift) => { const key = Math.floor(-z / 13) + '|' + Math.floor(rnd() * V); (cells[key] ??= []).push([x, z, a, lift, R(0.15, 0.2), R(0.18, 0.215), R(0.72, 1.08)]); };
  for (let z = 9; z > -82; z -= 0.2) { const mid = Math.sin(z * 0.12) * 0.7, half = z < -56 && z > -70 ? 6.5 : 1.75, off = rnd() * 0.18; for (let x = -half; x < half; x += 0.182) { const X = mid * (half > 2 ? 0 : 1) + x + off, e = Math.abs(X - mid) / 1.5, path = Math.exp(-e * e); if (Math.hypot(X, z + 63) < 1.2) continue; put(X, z - Math.cos((x / 1.3) * Math.PI) * 0.09, R(-0.06, 0.06), path); } }
  const slab = {}, add = (o) => { o.receiveShadow = true; o.computeBoundingSphere(); o.matrixAutoUpdate = false; out.add(o); }; out.matrixAutoUpdate = false; out.userData.lod = [];
  for (const key in cells) { const L = cells[key], [c, v] = key.split('|').map(Number), o = many(geo[v], material, L.length), S = (slab[c] ??= []); L.forEach(([x, z, a, k, sx, sz, tone], i) => { O.position.set(x, height(x, z) - 0.092 + k * 0.034 + R(-0.007, 0.007), z); O.rotation.set(R(-0.03, 0.03), a, R(-0.03, 0.03)); O.scale.set(sx, 0.16, sz); O.updateMatrix(); C.setRGB(0.42 * tone, 0.41 * tone, 0.42 * tone); o.setMatrixAt(i, O.matrix); o.setColorAt(i, C); S.push([O.matrix.clone(), C.clone()]); }); add(o); out.userData.lod.push([o, new THREE.Object3D(), -13 * (c + 0.5)]); }
  for (const c in slab) { const S = slab[c], far = many(low[Math.abs(c) % V], material, S.length); S.forEach(([m, q], i) => { far.setMatrixAt(i, m); far.setColorAt(i, q); }); add(far); far.visible = false; out.userData.lod.find((l) => l[2] === -13 * (+c + 0.5))[1] = far; } // uzaqda xanaya bir çağırış
  return out;
}
