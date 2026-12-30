// KÖZ əşyaları: küçə qırıntıları və Arasın evinin mebeli. Hamısı kodla, hər detal həndəsədir.
// Hər funksiya { hissəAdı: BufferGeometry } qaytarır (position, normal, uv, color). Başlanğıc yerdə, mərkəzdə, y yuxarı.
import * as THREE from 'three';
import { norm } from '../src/lib/build.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
const TAU = Math.PI * 2, PI = Math.PI, C = new THREE.Color(), V = (x, y, z) => new THREE.Vector3(x, y, z);
const { sin, cos, abs, max, min, exp, hypot, sqrt, floor, round, pow, sign, atan2 } = Math;
const clamp = (x, a = 0, b = 1) => max(a, min(b, x)), sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const rng = (s) => { let a = (s * 2654435761 + 12345) >>> 0; const f = () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; f.r = (lo, hi) => lo + f() * (hi - lo); return f; };
// dəyər küyü (deterministik)
const hsh = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const noise = (x, y, z) => { const i = floor(x), j = floor(y), k = floor(z), u = x - i, v = y - j, w = z - k, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), c = w * w * (3 - 2 * w), L = (p, q, t) => p + (q - p) * t, H = (dx, dy, dz) => hsh(i + dx, j + dy, k + dz);
  return L(L(L(H(0, 0, 0), H(1, 0, 0), a), L(H(0, 1, 0), H(1, 1, 0), a), b), L(L(H(0, 0, 1), H(1, 0, 1), a), L(H(0, 1, 1), H(1, 1, 1), a), b), c) * 2 - 1; };
const fbm = (x, y, z) => noise(x, y, z) * 0.6 + noise(x * 2.3, y * 2.3, z * 2.3) * 0.28 + noise(x * 5.1, y * 5.1, z * 5.1) * 0.14;

// ---------- alətlər ----------
const LIN = new Map(), lin = (h) => { let c = LIN.get(h); if (!c) { if (LIN.size > 60000) LIN.clear(); LIN.set(h, (c = new THREE.Color(h))); } return c; };
// rəng: hex və ya (x,y,z) => hex/[hex,hex,qatışıq]
function paint(g, c) { // indeksli ikən boyayırıq (təpələr 6 dəfə azdır), sonra norm
  if (c === undefined) return norm(g);
  const P = g.attributes.position.array, n = P.length, a = new Float32Array(n);
  if (typeof c !== 'function') { const k = lin(c); for (let i = 0; i < n; i += 3) { a[i] = k.r; a[i + 1] = k.g; a[i + 2] = k.b; } }
  else for (let i = 0; i < n; i += 3) { const q = c(P[i], P[i + 1], P[i + 2]); if (Array.isArray(q)) { const u = lin(q[0]), v = lin(q[1]), t = clamp(q[2]); a[i] = u.r + (v.r - u.r) * t; a[i + 1] = u.g + (v.g - u.g) * t; a[i + 2] = u.b + (v.b - u.b) * t; } else { const u = lin(q); a[i] = u.r; a[i + 1] = u.g; a[i + 2] = u.b; } }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return norm(g);
}
class Bag {
  constructor() { this.p = {}; }
  add(part, g, c) { (this.p[part] ??= []).push(paint(g, c)); return this; }
  done() { const o = {}; for (const k in this.p) { o[k] = mergeGeometries(this.p[k]); o[k].computeBoundingSphere(); } return o; }
}
// tor səth: f(u,v) -> [x,y,z]; wrapU/wrapV tikişsiz bağlanır. Normal = du × dv
function grid(nu, nv, f, wrapU = false, wrapV = false) {
  const cu = wrapU ? nu : nu + 1, cv = wrapV ? nv : nv + 1, pos = new Float32Array(cu * cv * 3), uv = new Float32Array(cu * cv * 2), idx = [];
  for (let j = 0; j < cv; j++) for (let i = 0; i < cu; i++) { const k = j * cu + i; pos.set(f(i / nu, j / nv, i, j), k * 3); uv[k * 2] = i / nu; uv[k * 2 + 1] = j / nv; }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * cu + i, b = j * cu + ((i + 1) % cu), c = ((j + 1) % cv) * cu + ((i + 1) % cu), d = ((j + 1) % cv) * cu + i; idx.push(a, b, c, a, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// fırlanma cismi: prof = [[r,y]...] aşağıdan yuxarı (çöl üz). d(a,y,r) -> [r,y] dəyişir
function turn(prof, nu, d, sub = 1) {
  const P = []; for (let j = 0; j < prof.length - 1; j++) for (let s = 0; s < sub; s++) { const t = s / sub; P.push([prof[j][0] + (prof[j + 1][0] - prof[j][0]) * t, prof[j][1] + (prof[j + 1][1] - prof[j][1]) * t]); } P.push(prof[prof.length - 1]);
  return grid(nu, P.length - 1, (u, v, i, j) => { const a = u * TAU; let [r, y] = P[j]; if (d) [r, y] = d(a, y, r, j); return [cos(a) * r, y, -sin(a) * r]; }, true);
}
// əyri boyunca boru. rad: ədəd və ya (t, a) => radius
function sweep(pts, rad, nv = 24, nu = 8, closed = false) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => (p.isVector3 ? p : V(...p))), closed, 'centripetal'), F = c.computeFrenetFrames(nv, closed), P = c.getSpacedPoints(nv), r = typeof rad === 'function' ? rad : () => rad;
  return grid(nu, nv, (u, v, i, j) => { const k = closed ? j % nv : j, a = u * TAU, q = r(v, a), p = P[j], n = F.normals[k], b = F.binormals[k], x = cos(a) * q, y = sin(a) * q; return [p.x + n.x * x + b.x * y, p.y + n.y * x + b.y * y, p.z + n.z * x + b.z * y]; }, true, closed);
}
// ucları qapalı çubuq (yonulmuş görünür)
const rod = (pts, r, nv = 12, nu = 8, e = 0.04) => sweep(pts, (t) => r * clamp(min(t, 1 - t) / e, 0.05, 1), nv, nu);
// pahlı, əzik qutu (mərkəzdə)
function rbox(w, h, d, r = 0.01, n = [6, 3, 3], bump = 0, seed = 0, f = 14) {
  let g = new THREE.BoxGeometry(w, h, d, ...n); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g, 1e-5);
  const p = g.attributes.position, H = [w / 2, h / 2, d / 2];
  for (let i = 0; i < p.count; i++) { const q = [p.getX(i), p.getY(i), p.getZ(i)];
    // kənar halqaları paha yaxınlaşdır
    for (let a = 0; a < 3; a++) { const s = (2 * H[a]) / n[a], k = round((q[a] + H[a]) / s); if (n[a] > 2) { if (k === 1) q[a] = -H[a] + min(r * 1.6, s); else if (k === n[a] - 1) q[a] = H[a] - min(r * 1.6, s); } }
    const c = q.map((v, a) => clamp(v, -H[a] + r, H[a] - r)), e = q.map((v, a) => v - c[a]), l = hypot(...e) || 1, o = c.map((v, a) => v + (e[a] / l) * r);
    if (bump) { const m = fbm(o[0] * f + seed, o[1] * f, o[2] * f) * bump, L = hypot(...e) || 1; for (let a = 0; a < 3; a++) o[a] += (e[a] / L) * m; }
    p.setXYZ(i, ...o); }
  g.computeVertexNormals(); return g;
}
const at = (g, x, y, z, rx = 0, ry = 0, rz = 0) => { if (rz) g.rotateZ(rz); if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); return g.translate(x, y, z); };
const rivet = (r, x, y, z, nx, ny, nz, s = 7) => { const g = new THREE.SphereGeometry(r, s, 3, 0, TAU, 0, PI / 2).scale(1, 0.7, 1); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(nx, ny, nz).normalize())); return g.translate(x, y, z); };
const ring = (R, r, y, nv = 48, nu = 7) => grid(nu, nv, (u, v) => { const a = v * TAU, b = u * TAU, q = R + cos(b) * r; return [cos(a) * q, y + sin(b) * r, sin(a) * q]; }, true, true);
// qıvrım (dəmir bəzək): xy müstəvisində spiral, mərkəz (x,y)
const scroll = (x, y, R, turns, a0, dir, r, nv = 40, nu = 6) => { const pts = []; for (let i = 0; i <= 18; i++) { const t = i / 18, a = a0 + dir * t * turns * TAU, q = R * (1 - t * 0.78); pts.push(V(x + cos(a) * q, y + sin(a) * q, 0)); } return sweep(pts, (t) => r * (1 - t * 0.55) * clamp((1 - t) * 14, 0.1, 1), nv, nu); };
// sınıq daş: kürəni təsadüfi müstəvilərlə kəsib çoxüzlü qəlpə alırıq
const ICO = {};
function rock(R, rx, ry, rz, det = 10, cuts = 11, rough = 0.06) {
  let g = (ICO[det] ??= (() => { const o = new THREE.IcosahedronGeometry(1, det); o.deleteAttribute('normal'); o.deleteAttribute('uv'); return mergeVertices(o, 1e-4); })()).clone();
  const p = g.attributes.position, P = Array.from({ length: cuts }, () => ({ n: V(R.r(-1, 1), R.r(-1, 1), R.r(-1, 1)).normalize(), d: R.r(0.52, 0.85) })), q = V(0, 0, 0), o = R() * 40;
  for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i); for (const { n, d } of P) { const k = q.dot(n) - d; if (k > 0) q.addScaledVector(n, -k); } const m = 1 + fbm(q.x * 2.5 + o, q.y * 2.5, q.z * 2.5) * rough * 3 + noise(q.x * 11, q.y * 11 + o, q.z * 11) * rough * 0.5; p.setXYZ(i, q.x * m * rx, q.y * m * ry, q.z * m * rz); }
  g = g.toNonIndexed(); g.computeVertexNormals(); return g;
}
// qar papağı: f(x,z) alt səthin hündürlüyü; qeyri-düz dairə
function snowCap(R, x, y, z, rx, rz, th, f, na = 40, nr = 8) {
  const o = R() * 30;
  return grid(na, nr, (u, v) => { const a = u * TAU, k = 1 - v, lim = 1 + noise(cos(a) * 2 + o, sin(a) * 2, 0) * 0.28, X = cos(a) * rx * k * lim, Z = -sin(a) * rz * k * lim, t = th * 0.8 * pow(max(0, 1 - k * k), 0.85) * (1 + fbm(X * 9 + o, Z * 9, 0) * 0.5); return [x + X, y + t + (f ? f(X, Z) : 0) - (v === 0 ? 0.006 : 0), z + Z]; }, true);
}
// qalınlığı olan parça: f(u,v)->Vector3, keep(u,v) deşiklər, col(u,v,arxa)
function sheet(nu, nv, f, th, col) {
  const P = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(f(i / nu, j / nv));
  const N = grid(nu, nv, (u, v, i, j) => P[j * (nu + 1) + i].toArray()).attributes.normal, pos = [], cl = [], idx = [], n = P.length;
  for (const s of [1, -1]) for (let k = 0; k < n; k++) { const h = (s * th) / 2; pos.push(P[k].x + N.getX(k) * h, P[k].y + N.getY(k) * h, P[k].z + N.getZ(k) * h); C.set(col((k % (nu + 1)) / nu, floor(k / (nu + 1)) / nv, s < 0)); cl.push(C.r, C.g, C.b); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 2, d = a + nu + 1; idx.push(a, b, c, a, c, d, a + n, c + n, b + n, a + n, d + n, c + n); }
  const edge = (a, b) => idx.push(a, a + n, b + n, a, b + n, b);
  for (let i = 0; i < nu; i++) { edge(i, i + 1); edge(nv * (nu + 1) + i + 1, nv * (nu + 1) + i); } for (let j = 0; j < nv; j++) { edge((j + 1) * (nu + 1), j * (nu + 1)); edge(j * (nu + 1) + nu, (j + 1) * (nu + 1) + nu); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const SNOW = 0xdfe8f4;

// ---------- küçə ----------
function stumpQ(seed, q) { // q=1 tam, q=0 uzaq
  const R = rng(seed * 7 + 1), B = new Bag(), hi = q > 0, H = R.r(0.55, 0.72), r0 = R.r(0.24, 0.29), roots = 4 + (seed % 3), ph = R() * 6, tiltA = R() * 6, tilt = R.r(0.03, 0.14), split = seed % 3 === 1, jag = seed % 3 === 2 ? 0.2 : 0.035, o = R() * 50;
  const rootAt = (a) => pow(max(0, cos((a - ph) * roots + sin(a * 2 + seed) * 1.2)), 3);
  const rad = (a, y) => { const t = y / H, flare = exp(-y / 0.11), plate = noise(cos(a) * 9 + o, sin(a) * 9, y * 5), fur = abs(noise(cos(a) * 14 + o, sin(a) * 14, y * 2.2 + noise(a * 3, y * 9, 0) * 0.6));
    let r = r0 * (1 - 0.14 * t) + flare * (0.07 + rootAt(a) * 0.24) + noise(cos(a) * 2 + o, sin(a) * 2, y * 2) * 0.035; if (hi) r += sm(0.02, 0.3, fur) * 0.028 - 0.018 + sm(-0.1, 0.1, plate) * 0.012 + noise(a * 40, y * 45, o) * 0.004;
    if (hi) r -= pow(max(0, noise(cos(a) * 5 + o, y * 26, sin(a) * 5)), 2) * 0.03; if (split) r *= 1 - 0.45 * exp(-((atan2(sin(a - ph - 1), cos(a - ph - 1)) / 0.09) ** 2)) * sm(0.3, 0.9, t); return r; };
  const top = (a, k) => H + cos(a - tiltA) * tilt * k + (noise(cos(a) * 6 + o, sin(a) * 6, 3) * 0.5 + abs(noise(cos(a) * 17, sin(a) * 17 + o, 1))) * jag * sm(0.55, 1, k);
  const nu = hi ? 132 : 18, nv = hi ? 52 : 6, bark = (x, y, z) => { const a = atan2(-z, x), fur = abs(noise(cos(a) * 14 + o, sin(a) * 14, y * 2.2 + noise(a * 3, y * 9, 0) * 0.6)); return [0x120e0c, noise(x * 7, y * 4, z * 7) > 0.15 ? 0x6e5b4c : 0x4a3a30, sm(0.03, 0.35, fur)]; };
  B.add('wood', grid(nu, nv, (u, v) => { const a = u * TAU, y = -0.05 + v * (top(a, 1) + 0.05), r = rad(a, max(0, y)); return [cos(a) * r, y, -sin(a) * r]; }, true), bark);
  // kəsik: illik halqalar və radial çatlar
  const cracks = Array.from({ length: 5 }, () => [R() * TAU, R.r(0.25, 0.8), R.r(0.04, 0.11)]), axe = Array.from({ length: 3 }, () => [R.r(-0.1, 0.1), R.r(-0.1, 0.1), R() * PI]);
  const crackAt = (a, k) => { let c = 0; for (const [ca, from, w] of cracks) if (k > from) c = max(c, max(0, 1 - abs(atan2(sin(a - ca + noise(k * 9, ca, 0) * 0.07), cos(a - ca + noise(k * 9, ca, 0) * 0.07))) / (w * (k - from) * 1.6 + 0.005))); return c; };
  const axeAt = (x, z) => { let c = 0; for (const [ax, az, an] of axe) { const u = (x - ax) * cos(an) + (z - az) * sin(an), v = -(x - ax) * sin(an) + (z - az) * cos(an); if (abs(u) < 0.13 && v > 0 && v < 0.035) c = max(c, (1 - v / 0.035) * (1 - abs(u) / 0.13)); } return c; };
  const ringK = (a, k) => sin((k * r0 + noise(cos(a) * 2 + o, sin(a) * 2, k * 3) * 0.012) * 330);
  B.add('wood', grid(nu, hi ? 40 : 3, (u, v) => { const a = u * TAU, k = 1 - v, r = rad(a, top(a, 1)) * k, x = cos(a) * r, z = -sin(a) * r; let y = top(a, k); if (hi) y += ringK(a, k) * 0.0022 - crackAt(a, k) * 0.05 - axeAt(x, z) * 0.04; return [x, y, z]; }, true),
    (x, y, z) => { const a = atan2(-z, x), k = clamp(hypot(x, z) / rad(a, top(a, 1))); if (crackAt(a, k) > 0.15 || axeAt(x, z) > 0.4) return 0x0c0a09; if (k > 0.9) return 0x171210; return [ringK(a, k) > 0.2 ? 0x8d7359 : 0x4d3c2e, 0x17120f, sm(0.15, 0.75, noise(x * 9 + o, z * 9, 2) + k * 0.45)]; });
  // köklər
  for (let i = 0; i < roots; i++) { const a = ph + (i / roots) * TAU + R.r(-0.2, 0.2), L = R.r(0.45, 0.68), b = R.r(-0.35, 0.35), P = (k, y, da = 0) => [cos(a + da) * k, y, -sin(a + da) * k];
    B.add('wood', sweep([P(r0 * 0.8, 0.14), P(r0 + 0.08, 0.055, b * 0.2), P(L * 0.8, 0.025, b * 0.5), P(L, -0.04, b)], (t, an) => (0.075 * (1 - t * 0.85)) * (1 + noise(cos(an) * 3, sin(an) * 3, t * 7 + i) * 0.35), hi ? 22 : 3, hi ? 14 : 4), bark); }
  // qopmuş qəlpələr
  for (let i = 0; i < (hi ? 14 : 3); i++) { const a = tiltA + PI + R.r(-1.1, 1.1), k = R.r(0.68, 0.95), r = r0 * 0.86 * k, x = cos(a) * r, z = -sin(a) * r, y = top(a, k) - 0.04, h = R.r(0.06, seed % 3 === 2 ? 0.28 : 0.15);
    B.add('wood', sweep([[x, y, z], [x * 1.02 + R.r(-0.01, 0.01), y + h * 0.55, z * 1.02], [x * 1.06 + R.r(-0.02, 0.02), y + h, z * 1.06]], (t, an) => 0.022 * (1 - t * 0.96) * (1 + 0.5 * cos(an * 2)), 5, 5), i % 3 ? 0x4a382a : 0x1a1411); }
  const sa = tiltA, sx = cos(sa) * r0 * 0.48, sz = -sin(sa) * r0 * 0.48;
  B.add('snow', snowCap(R, sx, 0.008, sz, r0 * 0.44, r0 * 0.4, 0.06, (X, Z) => { const x = sx + X, z = sz + Z; return top(atan2(-z, x), clamp(hypot(x, z) / r0)); }, hi ? 44 : 10, hi ? 10 : 2), SNOW);
  if (hi) for (let i = 0; i < 3; i++) { const a = R() * TAU, r = r0 + R.r(0.12, 0.3); B.add('snow', snowCap(R, cos(a) * r, -0.01, -sin(a) * r, R.r(0.1, 0.2), R.r(0.08, 0.16), R.r(0.03, 0.07), null, 28, 6), SNOW); }
  return B.done();
}

function barrelQ(seed, q) {
  const R = rng(seed * 11 + 3), B = new Bag(), hi = q > 0, r = 0.29, H = 0.9, o = R() * 40, base = [0x74452e, 0x4f5352, 0x6b3227][seed % 3];
  const dents = Array.from({ length: 4 }, () => [R() * TAU, R.r(0.12, 0.8), R.r(0.2, 0.55), R.r(0.07, 0.16), R.r(0.015, 0.05)]);
  const dent = (a, y) => { let d = 0; for (const [da, dy, wa, wy, k] of dents) { const u = atan2(sin(a - da), cos(a - da)) / wa, v = (y - dy) / wy, e = u * u + v * v; if (e < 1) d += k * (1 - e) * (1 - e) * (1 + noise(u * 3, v * 3, o) * 0.6); } return d; };
  const holeF = (a, y) => fbm(cos(a) * r * 11 + o, y * 9, sin(a) * r * 11) + exp(-y / 0.12) * 0.28 + sm(0.68, 0.9, y) * (seed % 3 === 2 ? 0.45 : 0.1) - 0.56 + (seed % 3 === 0 ? -0.04 : 0.03);
  const prof = [[r - 0.012, 0], [r + 0.012, 0.008], [r + 0.012, 0.028], [r - 0.004, 0.042], [r, 0.075], [r, 0.27], [r + 0.004, 0.285], [r + 0.017, 0.3], [r + 0.004, 0.315], [r, 0.33], [r, 0.57], [r + 0.004, 0.585], [r + 0.017, 0.6], [r + 0.004, 0.615], [r, 0.63], [r, 0.82], [r - 0.004, 0.858], [r + 0.013, 0.872], [r + 0.013, 0.893], [r - 0.002, 0.9]];
  const nu = hi ? 100 : 16, P = []; for (let j = 0; j < prof.length - 1; j++) { const L = hypot(prof[j + 1][0] - prof[j][0], prof[j + 1][1] - prof[j][1]), s = hi ? max(1, round(L / 0.016)) : 1; if (hi || [0, 2, 4, 7, 12, 15, 17].includes(j)) for (let k = 0; k < s; k++) P.push([prof[j][0] + ((prof[j + 1][0] - prof[j][0]) * k) / s, prof[j][1] + ((prof[j + 1][1] - prof[j][1]) * k) / s]); } P.push(prof[prof.length - 1]);
  const wall = (inner) => { const g = grid(nu, P.length - 1, (u, v, i, j) => { const a = u * TAU, [pr, y] = P[j], rr = pr - dent(a, y) - (inner ? 0.007 : 0) + (hi ? noise(a * 9, y * 22, o) * 0.0018 : 0); return [cos(a) * rr, y, -sin(a) * rr]; }, true);
    // pas yeyən deşiklər: üçbucaqları atırıq
    const I = g.index.array, p = g.attributes.position, keep = []; for (let k = 0; k < I.length; k += 3) { let y = 0, x = 0, z = 0; for (let t = 0; t < 3; t++) { x += p.getX(I[k + t]) / 3; y += p.getY(I[k + t]) / 3; z += p.getZ(I[k + t]) / 3; } if (y < 0.04 || y > 0.86 || holeF(atan2(-z, x), y) < 0) if (inner) keep.push(I[k], I[k + 2], I[k + 1]); else keep.push(I[k], I[k + 1], I[k + 2]); } g.setIndex(keep); if (inner) { const n = g.attributes.normal.array; for (let k = 0; k < n.length; k++) n[k] = -n[k]; } return g; };
  const rust = (x, y, z) => { const a = atan2(-z, x), h = holeF(a, y); if (h > -0.09) return [0xa4582a, 0x2a140c, sm(-0.09, 0, h)]; const n = fbm(x * 9 + o, y * 4, z * 9), streak = noise(x * 34, y * 3, z * 34); return [base, n > 0.1 ? 0x8a4a24 : 0x2b211d, max(sm(0, 0.5, n), sm(0.25, 0.7, streak) * 0.7, sm(-0.05, -0.4, n) * 0.8, dent(a, y) * 14)]; };
  B.add('iron', wall(false), rust).add('iron', wall(true), (x, y, z) => [0x0b0908, 0x3a1f12, sm(0, 0.6, fbm(x * 12, y * 7 + o, z * 12))]);
  B.add('iron', turn([[0, 0.05], [r * 0.6, 0.052], [r * 0.95, 0.045]], hi ? 40 : 10, null, hi ? 6 : 1), 0x1c1512).add('iron', ring(r, 0.008, H - 0.001, nu, hi ? 8 : 3), rust);
  if (hi) { B.add('iron', ring(r + 0.008, 0.007, 0.012, nu), rust);
    for (const y of [0.3, 0.6]) B.add('iron', ring(r + 0.015, 0.004, y, nu, 5), rust);
    const ba = R() * TAU; B.add('iron', at(turn([[0.034, 0], [0.034, 0.012], [0.026, 0.016], [0.026, 0.01], [0.014, 0.012], [0, 0.012]], 18), cos(ba) * (r + 0.001), 0.46, -sin(ba) * (r + 0.001), 0, ba, -PI / 2), 0x8c7a62);
    const sm2 = R() * TAU; for (let y = 0.05; y < 0.86; y += 0.008) if (holeF(sm2, y) < 0) B.add('iron', rivet(0.0055, cos(sm2) * (r - dent(sm2, y)), y, -sin(sm2) * (r - dent(sm2, y)), cos(sm2), 0, -sin(sm2), 5), 0x35241c), (y += 0.028);
    for (let i = 0; i < 26; i++) { const a = R() * TAU, d = R() * r * 0.8; B.add('wood', at(rock(R, R.r(0.02, 0.06), 0.014, R.r(0.012, 0.03), 2, 6), cos(a) * d, R.r(0.07, 0.13), sin(a) * d, 0, R() * 6), i % 4 ? 0x0f0c0b : 0x55504c); } }
  const sa = R() * TAU; // ağızdakı və dibdəki qar
  B.add('snow', grid(hi ? 60 : 10, hi ? 5 : 1, (u, v) => { const a = sa + u * 3.6, t = sin(u * PI), w = 0.075 * t * (1 + noise(u * 9, o, 0) * 0.5), s = sin(v * PI), rr = r - 0.008 + (v - 0.6) * w; return [cos(a) * rr, H + 0.004 + s * w * 0.55 + noise(u * 30, v * 4, o) * 0.004, -sin(a) * rr]; }), SNOW);
  for (let i = 0; i < (hi ? 3 : 1); i++) { const a = sa + i * 1.3; B.add('snow', snowCap(R, cos(a) * (r + 0.06), -0.015, -sin(a) * (r + 0.06), 0.19, 0.15, R.r(0.06, 0.11), null, hi ? 32 : 10, hi ? 7 : 2), SNOW); }
  return B.done();
}

// kərpic: pahlı, ovulmuş; broke: bir ucu qırıq
function brick(R, broke, hi = true) {
  const L = broke ? R.r(0.1, 0.18) : 0.24, g = rbox(L, 0.072, 0.115, 0.007, hi ? [9, 3, 5] : [2, 1, 1], hi ? 0.006 : 0, R() * 30, 30), p = g.attributes.position, o = R() * 20;
  if (broke) { for (let i = 0; i < p.count; i++) { const x = p.getX(i), lim = L / 2 - 0.02 + noise(p.getY(i) * 40 + o, p.getZ(i) * 40, 0) * 0.035; if (x > lim) p.setX(i, lim); } g.computeVertexNormals(); }
  return g;
}
export function rubble(seed = 0) {
  const R = rng(seed * 13 + 5), B = new Bag(), v = seed % 3, W = [0.75, 0.55, 0.9][v], H = [0.3, 0.45, 0.22][v];
  const hAt = (x, z) => H * max(0, 1 - (x * x) / (W * W) - (z * z) / (W * W * 0.6));
  for (let i = 0; i < [11, 14, 9][v]; i++) { const a = R() * TAU, d = sqrt(R()) * 0.8, x = cos(a) * d * W, z = sin(a) * d * W * 0.75, s = R.r(0.09, 0.2) * (1 - d * 0.35), c = [0x6d6760, 0x7b7166, 0x585350][i % 3];
    B.add('stone', at(rock(R, s * R.r(1, 1.5), s * R.r(0.55, 0.9), s, 6, 12, 0.05), x, hAt(x, z) * 0.7 + s * 0.25, z, R.r(-0.4, 0.4), R() * 6, R.r(-0.4, 0.4)), (px, py, pz) => [c, 0x312c29, sm(0, 0.5, fbm(px * 14, py * 14, pz * 14))]); }
  for (let i = 0; i < [18, 30, 12][v]; i++) { const a = R() * TAU, d = sqrt(R()), x = cos(a) * d * W, z = sin(a) * d * W * 0.75, c = [0x86503c, 0x6f3f31, 0x93604a][i % 3]; B.add('brick', at(brick(R, R() < 0.55), x, hAt(x, z) + 0.035 + R() * 0.04, z, R.r(-0.5, 0.5), R() * 6, R.r(-0.5, 0.5)), (px, py, pz) => [c, 0x9a9288, sm(0.2, 0.55, fbm(px * 18, py * 18, pz * 18))]); }
  if (v === 1) for (let row = 0; row < 4; row++) for (let i = 0; i < 3 - (row >> 1); i++) B.add('brick', at(brick(R, i === 2 - (row >> 1)), -0.25 + i * 0.25 + (row % 2) * 0.12, 0.3 + row * 0.082, -0.1, 0, 0.1, 0.12), 0x7d4a38).add('stone', at(rbox(0.23, 0.014, 0.1, 0.005, [8, 1, 4], 0.006, i + row * 3), -0.25 + i * 0.25 + (row % 2) * 0.12, 0.341 + row * 0.082, -0.1, 0, 0.1, 0.12), 0x938b80);
  for (let i = 0; i < 90; i++) { const a = R() * TAU, d = sqrt(R()) * 1.2, x = cos(a) * d * W, z = sin(a) * d * W * 0.75, s = R.r(0.012, 0.045); B.add(i % 3 ? 'stone' : 'brick', at(rock(R, s * 1.3, s * 0.7, s, 1, 7, 0.03), x, hAt(x, z) + s * 0.4, z, 0, R() * 6), i % 3 ? 0x5e5853 : 0x74463a); }
  for (let i = 0; i < 2 + v; i++) { const a = R() * TAU; B.add('iron', rod([[0, 0.08, 0], [cos(a) * 0.3, H + 0.08, sin(a) * 0.2], [cos(a) * 0.55, H + R.r(0.05, 0.22), sin(a) * 0.45]], 0.008, 20, 6), 0x6a4330); }
  for (let i = 0; i < 6; i++) { const a = R() * TAU, d = R.r(0.3, 0.9), x = cos(a) * d * W, z = sin(a) * d * W * 0.75; B.add('snow', snowCap(R, x, hAt(x, z) * 0.75, z, R.r(0.1, 0.24), R.r(0.08, 0.18), R.r(0.03, 0.07), (X, Z) => (hAt(x + X, z + Z) - hAt(x, z)) * 0.75), SNOW); }
  return B.done();
}

export function iciclePile(seed = 0) { // qırılıb yerə tökülmüş və dikinə donmuş buzlar
  const R = rng(seed * 17 + 2), B = new Bag(), v = seed % 3;
  const ice = (len, r, o) => turn([[0, 0], [r * 0.85, len * 0.03], [r, len * 0.1], [r * 0.7, len * 0.35], [r * 0.42, len * 0.65], [r * 0.14, len * 0.9], [0, len]], 12, (a, y, rr) => [rr * (1 + 0.22 * sin((y / len) * 26 + o + sin(a * 2)) * (1 - y / len) + noise(cos(a) * 3 + o, sin(a) * 3, y * 20) * 0.3), y], 4);
  for (let i = 0; i < [30, 44, 20][v]; i++) { const a = R() * TAU, d = sqrt(R()) * 0.45, len = R.r(0.1, v === 2 ? 0.55 : 0.34), r = len * R.r(0.07, 0.11), g = ice(len, r, R() * 9).translate(0, -len / 2, 0);
    B.add('ice', at(g, cos(a) * d, r * 0.7 + max(0, 0.45 - d) * R() * 0.15, sin(a) * d, 0, R() * 6, PI / 2 + R.r(-0.3, 0.3)), 0xd6ecff); }
  for (let i = 0; i < [5, 3, 16][v]; i++) { const a = R() * TAU, d = R() * 0.35, len = R.r(0.1, 0.4); B.add('ice', at(ice(len, len * 0.14, i), cos(a) * d, 0, sin(a) * d, R.r(-0.25, 0.25), 0, R.r(-0.25, 0.25)), 0xc4e0f8); }
  for (let i = 0; i < 40; i++) { const a = R() * TAU, d = sqrt(R()) * 0.55, s = R.r(0.008, 0.03); B.add('ice', at(rock(R, s, s * 0.6, s * 1.2, 0, 5, 0), cos(a) * d, s * 0.4, sin(a) * d, 0, R() * 6), 0xe4f2ff); }
  B.add('snow', snowCap(R, 0, -0.02, 0, 0.45, 0.4, 0.07, null, 56, 10), SNOW);
  return B.done();
}

export function laundry(seed = 0) { // y=1 ipdən aşağı sallanır, +z-yə baxır
  const R = rng(seed * 19 + 7), B = new Bag(), v = seed % 3, W = [0.7, 0.62, 0.78][v], H = [1, 0.85, 0.95][v], o = R() * 30, col = [0x6b4a3c, 0x3d4a55, 0x7a6e5c][v], pegs = [0.12, 0.86];
  const P = (u, w) => { // u: 0..1 en, w: 0 (aşağı) .. 1 (ip)
    const d = 1 - w, x0 = (u - 0.5) * W, hang = sm(0, 0.2, d), sag = sin(clamp((u - pegs[0]) / (pegs[1] - pegs[0])) * PI) * 0.07 + (u < pegs[0] ? (pegs[0] - u) * 0.6 : 0) + (u > pegs[1] ? (u - pegs[1]) * 0.7 : 0);
    let sleeve = 0, x = x0 * (1 - 0.14 * sin(d * PI * 0.8)), len = H;
    if (v === 1) { len = H * (1 - 0.38 * sm(0.24, 0.32, abs(u - 0.5))); x *= 0.85 + sm(0.22, 0.34, abs(u - 0.5)) * (0.15 + d * 0.35); } // köynək qolları
    const tear = d > 0.55 ? max(0, noise(u * 9 + o, 0, 0) * 0.13 + abs(noise(u * 29, o, 0)) * 0.05) * sm(0.6, 1, d) : 0;
    const z = sin(u * TAU * (2.2 + v * 0.5) + noise(u * 3, d * 2, o) * 2.2) * (0.018 + 0.05 * sm(0, 0.8, d)) * sm(0, 0.12, d + 0.03) + fbm(u * 6 + o, d * 7, 0) * 0.035 * hang + sin((u * 3 + d * 4) * 4) * 0.008 + sleeve;
    return V(x, 1 - sag * (1 - d * 0.6) - d * (len - tear), z); };
  const hole = [R.r(0.3, 0.7), R.r(0.25, 0.6)];
  const g = sheet(64, 80, P, 0.009, (u, w, back) => { if (hypot(u - hole[0], (w - hole[1]) * 1.3) < 0.07 + noise(u * 30, w * 30, o) * 0.03) return 0x100c0a; C.set(col); C.multiplyScalar(0.8 + noise(u * 60, w * 90, o) * 0.18 + fbm(u * 5, w * 5, o) * 0.3); if (v === 2 && ((u * 9) % 1 < 0.14 || (w * 11) % 1 < 0.12)) C.multiplyScalar(0.5); if (w > 0.96 || u < 0.025 || u > 0.975) C.multiplyScalar(0.62); if (w < 0.2) C.multiplyScalar(0.55 + w * 2.2); return C.getHex(); });
  B.add('cloth', g);
  for (const u of [0.02, 0.98]) B.add('cloth', sweep(Array.from({ length: 12 }, (_, i) => P(u, i / 11).add(V(0, 0, 0.006))), 0.004, 60, 5), 0x2a201b);
  for (let i = 0; i < 70; i++) { const u = R(), p = P(u, 0); B.add('cloth', rod([p, p.clone().add(V(R.r(-0.012, 0.012), -R.r(0.02, 0.07), R.r(-0.01, 0.01)))], 0.0022, 3, 4, 0.3), col); }
  for (let i = 0; i < 2; i++) { const u = R.r(0.2, 0.8), w = R.r(0.2, 0.75); B.add('rag', sheet(8, 8, (a, b) => P(u + (a - 0.5) * 0.18, w + (b - 0.5) * 0.14).add(V(0, 0, 0.009)), 0.004, (a, b) => (a % 0.25 < 0.13 && (a < 0.01 || a > 0.99 || b < 0.01 || b > 0.99) ? 0x1a1411 : [0x4a5040, 0x715236, 0x383030][(seed + i) % 3]))); }
  for (const u of pegs) { const p = P(u, 1); for (const s of [-1, 1]) B.add('wood', at(rbox(0.016, 0.085, 0.011, 0.003, [3, 8, 2]), p.x, p.y + 0.01, p.z + s * 0.012, s * 0.09), 0x8d7250); B.add('iron', at(ring(0.012, 0.0022, 0, 16, 5), p.x, p.y + 0.02, p.z, 0, 0, PI / 2), 0x55504c); }
  B.add('rope', rope([V(-W * 0.65, 1.02, 0), P(pegs[0], 1), V(0, 0.95, 0), P(pegs[1], 1), V(W * 0.65, 1.02, 0)], 0.007).rope);
  return B.done();
}

export function rope(points, r = 0.012) { // üç lifli burma kəndir
  const c = new THREE.CatmullRomCurve3(points), len = c.getLength(), nv = max(12, min(900, round(len / (r * 1.6)))), F = c.computeFrenetFrames(nv, false), P = c.getSpacedPoints(nv), B = new Bag();
  for (let s = 0; s < 3; s++) B.add('rope', sweep(P.map((p, i) => { const a = (s / 3) * TAU + ((i / nv) * len) / (r * 2.6); return p.clone().addScaledVector(F.normals[i], cos(a) * r * 0.55).addScaledVector(F.binormals[i], sin(a) * r * 0.55); }), r * 0.62, nv, 6), [0x8a755a, 0x75624b, 0x96826a][s]);
  return B.done();
}

const iron = (base, o = 0) => (x, y, z) => { const n = fbm(x * 11 + o, y * 11, z * 11); return [base, n > 0 ? 0x7a472c : 0x1d1b1a, abs(n) * 1.6]; };
function lampQ(seed, q) {
  const R = rng(seed * 23 + 1), B = new Bag(), hi = q > 0, v = seed % 3, c = iron([0x45433f, 0x3b443f, 0x48403a][v], seed);
  const prof = [[0.27, 0], [0.27, 0.05], [0.235, 0.07], [0.235, 0.1], [0.2, 0.13], [0.165, 0.2], [0.185, 0.3], [0.19, 0.42], [0.15, 0.56], [0.11, 0.62], [0.13, 0.65], [0.13, 0.68], [0.09, 0.72], [0.082, 0.9], [0.095, 1.02], [0.078, 1.1], [0.092, 1.13], [0.092, 1.16], [0.064, 1.2], [0.056, 1.9], [0.07, 1.92], [0.07, 1.95], [0.052, 1.98], [0.044, 2.75], [0.062, 2.78], [0.068, 2.83], [0.045, 2.88], [0.036, 3.04], [0.07, 3.08], [0.02, 3.1]];
  B.add('iron', turn(hi ? prof : prof.filter((_, i) => [0, 1, 5, 7, 9, 13, 17, 19, 23, 25, 27, 29].includes(i)), hi ? 64 : 8, hi ? (a, y, r) => [r * (1 + (y > 0.18 && y < 0.54 ? 0.1 * pow(abs(cos(a * 4)), 6) : 0) + (y > 1.2 && y < 2.74 ? -0.14 * pow(abs(cos(a * 6 + (v === 1 ? y * 5 : 0))), 0.5) : 0) + (y > 0.72 && y < 0.9 ? 0.07 * sin(a * 12) : 0)), y] : null, hi ? 3 : 1), c);
  if (hi) { for (const [r, y, t] of [[0.25, 0.055, 0.012], [0.19, 0.42, 0.012], [0.128, 0.665, 0.01], [0.095, 1.145, 0.009], [0.07, 1.935, 0.008], [0.068, 2.81, 0.008]]) B.add('iron', ring(r, t, y, 56), c);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; B.add('iron', rivet(0.016, cos(a) * 0.253, 0.07, sin(a) * 0.253, 0, 1, 0), c); for (const d of [-1, 1]) B.add('iron', at(scroll(0, 0, 0.038, 1.1, PI / 2, d, 0.008, 18, 5), d * 0.012, 0.3, 0.19).rotateY(a), c); B.add('iron', at(sweep([[0, 0, 0], [0.012, 0.07, 0.012], [0, 0.16, -0.008]], (t) => 0.02 * sin(PI * (t * 0.9 + 0.05)), 8, 6), 0, 0.72, 0.085).rotateY(a + 0.4), c); } }
  // qıvrımlı qollar (nərdivan dəmiri)
  for (const s of [-1, 1]) { B.add('iron', rod([[0, 2.72, 0], [s * 0.42, 2.72, 0]], 0.014, 8, hi ? 8 : 4), c); B.add('iron', scroll(s * 0.17, 2.585, 0.12, 1.6, PI / 2, -s, 0.012, hi ? 54 : 10, hi ? 7 : 4), c); if (hi) B.add('iron', scroll(s * 0.33, 2.66, 0.055, 1.4, PI / 2, s, 0.008), c).add('iron', at(rock(R, 0.028, 0.028, 0.028, 4, 0, 0), s * 0.43, 2.72, 0), c); }
  // fənər: altı şüşə yeri, sınıq şüşələr
  const y0 = 3.12, y1 = 3.42, r0 = 0.115, r1 = 0.19, P = (i, r, y) => V(cos((i / 6) * TAU) * r, y, sin((i / 6) * TAU) * r);
  for (let i = 0; i < 6; i++) { B.add('iron', rod([P(i, 0.03, 3.08), P(i, r0, y0), P(i, r1, y1), P(i, r1 + 0.02, y1 + 0.035)], 0.01, hi ? 14 : 3, hi ? 8 : 3), c);
    for (const [r, y] of [[r0, y0], [r1, y1]]) B.add('iron', rod([P(i, r, y), P(i + 1, r, y)], 0.009, 3, hi ? 8 : 3, 0.01), c);
    if (hi) { B.add('iron', rivet(0.012, ...P(i, r1 + 0.02, y1 + 0.045).toArray(), 0, 1, 0), c);
      const full = R() < 0.25, keep = R(); if (keep > 0.2 || full) B.add('ice', sheet(10, 10, (u, w) => { const jag = full ? 1 : 0.15 + abs(noise(u * 5 + i, seed, 0)) * 0.9 + abs(u - keep) * 0.3, t = w * min(1, jag); return P(i, r0 + (r1 - r0) * t, y0 + (y1 - y0) * t).lerp(P(i + 1, r0 + (r1 - r0) * t, y0 + (y1 - y0) * t), 0.04 + u * 0.92).multiply(V(0.96, 1, 0.96)); }, 0.004, () => 0x9aa9a6)); } }
  B.add('iron', turn([[0.205, 3.43], [0.235, 3.45], [0.21, 3.47], [0.16, 3.51], [0.085, 3.545], [0.05, 3.55], [0.062, 3.575], [0.02, 3.595], [0.03, 3.62], [0.012, 3.65], [0, 3.72]], hi ? 48 : 6, hi ? (a, y, r) => [r * (1 + (y < 3.54 ? 0.05 * pow(abs(cos(a * 3)), 10) : 0)), y - (y < 3.46 ? 0.012 * abs(sin(a * 9)) : 0)] : null, hi ? 2 : 1), c);
  B.add('snow', snowCap(R, 0, 0, 0, 0.19, 0.17, 0.07, (X, Z) => 3.55 - hypot(X, Z) * 0.55, hi ? 36 : 8, hi ? 8 : 2), SNOW).add('snow', snowCap(R, 0.05, -0.015, 0.08, 0.36, 0.3, 0.09, null, hi ? 40 : 8, hi ? 8 : 2), SNOW);
  if (v === 2) { const g = B.done(); for (const k in g) if (k !== 'snow') g[k].rotateZ(0.045); return g; }
  return B.done();
}

function benchQ(seed, q) {
  const R = rng(seed * 29 + 4), B = new Bag(), hi = q > 0, v = seed % 3, c = iron([0x3f433f, 0x45403c, 0x383d42][v], seed * 3), L = 1.5, nu = hi ? 10 : 4, nv = hi ? 40 : 6;
  for (const s of [-1, 1]) { const x = (s * L) / 2, T = (g) => g.rotateY(-PI / 2).translate(x, 0, 0), sq = (pts, r) => B.add('iron', T(sweep(pts.map(([a, b]) => V(a, b, 0)), (t, an) => r * (1 + 0.14 * cos(an * 4)) * clamp(min(t, 1 - t) * 30, 0.2, 1), nv, nu)), c);
    // lokal x = skamyada z (ön +)
    sq([[0.34, 0.02], [0.27, 0.03], [0.23, 0.12], [0.25, 0.3], [0.21, 0.43]], 0.026); sq([[-0.36, 0.02], [-0.29, 0.03], [-0.24, 0.16], [-0.22, 0.43], [-0.26, 0.68], [-0.33, 0.9]], 0.027); sq([[0.27, 0.43], [0, 0.415], [-0.24, 0.43]], 0.023); sq([[0.23, 0.42], [0.27, 0.56], [0.2, 0.65], [0, 0.63], [-0.24, 0.66]], 0.022); sq([[-0.23, 0.2], [0, 0.27], [0.23, 0.2]], 0.012);
    B.add('iron', T(scroll(0.21, 0.595, 0.062, 1.5, PI / 2, -1, 0.016, hi ? 36 : 8, nu)), c);
    for (const [px, py, pr, a0, d] of [[0.09, 0.53, 0.085, 3.6, 1], [-0.1, 0.52, 0.085, 0, -1], [0.11, 0.33, 0.08, 1.2, -1], [-0.1, 0.33, 0.08, 2, 1]]) if (hi || px > 0) B.add('iron', T(scroll(px, py, pr, 1.4, a0, d, 0.012, hi ? 32 : 6, hi ? 7 : 3)), c);
    if (hi) for (const [a, b] of [[0.31, 0.03], [-0.33, 0.03], [0, 0.415], [-0.23, 0.43], [0.22, 0.42], [-0.31, 0.84]]) B.add('iron', rivet(0.015, x + s * 0.024, b, a, s, 0, 0), 0x6a5a4a); }
  for (const [y, z] of [[0.245, 0], [0.4, -0.215], [0.84, -0.31]]) B.add('iron', rod([[-L / 2, y, z], [L / 2, y, z]], 0.014, 6, hi ? 10 : 4), c);
  // taxtalar yandırılıb: boltlar, kömürləşmiş ucluqlar qalıb
  const slats = [[0.405, 0.2, 0], [0.4, 0.08, 0], [0.4, -0.04, 0], [0.4, -0.16, 0], [0.6, -0.262, 1.35], [0.72, -0.285, 1.35], [0.84, -0.32, 1.35]];
  slats.forEach(([y, z, rx], i) => { for (const s of [-1, 1]) { const full = (v === 2 && i === 1 && s < 0) || (v === 0 && i === 5 && s > 0), len = full ? L * 0.8 : R() < (v === 1 ? 0.85 : 0.65) ? R.r(0.1, 0.45) : 0; if (!len) continue; const g = rbox(len, 0.026, 0.085, 0.005, hi ? [round(len * 60) + 6, 2, 8] : [2, 1, 1], hi ? 0.004 : 0, i * 7 + s, 40), p = g.attributes.position;
      for (let k = 0; k < p.count; k++) { const x = p.getX(k) * -s, t = sm(len / 2 - 0.14, len / 2, x); if (t > 0) { const n = abs(noise(p.getZ(k) * 70 + i, s * 5, 0)); p.setX(k, -s * (x - t * n * 0.12)); p.setY(k, p.getY(k) * (1 - t * 0.6) + noise(x * 90, p.getZ(k) * 90, i) * 0.007 * t); } } g.computeVertexNormals();
      const xc = s * (L / 2 + 0.03 - len / 2); B.add('wood', at(g, xc, y + 0.03, z, rx), (px) => [0x6a5543, 0x0d0a08, sm(len * 0.25, len * 0.85, (px - s * L / 2) * -s + noise(px * 30, i, 0) * 0.05)]); }
    for (const s of [-1, 1]) if (hi) B.add('iron', rivet(0.016, (s * L) / 2, y + (rx ? 0.035 : 0.045), z + (rx ? 0.02 : 0), 0, rx ? 0.3 : 1, rx ? 1 : 0), 0x7a6450); });
  for (const s of [-1, 1]) B.add('snow', snowCap(R, (s * L) / 2 - s * 0.02, 0.63, 0.02, 0.05, 0.2, 0.05, null, hi ? 30 : 8, hi ? 6 : 1), SNOW);
  for (let i = 0; i < (hi ? 4 : 2); i++) B.add('snow', snowCap(R, R.r(-0.7, 0.7), -0.015, R.r(-0.2, 0.25), R.r(0.18, 0.35), R.r(0.12, 0.22), R.r(0.05, 0.1), null, hi ? 36 : 8, hi ? 7 : 2), SNOW);
  return B.done();
}

// dəmir təkər: içi boş çənbər, millər, topsa (xy müstəvisində)
function wheel(B, c, x, y, z, r, hi, broke = 0, tiltX = 0, tiltZ = 0) {
  const g = [], n = 10; g.push(ring(r, 0.018, 0, hi ? 64 : 12, hi ? 8 : 3).rotateX(PI / 2)); if (hi) g.push(ring(r - 0.028, 0.008, 0, 56, 6).rotateX(PI / 2));
  for (let i = broke; i < n; i++) { const a = (i / n) * TAU; g.push(rod([[cos(a) * 0.03, sin(a) * 0.03, 0], [cos(a + 0.12) * r * 0.55, sin(a + 0.12) * r * 0.55, 0.012], [cos(a) * r, sin(a) * r, 0]], 0.008, hi ? 10 : 2, hi ? 6 : 3)); if (hi) g.push(rivet(0.01, cos(a) * r, sin(a) * r, 0.016, 0, 0, 1)); }
  g.push(turn([[0, -0.04], [0.03, -0.038], [0.03, -0.02], [0.05, -0.015], [0.05, 0.015], [0.03, 0.02], [0.03, 0.045], [0.014, 0.055], [0, 0.056]], hi ? 24 : 6).rotateX(PI / 2));
  for (const q of g) { q.rotateX(tiltX); q.rotateZ(tiltZ); B.add('iron', q.translate(x, y, z), c); }
}
function cartQ(seed, q) {
  const R = rng(seed * 31 + 9), B = new Bag(), hi = q > 0, v = seed % 3, c = iron([0x514c47, 0x4a3b33, 0x3c4548][v], seed * 5), body = new Bag(), L = v === 1 ? 0.72 : 0.95, W = v === 1 ? 0.4 : 0.52, D = v === 1 ? 0.3 : 0.22, o = R() * 30;
  // gövdə: əzik təbəqə dəmir
  const panel = (nu, nv, f) => body.add('iron', sheet(nu, nv, (u, w) => { const p = f(u, w); return p.add(V(0, fbm(p.x * 9 + o, p.z * 9, 0) * 0.02, fbm(p.x * 8, p.y * 8, o) * 0.025)); }, 0.006, (u, w) => { C.set([0x584a40, 0x3f2f28, 0x465052][v]); if (fbm(u * 8 + o, w * 6, 0) > 0.05) C.set(0x74432a); return C.multiplyScalar(0.8 + noise(u * 40, w * 30, o) * 0.3).getHex(); }));
  const hx = L / 2, hz = W / 2, nu = hi ? 40 : 5, nv = hi ? 12 : 2, flare = (w) => (v === 1 ? 0.8 + 0.2 * sin(w * PI * 0.7) : 1) * (1 + w * 0.12);
  for (const s of [-1, 1]) panel(nu, nv, (u, w) => V((s > 0 ? u - 0.5 : 0.5 - u) * L * flare(w), w * D * (v === 1 ? 1 + 0.4 * sin(u * PI) * (w > 0.5 ? w : 0) : 1), s * hz * flare(w)));
  for (const s of [-1, 1]) if (!(s > 0 && v === 0)) panel(hi ? 24 : 3, nv, (u, w) => V(s * hx * flare(w), w * D, (s > 0 ? 0.5 - u : u - 0.5) * W * flare(w)));
  panel(nu, hi ? 20 : 2, (u, w) => V((u - 0.5) * L, 0, (0.5 - w) * W));
  for (const sz of [-1, 1]) { body.add('iron', rod([[-hx * 1.14, D + 0.008, sz * hz * 1.12], [0, D + 0.01, sz * hz * 1.14], [hx * 1.14, D, sz * hz * 1.12]], 0.013, hi ? 24 : 3, hi ? 8 : 3), c); for (const sx of [-1, 1]) body.add('iron', rod([[sx * hx, -0.01, sz * hz], [sx * hx * 1.13, D + 0.01, sz * hz * 1.13]], 0.012, 5, hi ? 8 : 3), c);
    if (hi) for (let i = 0; i <= 8; i++) for (const y of [0.025, D - 0.03]) body.add('iron', rivet(0.009, (i / 8 - 0.5) * L * 0.94 * flare(y / D), y, sz * (hz * flare(y / D) + 0.006), 0, 0, sz), 0x8a7058);
    body.add('iron', sweep([[-hx, D * 0.8, sz * hz * 0.9], [-hx - 0.2, D + 0.16, sz * hz * 0.9], [-hx - 0.38, D + 0.32, sz * hz * 0.8]], 0.014, hi ? 20 : 3, hi ? 8 : 3), c); }
  body.add('iron', rod([[-hx - 0.38, D + 0.32, -hz * 0.9], [-hx - 0.38, D + 0.32, hz * 0.9]], 0.02, 8, hi ? 10 : 4), c);
  const tz = [0.14, -0.2, 0.08][v], tx = v === 1 ? 0.12 : -0.05, lift = 0.2, g = body.done(); for (const k in g) { g[k].rotateX(tx); g[k].rotateZ(tz); B.add(k, g[k].translate(0, lift, 0)); }
  const wr = v === 1 ? 0.17 : 0.24;
  wheel(B, c, 0.22, wr - 0.07, hz + 0.09, wr, hi, 0, 0, 0.2); wheel(B, c, 0.2, wr - 0.1, -hz - 0.09, wr, hi, v === 2 ? 3 : 0, 0.18);
  if (v === 2) wheel(B, c, hx + 0.3, 0.04, 0.3, wr, hi, 4, -PI / 2 + 0.12); else wheel(B, c, -0.28, wr - 0.09, hz + 0.06, wr * 0.75, hi, 2);
  B.add('iron', rod([[0.22, wr - 0.07, -hz - 0.1], [0.22, wr - 0.07, hz + 0.1]], 0.015, 4, hi ? 8 : 4), c);
  if (hi) for (let i = 0; i < 6; i++) B.add(i % 2 ? 'rag' : 'iron', i % 2 ? at(rock(R, 0.13, 0.045, 0.1, 6, 5, 0.1), R.r(-0.25, 0.25), lift + 0.05, R.r(-0.1, 0.1), 0, R() * 6) : rod([[R.r(-0.3, 0), lift + 0.03, R.r(-0.15, 0.15)], [R.r(0, 0.3), lift + R.r(0.08, 0.25), R.r(-0.2, 0.2)]], 0.012, 6, 6), i % 2 ? 0x4c4038 : 0x604030);
  B.add('snow', snowCap(R, 0.08, lift - 0.01, 0, L * 0.34, W * 0.36, 0.09, (X) => X * tz, hi ? 44 : 10, hi ? 9 : 2), SNOW);
  for (let i = 0; i < (hi ? 4 : 2); i++) B.add('snow', snowCap(R, R.r(-0.4, 0.45), -0.02, (i % 2 ? 1 : -1) * R.r(0.15, 0.38), R.r(0.22, 0.4), R.r(0.14, 0.24), R.r(0.08, 0.14), null, hi ? 40 : 10, hi ? 8 : 2), SNOW);
  return B.done();
}

function railQ(seed, q) {
  const R = rng(seed * 37 + 2), B = new Bag(), hi = q > 0, v = seed % 3, c = iron(0x3c3c3b, seed * 7), n = 13, gone = new Set([2 + floor(R() * 4), v ? 8 + floor(R() * 3) : 99]);
  for (const [y, k] of [[0.16, 0], [0.86, 1]]) { const br = k && v === 1, P = (x0, x1, dy) => { const g = rbox(x1 - x0, 0.035, 0.022, 0.005, hi ? [60, 2, 2] : [2, 1, 1]), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + dy((p.getX(i) + (x0 + x1) / 2 + 1) / 2)); g.translate((x0 + x1) / 2, y, 0); g.computeVertexNormals(); return g; };
    if (br) { B.add('iron', P(-1, 0.05, (t) => -sm(0.25, 0.55, t) * 0.14), c).add('iron', P(0.3, 1, () => 0), c); } else B.add('iron', P(-1, 1, (t) => (v === 2 && k ? -sin(t * PI) * 0.09 : 0)), c); }
  for (let i = 0; i < n; i++) { const x = -0.92 + i * (1.84 / (n - 1)), snap = gone.has(i), top = snap ? R.r(0.2, 0.5) : 1.06, bx = R.r(-0.015, 0.015) * (v + 1) + (v === 2 && i > 6 ? 0.07 : 0), bz = R.r(-0.02, 0.02) * (v + 1);
    B.add('iron', rod([[x, 0.05, 0], [x + bx * 0.4, top * 0.55, bz * 0.3], [x + bx, top, bz]], 0.012, hi ? 14 : 2, hi ? 8 : 3, 0.02), c);
    if (!snap) { B.add('iron', turn([[0.012, 0], [0.022, 0.012], [0.012, 0.028], [0.03, 0.065], [0.016, 0.11], [0, 0.17]], hi ? 8 : 4, hi ? (a, y, r) => [r * (0.55 + 0.45 * abs(cos(a))), y] : null, hi ? 2 : 1).scale(1, 1, 0.6).translate(x + bx, top - 0.01, bz), c);
      if (hi) { for (const y of [0.16, 0.86]) B.add('iron', rivet(0.009, x, y, 0.014, 0, 0, 1), 0x7a5a44); if (i % 2 === 0 && i < n - 1) for (const d of [-1, 1]) B.add('iron', scroll(x + 0.0767 + d * 0.035, 0.76, 0.038, 1.4, PI / 2, d, 0.006, 24, 5), c); B.add('iron', ring(0.017, 0.006, 0.5, 14, 6).translate(x + bx * 0.35, 0, bz * 0.3), c); } } }
  for (const s of [-1, 1]) { B.add('iron', at(rbox(0.055, 1.12, 0.055, 0.008, hi ? [3, 30, 3] : [1, 1, 1], hi ? 0.003 : 0, s), s * 0.99, 0.54, 0), c); B.add('iron', turn([[0.04, 0], [0.045, 0.025], [0.02, 0.04], [0.042, 0.08], [0.028, 0.115], [0, 0.135]], hi ? 24 : 5).translate(s * 0.99, 1.09, 0), c); B.add('stone', at(rock(R, 0.13, 0.09, 0.11, hi ? 8 : 1, 9), s * 0.99, 0.03, 0), 0x67605a); }
  for (let i = 0; i < (hi ? 6 : 2); i++) B.add('snow', snowCap(R, R.r(-0.9, 0.9), -0.015, R.r(-0.05, 0.05), R.r(0.18, 0.32), R.r(0.1, 0.16), R.r(0.04, 0.09), null, hi ? 30 : 8, hi ? 6 : 1), SNOW);
  return B.done();
}

export const stump = (seed = 0) => stumpQ(seed, 1), barrel = (seed = 0) => barrelQ(seed, 1), lamp = (seed = 0) => lampQ(seed, 1), bench = (seed = 0) => benchQ(seed, 1), cart = (seed = 0) => cartQ(seed, 1), rail = (seed = 0) => railQ(seed, 1);
const FAR = { stump: stumpQ, barrel: barrelQ, lamp: lampQ, bench: benchQ, cart: cartQ, rail: railQ };
export const far = (name, seed = 0) => FAR[name](seed, 0);

// ---------- qab-qacaq ----------
// açıq qab: xarici + daxili divar bir profildə
const vessel = (r0, r1, h, t, nu = 40) => turn([[0, 0.004], [r0 * 0.9, 0], [r0, 0.012], [r0 + (r1 - r0) * 0.3 + 0.004, h * 0.3], [r1, h - 0.008], [r1 + 0.005, h - 0.002], [r1 - 0.001, h + 0.004], [r1 - t, h], [r0 - t + 0.002, 0.018], [0, 0.016]], nu, (a, y, r) => [r * (1 + noise(cos(a) * 2, sin(a) * 2, y * 20 + r0 * 99) * 0.025), y], 3);
export function pots(seed = 0) {
  const R = rng(seed * 41 + 6), B = new Bag();
  [[-0.18, 0, 0.11, 0.14, 0.16, 0x4a4643], [0.17, 0.05, 0.09, 0.1, 0.1, 0x6b5040], [0.02, -0.2, 0.07, 0.1, 0.07, 0x7a746c]].forEach(([x, z, r0, r1, h, c], i) => { const col = iron(c, i + seed); B.add('metal', vessel(r0, r1, h, 0.008, 48).translate(x, 0, z), col); for (const s of [-1, 1]) B.add('metal', sweep([[x + s * r1 * 0.97, h - 0.045, z - 0.03], [x + s * (r1 + 0.04), h - 0.035, z - 0.02], [x + s * (r1 + 0.04), h - 0.035, z + 0.02], [x + s * r1 * 0.97, h - 0.045, z + 0.03]], 0.006, 16, 6), col).add('metal', rivet(0.007, x + s * r1, h - 0.046, z + 0.03, s, 0, 0.2), col).add('metal', rivet(0.007, x + s * r1, h - 0.046, z - 0.03, s, 0, -0.2), col); });
  const lid = turn([[0.145, 0], [0.147, 0.008], [0.12, 0.022], [0.07, 0.036], [0.025, 0.04], [0.016, 0.055], [0.028, 0.07], [0, 0.076]], 40, null, 2); B.add('metal', at(lid, 0.3, 0.07, -0.14, 0, 0.5, 1.0), iron(0x565049, 3));
  B.add('wood', rod([[-0.05, 0.012, 0.18], [0.1, 0.012, 0.22], [0.2, 0.014, 0.21]], 0.008, 14, 8), 0x80664a).add('wood', at(rock(R, 0.035, 0.008, 0.025, 4, 0, 0), 0.22, 0.012, 0.208), 0x80664a);
  return B.done();
}
export function bucket(seed = 0) {
  const B = new Bag(), c = iron([0x666a6c, 0x5e5248, 0x4f5656][seed % 3], seed);
  B.add('metal', vessel(0.14, 0.19, 0.36, 0.007, 64), c); for (const [r, y] of [[0.153, 0.07], [0.178, 0.27], [0.19, 0.362]]) B.add('metal', ring(r, 0.0075, y, 64), c);
  for (const s of [-1, 1]) B.add('metal', at(rbox(0.012, 0.07, 0.04, 0.004, [2, 6, 4]), s * 0.19, 0.33, 0), c).add('metal', rivet(0.01, s * 0.198, 0.315, 0, s, 0, 0), c);
  B.add('metal', sweep([[-0.195, 0.345, 0], [-0.2, 0.34, 0.08], [-0.1, 0.3, 0.2], [0, 0.295, 0.215], [0.1, 0.3, 0.2], [0.2, 0.34, 0.08], [0.195, 0.345, 0]], 0.006, 60, 8), c).add('wood', rod([[-0.05, 0.297, 0.214], [0, 0.295, 0.217], [0.05, 0.297, 0.214]], 0.015, 14, 12), 0x7a5e42);
  B.add('ice', turn([[0.172, 0.25], [0.1, 0.256], [0, 0.26]], 40, (a, y, r) => [r, y + noise(cos(a) * r * 30, sin(a) * r * 30, 1) * 0.006], 6), 0xaac8e0);
  return B.done();
}

// ---------- otaq ----------
export function stove() { // qapı +x-ə, boru -x-ə; köz çuxuru üstdən açıqdır (döşəmə .54, ağız .68)
  const B = new Bag(), c = iron(0x4e4a46, 2), dk = 0x171412, rust = iron(0x55473d, 9), doorA = 0.62;
  const prof = [[0.355, 0.14], [0.425, 0.165], [0.43, 0.19], [0.405, 0.2], [0.42, 0.225], [0.42, 0.245], [0.375, 0.27], [0.385, 0.3], [0.415, 0.4], [0.412, 0.49], [0.4, 0.52], [0.43, 0.575], [0.455, 0.6], [0.466, 0.622], [0.45, 0.632], [0.468, 0.645], [0.466, 0.672], [0.45, 0.684], [0.405, 0.686], [0.385, 0.672]];
  const front = (a) => abs(atan2(sin(a), cos(a)));
  B.add('metal', turn(prof, 80, (a, y, r) => [r + (y > 0.19 && y < 0.25 ? 0.005 * abs(sin(a * 36)) : 0), y], 2), c);
  // tökmə relyef: oval haşiyə, ləçəklər, yanlarda qıvrımlar (gövdəyə əyilmiş)
  const wrapA = (g, a0) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = a0 + p.getX(i) / 0.41, R0 = 0.388 + 0.028 * clamp((y - 0.3) / 0.1) - 0.006 * clamp((y - 0.45) / 0.07) + p.getZ(i); p.setXYZ(i, cos(a) * R0, y, -sin(a) * R0); } g.computeVertexNormals(); return g; };
  for (const a0 of [1.15, 2.2, 3.93, 5.13]) { const add = (g) => B.add('metal', wrapA(g, a0), 0x8a7c6c), oval = (rx, ry, r) => sweep(Array.from({ length: 24 }, (_, i) => V(cos((i / 24) * TAU) * rx, 0.4 + sin((i / 24) * TAU) * ry, 0.006)), r, 36, 6, true);
    add(oval(0.07, 0.085, 0.011)); add(oval(0.047, 0.062, 0.005));
    for (let i = 0; i < 8; i++) { const t = (i / 8) * TAU, L = i % 2 ? 0.032 : 0.048; add(sweep([V(0, 0.4, 0.012), V(cos(t) * L * 0.55, 0.4 + sin(t) * L * 0.55, 0.018), V(cos(t) * L, 0.4 + sin(t) * L, 0.006)], (u) => 0.002 + 0.01 * sin(PI * min(1, u * 0.85 + 0.08)), 6, 6)); }
    add(new THREE.SphereGeometry(0.015, 10, 6).translate(0, 0.4, 0.014));
    for (const d of [-1, 1]) for (const e of [-1, 1]) add(scroll(d * 0.115, 0.4 + e * 0.045, 0.036, 1.5, -e * PI / 2, d * e, 0.008, 20, 5).translate(0, 0, 0.006)); }
  B.add('metal', flip(turn([[0, 0.54], [0.2, 0.55], [0.3, 0.58], [0.345, 0.615], [0.385, 0.672]], 96, (a, y, r) => [r + noise(a * 20, y * 40, 0) * 0.004, y], 3)), (x, y) => [dk, 0x4a3328, sm(0.56, 0.68, y)]);
  B.add('metal', turn([[0, 0.14], [0.355, 0.14]], 48), c);
  for (const y of [0.155, 0.285, 0.55]) for (let i = 0; i < 24; i++) { const a = ((i + 0.5) / 24) * TAU, r = y < 0.2 ? 0.405 : y < 0.3 ? 0.383 : 0.418; B.add('metal', rivet(0.011, cos(a) * r, y, -sin(a) * r, cos(a), 0, -sin(a)), 0x78706a); }
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; B.add('metal', rivet(0.012, cos(a) * 0.427, 0.687, sin(a) * 0.427, 0, 1, 0), 0x78706a); }
  // ayaqlar: S əyrisi, pəncə
  for (let i = 0; i < 4; i++) { const a = PI / 4 + (i * PI) / 2, P = (r, y) => [cos(a) * r, y, -sin(a) * r];
    B.add('metal', sweep([P(0.3, 0.19), P(0.385, 0.14), P(0.37, 0.08), P(0.39, 0.04), P(0.435, 0.022)], (t, an) => (0.042 - 0.022 * sin(t * PI * 0.8)) * (1 + 0.12 * cos(an * 4)), 30, 16), c);
    B.add('metal', at(rock(rng(i), 0.05, 0.024, 0.042, 6, 0, 0), ...P(0.445, 0.022), 0, a), c);
    for (const d of [-0.035, 0, 0.035]) { const x = cos(a) * 0.475 - sin(a) * d, z = -sin(a) * 0.475 - cos(a) * d; B.add('metal', rivet(0.017, x, 0.008, z, cos(a), 0.6, -sin(a)), c); }
    const sc = scroll(0, 0, 0.05, 1.4, PI / 2, 1, 0.01, 24, 6); B.add('metal', at(sc, 0.345, 0.11, 0, 0, a), c); }
  // ocaq ağzı və açıq qapı (+x)
  const bent = (u, y, d) => { const a = u / 0.415; return V(cos(a) * (0.415 + d), y, -sin(a) * (0.415 + d)); };
  B.add('metal', sheet(16, 10, (u, w) => bent((u - 0.5) * 0.25, 0.3 + w * 0.17, 0.006), 0.006, () => 0x080605));
  const frame = [[-0.14, 0.29], [-0.145, 0.42], [-0.09, 0.485], [0, 0.5], [0.09, 0.485], [0.145, 0.42], [0.14, 0.29], [0, 0.282]].map(([u, y]) => bent(u, y, 0.016));
  B.add('metal', sweep(frame, (t, an) => 0.02 * (1 + 0.15 * cos(an * 4)), 90, 10, true), c);
  for (let i = -3; i <= 3; i++) B.add('metal', rod([bent(i * 0.033, 0.3, 0.02), bent(i * 0.033, 0.335, 0.026), bent(i * 0.033, 0.35, 0.018)], 0.007, 10, 6), rust);
  const door = new Bag(), dw = 0.27; // lokal: x 0..dw, qalınlıq z
  door.add('metal', sheet(36, 30, (u, w) => { const x = u * dw, y = w * 0.2, e = hypot((u - 0.5) * 2, (w - 0.5) * 2); return V(x, y * (1 + (w > 0.5 ? sin(u * PI) * 0.12 * (w - 0.5) * 2 : 0)), 0.01 * exp(-(((e - 0.62) / 0.08) ** 2)) + 0.014 * max(0, 1 - e * 2.6) + 0.007 * exp(-(((e - 0.38) / 0.07) ** 2)) * abs(cos(atan2(w - 0.5, u - 0.5) * 5))); }, 0.016, () => 0x46423e), undefined);
  door.add('metal', sweep([[0, 0, 0.008], [dw, 0, 0.008], [dw, 0.2, 0.008], [dw / 2, 0.225, 0.008], [0, 0.2, 0.008]].map((p) => V(...p)), 0.012, 80, 8, true), c);
  for (const [x, y] of [[0.02, 0.02], [dw - 0.02, 0.02], [0.02, 0.18], [dw - 0.02, 0.18]]) door.add('metal', rivet(0.011, x, y, 0.012, 0, 0, 1), 0x78706a);
  door.add('metal', rod([[dw - 0.04, 0.1, 0.01], [dw - 0.04, 0.1, 0.05], [dw - 0.02, 0.07, 0.06]], 0.009, 14, 8), 0x8a8078).add('metal', turn([[0, 0], [0.014, 0.006], [0.018, 0.02], [0, 0.04]], 16, null, 2).translate(dw - 0.02, 0.035, 0.06), 0x8a8078);
  const hinge = bent(-0.165, 0.29, 0.02), dg = door.done().metal; dg.rotateY(PI / 2 - 0.165 / 0.415 - doorA - 0.35); B.add('metal', dg.translate(hinge.x, 0.29, hinge.z));
  for (const y of [0.32, 0.45]) B.add('metal', rod([[hinge.x, y - 0.03, hinge.z], [hinge.x, y + 0.03, hinge.z]], 0.014, 8, 10, 0.1), 0x6a605a).add('metal', rivet(0.012, hinge.x, y + 0.032, hinge.z, 0, 1, 0), c);
  // kül siyirməsi
  B.add('metal', at(rbox(0.04, 0.066, 0.22, 0.008, [3, 6, 16], 0.002), 0.43, 0.212, 0), rust).add('metal', sweep([[0.445, 0.22, -0.05], [0.485, 0.215, -0.035], [0.485, 0.215, 0.035], [0.445, 0.22, 0.05]], 0.008, 30, 8), 0x8a8078);
  for (const z of [-0.085, 0.085]) B.add('metal', rivet(0.009, 0.452, 0.212, z, 1, 0, 0), c);
  // boru: arxadan çıxır, dirsək, yuxarı; bilərziklər və pərçimlər
  const px = -0.55, pipe = [[-0.36, 0.42, 0], [-0.46, 0.43, 0], [-0.53, 0.5, 0], [px, 0.62, 0], [px, 1.3, 0], [px, 2.2, 0], [px, 2.95, 0]];
  B.add('metal', sweep(pipe, (t, a) => 0.088 + noise(t * 60, cos(a) * 3, sin(a) * 3) * 0.002 + (abs(((t * 6) % 1) - 0.5) < 0.012 ? 0.004 : 0), 70, 20), rust);
  for (const y of [0.66, 1.12, 1.6, 2.1, 2.6]) { B.add('metal', ring(0.094, 0.008, y, 48).translate(px, 0, 0), c).add('metal', ring(0.093, 0.006, y + 0.03, 48).translate(px, 0, 0), c); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; B.add('metal', rivet(0.008, px + cos(a) * 0.09, y + 0.015, sin(a) * 0.09, cos(a), 0, sin(a)), 0x78706a); } }
  B.add('metal', ring(0.095, 0.022, 0, 32).rotateZ(PI / 2).translate(-0.415, 0.425, 0), c).add('metal', turn([[0.095, 2.86], [0.19, 2.88], [0.19, 2.9], [0.11, 2.93]], 48).translate(px, 0, 0), c);
  // tüstü çətiri (hood)
  const hood = [[0.625, 1.735], [0.635, 1.755], [0.615, 1.775], [0.56, 1.89], [0.5, 2.02], [0.43, 2.14], [0.445, 2.16], [0.42, 2.175]];
  const dents = (a, y, r) => [r * (1 + noise(cos(a) * 3, sin(a) * 3, y * 7) * 0.02 + 0.012 * pow(abs(cos(a * 4)), 30)), y];
  B.add('metal', turn(hood, 56, dents, 2), rust).add('metal', flip(turn(hood.map(([r, y]) => [r - 0.012, y]), 56, dents, 2)), dk);
  for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; B.add('metal', rivet(0.011, cos(a) * 0.624, 1.765, sin(a) * 0.624, cos(a), 0.4, sin(a)), 0x78706a); }
  for (const z of [-0.2, 0.2]) B.add('metal', rod([[-0.4, 2.02, z], [px, 2.3, z * 0.25]], 0.011, 6, 8), c);
  return B.done();
}
function flip(g) { const I = g.index.array, n = g.attributes.normal.array; for (let i = 0; i < I.length; i += 3) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; } for (let i = 0; i < n.length; i++) n[i] = -n[i]; return g; }

export function bed() { // 2.1 x 1.0; baş tərəf -x
  const B = new Bag(), c = iron(0x45403c, 4), brass = iron(0x7a6a4a, 6), R = rng(77);
  for (const e of [-1, 1]) { const x = e * 1.04, hd = e < 0, top = hd ? 1.14 : 0.88, low = hd ? 0.5 : 0.46, ph = hd ? 1.18 : 0.92;
    for (const s of [-1, 1]) { const z = s * 0.5; B.add('metal', turn([[0.042, 0], [0.045, 0.02], [0.028, 0.04], [0.03, 0.33], [0.046, 0.34], [0.046, 0.4], [0.03, 0.41], [0.028, ph - 0.05], [0.042, ph - 0.035], [0.03, ph - 0.018], [0.018, ph]], 24, null, 2).translate(x, 0, z), c).add('metal', turn([[0.018, 0], [0.04, 0.018], [0.047, 0.045], [0.036, 0.074], [0.012, 0.09], [0.014, 0.1], [0, 0.112]], 24, null, 3).translate(x, ph - 0.004, z), brass); }
    for (const y of [low, top]) B.add('metal', rod([[x, y, -0.5], [x, y + (y === top ? 0.05 : 0), 0], [x, y, 0.5]], 0.022, 36, 12), c);
    const n = 7; for (let i = 0; i < n; i++) { const z = -0.375 + i * 0.125, yt = top + 0.05 * (1 - (z / 0.5) ** 2); B.add('metal', rod([[x, low, z], [x, yt, z]], i === 3 ? 0.016 : 0.012, 6, 10), c); for (const y of [low + 0.035, yt - 0.035]) B.add('metal', ring(0.014, 0.008, y, 14, 6).translate(x, 0, z), brass); if (i !== 3) B.add('metal', turn([[0.012, -0.03], [0.024, 0], [0.012, 0.03]], 12, null, 3).translate(x, (low + yt) / 2, z), brass); }
    // qıvrımlar (yz müstəvisində)
    const h = top - low, my = (low + top) / 2; for (const s of [-1, 1]) for (const [dz, dy, r, d] of [[0.19, h * 0.22, h * 0.17, 1], [0.19, -h * 0.2, h * 0.17, -1], [0.43, 0, 0.055, 1]]) B.add('metal', scroll(s * dz, my + dy, r, 1.5, s > 0 ? PI : 0, d * s, 0.008, 36, 6).rotateY(PI / 2).translate(x, 0, 0), c);
    B.add('metal', ring(0.06, 0.009, 0, 32, 8).rotateZ(PI / 2).translate(x, my, 0), brass).add('metal', at(rock(R, 0.014, 0.03, 0.03, 5, 0, 0), x, my, 0), brass); }
  for (const s of [-1, 1]) B.add('metal', at(rbox(2.08, 0.07, 0.035, 0.008, [40, 3, 3], 0.002), 0, 0.365, s * 0.49), c);
  for (let i = 0; i < 9; i++) B.add('metal', rod([[-1, 0.385, -0.42 + i * 0.105], [0, 0.37, -0.42 + i * 0.105], [1, 0.385, -0.42 + i * 0.105]], 0.006, 20, 6), 0x5a534c);
  // döşək: düyməli tikiş
  const M = { w: 2.02, h: 0.19, d: 0.94, y: 0.5 }, btn = []; for (let i = 0; i < 8; i++) for (let j = 0; j < 4 - (i % 2); j++) btn.push([-0.875 + i * 0.25, -0.33 + j * 0.22 + (i % 2) * 0.11]);
  const puff = (x, z) => { let d = 0; for (const [a, b] of btn) { const l = hypot(x - a, z - b); if (l < 0.16) { d += 0.028 * exp(-((l / 0.045) ** 2)); const an = atan2(z - b, x - a); d += 0.006 * (1 - l / 0.16) * pow(abs(cos(an * 2 + 0.785)), 12); } } return d; };
  const stripe = (x, y, z) => { const t = ((z + y) * 16 + 100) % 1, s = fbm(x * 4, y * 4, z * 4); return [t < 0.16 ? 0x4a4650 : t < 0.24 ? 0x6e4a40 : 0x8c8172, 0x4a3c2c, sm(0.1, 0.55, s)]; };
  const mg = rbox(M.w, M.h, M.d, 0.06, [88, 4, 44], 0.004, 3, 7), p = mg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (y > 0.02) p.setY(i, y - puff(x, z) * (y / (M.h / 2)) - exp(-(((x + 0.2) / 0.6) ** 2 + (z / 0.35) ** 2)) * 0.012); } mg.computeVertexNormals(); B.add('cloth', mg.translate(0, M.y, 0), (x, y, z) => stripe(x, y - M.y, z));
  for (const [a, b] of btn) if (abs(a + 0.76) > 0.2 || abs(b) > 0.3) B.add('cloth', at(rock(R, 0.018, 0.008, 0.018, 3, 0, 0), a, M.y + M.h / 2 - puff(a, b) + 0.004, b), 0x3a3028);
  // kənar tikiş boruları
  for (const y of [0.052, -0.052]) { const pts = []; for (let i = 0; i < 48; i++) { const a = (i / 48) * TAU, ca = cos(a), sa = sin(a); pts.push(V(sign(ca) * pow(abs(ca), 0.16) * (M.w / 2 - 0.008), M.y + y * 1.25, sign(sa) * pow(abs(sa), 0.16) * (M.d / 2 - 0.008))); } B.add('cloth', sweep(pts, 0.011, 160, 6, true), 0x5e5348); }
  // yastıq
  for (const s of [1, -1]) B.add('cloth', grid(36, 48, (u, v) => { const X = (s > 0 ? u : 1 - u) * 2 - 1, Z = 1 - v * 2, k = pow(max(0, 1 - pow(abs(X), 4)) * max(0, 1 - pow(abs(Z), 4)), 0.45), head = exp(-((X * X) * 3 + Z * Z * 5)), wr = fbm(X * 3 + 5, Z * 5, s) * 0.018 + sin(atan2(Z, X) * 14 + noise(X * 4, Z * 4, 2) * 3) * 0.006 * sm(0.45, 0.85, hypot(X, Z)) * (1 - sm(0.9, 1.15, hypot(X, Z))), x = X * 0.21 * (1 - 0.07 * (1 - Z * Z)), z = Z * 0.33 * (1 - 0.06 * (1 - X * X)); return [-0.76 + x, 0.622 + (s > 0 ? k * (0.095 - head * 0.045 + wr) : -k * 0.028), z]; }), (x, y, z) => [0xb4a894, 0x6e5e48, sm(0.0, 0.5, fbm(x * 8, y * 8, z * 8))]);
  const seam = []; for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU, ca = cos(a), sa = sin(a), X = sign(ca) * pow(abs(ca), 0.25), Z = sign(sa) * pow(abs(sa), 0.25); seam.push(V(-0.76 + X * 0.21 * (1 - 0.07 * (1 - Z * Z)), 0.622, Z * 0.33 * (1 - 0.06 * (1 - X * X)))); } B.add('cloth', sweep(seam, 0.006, 160, 6, true), 0x7a6c58);
  return B.done();
}

export function blanket() { // this.blanket ilə eyni lokal koordinat: 1.5 x 1.08
  const B = new Bag(), PX = [0x5a3428, 0x3f3a36, 0x6b4a30, 0x42302e, 0x4a4438, 0x57291f, 0x35393e], nx = 7, nz = 5;
  const P = (u, v) => { const x = (u - 0.5) * 1.5, z = (0.5 - v) * 1.08, side = max(0, abs(z) - 0.4), body = exp(-((z / 0.37) ** 4)) * (0.215 + 0.07 * exp(-(((x + 0.45) / 0.3) ** 2)) + 0.05 * exp(-(((x - 0.72) / 0.12) ** 2)));
    const legs = -0.035 * exp(-((z / 0.05) ** 2)) * sm(0, 0.4, x), qu = abs(sin(u * nx * 2 * PI)), qv = abs(sin(v * nz * 2 * PI)), puff = pow(min(qu, qv), 0.35) * 0.016;
    const fold = noise(x * 5 + 3, z * 9, 1) * 0.018 + sin(x * 9 + z * 14) * 0.008 + sin(z * 30 + x * 5) * 0.003 + pow(abs(noise(x * 3.2 + z * 6, z * 3 - x * 2, 4)), 0.6) * 0.02;
    const drop = side * 2.4, wave = sm(0, 0.1, side) * sin(x * 19 + noise(x * 4, z, 0) * 3) * 0.03;
    // baş ucunda qatlanmış kənar
    const turnUp = exp(-(((u - 0.06) / 0.05) ** 2)) * 0.035;
    return V(x + noise(z * 7, x * 3, 8) * 0.012, body + legs + puff + fold + turnUp - drop + (side ? noise(x * 13, 0, 0) * 0.025 * side * 10 : 0), z + sign(z) * wave * 1.0); };
  B.add('cloth', sheet(96, 70, P, 0.022, (u, v, back) => { const i = min(nx - 1, floor(u * nx)), j = min(nz - 1, floor(v * nz)); C.set(back ? 0x3a2a24 : PX[(i * 3 + j * 5 + ((i * j) % 3)) % PX.length]); const w = (i + j) % 3 === 0 ? ((u * 90) % 1 < 0.3 ? 0.7 : 1) : (i + j) % 3 === 1 ? ((u * 60) % 1 < 0.5 !== (v * 45) % 1 < 0.5 ? 0.82 : 1) : 1; const q = min(abs(u * nx * 2 - round(u * nx * 2)), abs(v * nz * 2 - round(v * nz * 2))); return C.multiplyScalar(w * (q < 0.05 ? 0.6 : 1) * (0.9 + noise(u * 70, v * 50, 3) * 0.14)).getHex(); }));
  // tikiş ilmələri yamaq sərhədlərində
  const R = rng(5), stitch = (u0, v0, u1, v1, n) => { for (let i = 0; i < n; i++) { const t = (i + 0.2) / n, t2 = (i + 0.65) / n, a = P(u0 + (u1 - u0) * t, v0 + (v1 - v0) * t), b = P(u0 + (u1 - u0) * t2, v0 + (v1 - v0) * t2); a.y += 0.012; b.y += 0.012; B.add('cloth', sweep([a, b], 0.0028, 2, 4), 0xa8946e); } };
  for (let i = 1; i < nx; i++) stitch(i / nx + 0.006, 0.02, i / nx + 0.006, 0.98, 36);
  for (let j = 1; j < nz; j++) stitch(0.01, j / nz + 0.008, 0.99, j / nz + 0.008, 50);
  for (const v of [0, 1]) B.add('cloth', sweep(Array.from({ length: 40 }, (_, i) => P(i / 39, v)), 0.018, 160, 8), 0x2e211c);
  for (const u of [0, 1]) B.add('cloth', sweep(Array.from({ length: 30 }, (_, i) => P(u, i / 29)), 0.018, 100, 8), 0x2e211c);
  for (let i = 0; i < 90; i++) { const a = P(R(), i % 2); B.add('cloth', sweep([a, a.clone().add(V(R.r(-0.01, 0.01), -R.r(0.02, 0.06), R.r(-0.01, 0.01)))], (t) => 0.003 * (1 - t * 0.8), 2, 4), 0x4a3428); }
  return B.done();
}

export function shelf() { // lövhə y 1.30-1.35; divar -z tərəfdə (z=-.15)
  const B = new Bag(), c = iron(0x3f3a36, 8), R = rng(21);
  const g = rbox(1.3, 0.05, 0.3, 0.008, [90, 3, 20], 0.003, 5, 25), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); if (p.getY(i) > 0) p.setY(i, p.getY(i) - 0.003 * pow(abs(sin((z + noise(x * 3, z * 9, 0) * 0.025) * 90)), 8)); p.setY(i, p.getY(i) - (1 - (x / 0.65) ** 2) * 0.008); } g.computeVertexNormals();
  B.add('wood', g.translate(0, 1.325, 0), (x, y, z) => [0x6a5442, 0x221a14, sm(-0.3, 0.5, fbm(x * 4, y * 20, z * 40))]);
  for (const s of [-1, 1]) { const x = s * 0.5, M = (q) => B.add('metal', q.rotateY(-PI / 2).translate(x, 0, 0), c); M(rod([[-0.138, 1.3, 0], [0.11, 1.295, 0]], 0.012, 10, 8)); M(rod([[-0.138, 1.31, 0], [-0.138, 1.07, 0]], 0.012, 10, 8)); M(rod([[-0.135, 1.09, 0], [-0.04, 1.17, 0], [0.09, 1.285, 0]], 0.01, 20, 8)); M(scroll(-0.072, 1.232, 0.052, 1.6, PI, 1, 0.007)); for (const y of [1.1, 1.26]) B.add('metal', rivet(0.012, x, y, -0.126, 0, 0, 1), 0x78706a); }
  [[-0.4, 0x7c766c], [0.15, 0x6a4a3c], [0.4, 0x55606a]].forEach(([x, col], i) => { const y = 1.343, w = iron(col, i * 4); B.add('metal', vessel(0.05, 0.068, 0.11, 0.006, 40).translate(x, y, 0.02), w); const a = R() * TAU, h = sweep([[0.062, 0.085, 0], [0.1, 0.082, 0], [0.108, 0.055, 0], [0.09, 0.03, 0], [0.055, 0.028, 0]], 0.0085, 26, 8); B.add('metal', at(h, x, y, 0.02, 0, a), w).add('metal', ring(0.069, 0.0035, 0.108, 40, 6).translate(x, y, 0.02), 0x2a2624); });
  B.add('metal', vessel(0.09, 0.12, 0.035, 0.006, 48).translate(-0.12, 1.342, 0), iron(0x8a8276, 2)).add('metal', rod([[-0.2, 1.36, 0.06], [-0.11, 1.357, 0.02], [-0.03, 1.375, -0.05]], 0.006, 16, 8), 0x9a948a).add('metal', at(rock(R, 0.022, 0.006, 0.016, 4, 0, 0), -0.21, 1.36, 0.064), 0x9a948a);
  return B.done();
}

export function door() { // keçə pərdə 0.72 x 2.1, xy müstəvisində, +z-yə baxır
  const B = new Bag(), W = 0.72, o = 11;
  const P = (u, w) => { const d = 1 - w, bot = d > 0.85 ? (abs(noise(u * 9, o, 0)) * 0.11 + abs(noise(u * 31, 0, o)) * 0.04) * sm(0.85, 1, d) : 0, g = 1 - sm(0, 0.12, d) * 0.04; return V((u - 0.5) * W * g + noise(d * 5, u * 2, 3) * 0.014 * d, 2.1 - d * (2.08 - bot) - abs(sin(u * PI * 6)) * 0.018 * (1 - sm(0, 0.15, d)), sin(u * PI * 9 + noise(u * 3, d * 1.5, o) * 2.5) * (0.02 + 0.03 * d) + fbm(u * 5, d * 9, o) * 0.028); };
  const hole = [[0.3, 0.55, 0.045], [0.72, 0.22, 0.07], [0.62, 0.8, 0.025]];
  B.add('rag', sheet(60, 100, P, 0.016, (u, w) => { for (const [a, b, r] of hole) { const l = hypot((u - a) * W, (w - b) * 2.1); if (l < r * (1 + noise(u * 40, w * 100, 0) * 0.5)) return 0x0b0806; } C.set(0x55463a); C.multiplyScalar(0.78 + noise(u * 80, w * 220, 1) * 0.2 + fbm(u * 4, w * 9, 6) * 0.45); if (w < 0.15) C.multiplyScalar(0.5 + w * 3.3); return C.getHex(); }));
  // yamaqlar və iri tikişlər
  const R = rng(61); for (const [u, w, sw, sh, col] of [[0.66, 0.6, 0.3, 0.13, 0x3f4038], [0.3, 0.3, 0.36, 0.11, 0x62432f], [0.35, 0.78, 0.22, 0.08, 0x46362c]]) { const Q = (a, b, k) => P(u + (a - 0.5) * sw, w + (b - 0.5) * sh).add(V(0, 0, k)); B.add('rag', sheet(14, 14, (a, b) => Q(a, b, 0.015), 0.008, () => col));
    for (let i = 0; i < 28; i++) { const e = i % 4, t = (floor(i / 4) + 0.5) / 7, a = e < 2 ? t : e - 2, b = e < 2 ? e : t; B.add('rag', sweep([Q(a + (e < 2 ? 0 : -0.07), b + (e < 2 ? -0.09 : 0), 0.023), Q(a + (e < 2 ? R.r(-0.03, 0.03) : 0.07), b + (e < 2 ? 0.09 : R.r(-0.03, 0.03)), 0.023)], 0.0035, 3, 4), 0xa08c6a); } }
  for (const u of [0.012, 0.988]) B.add('rag', sweep(Array.from({ length: 24 }, (_, i) => P(u, i / 23)), 0.012, 110, 8), 0x2b211a);
  for (let i = 0; i < 90; i++) { const u = R(), p = P(u, 0); B.add('rag', sweep([p, p.clone().add(V(R.r(-0.01, 0.01), -min(p.y, R.r(0.015, 0.06)), R.r(-0.01, 0.01)))], (t) => 0.003 * (1 - t * 0.8), 2, 4), 0x4a3a2e); }
  B.add('iron', rod([[-0.44, 2.14, 0], [0, 2.133, 0], [0.44, 2.14, 0]], 0.016, 30, 10), 0x4a4542);
  for (let i = 0; i < 8; i++) { const u = 0.04 + i * 0.131, p = P(u, 1); B.add('iron', ring(0.03, 0.005, 0, 24, 6).rotateZ(PI / 2).translate(p.x, 2.122, 0), 0x6a625c).add('rag', sweep([[p.x, 2.098, 0], [p.x, p.y - 0.02, p.z + 0.008]], 0.007, 4, 6), 0x3a2e24); }
  for (const s of [-1, 1]) B.add('iron', at(turn([[0.016, 0], [0.03, 0.018], [0.02, 0.04], [0, 0.055]], 16, null, 3), s * 0.44, 2.14, 0, 0, 0, -s * PI / 2), 0x6a625c);
  return B.done();
}
