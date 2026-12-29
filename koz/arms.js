// KÖZ silahları: kösöv dəmiri, köz sapandı, buxar tüfəngi, dəyənək, ocaq çəkici, bel sobası, köz arabası. Hamısı prosedur həndəsədir.
import * as THREE from 'three';
import { norm, join, lathe, extrude } from '../src/lib/build.js';
import { uniform, float, vec3, mix, smoothstep, abs, pow, sin, fwidth, length, attribute, positionLocal, normalWorldGeometry, positionWorld, mx_noise_float, time } from 'three/tsl';

const TAU = Math.PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z);
const IRON = 0x4a4541, DARK = 0x2e2b29, WORN = 0x7a716a, BRASS = 0xb08a42, BRASS2 = 0xd6b266, COPPER = 0xb0663c, LEATHER = 0x5a3825, RAG = 0x8a765c, RAG2 = 0x6e3326, CREAM = 0xd9ceb0;

// ── Materiallar: hər nümunənin öz istiliyi obyektdən oxunur, material isə ortaqdır ──
const heatN = () => uniform(1).onObjectUpdate(({ object }) => object.userData.heat?.value ?? 1);
const P = positionLocal, nz = (k, o = 0) => mx_noise_float(P.mul(k).add(o)), vc = attribute('color', 'vec3');
const curve = () => smoothstep(60, 260, length(fwidth(normalWorldGeometry)).div(length(fwidth(positionWorld)).add(1e-5))); // əyri yerlər sürtülür
let M;
function mats() {
  if (M) return M;
  const std = () => new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide });
  const iron = std(); { const rust = smoothstep(0.12, 0.55, nz(9).add(nz(31, 7).mul(0.5))), worn = smoothstep(0.28, 0.6, nz(17, 3).add(nz(70, 11).mul(0.45))).max(curve().mul(0.6)), grain = nz(140).mul(0.18).add(1);
    iron.colorNode = mix(mix(vc.mul(nz(5, 19).mul(0.35).add(1)), vec3(0.085, 0.038, 0.018), rust.mul(0.7)), vec3(0.27, 0.245, 0.22), worn.mul(0.6)).mul(grain);
    iron.roughnessNode = float(0.52).add(rust.mul(0.32)).sub(worn.mul(0.22)).add(nz(55, 5).mul(0.08)).clamp(0.2, 1); iron.metalnessNode = float(0.75).sub(rust.mul(0.45)).add(worn.mul(0.1)); }
  const brass = std(); { const tarn = smoothstep(-0.05, 0.6, nz(11, 41).add(nz(37, 2).mul(0.45))), worn = smoothstep(0.3, 0.65, nz(23, 13)).max(curve().mul(0.7));
    brass.colorNode = mix(mix(vc, vc.mul(vec3(0.22, 0.24, 0.17)), tarn), vc.mul(1.35), worn.mul(0.55)).mul(nz(120, 4).mul(0.14).add(1));
    brass.roughnessNode = float(0.33).add(tarn.mul(0.3)).sub(worn.mul(0.12)).add(nz(80).mul(0.07)); brass.metalnessNode = float(0.85).sub(tarn.mul(0.25)); }
  const wrap = std(); { const weave = sin(P.x.add(P.z).mul(1400)).mul(sin(P.y.add(P.z.mul(0.5)).mul(1400))).mul(0.12), dirt = smoothstep(-0.4, 0.6, nz(14, 23).add(nz(48).mul(0.4)));
    wrap.colorNode = vc.mul(dirt.mul(0.55).add(0.55)).mul(weave.add(1)).mul(nz(210).mul(0.2).add(1)); wrap.roughnessNode = float(0.93).sub(dirt.mul(0.14)); wrap.metalnessNode = float(0); }
  const hot = std(); { const H = heatN(), k = attribute('color', 'vec3').x, flick = nz(28, vec3(0, time.mul(0.6), 0)).mul(0.3).add(1), scale = smoothstep(0.05, 0.5, nz(60, 8)).mul(0.35), e = pow(k, 1.6).mul(H).mul(flick).mul(scale.oneMinus());
    hot.colorNode = vec3(0.045, 0.035, 0.03); hot.roughnessNode = float(0.55).add(nz(40).mul(0.2)); hot.metalnessNode = float(0.6);
    hot.emissiveNode = mix(vec3(0.75, 0.025, 0.002), vec3(1, 0.3, 0.04), smoothstep(0.45, 1.3, e)).mul(e).mul(2.1); }
  const ember = std(); { const H = heatN(), crack = pow(abs(nz(34)).oneMinus(), 8), pulse = nz(13, vec3(0, time.mul(0.3), 0)).mul(0.5).add(0.5), k = crack.mul(pulse.mul(1.3).add(0.15)).add(smoothstep(0.55, 0.9, pulse).mul(0.14)).mul(smoothstep(-0.35, 0.4, nz(12, 51)).mul(0.9).add(0.12)).mul(H);
    ember.colorNode = vec3(0.022, 0.017, 0.015); ember.roughnessNode = float(0.95); ember.metalnessNode = float(0);
    ember.emissiveNode = mix(vec3(0.9, 0.06, 0.008), vec3(1, 0.38, 0.07), k.clamp(0, 1)).mul(k).mul(3); }
  return (M = { iron, brass, wrap, hot, ember });
}

// ── Həndəsə köməkçiləri ──
const C = (g, c) => norm(g, c);
function surf(nu, nv, f) { // parametrik səth: f(u, v) -> Vector3
  const g = new THREE.PlaneGeometry(1, 1, nu, nv), p = g.attributes.position;
  for (let j = 0, k = 0; j <= nv; j++) for (let i = 0; i <= nu; i++, k++) { const q = f(i / nu, j / nv); p.setXYZ(k, q.x, q.y, q.z); }
  g.computeVertexNormals(); return g;
}
const lat = (pts, n = 32) => lathe(pts.flatMap((p, i) => (i && i < pts.length - 1 ? [p, p] : [p])), n); // künclər iti qalır
const along = (g, x, y, z) => g.rotateX(Math.PI / 2).translate(x, y, z); // Y oxunu Z-yə çevirir
function rbox(w, h, d, b = 0.004, x = 0, y = 0, z = 0) { const s = new THREE.Shape(), a = w / 2 - b, c = h / 2 - b; s.moveTo(-a, -c); s.lineTo(a, -c); s.lineTo(a, c); s.lineTo(-a, c); s.closePath(); return extrude(s, d - 2 * b, b, 4).translate(x, y, z - d / 2 + b); }
const cyl = (r, h, n = 24, x = 0, y = 0, z = 0, r2 = r) => lat([[0, -h / 2], [r2 - Math.min(r2, h) * 0.12, -h / 2], [r2, -h / 2 + Math.min(r2, h) * 0.12], [r, h / 2 - Math.min(r, h) * 0.12], [r - Math.min(r, h) * 0.12, h / 2], [0, h / 2]], n).translate(x, y, z);
const ring = (r, t, n = 40, m = 10) => new THREE.TorusGeometry(r, t, m, n);
const hoop = (r, t, y, n = 40) => ring(r, t, n).rotateX(Math.PI / 2).translate(0, y, 0);
const ball = (r, x, y, z, n = 8) => new THREE.SphereGeometry(r, n, Math.max(4, n - 2)).translate(x, y, z);
function rod(pts, r, seg = 24, rad = 10, closed = false) { // əyri boyu çubuq; r ədəd və ya t-nin funksiyası
  const c = new THREE.CatmullRomCurve3(pts.map((p) => V(...p)), closed, 'centripetal'), F = c.computeFrenetFrames(seg, closed), R = typeof r === 'function' ? r : () => r;
  const g = surf(rad, seg, (u, v) => { const i = Math.round(v * seg), a = u * TAU; return c.getPointAt(v).addScaledVector(F.normals[i], Math.cos(a) * R(v)).addScaledVector(F.binormals[i], Math.sin(a) * R(v)); });
  return g;
}
const ends = (pts, r) => [ball(r, ...pts[0]), ball(r, ...pts[pts.length - 1])];
const pipe = (pts, r, c, seg = 28) => [C(rod(pts, r, seg, 10), c), ...ends(pts, r * 1.05).map((g) => C(g, c))];
function twist(y0, y1, w, turns, n = 70) { // burulmuş dördkünc gövdə, 4 üz
  return [0, 1, 2, 3].map((k) => surf(4, n, (u, v) => { const a = v * turns * TAU + k * TAU / 4, b = a + TAU / 4, fl = 1 - 0.2 * Math.sin(u * Math.PI); return V((Math.cos(a) * (1 - u) + Math.cos(b) * u) * w * fl, y0 + (y1 - y0) * v, (Math.sin(a) * (1 - u) + Math.sin(b) * u) * w * fl); }));
}
function wrapY(y0, y1, r, band, c, { off = 0, sx = 1, sz = 1, lift = 0.0028 } = {}) { // sarğı lenti: Y oxu boyu spiral
  const turns = (y1 - y0 - band) / (band * 0.82);
  return C(surf(Math.ceil(turns * 26), 5, (u, v) => { const a = u * turns * TAU + off, rr = r + Math.sin(v * Math.PI) * lift + u * 0.0006 + Math.sin(a * 3.1 + v * 7) * 0.0005; return V(Math.cos(a) * rr * sx, y0 + u * (y1 - y0 - band) + v * band, Math.sin(a) * rr * sz); }), c);
}
const rivets = (n, r, y, s, c = WORN, a0 = 0) => Array.from({ length: n }, (_, i) => { const a = a0 + (i / n) * TAU; return C(ball(s, Math.cos(a) * r, y, Math.sin(a) * r, 6), c); });
function knot(y, r, c) { // sarğının düyünü və sallanan uclar
  return [C(ball(0.008, r, y, 0, 10), c), ...[-1, 1].map((s) => C(surf(2, 10, (u, v) => V(r + 0.004 + v * 0.012 + Math.sin(v * 5) * 0.004, y - v * (0.075 + s * 0.012), s * v * 0.018 + (u - 0.5) * 0.014 * (1 - v * 0.5))), c))];
}
const heatCol = (g, y0, y1, k = 1) => { g = norm(g, 0xffffff); const p = g.attributes.position, c = g.attributes.color; for (let i = 0; i < p.count; i++) { const t = Math.min(1, Math.max(0, (p.getY(i) - y0) / (y1 - y0))); c.setXYZ(i, t * t * (3 - 2 * t) * k, 0, 0); } return g; };

function embers(n, r, s, d = 2) { // nahamar köz parçaları (world.js-dəkinin yüngül variantı)
  return join(Array.from({ length: n }, (_, i) => { const a = i * 2.4, dd = Math.sqrt(i / n) * r, o = i * 7.31 % TAU, g = new THREE.IcosahedronGeometry(s * (0.75 + (i * 0.618 % 1) * 0.5), d), p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k), f = 1 + 0.22 * Math.sin((x / s) * 3.1 + o) * Math.sin((y / s) * 3.7 + o * 2) + 0.18 * Math.sin((z / s) * 4.9 + o) + 0.08 * Math.sin((x + y - z) / s * 9); p.setXYZ(k, x * f, y * f * 0.8, z * f); }
    g.computeVertexNormals(); return g.rotateY(o).rotateX(o * 1.7).translate(Math.cos(a) * dd, s * 0.5 + (r - dd) * 0.32, Math.sin(a) * dd); }));
}

// Keş: həndəsə bir dəfə qurulur
const cache = new Map();
function make(name, build, data = {}, heat) {
  let parts = cache.get(name); if (!parts) { const b = build(); parts = Object.entries(b).filter(([, l]) => l.length).map(([k, l]) => { const g = join(l.flat()); g.computeBoundingSphere(); return [k, g]; }); cache.set(name, parts); }
  const G = new THREE.Group(), H = heat === undefined ? null : uniform(heat), m = mats(); G.name = name;
  for (const [k, g] of parts) { const o = new THREE.Mesh(g, m[k]); o.name = k; o.castShadow = true; o.receiveShadow = true; if (H) o.userData.heat = H; G.add(o); }
  for (const [k, v] of Object.entries(data)) G.userData[k] = V(...v); if (H) G.userData.heat = H; return G;
}

// ── Kösöv dəmiri (0.95 m) ──
export const iron = () => make('iron', () => {
  const I = [], W = [], Ho = [], h = (g) => Ho.push(heatCol(g, 0.56, 0.8));
  I.push(C(cyl(0.012, 0.23, 16, 0, 0.005, 0), DARK), C(ring(0.026, 0.0065, 32).translate(0, -0.142, 0), IRON), C(cyl(0.017, 0.022, 20, 0, -0.112, 0), WORN));
  for (const y of [-0.098, 0.115, 0.14]) I.push(C(hoop(0.0165, 0.0045, y), WORN));
  I.push(C(lat([[0, 0.11], [0.016, 0.11], [0.012, 0.135], [0.0105, 0.19], [0.015, 0.2], [0.0105, 0.21]], 20), IRON));
  for (const g of twist(0.205, 0.44, 0.015, 2.25)) I.push(C(g, IRON));
  I.push(C(cyl(0.015, 0.025, 16, 0, 0.45, 0), WORN), C(rod([[0, 0.45, 0], [0, 0.51, 0], [0, 0.565, 0]], 0.01, 8, 12), IRON));
  h(rod([[0, 0.56, 0], [0, 0.68, 0], [0, 0.775, 0]], (t) => 0.0102 - t * 0.0012, 26, 12));
  for (const g of twist(0.6, 0.71, 0.0135, 1.25, 40)) h(g);
  h(rod([[0, 0.765, 0], [0, 0.8, 0.002], [0, 0.83, 0.006]], (t) => 0.0095 * (1 - t * 0.93), 14, 10)); // uc
  h(rod([[0, 0.735, 0], [0, 0.782, 0.022], [0, 0.79, 0.06], [0, 0.762, 0.088], [0, 0.718, 0.09], [0, 0.698, 0.072]], (t) => (t < 0.7 ? 0.0092 - t * 0.002 : 0.0078 * (1 - (t - 0.7) / 0.34)), 36, 10)); // qarmaq
  h(cyl(0.0135, 0.018, 16, 0, 0.74, 0));
  W.push(C(cyl(0.015, 0.2, 18, 0, 0, 0), 0x2b211a), wrapY(-0.095, 0.105, 0.0155, 0.03, RAG), wrapY(-0.07, 0.04, 0.019, 0.016, RAG2, { off: 2 }), ...knot(-0.075, 0.02, RAG));
  return { iron: I, wrap: W, hot: Ho };
}, { tip: [0, 0.83, 0.006] }, 1);

// ── Köz sapandı ──
export const sling = () => make('sling', () => {
  const I = [], W = [], E = [];
  I.push(C(cyl(0.012, 0.16, 16, 0, 0, 0), IRON), C(cyl(0.02, 0.02, 20, 0, -0.085, 0), WORN), C(hoop(0.015, 0.004, 0.075), WORN), C(hoop(0.015, 0.004, -0.072), WORN));
  for (const s of [-1, 1]) {
    const arm = [[0, 0.07, 0], [s * 0.018, 0.108, 0], [s * 0.055, 0.14, 0], [s * 0.072, 0.19, 0], [s * 0.072, 0.228, 0]];
    I.push(C(rod(arm, (t) => 0.0125 - t * 0.0045, 30, 12), IRON), C(ball(0.011, s * 0.072, 0.232, 0, 12), WORN));
    for (const y of [0.202, 0.213]) I.push(C(ring(0.01, 0.003, 20).rotateX(Math.PI / 2).translate(s * 0.072, y, 0), WORN));
    W.push(C(ring(0.0105, 0.0048, 20).rotateX(Math.PI / 2).translate(s * 0.072, 0.192, 0), RAG2));
    W.push(C(rod([[s * 0.074, 0.194, -0.008], [s * 0.06, 0.19, -0.035], [s * 0.028, 0.184, -0.074]], 0.0036, 20, 8), LEATHER)); // qayış
  }
  I.push(C(rod([[-0.022, 0.108, 0], [0, 0.1, 0.008], [0.022, 0.108, 0]], 0.005, 12, 8), DARK));
  W.push(wrapY(-0.07, 0.068, 0.0125, 0.022, LEATHER), ...knot(-0.055, 0.015, LEATHER));
  W.push(C(surf(24, 12, (u, v) => { const a = u * TAU, b = v * 1.35, r = 0.031; return V(Math.sin(b) * Math.cos(a) * r * 1.05, 0.194 - Math.cos(b) * r * 0.72, -0.074 + Math.sin(b) * Math.sin(a) * r * 0.75); }), LEATHER));
  W.push(C(ring(0.031, 0.0028, 36, 8).rotateX(Math.PI / 2).scale(1, 1, 0.73).translate(0, 0.1885, -0.074), 0x3a2417));
  E.push(embers(5, 0.016, 0.011).translate(0, 0.17, -0.074));
  return { iron: I, wrap: W, ember: E };
}, { tip: [0, 0.182, -0.074] }, 1);

// ── Buxar tüfəngi ──
export const rifle = () => make('rifle', () => {
  const I = [], B = [], W = [], E = [], Y = 0.075;
  // qəbza, tətik, gövdə
  I.push(C(rbox(0.028, 0.125, 0.04, 0.008).rotateX(0.3).translate(0, -0.028, -0.008), DARK), C(rbox(0.036, 0.016, 0.052, 0.005).rotateX(0.3).translate(0, -0.093, -0.028), BRASS2));
  W.push(wrapY(-0.058, 0.048, 0.022, 0.017, LEATHER, { sx: 0.8, sz: 1.05 }).rotateX(0.3).translate(0, -0.028, -0.008));
  I.push(C(rod([[0, 0.026, 0.078], [0, -0.012, 0.074], [0, -0.028, 0.048], [0, -0.024, 0.012]], 0.0042, 24, 8), IRON), C(rod([[0, 0.028, 0.042], [0, 0.006, 0.038], [0, -0.008, 0.047]], 0.0038, 12, 8), WORN));
  I.push(C(rbox(0.05, 0.036, 0.4, 0.007, 0, 0.033, 0.14), IRON), C(rbox(0.056, 0.01, 0.3, 0.003, 0, 0.051, 0.19), DARK));
  for (const z of [-0.035, 0.02, 0.09, 0.28]) for (const s of [-1, 1]) I.push(C(ball(0.0048, s * 0.026, 0.033, z), WORN));
  // qundaq: dəmir karkas
  I.push(...pipe([[0, 0.045, -0.055], [0, 0.06, -0.14], [0, 0.055, -0.28]], 0.011, IRON), ...pipe([[0, 0.02, -0.05], [0, -0.02, -0.16], [0, -0.055, -0.28]], 0.009, IRON), ...pipe([[0, 0.055, -0.19], [0, -0.028, -0.18]], 0.006, DARK));
  I.push(C(rbox(0.04, 0.15, 0.018, 0.006, 0, 0.002, -0.285), IRON)); W.push(C(rbox(0.044, 0.155, 0.022, 0.009, 0, 0.002, -0.303), LEATHER));
  for (let i = 0; i < 9; i++) W.push(C(ring(0.0135, 0.004, 16, 8).translate(0, 0.0605 - i * 0.0005, -0.14 - i * 0.008), LEATHER));
  // qazan
  const by = 0.112; B.push(C(along(lat([[0, -0.135], [0.03, -0.132], [0.05, -0.118], [0.057, -0.105], [0.057, 0.105], [0.05, 0.118], [0.03, 0.132], [0, 0.135]], 48), 0, by, 0.21), BRASS));
  for (const z of [0.108, 0.155, 0.265, 0.312]) { I.push(C(ring(0.0585, 0.0055, 48).translate(0, by, z), IRON)); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + 0.13; B.push(C(ball(0.0038, Math.cos(a) * 0.063, by + Math.sin(a) * 0.063, z, 6), BRASS2)); } }
  for (const s of [-1, 1]) { // köz pəncərəsi
    E.push(C(rbox(0.008, 0.042, 0.07, 0.002, s * 0.055, by, 0.21), 0xffffff));
    for (const y of [-0.025, 0.025]) I.push(C(rbox(0.012, 0.009, 0.088, 0.003, s * 0.059, by + y, 0.21), DARK));
    for (const z of [-0.042, -0.012, 0.012, 0.042]) I.push(C(rbox(0.009, 0.052, Math.abs(z) > 0.02 ? 0.009 : 0.005, 0.0022, s * 0.0615, by, 0.21 + z), DARK));
  }
  B.push(C(cyl(0.016, 0.022, 20, 0, by + 0.066, 0.29), BRASS2), C(lat([[0, 0], [0.012, 0], [0.007, 0.012], [0.015, 0.018], [0.01, 0.028], [0, 0.03]], 20).translate(0, by + 0.074, 0.29), COPPER)); // qapaq
  // manometr (atıcıya baxır)
  const gx = 0.028, gy = by + 0.082, gz = 0.118;
  B.push(...pipe([[0.012, by + 0.05, 0.13], [gx, gy - 0.026, 0.126], [gx, gy, gz + 0.008]], 0.006, COPPER), C(along(cyl(0.031, 0.02, 36), gx, gy, gz), BRASS), C(ring(0.029, 0.0042, 40).translate(gx, gy, gz - 0.011), BRASS2));
  W.push(C(along(cyl(0.027, 0.003, 36), gx, gy, gz - 0.01), CREAM));
  for (let i = 0; i < 9; i++) { const a = 2.36 - i * 0.59 + 0.0; I.push(C(rbox(0.0018, 0.006, 0.0014, 0.0004).rotateZ(a - Math.PI / 2).translate(gx + Math.cos(a) * 0.0205, gy + Math.sin(a) * 0.0205, gz - 0.0122), i > 6 ? RAG2 : DARK)); }
  I.push(C(rbox(0.0024, 0.023, 0.0016, 0.0005, 0, 0.0085).rotateZ(-0.9).translate(gx, gy, gz - 0.0132), 0x902010), C(ball(0.003, gx, gy, gz - 0.013), DARK));
  // lülə
  I.push(C(along(lat([[0, 0], [0.026, 0], [0.026, 0.05], [0.019, 0.065], [0.017, 0.36], [0.023, 0.37], [0.023, 0.385], [0.03, 0.405], [0.032, 0.425], [0.014, 0.425], [0.012, 0.36], [0, 0.36]], 28), 0, Y + 0.005, 0.33), IRON));
  for (const z of [0.4, 0.55, 0.685]) B.push(C(ring(0.02, 0.0048, 32).translate(0, Y + 0.005, z), BRASS2));
  I.push(C(along(cyl(0.01, 0.33, 16), 0, 0.042, 0.51), DARK)); for (const z of [0.36, 0.56, 0.665]) I.push(C(rbox(0.018, 0.048, 0.014, 0.004, 0, 0.058, z), IRON));
  I.push(C(rbox(0.005, 0.022, 0.012, 0.0015, 0, 0.112, 0.735), WORN), C(ring(0.009, 0.0025, 20).translate(0, by + 0.066, 0.09), IRON), C(rbox(0.006, 0.016, 0.008, 0.001, 0, by + 0.054, 0.09), IRON));
  // mis borular
  B.push(...pipe([[0.035, by + 0.04, 0.3], [0.042, by + 0.035, 0.37], [0.026, Y + 0.035, 0.42], [0.012, Y + 0.02, 0.48]], 0.0075, COPPER, 36));
  B.push(...pipe([[-0.04, by - 0.03, 0.3], [-0.045, by - 0.05, 0.37], [-0.03, Y, 0.47], [-0.028, Y + 0.02, 0.6], [-0.012, Y + 0.018, 0.64]], 0.0058, COPPER, 44));
  B.push(...pipe([[-0.048, by + 0.02, 0.12], [-0.062, by - 0.04, 0.08], [-0.035, 0.035, 0.03]], 0.0065, COPPER));
  B.push(C(ring(0.014, 0.0032, 24, 8).rotateY(Math.PI / 2).translate(-0.066, by, 0.12), RAG2), C(along(cyl(0.004, 0.022, 10), 0, 0, 0).rotateY(Math.PI / 2).translate(-0.058, by, 0.12), BRASS2));
  // ön tutacaq
  W.push(wrapY(-0.075, 0.075, 0.025, 0.02, LEATHER, { sx: 1, sz: 0.85 }).rotateX(Math.PI / 2).translate(0, 0.05, 0.45), wrapY(-0.012, 0.012, 0.0295, 0.011, RAG2, { sz: 0.85 }).rotateX(Math.PI / 2).translate(0, 0.05, 0.51));
  return { iron: I, brass: B, wrap: W, ember: E };
}, { muzzle: [0, 0.08, 0.76], fore: [0, 0.028, 0.45] }, 0.8);

// ── Keşikçi dəyənəyi (0.75 m) ──
export const club = () => make('club', () => {
  const I = [], B = [], W = [];
  I.push(C(lat([[0, -0.1], [0.018, -0.098], [0.03, -0.082], [0.022, -0.064], [0.014, -0.058], [0.014, 0.12], [0.028, 0.128], [0.028, 0.14], [0.018, 0.15], [0.016, 0.42], [0.022, 0.45], [0.036, 0.47], [0.036, 0.59], [0.022, 0.61], [0, 0.61]], 24), IRON));
  I.push(C(lat([[0, 0.6], [0.016, 0.6], [0.009, 0.625], [0, 0.65]], 8), WORN), C(ring(0.022, 0.005, 24).translate(0, -0.115, 0), IRON));
  const fl = new THREE.Shape(); [[0.028, 0.455], [0.048, 0.478], [0.078, 0.538], [0.062, 0.558], [0.07, 0.585], [0.03, 0.605]].forEach(([x, y], i) => (i ? fl.lineTo(x, y) : fl.moveTo(x, y)));
  for (let i = 0; i < 7; i++) I.push(C(extrude(fl, 0.008, 0.0025, 4).translate(0, 0, -0.004).rotateY((i / 7) * TAU), IRON));
  for (let i = 0; i < 4; i++) I.push(C(rod([[0, 0.17 + i * 0.015, 0], [0, 0.4, 0]].map(([, y]) => [Math.cos((i / 4) * TAU) * 0.0165, y, Math.sin((i / 4) * TAU) * 0.0165]), 0.0028, 4, 6), DARK));
  for (const [r, y] of [[0.025, 0.16], [0.02, 0.29], [0.023, 0.42], [0.038, 0.466], [0.038, 0.594]]) B.push(C(hoop(r, 0.0055, y), BRASS), ...(r < 0.03 ? rivets(6, r + 0.004, y, 0.0035, BRASS2) : []));
  W.push(C(cyl(0.018, 0.17, 20, 0, 0.03, 0), 0x241a14), wrapY(-0.055, 0.118, 0.018, 0.028, LEATHER), wrapY(0.19, 0.265, 0.0165, 0.018, RAG2), ...knot(-0.05, 0.022, RAG2));
  return { iron: I, brass: B, wrap: W };
}, { tip: [0, 0.57, 0] });

// ── Usta çəkici (1.55 m) ──
export const hammer = () => make('hammer', () => {
  const I = [], B = [], W = [], E = [], HY = 1.17;
  I.push(C(lat([[0, -0.15], [0.02, -0.147], [0.046, -0.13], [0.038, -0.115], [0.026, -0.108], [0.026, 0.62], [0.034, 0.63], [0.034, 0.66], [0.026, 0.67], [0.028, 1.01], [0.048, 1.04], [0.06, 1.065]], 28), IRON));
  for (const g of twist(0.66, 0.92, 0.038, 1.35)) I.push(C(g, DARK));
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4; I.push(C(rod([[Math.cos(a) * 0.028, 0.88, Math.sin(a) * 0.028], [Math.cos(a) * 0.05, 0.98, Math.sin(a) * 0.05], [Math.cos(a) * 0.075, 1.07, Math.sin(a) * 0.075]], 0.008, 14, 8), IRON)); }
  for (const s of [-1, 1]) { // zərbə başlıqları
    I.push(C(rbox(0.22, 0.22, 0.085, 0.022, 0, HY, s * 0.18), IRON), C(rbox(0.175, 0.175, 0.04, 0.012, 0, HY, s * 0.232), WORN), C(rbox(0.24, 0.24, 0.022, 0.006, 0, HY, s * 0.135), DARK));
    for (const x of [-1, 1]) for (const y of [-1, 1]) { I.push(C(ball(0.014, x * 0.093, HY + y * 0.093, s * 0.224, 10), WORN), C(new THREE.ConeGeometry(0.017, 0.05, 4).rotateX(s * Math.PI / 2).translate(x * 0.05, HY + y * 0.05, s * 0.272), WORN)); }
    B.push(C(ring(0.072, 0.008, 36).translate(0, HY, s * 0.253), BRASS));
  }
  for (const [x, y] of [[1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = x && y ? 0.092 : 0.103; I.push(C(rod([[x * k * 0.92, HY + y * k * 0.92, -0.14], [x * k * 1.06, HY + y * k * 1.06, 0], [x * k * 0.92, HY + y * k * 0.92, 0.14]], x && y ? 0.014 : 0.009, 20, 8), IRON)); } // qəfəs
  for (const z of [-0.055, 0.055]) B.push(C(ring(0.127, 0.0085, 48).translate(0, HY, z), BRASS));
  I.push(C(cyl(0.05, 0.022, 24, 0, HY + 0.12, 0), DARK), C(lat([[0, 0], [0.032, 0], [0.018, 0.03], [0.026, 0.045], [0, 0.11]], 8).translate(0, HY + 0.125, 0), IRON), C(cyl(0.055, 0.03, 24, 0, HY - 0.12, 0), DARK));
  E.push(embers(16, 0.066, 0.032).translate(0, HY - 0.075, -0.035), embers(14, 0.062, 0.03).translate(0, HY - 0.055, 0.045), embers(8, 0.045, 0.027).translate(0, HY - 0.01, 0));
  for (const y of [-0.108, 0.115, 0.34, 0.56, 1.025]) B.push(C(hoop(0.031, 0.008, y), BRASS), ...rivets(8, 0.037, y, 0.0045, BRASS2));
  W.push(wrapY(-0.1, 0.11, 0.028, 0.034, LEATHER), wrapY(0.35, 0.55, 0.028, 0.034, LEATHER), wrapY(0.385, 0.45, 0.033, 0.018, RAG2, { off: 1.5 }), wrapY(-0.02, 0.03, 0.033, 0.018, RAG2), ...knot(-0.08, 0.034, RAG2), ...knot(0.38, 0.034, RAG));
  return { iron: I, brass: B, wrap: W, ember: E };
}, { off: [0, 0.45, 0], tip: [0, 1.17, 0] }, 1);

// ── Bel sobası ──
export const tank = () => make('tank', () => {
  const I = [], B = [], W = [], E = [], Z = -0.21, KZ = 0.66, R = 0.21;
  const at = (g) => g.scale(1, 1, KZ).translate(0, 0, Z);
  I.push(C(at(lat([[0, -0.33], [0.15, -0.325], [0.2, -0.3], [R, -0.26], [R, 0.2], [0.195, 0.25], [0.14, 0.295], [0, 0.315]], 56)), IRON));
  for (const y of [-0.27, -0.19, 0.16, 0.225]) { const r = y > 0.2 ? 0.206 : R; B.push(C(at(hoop(r + 0.006, 0.011, y, 64)), y === -0.27 || y === 0.225 ? BRASS : COPPER)); for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU; I.push(C(ball(0.008, Math.cos(a) * (r + 0.018), y, Z + Math.sin(a) * (r + 0.018) * KZ, 6), WORN)); } }
  // qapı (arxada, -Z)
  const dz = Z - R * KZ - 0.012, dy = -0.015;
  I.push(C(rbox(0.25, 0.29, 0.05, 0.008, 0, dy, dz + 0.02), DARK)); E.push(C(rbox(0.19, 0.23, 0.012, 0.003, 0, dy, dz - 0.008), 0xffffff));
  for (const s of [-1, 1]) I.push(C(rbox(0.04, 0.285, 0.026, 0.007, s * 0.108, dy, dz - 0.015), IRON), C(rbox(0.25, 0.04, 0.026, 0.007, 0, dy + s * 0.126, dz - 0.015), IRON), C(cyl(0.013, 0.05, 14, 0.135, dy + s * 0.085, dz - 0.02), WORN));
  for (let i = 0; i < 5; i++) I.push(C(rbox(0.014, 0.23, 0.016, 0.005, -0.07 + i * 0.035, dy, dz - 0.024), IRON));
  I.push(C(rbox(0.19, 0.018, 0.016, 0.005, 0, dy, dz - 0.032), IRON));
  B.push(...pipe([[-0.1, dy + 0.03, dz - 0.03], [-0.1, dy + 0.02, dz - 0.055], [-0.1, dy - 0.04, dz - 0.05]], 0.008, BRASS));
  for (const x of [-1, 1]) for (const y of [-1, 1]) B.push(C(ball(0.01, x * 0.108, dy + y * 0.126, dz - 0.03, 8), BRASS2));
  // bacalar
  for (const s of [-1, 1]) { const x = s * 0.115, z = Z - 0.015; I.push(C(lat([[0.038, 0.24], [0.034, 0.41], [0.046, 0.415], [0.046, 0.44], [0.03, 0.44], [0.028, 0.4], [0, 0.4]], 24).translate(x, 0, z), DARK)); B.push(C(hoop(0.04, 0.007, 0.3, 28).translate(x, 0, z), BRASS)); E.push(C(cyl(0.028, 0.006, 20, x, 0.405, z), 0xffffff)); for (const a of [0, 1, 2, 3]) I.push(C(rbox(0.006, 0.04, 0.006, 0.0015, x + Math.cos(a * TAU / 4) * 0.032, 0.455, z + Math.sin(a * TAU / 4) * 0.032), DARK)); I.push(C(lat([[0.052, 0.47], [0, 0.505]], 24).translate(x, 0, z), IRON)); }
  // yan borular, klapan, manometr
  for (const s of [-1, 1]) { B.push(...pipe([[s * 0.19, 0.2, Z], [s * 0.245, 0.16, Z - 0.01], [s * 0.248, -0.05, Z - 0.03], [s * 0.235, -0.22, Z - 0.02], [s * 0.18, -0.29, Z - 0.03]], 0.019, COPPER, 48)); for (const y of [0.09, -0.12]) B.push(C(ring(0.022, 0.006, 24).rotateX(Math.PI / 2).translate(s * 0.249, y, Z - 0.022), BRASS)); }
  B.push(C(ring(0.038, 0.007, 28).translate(-0.245, 0.0, Z - 0.075), COPPER), ...pipe([[-0.248, 0, Z - 0.025], [-0.245, 0, Z - 0.075]], 0.008, BRASS), C(along(cyl(0.045, 0.028, 32), 0.11, 0.21, Z - 0.14), BRASS));
  W.push(C(along(cyl(0.036, 0.004, 32), 0.11, 0.21, Z - 0.155), CREAM)); I.push(C(rbox(0.004, 0.032, 0.002, 0.0006, 0, 0.012).rotateZ(-1.1).translate(0.11, 0.21, Z - 0.159), 0x902010));
  // arxalıq və qayışlar
  I.push(C(rbox(0.3, 0.5, 0.025, 0.008, 0, -0.02, -0.065), DARK)); W.push(C(rbox(0.27, 0.46, 0.04, 0.018, 0, -0.02, -0.038), 0x3b2a1e));
  for (const s of [-1, 1]) { W.push(C(surf(2, 30, (u, v) => { const t = v * Math.PI; return V(s * (0.11 + 0.015 * Math.sin(t)) + (u - 0.5) * 0.045, 0.2 - 0.36 * v + 0.08 * Math.sin(t * 1.4) * (1 - v), -0.035 + Math.sin(t) * 0.15); }), LEATHER)); B.push(C(ring(0.024, 0.006, 4).rotateZ(Math.PI / 4).translate(s * 0.11, 0.2, -0.022), BRASS)); }
  for (const s of [-1, 1]) I.push(C(rbox(0.06, 0.03, 0.14, 0.008, s * 0.11, -0.33, Z), DARK));
  return { iron: I, brass: B, wrap: W, ember: E };
}, {}, 1);

// ── Ocaq Evinin köz arabası (kirşə üstündə) ──
export const wagon = () => make('wagon', () => {
  const I = [], B = [], W = [], E = [];
  const beam = (w, h, d, x, y, z, c = IRON, b = 0.012) => I.push(C(rbox(w, h, d, b, x, y, z), c));
  for (const s of [-1, 1]) {
    const x = s * 0.57, sh = new THREE.Shape(); sh.moveTo(-1.22, 0); sh.lineTo(0.85, 0); sh.bezierCurveTo(1.2, 0, 1.36, 0.14, 1.33, 0.36); sh.bezierCurveTo(1.31, 0.47, 1.16, 0.46, 1.17, 0.36); sh.bezierCurveTo(1.22, 0.36, 1.23, 0.39, 1.25, 0.36); sh.bezierCurveTo(1.27, 0.2, 1.14, 0.075, 0.85, 0.07); sh.lineTo(-1.2, 0.07); sh.bezierCurveTo(-1.28, 0.07, -1.28, 0.02, -1.22, 0);
    I.push(C(extrude(sh, 0.065, 0.012, 24).rotateY(-Math.PI / 2).translate(x + 0.0325, 0.012, 0), DARK)); beam(0.1, 0.014, 2.05, x, 0.006, -0.18, WORN, 0.004);
    for (const z of [-0.95, -0.32, 0.32, 0.9]) { beam(0.07, 0.3, 0.07, x, 0.22, z); beam(0.11, 0.035, 0.13, x, 0.095, z, DARK); I.push(C(rod([[x, 0.09, z - 0.22], [x, 0.22, z - 0.06], [x, 0.36, z]], 0.018, 12, 8), IRON)); for (const dz of [-0.04, 0.04]) I.push(C(ball(0.014, x + s * 0.05, 0.1, z + dz), WORN)); }
    beam(0.11, 0.13, 2.3, x, 0.42, 0, IRON); beam(0.135, 0.025, 2.32, x, 0.49, 0, DARK, 0.007);
    for (let i = 0; i < 23; i++) I.push(C(ball(0.017, x + s * 0.057, 0.42, -1.08 + i * 0.098), WORN));
  }
  for (const z of [-1.13, -0.32, 0.32, 1.13]) beam(1.25, 0.09, 0.09, 0, 0.41, z, DARK);
  for (let i = 0; i < 13; i++) beam(1.1, 0.028, 0.158, 0, 0.47 + (i % 3) * 0.003, -1.02 + i * 0.17, i % 2 ? IRON : DARK, 0.007);
  // köz qabı: ləyən
  const Z0 = -0.14, bw = 0.46, bl = 0.72;
  for (const s of [-1, 1]) { beam(0.035, 0.24, bl * 2, s * bw, 0.6, Z0); beam(0.07, 0.04, bl * 2 + 0.07, s * bw, 0.73, Z0, WORN); beam(bw * 2, 0.24, 0.035, 0, 0.6, Z0 + s * bl); beam(bw * 2 + 0.07, 0.04, 0.07, 0, 0.73, Z0 + s * bl, WORN);
    for (let i = 0; i < 12; i++) I.push(C(ball(0.014, s * (bw + 0.021), 0.56, Z0 - 0.66 + i * 0.12), WORN));
    for (let i = 0; i < 8; i++) I.push(C(ball(0.014, -0.39 + i * 0.111, 0.56, Z0 + s * (bl + 0.021)), WORN)); }
  // qəfəs: tağ çubuqlar
  const arch = (z) => [[-bw, 0.73, z], [-bw - 0.04, 1.02, z], [-0.33, 1.3, z], [0, 1.4, z], [0.33, 1.3, z], [bw + 0.04, 1.02, z], [bw, 0.73, z]];
  for (let i = 0; i <= 8; i++) { const z = Z0 - bl + (i / 8) * bl * 2; I.push(C(rod(arch(z), i % 4 ? 0.016 : 0.027, 44, 10), i % 4 ? IRON : DARK)); }
  for (const [x, y] of [[0, 1.4], [-0.33, 1.3], [0.33, 1.3], [-0.49, 1.03], [0.49, 1.03]]) I.push(C(rod([[x, y, Z0 - bl], [x, y, Z0], [x, y, Z0 + bl]], 0.017, 8, 10), IRON));
  for (let i = 0; i <= 8; i += 4) { const z = Z0 - bl + (i / 8) * bl * 2; for (const [x, y] of [[0, 1.4], [-0.49, 1.03], [0.49, 1.03]]) B.push(C(ball(0.038, x, y, z, 14), BRASS)); }
  for (const s of [-1, 1]) for (const x of [-0.3, -0.15, 0, 0.15, 0.3]) I.push(C(rod([[x, 0.74, Z0 + s * bl], [x, 1.02, Z0 + s * (bl + 0.035)], [x, 1.37 - x * x * 0.9, Z0 + s * bl]], 0.012, 14, 8), IRON));
  B.push(C(lat([[0, 0], [0.09, 0], [0.05, 0.05], [0.065, 0.085], [0.025, 0.12], [0, 0.18]], 28).translate(0, 1.41, Z0), BRASS));
  // köz yığını
  for (const [n, r, s, x, y, z] of [[30, 0.36, 0.1, 0, 0.5, -0.45], [30, 0.36, 0.1, 0, 0.5, 0.18], [28, 0.32, 0.1, 0, 0.56, -0.12], [14, 0.2, 0.08, 0.03, 0.73, -0.18]]) E.push(embers(n, r, s).translate(x, y, Z0 + z + 0.14));
  E.push(C(rbox(bw * 2 - 0.06, 0.03, bl * 2 - 0.06, 0.006, 0, 0.5, Z0), 0xffffff));
  // fənər qarmağı və qoşqu (öndə)
  I.push(C(cyl(0.035, 0.1, 16, 0, 0.52, 0.98), DARK), C(rod([[0, 0.5, 0.98], [0, 1.25, 0.98], [0, 1.62, 1.02], [0, 1.72, 1.15], [0, 1.66, 1.27], [0, 1.57, 1.27]], 0.022, 48, 10), IRON), C(rod([[0, 0.95, 0.98], [0, 1.1, 0.9], [0, 1.1, 0.62]], 0.014, 16, 8), IRON));
  for (let i = 0; i < 3; i++) I.push(C(ring(0.026, 0.006, 20, 8).rotateY((i % 2) * Math.PI / 2).translate(0, 1.545 - i * 0.038, 1.27), WORN));
  B.push(C(lat([[0, 0.12], [0.02, 0.115], [0.095, 0.075], [0.1, 0.062], [0.07, 0.06]], 8).translate(0, 1.33, 1.27), BRASS), C(lat([[0, -0.14], [0.02, -0.12], [0.085, -0.1], [0.085, -0.08], [0, -0.075]], 8).translate(0, 1.33, 1.27), BRASS));
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; B.push(...pipe([[Math.cos(a) * 0.068, 1.25, 1.27 + Math.sin(a) * 0.068], [Math.cos(a) * 0.068, 1.395, 1.27 + Math.sin(a) * 0.068]], 0.007, BRASS, 2)); }
  E.push(embers(6, 0.032, 0.025).translate(0, 1.255, 1.27));
  for (const s of [-1, 1]) I.push(C(rod([[s * 0.42, 0.42, 1.15], [s * 0.25, 0.36, 1.38], [0, 0.34, 1.45]], 0.028, 20, 10), IRON));
  I.push(C(ring(0.07, 0.018, 28).rotateX(Math.PI / 2).translate(0, 0.34, 1.5), WORN));
  // yan yüklər: dəri çantalar, əsgi bağlamaları, kəndir
  for (const [x, y, z, sx, sy, sz, c] of [[-0.3, 0.6, -1.0, 0.17, 0.12, 0.11, LEATHER], [0.14, 0.58, -1.0, 0.2, 0.1, 0.12, RAG], [0.36, 0.57, 0.83, 0.12, 0.09, 0.14, RAG2], [-0.32, 0.58, 0.86, 0.14, 0.1, 0.16, LEATHER]]) {
    W.push(C(surf(28, 18, (u, v) => { const a = u * TAU, b = (v - 0.5) * Math.PI, f = (k) => Math.sign(k) * Math.abs(k) ** 0.65, w = 1 + 0.06 * Math.sin(a * 5 + b * 7); return V(x + f(Math.cos(a) * Math.cos(b)) * sx * w, y + f(Math.sin(b)) * sy, z + f(Math.sin(a) * Math.cos(b)) * sz * w); }), c));
    for (const k of [-0.45, 0.45]) W.push(C(ring(1, 0.07, 36, 6).rotateY(Math.PI / 2).scale(0.012 / 0.07 * 0.9, sy * 0.98, sz * 1.0).translate(x + k * sx, y, z), 0x2e2016));
  }
  return { iron: I, brass: B, wrap: W, ember: E };
}, { fire: [0, 0.95, -0.14] }, 1.2);
