// KÖZ, 3-cü fəsil: laboratoriya. Oyanış otağı və kapsul zalı. Hər şey koddan yığılır.
// Yerli koordinatlar: döşəmə y=0, kök (LAB,0,0)-dadır. Kapsulun öz oxu: uzunu z, başı -z, menteşəsi -x.
import * as THREE from 'three';
import { uniform, texture, uv, vec3, float, fract, floor, sin, exp, abs, fwidth, smoothstep, mix, step, positionGeometry, vertexColor, instanceIndex, mx_noise_float } from 'three/tsl';
import { plain, many } from './gfx.js';
import { lathe as turn } from '../src/lib/build.js';

const lathe = (...a) => { const g = turn(...a), p = g.attributes.position.array, x = g.index.array, o = [], d = (a, b) => Math.abs(p[a * 3] - p[b * 3]) + Math.abs(p[a * 3 + 1] - p[b * 3 + 1]) + Math.abs(p[a * 3 + 2] - p[b * 3 + 2]) > 3e-4; for (let i = 0; i < x.length; i += 3) if (d(x[i], x[i + 1]) && d(x[i + 1], x[i + 2]) && d(x[i], x[i + 2])) o.push(x[i], x[i + 1], x[i + 2]); g.setIndex(o); return g; }; // sıfır sahəli üçbucaqlar atılır

export const LAB = 1500;
const PI = Math.PI, C = new THREE.Color(), AMB = 0xffa23a, WARM = 0xfff0dc, CER = 0xd9dcdb, CER2 = 0xbfc5c7, STEEL = 0x9aa3a8, DARK = 0x23282c, SOFT = 0x59646b;
const M4 = THREE.Matrix4, E = new THREE.Euler(), Q = new THREE.Quaternion(), ONE = new THREE.Vector3(1, 1, 1);
const at = (x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) => new M4().compose(new THREE.Vector3(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), ONE);
let sd = 1; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };

// Material üzrə yığım: indeksli həndəsələr bir buferə köçürülür
class Bag {
  constructor() { this.l = []; }
  add(g, c, m) { this.l.push([g, c, m && m.isMatrix4 ? m : null]); return this; }
  build() {
    let n = 0, k = 0; for (const [g] of this.l) { n += g.attributes.position.count; k += g.index ? g.index.count : g.attributes.position.count; }
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), K = new Float32Array(n * 3), I = new Uint32Array(k); let o = 0, q = 0;
    for (const [g, c, m] of this.l) {
      const p = g.attributes.position.array, r = g.attributes.normal.array, u = g.attributes.uv?.array, own = g.attributes.color?.array, L = p.length / 3, e = m ? m.elements : null; C.set(c ?? 0xffffff);
      for (let i = 0; i < L; i++) { const a = i * 3, b = (o + i) * 3, x = p[a], y = p[a + 1], z = p[a + 2], s = r[a], t = r[a + 1], w = r[a + 2];
        if (e) { P[b] = e[0] * x + e[4] * y + e[8] * z + e[12]; P[b + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; P[b + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; N[b] = e[0] * s + e[4] * t + e[8] * w; N[b + 1] = e[1] * s + e[5] * t + e[9] * w; N[b + 2] = e[2] * s + e[6] * t + e[10] * w; }
        else { P[b] = x; P[b + 1] = y; P[b + 2] = z; N[b] = s; N[b + 1] = t; N[b + 2] = w; }
        if (own && c === undefined) { K[b] = own[a]; K[b + 1] = own[a + 1]; K[b + 2] = own[a + 2]; } else { K[b] = C.r; K[b + 1] = C.g; K[b + 2] = C.b; }
        if (u) { U[(o + i) * 2] = u[i * 2]; U[(o + i) * 2 + 1] = u[i * 2 + 1]; } }
      if (g.index) { const x = g.index.array; for (let i = 0; i < x.length; i++) I[q++] = x[i] + o; } else for (let i = 0; i < L; i++) I[q++] = i + o; o += L;
    }
    const g = new THREE.BufferGeometry(); for (const [s, a, w] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['color', K, 3]]) g.setAttribute(s, new THREE.BufferAttribute(a, w)); g.setIndex(new THREE.BufferAttribute(I, 1)); this.l = []; return g;
  }
}
const kit = () => ({ cer: new Bag(), met: new Bag(), soft: new Bag(), glass: new Bag(), lite: new Bag() });

// Kənarı yumru qutu, mərkəzi başlanğıcda
const RB = {};
function rb(w, h, d, r = 0.01, s = 1) {
  r = Math.min(r, w / 2, h / 2, d / 2); const key = [w, h, d, r, s].map((v) => v.toFixed(4)).join(); if (RB[key]) return RB[key];
  const n = 2 * s + 1, g = new THREE.BoxGeometry(2, 2, 2, n, n, n), p = g.attributes.position.array, N = g.attributes.normal.array, H = [w / 2 - r, h / 2 - r, d / 2 - r], o = [0, 0, 0];
  for (let i = 0; i < p.length; i += 3) { let l = 0; for (let k = 0; k < 3; k++) { const j = Math.round(((p[i + k] + 1) / 2) * n); o[k] = j <= s ? -(s - j) / s : (j - s - 1) / s; l += o[k] * o[k]; p[i + k] = j <= s ? -H[k] : H[k]; } l = Math.sqrt(l); for (let k = 0; k < 3; k++) { N[i + k] = o[k] / l; p[i + k] += (r * o[k]) / l; } }
  return (RB[key] = g);
}
const cyl = (r, h, n = 20, b = Math.min(r, h) * 0.18) => { const k = `c${r},${h},${n}`; return (RB[k] ??= lathe([[0, 0], [r - b, 0], [r - b, 0], [r, b], [r, b], [r, h - b], [r, h - b], [r - b, h], [r - b, h], [0, h]], n)); }; // altı y=0
const bolt = (r = 0.012) => (RB['b' + r] ??= lathe([[r * 1.35, 0], [r * 1.05, r * 0.3], [r * 0.9, r * 0.75], [r * 0.45, r * 0.75], [0, r * 0.3]], 8).rotateX(PI / 2)); // başı +z
const tube = (pts, r, n = 24, k = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal'), n, r, k);

function loft(rings, closeEnd = false) { // halqaları birləşdirir
  const n = rings[0].length, p = [], ix = []; for (const r of rings) for (const v of r) p.push(v[0], v[1], v[2]);
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + ((i + 1) % n); ix.push(a, a + n, b, b, a + n, b + n); }
  if (closeEnd) { const o = (rings.length - 1) * n, c = p.length / 3, r = rings.at(-1); p.push(0, r[0][1], 0); for (let i = 0; i < n; i++) ix.push(o + i, c, o + ((i + 1) % n)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
const PA = 0.56, PB = 1.2, sp = (v, e) => Math.sign(v) * Math.abs(v) ** e;
function plan(d, y, T, ex = 0.42, seam = 0) { return T.map(([t, s]) => { const q = d + (s ? seam : 0); return [Math.max(0, PA - q) * sp(Math.cos(t), ex), y, Math.max(0, PB - q) * sp(Math.sin(t), ex)]; }); }
const ringT = (n, seams = []) => { const T = []; for (let i = 0; i < n; i++) T.push([(i / n) * PI * 2, 0]); for (const s of seams) T.push([s - 0.006, 0], [s, 1], [s + 0.006, 0]); return T.sort((a, b) => a[0] - b[0]); };
const LID = [[0.03, 0], [0.032, 0.1], [0.05, 0.2], [0.1, 0.285], [0.18, 0.345], [0.3, 0.385], [0.42, 0.4], [0.555, 0.405]]; // [içəri çəkilmə, hündürlük]
const lidY = (x, z) => { let a = 0, b = 0.555; for (let i = 0; i < 18; i++) { const d = (a + b) / 2, f = Math.abs(x / (PA - d)) ** 2.38 + Math.abs(z / (PB - d)) ** 2.38; if (f < 1) a = d; else b = d; } for (let i = 1; i < LID.length; i++) if (a <= LID[i][0]) { const k = Math.max(0, (a - LID[i - 1][0]) / (LID[i][0] - LID[i - 1][0])); return LID[i - 1][1] + (LID[i][1] - LID[i - 1][1]) * k; } return 0.405; };

// Kapsulun gövdəsi: keramika qabıq, metal altlıq, döşək, şlanqlar. hi=false qalereya üçün sadə variant
function podBody(K, hi = true) {
  const T = ringT(hi ? 72 : 32, hi ? [0.62, 1.3, PI - 1.3, PI - 0.62, PI + 0.62, PI + 1.3, 2 * PI - 1.3, 2 * PI - 0.62] : []);
  const g = (y, d) => hi ? [[d, y - 0.009], [d + 0.009, y - 0.004], [d + 0.009, y + 0.004], [d, y + 0.009]] : [];
  const prof = [[0.15, 0.2], [0.09, 0.24], [0.045, 0.31], ...g(0.38, 0.018), [0.004, 0.46], [0, 0.55], ...g(0.7, 0), [0, 0.84], [0.004, 0.875], [0.014, 0.898], [0.03, 0.91], [0.06, 0.914], [0.085, 0.906], [0.1, 0.885], [0.108, 0.85], [0.118, 0.7], [0.14, 0.665]];
  K.cer.add(loft(prof.map(([d, y]) => plan(d, y, T, 0.42, 0.007)), true), CER);
  K.met.add(loft([[0.2, 0.02], [0.17, 0.03], [0.165, 0.05], [0.165, 0.09], [0.19, 0.1], [0.19, 0.19], [0.13, 0.2]].map(([d, y]) => plan(d, y, ringT(hi ? 48 : 24))), true), 0x6d767b);
  K.met.add(loft([[0.026, 0.9], [0.02, 0.916], [0.03, 0.924], [0.046, 0.924], [0.052, 0.912]].map(([d, y]) => plan(d, y, T))), DARK); // rezin kip
  for (const x of [-0.3, 0.3]) for (const z of [-0.95, 0.95]) K.met.add(cyl(0.05, 0.035, hi ? 18 : 8), DARK, at(x, 0, z));
  if (hi) for (let i = 0; i < 5; i++) K.soft.add(rb(0.76, 0.11, 0.385, 0.03, 3), i % 2 ? 0x8d989c : 0x949fa3, at(0, 0.725, -0.78 + i * 0.39)); else K.soft.add(rb(0.76, 0.11, 1.95, 0.03, 1), 0x8d989c, at(0, 0.725, 0));
  for (const s of [-1, 1]) K.soft.add(rb(0.1, 0.13, 0.3, 0.045, hi ? 2 : 1), 0xb9c2c4, at(s * 0.22, 0.835, -0.84));
  K.soft.add(rb(0.34, 0.09, 0.07, 0.034, hi ? 2 : 1), 0xb9c2c4, at(0, 0.82, -0.99));
  const N = hi ? 5 : 2; for (let i = 0; i < N; i++) { const x = (i - (N - 1) / 2) * 0.075, s = Math.sin(i * 2.3) * 0.04; K.soft.add(tube([[x, 0.5, -1.17], [x + s, 0.5, -1.36], [x * 1.3 + s, 0.36, -1.52], [x * 1.4, 0.12, -1.58 - s], [x * 1.5, 0.04, -1.72], [x * 1.6, 0.03, -1.9]], i % 2 ? 0.021 : 0.028, hi ? 18 : 10, hi ? 8 : 5), i === 1 ? 0xb8742a : i % 2 ? 0x3a4348 : 0x1c2124); if (hi) K.met.add(cyl(0.038, 0.06, 14), STEEL, at(x, 0.5, -1.16, 0, -PI / 2)); }
  // ayaq tərəf: nömrə lövhəsinin çərçivəsi
  K.met.add(rb(0.4, 0.2, 0.026, 0.012, hi ? 2 : 1), 0x3b4347, at(0, 0.57, 1.203));
  if (!hi) return;
  for (const s of [-1, 1]) {
    K.met.add(rb(0.028, 0.026, 1.2, 0.012, 1), STEEL, at(s * 0.61, 0.79, 0)); for (const z of [-0.55, 0, 0.55]) { K.met.add(cyl(0.011, 0.06, 10), STEEL, at(s * 0.555, 0.79, z, 0, 0, -s * PI / 2)); K.met.add(cyl(0.024, 0.008, 14), STEEL, at(s * 0.556, 0.79, z, 0, 0, -s * PI / 2)); }
    K.cer.add(rb(0.014, 0.2, 0.42, 0.006, 1), CER2, at(s * 0.563, 0.55, 0.42)); for (const y of [-0.08, 0.08]) for (const z of [-0.19, 0.19]) K.met.add(bolt(0.008), STEEL, at(s * 0.57, 0.55 + y, 0.42 + z, s * PI / 2));
    for (let i = 0; i < 9; i++) K.met.add(rb(0.02, 0.008, 0.26, 0.003), DARK, at(s * 0.565, 0.485 + i * 0.016, -0.32, 0, 0, s * 0.5));
    for (let i = 0; i < 12; i++) K.met.add(bolt(0.008), STEEL, at(s * 0.372, 0.145, -0.77 + i * 0.14, s * PI / 2));
  }
  for (const z of [-0.8, 0, 0.8]) { K.met.add(cyl(0.024, 0.16, 16), STEEL, at(-0.575, 0.93, z - 0.08, 0, PI / 2)); K.met.add(rb(0.035, 0.15, 0.07, 0.008, 1), 0x6d767b, at(-0.568, 0.85, z)); for (const y of [-0.05, 0]) K.met.add(bolt(0.008), STEEL, at(-0.586, 0.85 + y, z, -PI / 2)); }
  for (const z of [-0.5, 0.5]) { K.met.add(rb(0.03, 0.09, 0.09, 0.008, 1), 0x6d767b, at(0.562, 0.855, z)); K.met.add(rb(0.014, 0.05, 0.035, 0.005, 1), AMB, at(0.582, 0.85, z)); }
  K.met.add(rb(0.03, 0.13, 0.24, 0.01, 1), DARK, at(0.568, 0.6, -0.78)); for (let i = 0; i < 4; i++) K.met.add(cyl(0.012, 0.01, 12), i ? STEEL : AMB, at(0.581, 0.565, -0.85 + i * 0.045, 0, 0, -PI / 2));
  for (const x of [-0.18, 0.18]) for (const y of [-0.08, 0.08]) K.met.add(bolt(0.007), STEEL, at(x, 0.57 + y, 1.216));
  for (const s of [-1, 1]) K.met.add(rb(0.16, 0.05, 0.02, 0.008, 1), 0x6d767b, at(s * 0.12, 0.3, 1.155));
}
// Qapaq: menteşə başlanğıcda (x=-0.56, y=0.93 çıxılıb); z oxu ətrafında +fırlanma açır
const HX = -0.57, HY = 0.93;
function podLid(K, hi = true) {
  const o = at(-HX, 0, 0), T = ringT(hi ? 88 : 36);
  K.glass.add(loft(LID.map(([d, y]) => plan(d, y + 0.02, T))), 0xffffff, o);
  K.cer.add(loft([[0.004, 0], [0, 0.012], [0, 0.034], [0.01, 0.046], [0.03, 0.05], [0.044, 0.042], [0.048, 0.01], [0.04, 0], [0.004, 0]].map(([d, y]) => plan(d, y, T))), CER, o);
  for (const z of hi ? [-0.62, 0.62] : [0]) { const P = []; for (let i = 0; i <= 18; i++) { const x = -0.525 + (i / 18) * 1.05; P.push([x, lidY(x * 0.985, z) + 0.024, z]); } P.unshift([-0.53, 0.02, z]); P.push([0.53, 0.02, z]); K.cer.add(tube(P, 0.017, hi ? 40 : 14, hi ? 10 : 5), CER2, o); }
  if (hi) { for (const z of [-0.8, 0, 0.8]) K.met.add(rb(0.07, 0.022, 0.06, 0.008, 2), STEEL, at(0.02, 0.025, z)); K.met.add(rb(0.03, 0.03, 0.34, 0.012, 2), STEEL, at(1.15, 0.026, 0)); for (const z of [-0.14, 0.14]) K.met.add(cyl(0.01, 0.04, 10), STEEL, at(1.11, 0.026, z, 0, 0, -PI / 2)); }
}
const podStrip = (c) => new Bag().add(loft([[0.107, 0.868], [0.113, 0.866], [0.113, 0.852], [0.107, 0.85]].map(([d, y]) => plan(d, y, ringT(72)))), c).build();

// Divar: M divarın sol-alt küncü, x boyu, z içəri. op: [x0,x1,h] boşluqlar
function wall(K, M, len, h, cw, rows, op = []) {
  const cuts = [0, ...op.flatMap((o) => [o[0], o[1]]), len], put = (b, g, c, m) => b.add(g, c, new M4().multiplyMatrices(M, m)), ribs = {};
  for (let s = 0; s < cuts.length - 1; s++) {
    const a = cuts[s], b = cuts[s + 1], hole = op.find((o) => o[0] === a), base = hole ? hole[2] : 0; if (b - a < 0.05) continue; const n = Math.max(1, Math.round((b - a) / cw)), w = (b - a) / n;
    if (h - base > 0.02) put(K.met, rb(b - a, h - base, 0.02, 0.001), 0x1a1e21, at((a + b) / 2, (h + base) / 2, -0.045));
    for (let i = 0; i < n; i++) { let y = 0; for (const [rh, kind] of rows) { const y0 = Math.max(y, base), y1 = Math.min(h, y + rh); y += rh; if (y1 - y0 < 0.06) continue; const H = y1 - y0 - 0.014, cx = a + (i + 0.5) * w, cy = (y0 + y1) / 2;
      put(K.cer, rb(w - 0.014, H, 0.035, 0.008, 1), rnd() < 0.12 ? 0xcdd0cc : kind === 2 ? CER2 : CER, at(cx, cy, -0.0175));
      if (kind === 1) { const nr = Math.floor((w - 0.16) / 0.085); for (let r = 0; r < nr; r++) put(K.cer, (ribs[H.toFixed(3)] ??= ribbed(H - 0.16)), CER, at(cx + (r - (nr - 1) / 2) * 0.085, cy, 0)); }
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) put(K.met, bolt(0.011), STEEL, at(cx + sx * (w / 2 - 0.045), cy + sy * (H / 2 - 0.04), 0));
      if (kind === 2 && rnd() < 0.3) { put(K.met, rb(w * 0.5, 0.2, 0.02, 0.008, 2), 0x7b858a, at(cx, cy, 0.008)); for (let v = 0; v < 7; v++) put(K.met, rb(w * 0.42, 0.008, 0.018, 0.003), DARK, at(cx, cy - 0.066 + v * 0.022, 0.016, 0, 0.5)); } } }
  }
  for (const [y, z, r, c] of [[0.05, 0.016, 0.05, 0x59636a]]) for (let s = 0; s < cuts.length - 1; s++) if (!op.some((o) => o[0] === cuts[s])) { const l = cuts[s + 1] - cuts[s]; put(K.met, rb(l, r * 2, 0.035, 0.014, 2), c, at(cuts[s] + l / 2, y, z)); } // plintus
}
function ribbed(h) { // yarımdairə qabırğa, ucları yumru
  const R = []; for (const [k, y] of [[0.05, 0], [0.6, 0.006], [1, 0.022], [1, h - 0.022], [0.6, h - 0.006], [0.05, h]]) { const r = []; for (let i = 0; i <= 5; i++) { const a = (i / 5) * PI; r.push([Math.cos(a) * 0.026 * k, y - h / 2, Math.sin(a) * 0.02 * k - 0.001]); } R.push(r); } return loft(R);
}
// Kabel novu z boyunca, içində kabellər
function tray(K, x, y, z0, z1, w = 0.34, nc = 6, ry = 0) {
  const L = z1 - z0, rung = new THREE.BoxGeometry(w, 0.014, 0.03), O = at(x, y, z0, ry), put = (b, g, c, m) => b.add(g, c, m ? new M4().multiplyMatrices(O, m) : O);
  for (const s of [-1, 1]) { put(K.met, rb(0.012, 0.08, L, 0.004), STEEL, at(s * w / 2, 0.04, L / 2)); put(K.met, rb(0.03, 0.01, L, 0.004), STEEL, at(s * (w / 2 - 0.012), 0.082, L / 2)); }
  for (let z = 0.1; z < L; z += 0.28) put(K.met, rung, STEEL, at(0, 0.008, z));
  for (let z = 0.6; z < L; z += 1.8) for (const s of [-1, 1]) put(K.met, cyl(0.006, 0.6, 6), STEEL, at(s * (w / 2 + 0.012), 0.04, z));
  for (let i = 0; i < nc; i++) { const r = 0.012 + rnd() * 0.012, bx = (i - (nc - 1) / 2) * (w * 0.8 / nc), P = []; for (let z = 0; z <= L + 0.01; z += L / Math.ceil(L / 1.1)) P.push([bx + (rnd() - 0.5) * 0.04, 0.03 + r + rnd() * 0.015, z]); put(K.soft, tube(P, r, P.length * 4, 7), [0x1b1f22, 0x2d3439, 0x1b1f22, 0xa8641f, 0x4c565c][i % 5]); }
}
function pipe(K, a, b, r, c = CER2) { // düz boru, flanslarla
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), m = (t) => new M4().compose(A.clone().addScaledVector(d, t), q, ONE);
  K.met.add(cyl(r, L, 18, 0.002), c, m(0)); for (let t = 0.5; t < L; t += 2.4) { K.met.add(cyl(r * 1.4, 0.03, 18), STEEL, m(t)); K.met.add(cyl(r * 1.4, 0.03, 18), STEEL, m(t + 0.034)); }
}
function lampBar(K, x, y, z, L, c = WARM, lite = K.lite) { // tavan borusu: gövdə, uclar, işıqlı boru
  K.met.add(rb(0.2, 0.06, L, 0.02, 2), CER2, at(x, y + 0.05, z)); for (const s of [-1, 1]) { lite.add(cyl(0.02, L - 0.12, 12), c, at(x + s * 0.045, y - 0.002, z - L / 2 + 0.06, 0, PI / 2)); for (const e of [-1, 1]) K.met.add(rb(0.05, 0.06, 0.05, 0.012, 2), DARK, at(x + s * 0.045, y + 0.005, z + e * (L / 2 - 0.04))); }
}
function drain(K, x, z0, z1, w = 0.14) { const L = z1 - z0; K.met.add(rb(w, 0.012, L, 0.002), 0x0c0e10, at(x, 0.001, (z0 + z1) / 2)); for (const s of [-1, 1]) K.met.add(rb(0.014, 0.02, L, 0.004), STEEL, at(x + s * w / 2, 0.003, (z0 + z1) / 2)); const b = new THREE.BoxGeometry(w - 0.01, 0.012, 0.016); for (let z = z0 + 0.03; z < z1; z += 0.045) K.met.add(b, STEEL, at(x, 0.0055, z)); }

const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return [c, c.getContext('2d'), t]; };
const quad = (w, h, u0 = 0, v0 = 0, u1 = 1, v1 = 1) => { const g = new THREE.PlaneGeometry(w, h), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, u0 + (u1 - u0) * u.getX(i), v0 + (v1 - v0) * u.getY(i)); return g; };
const FONT = 'system-ui, "Segoe UI", "Noto Sans", "DejaVu Sans", sans-serif', MONO = 'ui-monospace, Consolas, "DejaVu Sans Mono", monospace';

export class Lab {
  constructor(scene) {
    const t0 = performance.now(); sd = 417; this.root = new THREE.Group(); this.root.position.set(LAB, 0, 0); this.root.visible = false; this.root.name = 'lab'; this.ward = new THREE.Group(); this.hall = new THREE.Group(); this.root.add(this.ward, this.hall);
    this.walls = []; this.pods = []; this.U = { t: uniform(0), flick: uniform(1), lamp: uniform(3.2), strip: uniform(2.4) };
    this.materials(); this.atlas(); this.podGeo(); this.buildWard(); this.buildHall(); this.build418(); this.leds();
    const L = (x, y, z, c, k, z0, z1) => ({ p: [x, y, z], c, k, z0, z1 });
    this.lights = [L(-1.6, 2.6, -0.4, 0xffffff, 13, -9, 8), L(1.7, 2.6, 0.6, 0xffeed8, 9, -9, 8), L(2.5, 1.35, -2.1, 0xffa23a, 1.6, -9, 3.6), L(0, 4.6, 8, 0xffeed8, 34, -1, 20), L(0, 4.6, 17, 0xf2f4ff, 34, 3.6, 28), L(0, 4.6, 26, 0xffeed8, 34, 10, 50), L(0, 2.9, 36.9, 0xffc98c, 20, 8.1, 50), L(0, 5, 32.5, 0xf2f4ff, 14, 20.1, 50)];
    this.door(0); this.lid(0); this.show(['KAPSUL 417', 'Oyanış: tamamlandı', 'Nəbz 96, təzyiq 128/84', 'Yuxu müddəti: 2 191 gün', 'Simulyasiya bağlandı']); this.mark('');
    this.root.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = false; o.matrixAutoUpdate = o.userData.move === true; o.updateMatrix(); } }); scene.add(this.root); for (const k in RB) delete RB[k]; this.ms = performance.now() - t0;
  }
  materials() {
    const p = positionGeometry, grime = mx_noise_float(p.mul(2.1)).mul(0.5).add(0.5), fine = mx_noise_float(p.mul(vec3(23, 5, 23))).mul(0.5).add(0.5), std = (o) => plain(0xffffff, { vertexColors: true, ...o }), U = this.U;
    const cer = std({ roughness: 0.42 }); cer.roughnessNode = float(0.3).add(grime.mul(0.22)).add(fine.mul(0.06)); cer.colorNode = vertexColor().rgb.mul(float(0.9).add(grime.mul(0.12))).mul(mix(float(0.8), float(1), smoothstep(0, 0.5, p.y.add(grime.mul(0.25)))));
    const met = std({ metalness: 0.7 }); met.roughnessNode = float(0.3).add(fine.mul(0.2)).add(grime.mul(0.1));
    const soft = std({ roughness: 0.82 });
    const glass = plain(0xcfe4ea, { transparent: true, opacity: 0.17, roughness: 0.06, metalness: 0, depthWrite: false, forceSinglePass: true });
    const em = (k) => { const m = plain(0x111111, { roughness: 0.5 }); m.emissiveNode = vertexColor().rgb.mul(k); return m; };
    const floor_ = plain(0xaab2b3, { roughness: 0.2 }), g = fract(p.xz.div(1.2).add(0.5)).sub(0.5).abs(), seam = smoothstep(0.0015, 0.005, g.x.min(g.y)); const wear = mx_noise_float(p.mul(vec3(0.9, 1, 0.45))).mul(0.5).add(0.5);
    floor_.colorNode = vec3(0.4, 0.43, 0.435).mul(seam.mul(0.55).add(0.45)).mul(wear.mul(0.22).add(0.84)); floor_.roughnessNode = float(0.13).add(wear.mul(0.2)).add(grime.mul(0.08)).add(seam.oneMinus().mul(0.4));
    // cihaz əyrisi: uv.y tam hissəsi faza verir
    const tr = plain(0x05070a, { roughness: 0.25 }), q = uv(), ph = floor(q.y).add(float(instanceIndex).mul(0.37)), y3 = fract(q.y).mul(3), row = floor(y3), yy = fract(y3), b = fract(q.x.mul(row.add(2)).add(ph.mul(0.31)).add(row.mul(0.2))), gs = (c, w) => exp(b.sub(c).div(w).pow2().negate());
    const sig = float(0.42).add(gs(0.5, 0.022).mul(0.42)).sub(gs(0.56, 0.02).mul(0.2)).add(gs(0.74, 0.06).mul(0.1)).add(gs(0.36, 0.04).mul(0.05)).add(sin(q.x.mul(70).add(U.t.mul(2))).mul(0.012)), d = yy.sub(sig), ln = smoothstep(0, 1, abs(d).div(fwidth(d).mul(1.1).add(0.012))).oneMinus(), sw = fract(q.x.sub(U.t.mul(0.21)).sub(ph.mul(0.13))), grid = smoothstep(0.03, 0.0, abs(fract(q.x.mul(12)).sub(0.5))).mul(0.03);
    tr.emissiveNode = mix(vec3(1, 0.5, 0.12), vec3(0.62, 0.82, 0.9), step(0.5, row)).mul(ln.mul(sw.mul(sw).mul(0.95).add(0.05)).mul(1.7).add(grid)).add(vec3(0.008, 0.013, 0.017));
    const led = plain(0x111111, { roughness: 0.3 }), li = float(instanceIndex), am = step(0.78, fract(li.mul(0.6180))), bl = smoothstep(-0.2, 0.4, sin(U.t.mul(fract(li.mul(0.37)).mul(2.4).add(1.6)).add(li.mul(1.7)))); led.emissiveNode = mix(vec3(0.55, 0.85, 0.9).mul(1.3), vec3(1, 0.42, 0.06).mul(3).mul(bl.mul(0.95).add(0.05)), am);
    this.mat = { cer, met, soft, glass, lite: em(U.strip), lamp: em(U.lamp), flick: em(U.strip.mul(U.flick)), cool: em(float(0.5)), warm: em(float(2.2)), floor: floor_, trace: tr, led };
  }
  atlas() { // 8x8 xana: nömrələr və yazılar
    const [cv, g, t] = canvas(1024, 512); g.fillStyle = '#12171a'; g.fillRect(0, 0, 1024, 512); g.textAlign = 'center'; g.textBaseline = 'middle'; this.cell = {}; let i = 0;
    const put = (s, span = 1, c = '#dfe9ea') => { if ((i % 8) + span > 8) i += 8 - (i % 8); const x = (i % 8) * 128, y = Math.floor(i / 8) * 64; g.fillStyle = c; g.font = `600 ${span > 1 ? 38 : 46}px ${FONT}`; g.fillText(s, x + span * 64, y + 34, span * 128 - 14); if (span === 1) { g.fillStyle = '#ffa23a'; g.fillRect(x + 8, y + 57, 112, 3); } this.cell[s] = [x / 1024, 1 - (y + 64) / 512, (x + span * 128) / 1024, 1 - y / 512]; i += span; };
    for (let k = 0; k < 12; k++) put(String(301 + k)); for (let k = 0; k < 12; k++) put(String(331 + k)); for (let k = 0; k < 12; k++) put(String(361 + k)); for (let k = 0; k < 12; k++) put(String(391 + k)); put('417'); put('418', 1, '#ffc27a'); put('ÇIXIŞ', 2, '#ffb255'); put('OYANIŞ OTAĞI', 4); put('ZAL C', 2); put('301–342', 2); put('KEÇİD', 2);
    const m = this.mat.sign = plain(0x0c0f11, { roughness: 0.35 }); m.emissiveNode = texture(t).rgb.mul(0.85);
  }
  sign(s, w, h) { return quad(w, h, ...this.cell[s]); }
  mesh(g, m, parent, x = 0, y = 0, z = 0, ry = 0) { const o = new THREE.Mesh(g, this.mat[m]); o.position.set(x, y, z); o.rotation.y = ry; parent.add(o); return o; }
  flush(K, parent) { for (const k in K) if (K[k].l.length) this.mesh(K[k].build(), k, parent); }
  podGeo() {
    const a = kit(), l = kit(), b = kit(); podBody(a); podLid(l); podBody(b, false); const o = kit(); podLid(o, false); const mv = at(HX, HY, 0);
    this.G = { cer: a.cer.build(), met: a.met.build(), soft: a.soft.build(), lcer: l.cer.build(), lmet: l.met.build(), lglass: l.glass.build() };
    b.cer.add(o.cer.build(), undefined, mv); this.S = { cer: b.cer.build(), met: b.met.build(), soft: b.soft.build(), glass: new Bag().add(o.glass.build(), undefined, mv).build() };
  }
  pod(parent, x, z, a, open, strip) { // tək kapsul, qapağı ayrı qrupda
    const g = new THREE.Group(), l = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = a; for (const k of ['cer', 'met', 'soft']) this.mesh(this.G[k], k, g); this.mesh(podStrip(strip ? 0xffa850 : 0xdff0f4), strip ? 'warm' : 'cool', g);
    l.position.set(HX, HY, 0); l.rotation.z = open; for (const [k, m] of [['lcer', 'cer'], ['lmet', 'met'], ['lglass', 'glass']]) this.mesh(this.G[k], m, l); g.add(l); parent.add(g); g.lid = l; return g;
  }
  block(x0, z0, x1, z1) { this.walls.push([x0 + LAB, z0, x1 + LAB, z1]); }

  buildWard() {
    const K = kit(), W = this.ward, R = [[1.15, 1], [1.05, 0], [1, 2]], f = this.mesh(new THREE.PlaneGeometry(8.1, 7.3).rotateX(-PI / 2), 'floor', W); f.position.z = 0.1;
    wall(K, at(-4, 0, -3.5), 8, 3.2, 1, R); wall(K, at(4, 0, 3.5, PI), 8, 3.2, 1, R, [[3.1, 4.9, 2.4]]); wall(K, at(-4, 0, 3.5, PI / 2), 7, 3.2, 1, R); wall(K, at(4, 0, -3.5, -PI / 2), 7, 3.2, 1, R);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) K.cer.add(rb(1.586, 0.04, 1.736, 0.012, 2), CER2, at(-3.2 + i * 1.6, 3.22, -2.625 + j * 1.75)); K.met.add(rb(8.2, 0.02, 7.2, 0.002), 0x15191b, at(0, 3.27, 0));
    // oyunçunun günəş sandığı dairəvi lampa
    const lamp = new Bag().add(lathe([[0, -0.03], [0.2, -0.024], [0.36, -0.008], [0.43, 0.012], [0.45, 0.03]], 64), 0xffffff, at(-1.6, 3.1, -0.4)); this.mesh(lamp.build(), 'lamp', W);
    K.cer.add(lathe([[0.45, 0.03], [0.462, -0.03], [0.48, -0.045], [0.53, -0.045], [0.555, -0.025], [0.57, 0.03], [0.575, 0.1]], 64), CER, at(-1.6, 3.1, -0.4)); for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2; K.met.add(bolt(0.009), STEEL, at(-1.6 + Math.cos(a) * 0.506, 3.054, -0.4 + Math.sin(a) * 0.506, 0, PI / 2)); }
    lampBar(K, 1.7, 3.06, 1.6, 2.2); const fl = new Bag(); lampBar(K, 1.7, 3.06, -1.4, 2.2, WARM, fl); this.mesh(fl.build(), 'flick', W);
    tray(K, 2.95, 2.8, -3.45, 3.45, 0.36, 7); pipe(K, [3.6, 2.95, -3.5], [3.6, 2.95, 3.5], 0.07); pipe(K, [3.78, 2.8, -3.5], [3.78, 2.8, 3.5], 0.035, 0xb8742a); pipe(K, [-3.7, 3, -3.5], [-3.7, 3, 3.5], 0.06);
    drain(K, -0.35, -3.4, 3.4); for (const x of [-4, 4]) for (const z of [-3.5, 3.5]) K.cer.add(rb(0.14, 3.2, 0.14, 0.05, 3), CER2, at(x * 0.99, 1.6, z * 0.99)); // künclər
    // kapsul 417 və tavana qalxan kabellər
    this.p417 = this.pod(W, -1.6, 0, 0, 1.78, false); this.pods.push({ n: 417, x: -1.6, z: 0, y: 0.78, a: 0, tier: 0 }); this.block(-2.25, -1.25, -1, 1.25);
    for (let i = 0; i < 7; i++) { const s = (i - 3) * 0.06; K.soft.add(tube([[-2.12, 0.42, 0.75 + s], [-2.4, 0.4, 0.8 + s], [-2.85 - s * 0.5, 0.8, 1 + s], [-3 + s * 0.6, 1.8, 1.1 + s * 1.5], [-2.95 + s, 2.7, 1.15 + s], [-2.95 + s, 3.24, 1.15 + s]], 0.012 + (i % 3) * 0.006, 40, 8), [0x1c2124, 0xb8742a, 0x3a4348][i % 3]); }
    K.met.add(cyl(0.3, 0.05, 32), STEEL, at(-2.95, 3.16, 1.15)); K.soft.add(rb(0.09, 0.05, 0.42, 0.018, 2), DARK, at(-2.985, 1.85, 1.12));
    // monitor divarı
    const T = []; const mon = (x, y, w, h, ry = 0, z = -3.38) => { K.met.add(rb(w + 0.05, h + 0.05, 0.05, 0.016, 2), 0x3a4247, at(x, y, z, ry)); K.met.add(rb(w * 0.5, h * 0.5, 0.06, 0.01), DARK, at(x, y, z - 0.04, ry)); T.push([x, y, z + 0.0265, w, h, ry]); };
    K.met.add(rb(2.1, 0.05, 0.05, 0.012, 2), STEEL, at(-1.6, 1.98, -3.45)); for (const x of [-2.4, -0.8]) K.met.add(rb(0.05, 1.3, 0.05, 0.012, 2), STEEL, at(x, 1.98, -3.46));
    mon(-2.03, 2.26, 0.8, 0.5); mon(-1.17, 2.26, 0.8, 0.5); mon(-2.03, 1.7, 0.8, 0.5); mon(-1.17, 1.7, 0.8, 0.5); for (let i = 0; i < 4; i++) K.soft.add(tube([[-2 + i * 0.3, 1.45, -3.42], [-1.95 + i * 0.28, 1.1, -3.4], [-1.8 + i * 0.2, 0.7, -3.42], [-1.6 + i * 0.06, 0.12, -3.44]], 0.011, 20, 7), i === 2 ? 0xb8742a : 0x1c2124);
    // masa, terminal, klaviatura
    const dx = 2.6, dz = -2.95; K.cer.add(rb(1.7, 0.045, 0.8, 0.018, 3), 0xc9cecf, at(dx, 0.75, dz)); K.met.add(rb(1.6, 0.05, 0.05, 0.01), STEEL, at(dx, 0.7, dz + 0.3)); for (const s of [-1, 1]) for (const e of [-1, 1]) K.met.add(rb(0.05, 0.73, 0.05, 0.014, 2), STEEL, at(dx + s * 0.78, 0.365, dz + e * 0.33));
    K.cer.add(rb(0.44, 0.58, 0.62, 0.014, 2), CER2, at(dx + 0.5, 0.42, dz)); for (let i = 0; i < 3; i++) { K.cer.add(rb(0.4, 0.17, 0.02, 0.008, 2), CER, at(dx + 0.5, 0.23 + i * 0.185, dz + 0.315)); K.met.add(rb(0.14, 0.014, 0.024, 0.006, 2), STEEL, at(dx + 0.5, 0.26 + i * 0.185, dz + 0.34)); }
    mon(dx - 0.15, 1.18, 0.72, 0.45, 0, dz - 0.12); K.met.add(cyl(0.028, 0.2, 18), STEEL, at(dx - 0.15, 0.78, dz - 0.17)); K.met.add(lathe([[0.16, 0], [0.16, 0.008], [0.14, 0.016], [0.03, 0.03]], 28), STEEL, at(dx - 0.15, 0.772, dz - 0.15));
    K.met.add(rb(0.48, 0.022, 0.17, 0.008, 2), DARK, at(dx - 0.15, 0.786, dz + 0.2, 0, 0.05)); for (let r = 0; r < 5; r++) for (let c = 0; c < 15; c++) K.cer.add(rb(0.024, 0.012, 0.024, 0.004), r === 1 && c === 14 ? AMB : 0x7f898d, at(dx - 0.15 + (c - 7) * 0.03, 0.801 - (r - 2) * 0.0015, dz + 0.2 + (r - 2) * 0.03));
    const cup = lathe([[0, 0.004], [0.034, 0], [0.038, 0.006], [0.041, 0.09], [0.039, 0.094], [0.036, 0.09], [0.033, 0.02], [0, 0.018]], 28); K.cer.add(cup, 0xa89a80, at(dx + 0.38, 0.772, dz + 0.12)); K.cer.add(new THREE.TorusGeometry(0.026, 0.006, 8, 18), 0xa89a80, at(dx + 0.432, 0.82, dz + 0.12)); for (let i = 0; i < 6; i++) K.soft.add(rb(0.21, 0.0016, 0.297, 0.0006), 0xd6d8d2, at(dx + 0.62 + i * 0.004, 0.774 + i * 0.002, dz + 0.02, (rnd() - 0.5) * 0.25));
    K.met.add(cyl(0.06, 0.02, 22), DARK, at(dx - 0.72, 0.772, dz - 0.15)); K.soft.add(tube([[dx - 0.72, 0.78, dz - 0.15], [dx - 0.74, 1.05, dz - 0.18], [dx - 0.68, 1.22, dz - 0.1], [dx - 0.58, 1.24, dz + 0.02]], 0.009, 24, 8), DARK); K.met.add(lathe([[0.02, 0.05], [0.03, 0.045], [0.06, 0], [0.056, 0], [0.026, 0.04]], 24), AMB, at(dx - 0.57, 1.2, dz + 0.04, 0, -0.3));
    this.block(dx - 0.87, -3.5, dx + 0.87, -2.53);
    // kətil
    const st = [2.3, -1.95]; K.soft.add(lathe([[0, 0.55], [0.16, 0.55], [0.185, 0.535], [0.19, 0.51], [0.18, 0.48], [0.15, 0.47], [0, 0.47]], 36), 0x59493a, at(st[0], 0, st[1])); K.met.add(cyl(0.028, 0.38, 18), STEEL, at(st[0], 0.1, st[1])); for (let i = 0; i < 5; i++) { const a = (i / 5) * PI * 2 + 0.3, c = Math.cos(a), s = Math.sin(a); K.met.add(rb(0.24, 0.028, 0.036, 0.01, 2), STEEL, at(st[0] + c * 0.13, 0.095, st[1] + s * 0.13, -a)); K.met.add(cyl(0.028, 0.024, 14), DARK, at(st[0] + c * 0.24 - 0.012, 0.03, st[1] + s * 0.24, 0, 0, -PI / 2)); } K.met.add(new THREE.TorusGeometry(0.15, 0.009, 8, 30), STEEL, at(st[0], 0.24, st[1], 0, PI / 2)); this.block(2.1, -2.15, 2.5, -1.75);
    // araba, şkaf, damcı dayağı
    const cart = [0.45, -3.02]; for (const y of [0.22, 0.56, 0.88]) { K.met.add(rb(0.72, 0.022, 0.46, 0.01, 2), STEEL, at(cart[0], y, cart[1])); for (const e of [-1, 1]) K.met.add(rb(0.72, 0.04, 0.012, 0.005, 2), STEEL, at(cart[0], y + 0.025, cart[1] + e * 0.225)); } for (const s of [-1, 1]) for (const e of [-1, 1]) { K.met.add(cyl(0.013, 0.94, 12), STEEL, at(cart[0] + s * 0.35, 0.09, cart[1] + e * 0.21)); K.met.add(cyl(0.045, 0.03, 18), DARK, at(cart[0] + s * 0.35 - 0.015, 0.046, cart[1] + e * 0.21, 0, 0, -PI / 2)); }
    for (let i = 0; i < 5; i++) { K.cer.add(lathe([[0, 0], [0.026, 0], [0.028, 0.01], [0.028, 0.09], [0.014, 0.105], [0.014, 0.12], [0.017, 0.121], [0.017, 0.14], [0, 0.14]], 18), i % 2 ? 0xe2e4e0 : 0xb77a33, at(cart[0] - 0.26 + i * 0.075, 0.892, cart[1] - 0.1 + (i % 2) * 0.05)); } K.met.add(rb(0.26, 0.012, 0.18, 0.006, 2), 0xb8c0c4, at(cart[0] + 0.18, 0.9, cart[1] + 0.02, 0.2)); K.cer.add(rb(0.42, 0.16, 0.3, 0.02, 2), 0xaab2b4, at(cart[0], 0.66, cart[1])); K.soft.add(rb(0.5, 0.12, 0.34, 0.04, 3), 0x9da7aa, at(cart[0], 0.3, cart[1])); this.block(0.05, -3.5, 0.85, -2.75);
    const lk = [3.72, 1.3]; for (let i = 0; i < 2; i++) { const z = lk[1] + (i - 0.5) * 0.72; K.cer.add(rb(0.52, 2.05, 0.7, 0.016, 2), CER2, at(lk[0], 1.06, z)); K.cer.add(rb(0.02, 1.9, 0.62, 0.008, 2), CER, at(lk[0] - 0.265, 1.08, z)); K.met.add(rb(0.03, 0.22, 0.03, 0.01, 2), STEEL, at(lk[0] - 0.29, 1.05, z + (i ? -0.24 : 0.24))); for (let v = 0; v < 6; v++) K.met.add(rb(0.014, 0.008, 0.34, 0.003), DARK, at(lk[0] - 0.274, 1.76 + v * 0.03, z)); } this.block(3.44, 0.56, 4, 2.04);
    const iv = [-0.82, -1.75]; for (let i = 0; i < 5; i++) { const a = (i / 5) * PI * 2; K.met.add(tube([[iv[0], 0.12, iv[1]], [iv[0] + Math.cos(a) * 0.12, 0.09, iv[1] + Math.sin(a) * 0.12], [iv[0] + Math.cos(a) * 0.24, 0.045, iv[1] + Math.sin(a) * 0.24]], 0.012, 10, 8), STEEL); K.met.add(cyl(0.024, 0.02, 12), DARK, at(iv[0] + Math.cos(a) * 0.25 - 0.01, 0.024, iv[1] + Math.sin(a) * 0.25, 0, 0, -PI / 2)); }
    K.met.add(cyl(0.014, 1.95, 14), STEEL, at(iv[0], 0.1, iv[1])); for (const s of [-1, 1]) { K.met.add(tube([[iv[0], 2, iv[1]], [iv[0] + s * 0.1, 2.05, iv[1]], [iv[0] + s * 0.15, 1.98, iv[1]], [iv[0] + s * 0.13, 1.95, iv[1]]], 0.006, 16, 7), STEEL); K.glass.add(rb(0.11, 0.2, 0.04, 0.018, 3), 0xffffff, at(iv[0] + s * 0.13, 1.83, iv[1])); K.cer.add(rb(0.085, 0.07, 0.03, 0.012, 2), 0xc98a3c, at(iv[0] + s * 0.13, 1.78, iv[1])); K.soft.add(tube([[iv[0] + s * 0.13, 1.73, iv[1]], [iv[0] + s * 0.1, 1.4, iv[1] + 0.03], [iv[0] - 0.05, 1.15, iv[1] + 0.1], [-1.05, 1.05, -1.1], [-1.2, 0.93, -0.9]], 0.005, 30, 6), 0xaab6ba); } K.met.add(rb(0.15, 0.24, 0.12, 0.02, 3), 0x59636a, at(iv[0], 1.25, iv[1])); T.push([iv[0], 1.29, iv[1] + 0.0615, 0.11, 0.075, 0]); this.block(iv[0] - 0.2, iv[1] - 0.2, iv[0] + 0.2, iv[1] + 0.2);
    // ekranlar: 0 və 3 əyri, 1, 2 və masa mətn
    [this.cv, this.cx, this.ctex] = canvas(768, 480); const sm = this.mat.text = plain(0x05070a, { roughness: 0.25 }); sm.emissiveNode = texture(this.ctex).rgb.mul(1.15);
    const tx = new Bag(), tc = new Bag(); T.forEach(([x, y, z, w, h], i) => (i === 1 || i === 2 || i === 4 ? tx.add(quad(w, h), undefined, at(x, y, z)) : tc.add(quad(w, h, 0, i, 1, i + 0.999), undefined, at(x, y, z)))); this.mesh(tx.build(), 'text', W); this.mesh(tc.build(), 'trace', W);
    const sg = new Bag().add(this.sign('417', 0.32, 0.15), undefined, at(-1.6, 0.57, 1.2185)).add(this.sign('ZAL C', 0.6, 0.15), undefined, at(0, 2.62, 3.46, PI)).add(this.sign('OYANIŞ OTAĞI', 0.96, 0.12), undefined, at(0.9, 2.4, -3.485)); K.met.add(rb(0.68, 0.2, 0.03, 0.01, 2), DARK, at(0, 2.62, 3.476)); this.mesh(sg.build(), 'sign', W);
    // qapı çərçivəsi və laylar
    const frame = (z, s) => { for (const e of [-1, 1]) K.met.add(rb(0.1, 2.46, 0.06, 0.02, 2), 0x7b858a, at(e * 0.95, 1.23, z)); K.met.add(rb(2, 0.12, 0.06, 0.02, 2), 0x7b858a, at(0, 2.46, z)); K.lite.add(rb(1.5, 0.014, 0.012, 0.005), AMB, at(0, 2.45, z - s * 0.031)); }; frame(3.5, 1); frame(3.7, -1); K.met.add(rb(3.8, 0.02, 0.2, 0.004), 0x59636a, at(0, 0.001, 3.6)); K.met.add(rb(1.9, 0.02, 0.2, 0.002), DARK, at(0, 2.41, 3.6)); for (const e of [-1, 1]) for (const z of [3.53, 3.67]) K.met.add(rb(0.02, 2.4, 0.05, 0.004), DARK, at(e * 0.91, 1.2, z));
    K.met.add(rb(0.12, 0.18, 0.03, 0.012, 2), DARK, at(1.2, 1.2, 3.485)); K.lite.add(rb(0.06, 0.012, 0.006, 0.002), AMB, at(1.2, 1.25, 3.468));
    this.flush(K, W);
    this.leaf = [-1, 1].map((s) => { const D = kit(), g = new THREE.Group(); D.cer.add(rb(0.9, 2.4, 0.07, 0.012, 2), CER2, at(0, 1.21, 0)); for (const f of [-1, 1]) { for (const [y, h] of [[0.42, 0.68], [1.98, 0.7]]) D.cer.add(rb(0.74, h, 0.012, 0.006, 2), CER, at(0, y, f * 0.036)); for (let i = 0; i < 8; i++) D.cer.add(rb(0.03, 0.56, 0.014, 0.006, 2), CER, at(-0.28 + i * 0.08, 0.42, f * 0.042)); D.met.add(rb(0.74, 0.62, 0.016, 0.008, 2), 0x7b858a, at(0, 1.2, f * 0.036)); D.met.add(rb(0.6, 0.48, 0.02, 0.012, 2), 0x161b1f, at(0, 1.2, f * 0.037)); D.met.add(rb(0.026, 0.5, 0.02, 0.008, 2), AMB, at(-s * 0.415, 1.2, f * 0.036)); for (const x of [-0.41, 0.41]) for (const y of [0.1, 2.3]) D.met.add(bolt(0.011), STEEL, at(x, y, f * 0.035, f > 0 ? 0 : PI)); } this.flush(D, g); g.position.z = 3.6; g.userData.s = s; this.root.add(g); return g; });
    this.doorWall = [LAB - 0.9, 3.5, LAB + 0.9, 3.7]; this.block(-4.3, -3.8, 4.3, -3.5); this.block(-4.3, -3.8, -4, 3.7); this.block(4, -3.8, 4.3, 3.7); this.block(-7.3, 3.5, -0.9, 3.7); this.block(0.9, 3.5, 7.3, 3.7);
  }

  buildHall() {
    const K = kit(), H = this.hall, R = [[1.2, 1], [1.2, 0], [1.14, 2], [1.2, 1], [1.2, 0], [1.06, 2]], f = this.mesh(new THREE.PlaneGeometry(14.1, 36.5).rotateX(-PI / 2), 'floor', H); f.position.z = 21.95; const L = 36.3;
    wall(K, at(-7, 0, 3.7), 14, 7, 1.3, R, [[6.1, 7.9, 2.4]]); wall(K, at(7, 0, 40, PI), 14, 7, 1.3, R, [[5, 9, 4.2]]); wall(K, at(-7, 0, 40, PI / 2), L, 7, 1.3, R); wall(K, at(7, 0, 3.7, -PI / 2), L, 7, 1.3, R);
    const cp = rb(2.78, 0.05, 2.57, 0.02, 1); for (let i = 0; i < 5; i++) for (let j = 0; j < 14; j++) K.cer.add(cp, 0x8b9396, at(-5.6 + i * 2.8, 7.03, 5 + j * 2.593)); K.met.add(rb(14.2, 0.02, L, 0.002), 0x101416, at(0, 7.08, 21.85));
    for (const x of [-2.55, 2.55]) drain(K, x, 3.9, 36.2);
    for (let j = 0; j < 7; j++) { const z = 6.4 + j * 5.2, bm = rb(14, 0.34, 0.16, 0.02, 2); K.met.add(bm, 0x59636a, at(0, 6.83, z - 1.3)); if (z > 37) continue; for (const x of [-1.5, 1.5]) { lampBar(K, x, 6.1, z, 2.6); for (const e of [-1, 1]) K.met.add(cyl(0.007, 0.9, 6), STEEL, at(x, 6.15, z + e)); } }
    for (const x of [-2.6, 0, 2.6]) tray(K, x, 6.42, 3.8, 39.9, 0.5, 6); for (const [x, y, r, c] of [[-6.5, 6.6, 0.11, CER2], [-6.15, 6.65, 0.06, 0xb8742a], [6.5, 6.6, 0.11, CER2], [6.2, 6.65, 0.05, STEEL], [-6.75, 3.2, 0.06, CER2], [6.75, 3.2, 0.06, CER2]]) pipe(K, [x, y, 3.7], [x, y, 40], r, c);
    // qalereya: döşəmə, tir, dirək, məhəccər
    for (const s of [-1, 1]) {
      for (let j = 0; j < 13; j++) K.cer.add(rb(3.9, 0.1, 2.5, 0.014, 2), 0x9aa2a4, at(s * 5.05, 3.55, 5 + j * 2.52)); K.met.add(rb(0.1, 0.26, 33, 0.02, 2), 0x59636a, at(s * 3.1, 3.5, 20.25)); K.lite.add(rb(0.03, 0.016, 32, 0.006), WARM, at(s * 3.22, 3.462, 20.25)); K.met.add(rb(0.02, 0.05, 33, 0.008), AMB, at(s * 3.045, 3.52, 20.25));
      for (let j = 0; j <= 6; j++) { const z = 4.7 + j * 5.2; K.met.add(rb(0.14, 3.4, 0.14, 0.022, 3), 0x7b858a, at(s * 3.12, 1.7, z)); K.met.add(rb(0.26, 0.03, 0.26, 0.01, 2), STEEL, at(s * 3.12, 0.015, z)); for (const a of [-1, 1]) for (const b of [-1, 1]) K.met.add(bolt(0.014), STEEL, at(s * 3.12 + a * 0.1, 0.03, z + b * 0.1, 0, -PI / 2)); this.block(Math.min(s * 3, s * 3.24), z - 0.12, Math.max(s * 3, s * 3.24), z + 0.12); K.met.add(rb(3.9, 0.18, 0.1, 0.014, 2), 0x59636a, at(s * 5.05, 3.42, z)); }
      for (const [y, r] of [[4.62, 0.026], [4.3, 0.012], [4.05, 0.012], [3.82, 0.012]]) K.met.add(cyl(r, 33, 12, 0.002), r > 0.02 ? CER2 : STEEL, at(s * 3.12, y, 3.75, 0, PI / 2)); for (let z = 4; z < 36.8; z += 1.3) { K.met.add(rb(0.035, 1.02, 0.05, 0.01, 2), 0x7b858a, at(s * 3.12, 4.11, z)); K.met.add(rb(0.08, 0.012, 0.12, 0.004), STEEL, at(s * 3.12, 3.612, z)); }
      for (const e of [-0.24, 0.24]) K.met.add(cyl(0.02, 4.6, 12), STEEL, at(s * 3.6 + e, 0, 37)); for (let y = 0.3; y < 4.5; y += 0.3) K.met.add(cyl(0.014, 0.48, 10), STEEL, at(s * 3.6 - 0.24, y, 37, 0, 0, -PI / 2)); // nərdivan
    }
    // kapsullar
    const hi = [], lo = [], sg = new Bag(), tr = [];
    for (const s of [-1, 1]) for (let i = 0; i < 12; i++) { const z = 6 + i * 2.6, a = -s * PI / 2, n = (s > 0 ? 301 : 331) + i; hi.push(at(s * 4.6, 0, z, a)); lo.push(at(s * 5, 3.6, z, a)); this.pods.push({ n, x: s * 4.6, z, y: 0.78, a, tier: 0 }); this.block(s * 4.6 - 1.25, z - 0.62, s * 4.6 + 1.25, z + 0.62);
      sg.add(this.sign(String(n), 0.32, 0.15), undefined, at(s * 4.6, 0, z, a).multiply(at(0, 0.57, 1.2185))).add(this.sign(String(n + 60), 0.32, 0.15), undefined, at(s * 5, 3.6, z, a).multiply(at(0, 0.57, 1.2185)));
      const px = s * 2.95, pz = z + 1.3, py = at(px, 0, pz, a); K.met.add(rb(0.24, 0.03, 0.24, 0.01, 2), STEEL, at(px, 0.015, pz)); K.cer.add(rb(0.16, 0.98, 0.13, 0.03, 3), CER, at(px, 0.5, pz, a)); K.met.add(rb(0.1, 0.5, 0.02, 0.008, 2), 0x59636a, py.clone().multiply(at(0, 0.42, 0.063))); K.met.add(rb(0.32, 0.23, 0.05, 0.018, 3), 0x3a4247, py.clone().multiply(at(0, 1.08, 0.04, 0, -0.5))); tr.push(py.clone().multiply(at(0, 1.08, 0.04, 0, -0.5)).multiply(at(0, 0.015, 0.026))); for (let b = 0; b < 4; b++) K.met.add(cyl(0.009, 0.008, 10), b ? STEEL : AMB, py.clone().multiply(at(0, 1.08, 0.04, 0, -0.5)).multiply(at(-0.09 + b * 0.06, -0.095, 0.024, 0, PI / 2)));
      K.soft.add(tube([[px, 0.12, pz], [px + s * 0.3, 0.02, pz - 0.05], [px + s * 1.2, 0.02, pz - 0.3], [px + s * 1.5, 0.02, pz - 0.55]], 0.014, 18, 7), 0x1c2124); this.block(px - 0.14, pz - 0.14, px + 0.14, pz + 0.14); }
    for (const s of [-1, 1]) for (let i = 0; i < 12; i++) this.pods.push({ n: (s > 0 ? 361 : 391) + i, x: s * 5, z: 6 + i * 2.6, y: 4.38, a: -s * PI / 2, tier: 1 });
    const inst = (g, m, l) => { const o = many(g, this.mat[m], l.length); l.forEach((x, i) => o.setMatrixAt(i, x)); o.computeBoundingSphere(); H.add(o); return o; }, lids = hi.map((m) => m.clone().multiply(at(HX, HY, 0)));
    for (const k of ['cer', 'met', 'soft']) inst(this.G[k], k, hi); inst(podStrip(0xcfe6ec), 'cool', hi); inst(this.G.lcer, 'cer', lids); inst(this.G.lmet, 'met', lids); inst(this.G.lglass, 'glass', lids); for (const k of ['cer', 'met', 'soft', 'glass']) inst(this.S[k], k, lo); inst(quad(0.26, 0.15), 'trace', tr);
    // çıxış darvazası
    for (const s of [-1, 1]) { K.met.add(rb(1.98, 4.14, 0.12, 0.02, 2), 0x6b757a, at(s, 2.08, 40.02)); for (let i = 0; i < 5; i++) { K.met.add(rb(1.7, 0.62, 0.05, 0.03, 3), 0x89939a, at(s, 0.5 + i * 0.79, 39.95)); K.met.add(rb(1.5, 0.03, 0.03, 0.01, 2), DARK, at(s, 0.5 + i * 0.79, 39.92)); for (const x of [-0.78, 0.78]) for (const y of [-0.24, 0.24]) K.met.add(bolt(0.02), STEEL, at(s + x, 0.5 + i * 0.79 + y, 39.925, PI)); } K.met.add(rb(0.05, 3.9, 0.04, 0.014, 2), AMB, at(s * 0.07, 2.08, 39.945)); K.met.add(rb(0.26, 4.4, 0.3, 0.04, 3), 0x59636a, at(s * 2.12, 2.2, 39.94)); for (let i = 0; i < 9; i++) K.met.add(bolt(0.02), STEEL, at(s * 2.12, 0.3 + i * 0.48, 39.79, PI)); K.lite.add(rb(0.02, 3.4, 0.014, 0.006), AMB, at(s * 1.97, 2.1, 39.8)); }
    K.met.add(rb(4.5, 0.3, 0.3, 0.04, 3), 0x59636a, at(0, 4.34, 39.94)); for (const s of [-1, 1]) K.met.add(new THREE.TorusGeometry(0.2, 0.022, 10, 32), STEEL, at(s * 0.5, 1.29, 39.84)); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) K.met.add(rb(0.38, 0.024, 0.02, 0.008), STEEL, at(s * 0.5, 1.29, 39.85, 0, 0, (i * PI) / 3)); K.met.add(rb(1.5, 0.42, 0.06, 0.02, 2), DARK, at(0, 4.85, 39.94));
    sg.add(this.sign('ÇIXIŞ', 1.36, 0.34), undefined, at(0, 4.85, 39.905, PI)).add(this.sign('418', 0.32, 0.15), undefined, at(0, 0, 38, PI / 2).multiply(at(0, 0.57, 1.2185))).add(this.sign('418', 0.64, 0.3), undefined, at(0, 3.62, 37.29, PI)).add(this.sign('301–342', 1.2, 0.3), undefined, at(0, 3.1, 3.72)); this.mesh(sg.build(), 'sign', H);
    // 418 üçün asma lampa və kürsü
    K.met.add(rb(0.72, 0.36, 0.05, 0.014, 2), DARK, at(0, 3.62, 37.32)); K.met.add(cyl(0.02, 3.4, 12), STEEL, at(0, 3.55, 37.6)); K.met.add(lathe([[0.03, 0.3], [0.12, 0.27], [0.2, 0.2], [0.62, 0.05], [0.66, 0.02], [0.66, 0], [0.63, 0], [0.6, 0.04], [0.2, 0.16]], 56), CER2, at(0, 3.32, 37.7)); K.lite.add(lathe([[0, 0.03], [0.3, 0.032], [0.56, 0.05]], 40), 0xffd9a8, at(0, 3.32, 37.7));
    for (let i = 0; i < 40; i++) { const a = (i / 40) * PI * 2; K.met.add(rb(0.16, 0.008, 0.05, 0.003), i % 2 ? AMB : DARK, at(Math.cos(a) * 1.75, 0.003, 38 + Math.sin(a) * 1.18, -Math.atan2(Math.cos(a) * 1.18, -Math.sin(a) * 1.75))); }
    this.flush(K, H); this.block(-1.25, 37.38, 1.25, 38.62); this.block(-7.3, 40, 7.3, 40.3); this.block(-7.3, 3.7, -7, 40); this.block(7, 3.7, 7.3, 40);
  }

  build418() { // başı -x, menteşə +z tərəfdə: açıq qapağın içi gələnə baxır
    const p = this.p418 = this.pod(this.hall, 0, 38, PI / 2, 0, true); this.pods.push({ n: 418, x: 0, z: 38, y: 0.78, a: PI / 2, tier: 0 });
    // kənara atılmış ədyal: yığılıb ayaq tərəfdən aşağı sallanır
    const nx = 56, nz = 44, g = new THREE.PlaneGeometry(1, 1, nx, nz), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const u = q.getX(i) + 0.5, v = q.getY(i) + 0.5, x = -0.3 + u * 1.1, z = 0.32 + v * 0.62 + Math.sin(u * 5) * 0.05, over = Math.max(0, x - 0.4), top = 0.8 + 0.055 * Math.abs(Math.sin(v * 13 + Math.sin(u * 7) * 1.4)) + 0.04 * Math.abs(Math.sin(u * 9 + v * 6)), rim = x > 0.36 ? Math.min(1, (x - 0.36) / 0.09) * (0.965 - top) : 0, dn = Math.max(0, x - 0.6); q.setXYZ(i, dn > 0 ? 0.615 + 0.05 * Math.sin(v * 21 + 1) * Math.min(1, dn * 6) + 0.03 : x, top + rim - dn * 2.1 - over * 0.02, z); } g.computeVertexNormals();
    const b = new Bag().add(g, 0x8a7a66); this.mesh(b.build(), 'soft', p);
    const W = 1.7, V = 0.62, m = new THREE.PlaneGeometry(W, V, 40, 16), a = m.attributes.position; for (let i = 0; i < a.count; i++) { const z = -a.getX(i), x = a.getY(i); a.setXYZ(i, x - HX, lidY(x, z) + 0.004, z); } m.computeVertexNormals();
    const [cv, cx, t] = canvas(1024, 374); this.mk = [cv, cx, t]; const mt = plain(0xffffff, { transparent: true, depthWrite: false, roughness: 0.7 }); const s = texture(t); mt.colorNode = vec3(0.85, 0.9, 0.92); mt.opacityNode = s.a; mt.emissiveNode = vec3(1, 0.8, 0.56).mul(s.a).mul(0.55); this.mat.mark = mt; this.mesh(m, 'mark', p.lid).renderOrder = 2;
  }
  leds() { // hər kapsulun yanında yanıb-sönən işıqlar, bir çağırışla
    const g = rb(0.05, 0.012, 0.01, 0.005, 1), l = []; for (const p of this.pods) { const m = at(p.x, p.y - 0.78, p.z, p.a); l.push(m.clone().multiply(at(-0.09, 0.7, 1.207)), m.clone().multiply(at(0, 0.7, 1.207)), m.clone().multiply(at(0.09, 0.7, 1.207))); if (!p.tier) l.push(m.clone().multiply(at(0.586, 0.64, -0.8, PI / 2)), m.clone().multiply(at(0.586, 0.64, -0.72, PI / 2))); }
    const o = many(g, this.mat.led, l.length); l.forEach((m, i) => o.setMatrixAt(i, m)); o.computeBoundingSphere(); this.root.add(o);
  }

  door(k) { this.dk = k = Math.min(1, Math.max(0, k)); const e = k * k * (3 - 2 * k); for (const g of this.leaf) g.position.x = g.userData.s * (0.45 + 0.9 * e); }
  lid(k) { this.lk = k = Math.min(1, Math.max(0, k)); this.p418.lid.rotation.z = 1.72 * (1 - k * k * (3 - 2 * k)); }
  see(z) { const shut = this.dk < 0.01; this.hall.visible = !(shut && z < 3.5); this.ward.visible = !(shut && z > 3.7); } // qapı bağlı olanda görünməyən tərəf çəkilmir
  show(lines) {
    const { cx: g, cv } = this, W = cv.width, H = cv.height; g.fillStyle = '#0b0704'; g.fillRect(0, 0, W, H); g.fillStyle = '#ffa23a'; g.fillRect(28, 66, W - 56, 2); g.font = `600 26px ${FONT}`; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText('ZAL C', 28, 40); g.textAlign = 'right'; g.fillText('417', W - 28, 40); g.textAlign = 'left';
    const n = lines.length, step = Math.min(66, (H - 100) / Math.max(1, n)); lines.forEach((s, i) => { let f = Math.min(40, step * 0.7); g.font = `${f}px ${MONO}`; const w = g.measureText(s).width; if (w > W - 56) { f *= (W - 56) / w; g.font = `${f}px ${MONO}`; } g.fillStyle = i ? '#ffa23a' : '#ffd08a'; g.fillText(s, 28, 96 + step * (i + 0.4)); });
    g.fillStyle = 'rgba(0,0,0,.2)'; for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1); this.ctex.needsUpdate = true;
  }
  mark(text) { // barmaqla yazılmış kimi: əyri sətir, qalınlığı dəyişən hərflər
    const [cv, g, t] = this.mk, W = cv.width, H = cv.height; g.clearRect(0, 0, W, H); const L = String(text ?? '').split('\n'); let f = Math.min(150, (H - 30) / L.length / 1.15); const font = () => (g.font = `italic 500 ${f}px "Segoe Print", "Bradley Hand", "Comic Sans MS", cursive, ${FONT}`); font(); const w = Math.max(1, ...L.map((s) => g.measureText(s).width * 1.05)); if (w > W - 60) { f *= (W - 60) / w; font(); }
    sd = 418; g.textBaseline = 'middle'; g.textAlign = 'left'; g.lineJoin = 'round'; g.fillStyle = g.strokeStyle = '#fff'; L.forEach((s, i) => { let x = (W - g.measureText(s).width * 1.05) / 2; const y = H / 2 + (i - (L.length - 1) / 2) * f * 1.15; for (const c of s) { const cw = g.measureText(c).width; g.save(); g.translate(x + cw / 2, y + (rnd() - 0.5) * f * 0.09); g.rotate((rnd() - 0.5) * 0.1); g.globalAlpha = 0.8 + rnd() * 0.2; g.lineWidth = f * (0.02 + rnd() * 0.03); g.fillText(c, -cw / 2, 0); g.strokeText(c, -cw / 2, 0); if (c !== ' ' && rnd() < 0.22) { g.globalAlpha = 0.35; g.lineWidth = f * 0.025; g.beginPath(); g.moveTo(0, f * 0.3); g.lineTo((rnd() - 0.5) * 6, f * (0.45 + rnd() * 0.3)); g.stroke(); } g.restore(); x += cw * 1.05; } }); t.needsUpdate = true;
  }
  update(t) { this.U.t.value = t; const n = Math.sin(t * 1.7) + Math.sin(t * 4.3 + 1) * 0.7, on = n > 1.25 ? (Math.sin(t * 61) > 0 ? 1 : 0.25) : 1; this.U.flick.value = on * (0.95 + 0.05 * Math.sin(t * 37)); }
}
