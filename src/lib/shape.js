// Hamar, çox poliqonlu hissələr üçün köməkçilər. Hər təpənin rəngi və [metal, kələ-kötürlük] dəyəri var,
// ona görə maşının bütün xırda hissələri bir material və bir çəkilişlə çıxır.
import * as THREE from 'three';
import { attribute } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
// Detal əmsalı: eyni düstur yaxın üçün sıx, uzaq üçün seyrək şəbəkə verir
export const Q = { k: 1 };
export const seg = (n, min = 3) => (n <= 1 ? n : Math.max(min, Math.round(n * Q.k)));
export const partsMaterial = () => { const m = new THREE.MeshStandardNodeMaterial({ vertexColors: true, side: THREE.DoubleSide }); m.metalnessNode = attribute('mr', 'vec2').x; m.roughnessNode = attribute('mr', 'vec2').y; return m; };
export function finish(g, hex, metal = 0, rough = 0.7) {
  if (!g.index) { const n = g.attributes.position.count; g.setIndex([...Array(n).keys()]); } if (!g.attributes.normal) g.computeVertexNormals();
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  const n = g.attributes.position.count, c = new THREE.Color(hex), a = new Float32Array(n * 3), b = new Float32Array(n * 2); for (let i = 0; i < n; i++) { c.toArray(a, i * 3); b[i * 2] = metal; b[i * 2 + 1] = rough; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.setAttribute('mr', new THREE.BufferAttribute(b, 2)); return g;
}
export const merge = (list) => mergeGeometries(list);
// f(u, v) -> [x, y, z], u və v 0..1; normal hamar hesablanır, flip üzü çevirir
export function surface(f, nu, nv, { flip = false, offset = 0, keep = null } = {}) {
  const uv = [];
  nu = seg(nu, 2); nv = seg(nv, 2); const p = [], idx = [], e = 1e-3, A = new THREE.Vector3(), B = new THREE.Vector3(), nr = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    const u = i / nu, v = j / nv, P = f(u, v), u0 = Math.max(0, u - e), u1 = Math.min(1, u + e), v0 = Math.max(0, v - e), v1 = Math.min(1, v + e);
    A.fromArray(f(u1, v)).sub(B.fromArray(f(u0, v))); const T = A.clone(); A.fromArray(f(u, v1)).sub(B.fromArray(f(u, v0))); T.cross(A).normalize(); if (flip) T.negate();
    p.push(P[0] + T.x * offset, P[1] + T.y * offset, P[2] + T.z * offset); nr.push(T.x, T.y, T.z); uv.push(u, v);
  }
  const out = keep?.(p);
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + 1, c = a + nv + 1, d = c + 1; for (const t of flip ? [[a, b, c], [b, d, c]] : [[a, c, b], [b, c, d]]) if (!out || !(out[t[0]] && out[t[1]] && out[t[2]])) idx.push(...t); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nr, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
export function tube(points, r, n = 24, rad = 10) { return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), seg(n), r, seg(rad, 5)); }
// Ellips en kəsikləri: [[y, rx, rz, cx?, cz?], ...]
export function loft(rings, n = 20, sub = 5) {
  const P = [0, 1, 2, 3, 4].map((k) => rings.map((r) => r[k] ?? 0)), at = (arr, t) => { const x = t * (arr.length - 1), i = Math.min(arr.length - 2, Math.floor(x)), f = x - i, a = arr[Math.max(0, i - 1)], b = arr[i], c = arr[i + 1], d = arr[Math.min(arr.length - 1, i + 2)]; return 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f * f * f); };
  return surface((u, v) => { const a = v * Math.PI * 2; return [at(P[3], u) + Math.cos(a) * at(P[1], u), at(P[0], u), at(P[4], u) + Math.sin(a) * at(P[2], u)]; }, (rings.length - 1) * sub, n);
}
export const ball = (rx, ry, rz, x, y, z, w = 20, h = 14) => new THREE.SphereGeometry(1, seg(w, 6), seg(h, 5)).scale(rx, ry, rz).translate(x, y, z);
