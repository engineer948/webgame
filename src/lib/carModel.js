// Low-poly maşınlar tamamilə kodla qurulur: fayl yoxdur, marka yoxdur.
// Yeni maşın üçün TYPES-a bir sətir əlavə et.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
export const RIDE = 0.62;       // kuzov mərkəzinin yerdən hündürlüyü
export const MAN_SCALE = 1.7;   // Sketchbook personajını real boya gətirir
// l uzunluq, w en, belt/roof hündürlük, cab: [ön şüşə altı, dam önü, dam arxası, arxa şüşə altı] (z, metr), axle: ön/arxa ox
export const TYPES = {
  classic: { name: 'Köhnə sedan', l: 4.1, w: 1.62, belt: 0.92, roof: 1.44, hood: 0.86, trunk: 0.88, cab: [0.72, 0.3, -0.85, -1.2], axle: [1.24, -1.18], r: 0.31, power: 0.72, top: 0.75, round: false },
  sedan: { name: 'Sedan', l: 4.75, w: 1.84, belt: 0.95, roof: 1.45, hood: 0.84, trunk: 0.94, cab: [0.95, 0.15, -0.95, -1.7], axle: [1.45, -1.4], r: 0.35, power: 1, top: 1, round: true },
  hatch: { name: 'Hetçbek', l: 4.05, w: 1.76, belt: 0.95, roof: 1.5, hood: 0.88, trunk: 0.95, cab: [0.85, 0.2, -1.45, -1.85], axle: [1.28, -1.28], r: 0.33, power: 0.9, top: 0.88, round: true },
  suv: { name: 'Cip', l: 4.8, w: 1.95, belt: 1.18, roof: 1.84, hood: 1.1, trunk: 1.15, cab: [0.85, 0.35, -1.9, -2.2], axle: [1.45, -1.42], r: 0.4, power: 0.95, top: 0.92, round: false },
  coupe: { name: 'Drift kupe', l: 4.5, w: 1.86, belt: 0.86, roof: 1.27, hood: 0.76, trunk: 0.88, cab: [0.65, -0.1, -0.75, -1.75], axle: [1.36, -1.26], r: 0.34, power: 1.25, top: 1.15, round: true, spoiler: true },
};
const clean = (g) => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k); return g; };
const tint = (g, hex) => { g = clean(g); const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const box = (w, h, l, x, y, z) => new THREE.BoxGeometry(w, h, l).translate(x, y - RIDE, z);
const join = (list) => { const g = mergeGeometries(list); g.computeVertexNormals(); return g; };
function hull(rings) { // en kəsiklərini birləşdirib qapalı kuzov düzəldir
  const n = rings[0].length, p = [], tri = (a, b, c) => p.push(...a, ...b, ...c);
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < n; j++) { const a = rings[i][j], b = rings[i][(j + 1) % n], c = rings[i + 1][j], d = rings[i + 1][(j + 1) % n]; tri(a, b, c); tri(b, d, c); }
  for (let j = 1; j < n - 1; j++) { const f = rings[0], e = rings.at(-1); tri(f[0], f[j + 1], f[j]); tri(e[0], e[j], e[j + 1]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); return g;
}
function beam(a, b, t) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.BoxGeometry(t, t, d.length());
  return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize())).translate(...A.add(B).multiplyScalar(0.5).toArray());
}
const mats = {
  glass: new THREE.MeshPhongMaterial({ color: 0x1b2a33, shininess: 120, specular: 0x8fb0c0, flatShading: true }),
  trim: new THREE.MeshLambertMaterial({ vertexColors: true }),
  head: new THREE.MeshLambertMaterial({ color: 0xfff4d8, emissive: 0xfff0c8, emissiveIntensity: 0.3 }),
  tail: new THREE.MeshLambertMaterial({ color: 0xb01712, emissive: 0xff2a18, emissiveIntensity: 0.25 }),
};
export const setLights = (night) => { mats.head.emissiveIntensity = 0.3 + night * 2.2; mats.tail.emissiveIntensity = 0.25 + night * 1.1; };
const cache = new Map();

function geometry(id) {
  if (cache.has(id)) return cache.get(id);
  const t = TYPES[id], W = t.w / 2, F = t.l / 2, k = t.round ? 1 : 0.35, y0 = 0.2;
  const sec = (z, w, lo, hi) => [[w * 0.9, lo], [w, lo + 0.14], [w, hi - 0.16], [w * 0.9, hi], [-w * 0.9, hi], [-w, hi - 0.16], [-w, lo + 0.14], [-w * 0.9, lo]].map(([x, y]) => [x, y - RIDE, z]);
  const paint = [clean(hull([ // arxadan önə
    sec(-F, W * (1 - 0.1 * k), 0.34, t.trunk - 0.1 * k), sec(-F + 0.3, W * (1 - 0.02 * k), y0, t.trunk), sec(t.cab[3], W, y0, t.belt), sec(t.cab[0], W, y0, t.belt),
    sec(F - 0.75, W * (1 - 0.02 * k), y0, t.hood), sec(F - 0.22, W * (1 - 0.08 * k), 0.26, t.hood - 0.08 - 0.06 * k), sec(F, W * (1 - 0.2 * k), 0.36, t.hood - 0.16 - 0.1 * k)]))];
  const wb = W * 0.9, wr = W * 0.72, B = t.belt - 0.02 - RIDE, R = t.roof - RIDE, [c0, c1, c2, c3] = t.cab;
  const glass = clean(hull([[[wb, B, c3], [-wb, B, c3], [-wb, B, c3 + 0.01], [wb, B, c3 + 0.01]], [[wb, B, c2 - 0.02], [wr, R - 0.03, c2], [-wr, R - 0.03, c2], [-wb, B, c2 - 0.02]].map((p) => p), [[wb, B, c1], [wr, R - 0.03, c1], [-wr, R - 0.03, c1], [-wb, B, c1]], [[wb, B, c0], [wb, B + 0.01, c0], [-wb, B + 0.01, c0], [-wb, B, c0]]]));
  // dam və dirəklər
  paint.push(clean(hull([[[wr + 0.03, R - 0.05, c2 - 0.05], [wr - 0.05, R, c2], [-wr + 0.05, R, c2], [-wr - 0.03, R - 0.05, c2 - 0.05]], [[wr + 0.03, R - 0.05, c1 + 0.05], [wr - 0.05, R, c1], [-wr + 0.05, R, c1], [-wr - 0.03, R - 0.05, c1 + 0.05]]])));
  for (const s of [1, -1]) {
    paint.push(clean(beam([s * wb, B, c0], [s * wr, R - 0.03, c1], 0.07)), clean(beam([s * wb, B, c3], [s * wr, R - 0.03, c2], 0.1)));
    const m = (c1 + c2) / 2; paint.push(clean(beam([s * (wb + 0.005), B, m - 0.05], [s * (wr + 0.01), R - 0.04, m], 0.07)));
    paint.push(clean(box(0.2, 0.13, 0.1, s * (W + 0.1), t.belt + 0.05, c0 - 0.3)));
  }
  if (t.spoiler) paint.push(clean(box(W * 1.7, 0.04, 0.3, 0, t.trunk + 0.24, -F + 0.22)), clean(box(0.05, 0.24, 0.16, W * 0.6, t.trunk + 0.11, -F + 0.24)), clean(box(0.05, 0.24, 0.16, -W * 0.6, t.trunk + 0.11, -F + 0.24)));
  const D = 0x17181a, trim = [box(t.w * 0.94, 0.16, 0.1, 0, 0.4, F - 0.02), box(t.w * 0.94, 0.16, 0.1, 0, 0.42, -F + 0.01), box(t.w * 0.56, 0.13, 0.08, 0, t.hood - 0.26 - 0.06 * k, F - 0.03)].map((g) => tint(g, D));
  trim.push(tint(box(0.5, 0.11, 0.03, 0, 0.42, F + 0.04), 0xf2f2ee), tint(box(0.5, 0.11, 0.03, 0, 0.6, -F - 0.02), 0xf2f2ee), tint(new THREE.CylinderGeometry(0.045, 0.045, 0.2, 8).rotateX(Math.PI / 2).translate(-W * 0.6, 0.28 - RIDE, -F), 0x9a9da0));
  const head = [], tail = [];
  for (const s of [1, -1]) {
    trim.push(tint(box(0.02, 0.1, t.axle[0] - t.axle[1] - t.r * 2.3, s * W, 0.27, (t.axle[0] + t.axle[1]) / 2), D));
    for (const z of [c0 - 0.12, (c1 + c2) / 2, c2 - 0.12]) trim.push(tint(box(0.012, t.belt - 0.52, 0.018, s * (W + 0.002), (t.belt + 0.34) / 2, z), 0x24262a));
    for (const z of [(c1 + c2) / 2 + 0.14, c2 + 0.02]) trim.push(tint(box(0.03, 0.03, 0.17, s * (W + 0.008), t.belt - 0.2, z), 0xc9ccd0));
    for (const z of t.axle) trim.push(tint(new THREE.CylinderGeometry(t.r * 1.2, t.r * 1.2, 0.24, 16).rotateZ(Math.PI / 2).translate(s * (W - 0.11), t.r + 0.02 - RIDE, z), 0x0d0e10));
    head.push(clean(box(W * 0.36, 0.13, 0.1, s * W * (0.76 - 0.08 * k), t.hood - 0.24 - 0.06 * k, F - 0.05))); tail.push(clean(box(W * 0.36, 0.14, 0.08, s * W * (0.78 - 0.04 * k), t.trunk - 0.22, -F + 0.0)));
  }
  const spokes = [tint(new THREE.CylinderGeometry(t.r, t.r, 0.23, 18).rotateZ(Math.PI / 2), 0x18191b), tint(new THREE.CylinderGeometry(t.r * 0.68, t.r * 0.68, 0.235, 18).rotateZ(Math.PI / 2), 0x2c2e32)];
  for (let i = 0; i < 5; i++) spokes.push(tint(new THREE.BoxGeometry(0.25, t.r * 0.66, t.r * 0.2).translate(0, t.r * 0.33, 0).rotateX((i / 5) * Math.PI * 2), 0xc4c8cc));
  const g = { paint: join(paint), glass: join([glass]), trim: join(trim), head: join(head), tail: join(tail), wheel: join(spokes) };
  cache.set(id, g); return g;
}

export function wheelSpots(id) { const t = TYPES[id]; return [[1, 0], [-1, 0], [1, 1], [-1, 1]].map(([s, a]) => ({ x: s * (t.w / 2 - 0.1), y: t.r - RIDE, z: t.axle[a], front: a === 0 })); }

export function buildCar(id, color) {
  const g = geometry(id), group = new THREE.Group(), wheels = [];
  const body = new THREE.Mesh(g.paint, new THREE.MeshPhongMaterial({ color, shininess: 70, specular: 0x555555, flatShading: true, side: THREE.DoubleSide })); body.castShadow = true;
  const tail = new THREE.Mesh(g.tail, mats.tail);
  group.add(body, new THREE.Mesh(g.glass, mats.glass), new THREE.Mesh(g.trim, mats.trim), new THREE.Mesh(g.head, mats.head), tail); mats.glass.side = THREE.DoubleSide;
  for (const s of wheelSpots(id)) { const w = new THREE.Mesh(g.wheel, mats.trim); w.position.set(s.x, s.y, s.z); w.castShadow = true; group.add(w); wheels.push(w); }
  return { group, wheels, type: id, color };
}
