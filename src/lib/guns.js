// Silah modelləri: kodla qurulur, uydurmadır, heç bir real markaya bənzədilməyib. Dəstək (0,0,0)-dadır, lülə +z-ə baxır.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const paint = (g, hex) => { g = g.index ? g.toNonIndexed() : g; const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; };
// yandan görünüş (z, y) nöqtələri → w enində, kənarı yonulmuş lövhə
const side = (pts, w, hex, bev = 0.0025) => { const s = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y))); return paint(new THREE.ExtrudeGeometry(s, { depth: w - bev * 2, bevelEnabled: true, bevelSize: bev, bevelThickness: bev, bevelSegments: 2 }).translate(0, 0, -(w - bev * 2) / 2).rotateY(-Math.PI / 2), hex); };
const box = (z0, z1, y0, y1, w, hex, bev) => side([[z0, y0], [z1, y0], [z1, y1], [z0, y1]], w, hex, bev), pipe = (z0, z1, y, r, hex, x = 0) => paint(new THREE.CylinderGeometry(r, r, z1 - z0, 20).rotateX(Math.PI / 2).translate(x, y, (z0 + z1) / 2), hex);
const hole = (z, y, r) => paint(new THREE.CircleGeometry(r, 16).translate(0, y, z + 0.0008), 0x030303), guard = (z, y, r = 0.022) => paint(new THREE.TorusGeometry(r, 0.0032, 8, 20).rotateY(Math.PI / 2).translate(0, y, z), 0x1a1c1f), ribs = (z0, z1, n, y, w, h, hex) => Array.from({ length: n }, (_, i) => box(z0 + ((z1 - z0) * i) / n, z0 + ((z1 - z0) * (i + 0.5)) / n, y, y + h, w, hex, 0.001));
const M = 0x24272c, S = 0x3a3f46, B = 0x15171a, W = 0x6b4326;
const grip = (hex = B, w = 0.03) => side([[-0.036, -0.1], [0.008, -0.1], [0.022, 0.012], [-0.022, 0.018]], w, hex, 0.005);
const MODELS = {
  pistol: () => [grip(), box(-0.036, 0.155, 0.014, 0.034, 0.027, M), box(-0.042, 0.16, 0.036, 0.064, 0.029, S, 0.004), ...ribs(-0.036, -0.006, 5, 0.04, 0.0305, 0.02, M), hole(0.1605, 0.05, 0.006), pipe(0.14, 0.1615, 0.05, 0.0085, B), guard(0.045, 0.0), box(0.034, 0.039, -0.012, 0.012, 0.006, S, 0.001), box(0.148, 0.154, 0.064, 0.07, 0.004, B, 0.001), box(-0.036, -0.028, 0.064, 0.071, 0.02, B, 0.001)],
  smg: () => [grip(), box(-0.09, 0.2, 0.014, 0.068, 0.042, M, 0.006), side([[0.06, 0.014], [0.095, 0.014], [0.118, -0.17], [0.084, -0.176]], 0.024, S), pipe(0.2, 0.29, 0.045, 0.012, B), pipe(0.28, 0.315, 0.045, 0.016, S), hole(0.3155, 0.045, 0.008), ...ribs(0.1, 0.2, 6, 0.068, 0.02, 0.006, B), guard(0.04, -0.002), pipe(-0.27, -0.08, 0.055, 0.006, S, 0.013), pipe(-0.27, -0.08, 0.055, 0.006, S, -0.013), box(-0.285, -0.265, -0.02, 0.07, 0.032, B, 0.004)],
  shotgun: () => [grip(W, 0.034), side([[-0.02, 0.012], [-0.05, 0.05], [-0.36, 0.02], [-0.37, -0.09], [-0.33, -0.1], [-0.06, 0.0]], 0.036, W, 0.006), box(-0.04, 0.19, 0.012, 0.066, 0.04, M, 0.005), pipe(0.19, 0.68, 0.05, 0.0125, S), pipe(0.19, 0.58, 0.022, 0.012, M), hole(0.6805, 0.05, 0.0095), box(0.27, 0.45, 0.002, 0.044, 0.044, W, 0.008), ...ribs(0.28, 0.44, 8, 0.0, 0.046, 0.044, 0x55341d), guard(0.045, -0.002), box(0.66, 0.668, 0.062, 0.071, 0.004, 0xd8c070, 0.001)],
  rifle: () => [grip(), box(-0.1, 0.24, 0.014, 0.075, 0.042, M, 0.006), side([[-0.1, 0.065], [-0.1, 0.02], [-0.3, -0.05], [-0.34, -0.05], [-0.34, 0.07]], 0.034, B, 0.006), side([[0.08, 0.014], [0.135, 0.014], [0.19, -0.12], [0.18, -0.16], [0.13, -0.15]], 0.026, S), box(0.24, 0.46, 0.022, 0.07, 0.046, B, 0.007), ...ribs(0.25, 0.45, 8, 0.07, 0.03, 0.006, M), pipe(0.46, 0.63, 0.048, 0.0095, S), pipe(0.61, 0.68, 0.048, 0.014, B), hole(0.6805, 0.048, 0.007), guard(0.045, -0.002), box(0.44, 0.45, 0.076, 0.106, 0.006, B, 0.001), pipe(-0.03, 0.09, 0.106, 0.017, B), box(-0.005, 0.02, 0.075, 0.095, 0.02, M, 0.002)],
};
// dmg: zərər, rate: san, spread: dağılma, pel: saçma sayı, mag: daraq, tip: lülə ucu, fore: ikinci əl, kick: təkan
export const GUNS = [
  { id: 'fist', name: 'Yumruq', dmg: 22, rate: 0.45, range: 1.9 },
  { id: 'pistol', name: 'Tapança', dmg: 26, rate: 0.2, spread: 0.011, mag: 12, load: 1.1, range: 90, price: 150, ammo: [36, 30], tip: 0.17, kick: 0.012, two: false },
  { id: 'smg', name: 'Avtomat tapança', dmg: 15, rate: 0.075, auto: true, spread: 0.024, mag: 30, load: 1.5, range: 80, price: 600, ammo: [90, 45], tip: 0.33, fore: 0.1, kick: 0.007, two: true },
  { id: 'shotgun', name: 'Ov tüfəngi', dmg: 13, pel: 8, rate: 0.8, spread: 0.05, mag: 6, load: 2, range: 45, price: 900, ammo: [18, 40], tip: 0.7, fore: 0.36, kick: 0.035, two: true },
  { id: 'rifle', name: 'Tüfəng', dmg: 32, rate: 0.115, auto: true, spread: 0.009, mag: 30, load: 1.8, range: 160, price: 1800, ammo: [90, 70], tip: 0.7, fore: 0.34, kick: 0.01, two: true },
];
const geo = new Map(); let mat = null;
export function gunMesh(id) { if (!geo.has(id)) geo.set(id, mergeGeometries(MODELS[id]())); mat ??= new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.55, roughness: 0.42 }); const m = new THREE.Mesh(geo.get(id), mat); m.castShadow = true; m.frustumCulled = false; return m; }
export { mat as gunMat };
