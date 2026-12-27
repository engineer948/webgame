// Maşınlar riyazi səthlərdən qurulur (hərəsi ~20 min üçbucaq): fayl yoxdur, marka yoxdur.
// Yeni maşın üçün TYPES-a bir sətir əlavə et.
import * as THREE from 'three';
import { surface, finish, merge, tube, ball, partsMaterial, Q, seg } from './shape.js';
export const RIDE = 0.62;       // kuzov mərkəzinin yerdən hündürlüyü
export const MAN_SCALE = 1.7;   // personajı real boya gətirir
// l uzunluq, w en, belt/roof hündürlük, cab: [ön şüşə altı, dam önü, dam arxası, arxa şüşə altı] (z, metr), axle: ön/arxa ox
export const TYPES = {
  classic: { name: 'Köhnə sedan', l: 4.1, w: 1.64, belt: 0.92, roof: 1.42, hood: 0.86, trunk: 0.88, cab: [0.74, 0.3, -0.85, -1.22], axle: [1.24, -1.18], r: 0.31, power: 0.72, top: 0.75, soft: 0.35, spokes: 0 },
  sedan: { name: 'Sedan', l: 4.78, w: 1.86, belt: 0.95, roof: 1.44, hood: 0.86, trunk: 0.96, cab: [1.02, 0.18, -0.95, -1.72], axle: [1.45, -1.42], r: 0.345, power: 1, top: 1, soft: 1, spokes: 10 },
  hatch: { name: 'Hetçbek', l: 4.1, w: 1.78, belt: 0.95, roof: 1.49, hood: 0.88, trunk: 0.95, cab: [0.92, 0.2, -1.4, -1.86], axle: [1.28, -1.28], r: 0.33, power: 0.9, top: 0.88, soft: 1, spokes: 5 },
  suv: { name: 'Cip', l: 4.85, w: 1.97, belt: 1.17, roof: 1.82, hood: 1.1, trunk: 1.15, cab: [0.9, 0.32, -1.85, -2.2], axle: [1.46, -1.44], r: 0.4, power: 0.95, top: 0.92, soft: 0.65, spokes: 6 },
  coupe: { name: 'Drift kupe', l: 4.5, w: 1.88, belt: 0.86, roof: 1.27, hood: 0.78, trunk: 0.9, cab: [0.72, -0.1, -0.72, -1.72], axle: [1.36, -1.26], r: 0.34, power: 1.25, top: 1.15, soft: 1.1, spokes: 5, spoiler: true },
  cab: { name: 'Taksi', l: 4.55, w: 1.82, belt: 1.05, roof: 1.78, hood: 1.0, trunk: 1.04, cab: [0.98, 0.42, -1.5, -1.8], axle: [1.42, -1.36], r: 0.35, power: 0.9, top: 0.85, soft: 0.75, spokes: 8, sign: true },
};
TYPES.police = { ...TYPES.sedan, name: 'Polis', power: 1.12, top: 1.08, police: true };
const DARK = 0x0c0d0f, CHROME = 0xd6dade, GLASS = 0x0a1014, lerp = (a, b, t) => a + (b - a) * t;
const curve = (k) => (z) => { if (z <= k[0][0]) return k[0][1]; for (let i = 1; i < k.length; i++) if (z <= k[i][0]) { const t = (z - k[i - 1][0]) / (k[i][0] - k[i - 1][0]); return lerp(k[i - 1][1], k[i][1], t * t * (3 - 2 * t)); } return k.at(-1)[1]; };
const mats = { parts: partsMaterial(), head: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2d8, emissiveIntensity: 0.4, roughness: 0.1 }), glass: new THREE.MeshPhysicalMaterial({ color: GLASS, metalness: 0.55, roughness: 0.045 }), clear: new THREE.MeshPhysicalMaterial({ color: 0x1a262c, metalness: 0.3, roughness: 0.04, transparent: true, opacity: 0.42 }), red: new THREE.MeshStandardMaterial({ color: 0x7a0a10, emissive: 0xff1020 }), blue: new THREE.MeshStandardMaterial({ color: 0x0a1c7a, emissive: 0x1040ff }), sign: new THREE.MeshStandardMaterial({ color: 0xffd24a, emissive: 0xffb020, roughness: 0.4 }), tail: new THREE.MeshStandardMaterial({ color: 0x8c0d0a, emissive: 0xff1c10, emissiveIntensity: 0.3, roughness: 0.12 }) }, paints = new Map(), cache = new Map();
mats.brake = mats.tail.clone();
// Yazılar: "POLİS" qapıda və kapotda, "TAKSİ" damda
function label(text, fg, bg) { const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d'); if (bg) { g.fillStyle = bg; g.fillRect(0, 0, 512, 128); } g.fillStyle = fg; g.font = '800 104px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 70); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
const text = {}; const decal = (k, ...a) => (text[k] ??= new THREE.MeshStandardMaterial({ map: label(...a), transparent: !a[2], alphaTest: a[2] ? 0 : 0.5, roughness: 0.4, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: a[2] ? label(...a) : null, emissiveIntensity: 0 }));
export const flash = (t) => { const a = Math.floor(t * 7) % 2; mats.red.emissiveIntensity = a ? 14 : 0.3; mats.blue.emissiveIntensity = a ? 0.3 : 16; };
export const setLights = (night) => { if (text.taxi) text.taxi.emissiveIntensity = 0.15 + night * 1.6; mats.head.emissiveIntensity = 0.4 + night * 6; mats.tail.emissiveIntensity = 0.3 + night * 2.2; mats.brake.emissiveIntensity = 5; };
const paint = (c) => { if (!paints.has(c)) paints.set(c, new THREE.MeshPhysicalMaterial({ color: c, metalness: 0.3, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.03, side: THREE.DoubleSide })); return paints.get(c); };

export const DETAIL = [0.45, 1, 2.5]; // uzaq, orta, yaxın
export function geometry(id, level = 1) {
  const key = id + level; if (cache.has(key)) return cache.get(key); Q.k = DETAIL[level]; const fine = level === 2;
  const t = TYPES[id], W = t.w / 2, F = t.l / 2, [c0, c1, c2, c3] = t.cab, k = t.soft, Y = (y) => y - RIDE;
  const top = curve([[-F, t.trunk - 0.1 - 0.05 * k], [-F + 0.16, t.trunk - 0.01], [c3, t.belt], [c0, t.belt], [F - 0.7, t.hood], [F - 0.16, t.hood - 0.05 - 0.04 * k], [F, t.hood - 0.13 - 0.07 * k]]), low = curve([[-F, 0.36], [-F + 0.4, 0.2], [F - 0.4, 0.19], [F, 0.27]]);
  const wide = (z) => { const e = Math.max(0, (Math.abs(z) - (F - 0.62)) / 0.62); let w = W * (1 - 0.17 * k * e ** 2.2); for (const a of t.axle) w += 0.022 * k * Math.exp(-((z - a) ** 2) / 0.13); return w; };
  const X = [0, 0.5, 0.82, 0.93, 0.985, 1, 0.985, 0.95, 0.84], cat = (a, q) => { const x = q * (a.length - 1), i = Math.min(a.length - 2, Math.floor(x)), f = x - i, p0 = a[Math.max(0, i - 1)], p1 = a[i], p2 = a[i + 1], p3 = a[Math.min(a.length - 1, i + 2)]; return 0.5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f ** 3); };
  const at = (z, s) => { const q = Math.abs(s), T = top(z), L = low(z), h = T - L; return [Math.sign(s) * cat(X, q) * wide(z), Y(cat([T + 0.028, T + 0.02, T, T - 0.035, T - 0.12, L + h * 0.5, L + h * 0.2, L + 0.03, L], q)), z]; };
  const Ra = t.r * 1.16, body = surface((u, v) => at(lerp(-F, F, u), lerp(-1, 1, v)), 104, 44, { flip: true, keep: (p) => { // təkər yuvaları kəsilir, kənarları dəqiq dairəyə oturur
    const out = new Array(p.length / 3).fill(false); for (let i = 0; i < out.length; i++) if (Math.abs(p[i * 3]) > W * 0.6) for (const a of t.axle) { const dz = p[i * 3 + 2] - a, dy = p[i * 3 + 1] - Y(t.r), d = Math.hypot(dz, dy); if (d < Ra) { out[i] = true; const m = Ra / (d || 1); if (d > Ra * 0.55) { p[i * 3 + 2] = a + dz * m; p[i * 3 + 1] = Y(t.r) + dy * m; } } } return out; } });
  const cap = (s) => (v, h) => { const z = s * F, T = top(z) - 0.02, L = low(z) + 0.01, r = h * 2 - 1, edge = 1 - 0.09 * k * Math.abs(r) ** 4, x = v * 2 - 1; return [x * wide(z) * 0.975 * edge, Y(lerp(L, T + 0.028 * (1 - x * x), h)), z + s * 0.075 * (1 - x ** 4) * (1 - 0.5 * r * r)]; };
  const P = [body], D = [], G = [], DR = [], paintSheet = (f, holes, h0, h1, o) => { if (!fine) return paintAdd(sub(f, 0, 1, 0, 1, o)); let u = 0; for (const [a, b] of [...holes, [1, 1]]) { if (a > u) paintAdd(sub(f, u, a, 0, 1, o)); if (b > a) { paintAdd(sub(f, a, b, 0, h0, o)); paintAdd(sub(f, a, b, h1, 1, o)); } u = b; } }, paintAdd = (g) => P.push(g), add = (g, hex, m, r) => D.push(finish(g, hex, m, r));
  const face = (s, x0, x1, h0, h1, off, n = 14) => { const f = cap(s); return surface((u, v) => f(lerp(x0, x1, u) * 0.5 + 0.5, lerp(h0, h1, v)), n, 6, { flip: s < 0, offset: off }); };
  const side = (z0, z1, s0, s1, off, nu = 10, nv = 10) => surface((u, v) => at(lerp(z0, z1, u), lerp(s0, s1, v)), nu, nv, { flip: true, offset: off });
  paintAdd(face(1, -1, 1, 0, 1, 0, 18)); paintAdd(face(-1, -1, 1, 0, 1, 0, 18)); add(new THREE.BoxGeometry(t.w * 0.8, 0.05, t.l * 0.9).translate(0, Y(0.24), 0), DARK, 0, 0.9);

  // salon: şüşələr, dirəklər, dam
  const wb = W * 0.9, wr = W * 0.7, B = Y(t.belt - 0.01), R = Y(t.roof), hw = (h) => lerp(wb, wr, h ** 1.35), fr = (h) => lerp(c0, c1, h) - 0.03 * Math.sin(h * Math.PI), re = (h) => lerp(c3, c2, h) - 0.05 * k * Math.sin(h * Math.PI), yy = (h) => lerp(B, R - 0.02, h);
  const glassSide = (s) => (u, h) => [s * hw(h), yy(h), lerp(re(h), fr(h), u)], glassFront = (v, h) => { const x = v * 2 - 1; return [x * hw(h), yy(h), fr(h) + 0.1 * k * (1 - x * x) * (1 - h * 0.6)]; }, glassRear = (v, h) => { const x = v * 2 - 1; return [x * hw(h), yy(h), re(h) - 0.07 * k * (1 - x * x) * (1 - h * 0.6)]; };
  const sub = (f, u0, u1, v0, v1, o) => surface((u, v) => f(lerp(u0, u1, u), lerp(v0, v1, v)), 10, 8, o), pane = (g) => G.push(g);
  for (const s of [1, -1]) { const f = glassSide(s), fl = { flip: s > 0 ? false : true }; paintSheet(f, [[0.08, 0.475], [0.515, 0.94]], 0.1, 0.9, fl); pane(sub(f, 0.08, 0.475, 0.1, 0.9, { ...fl, offset: 0.006 })); pane(sub(f, 0.515, 0.94, 0.1, 0.9, { ...fl, offset: 0.006 })); add(sub(f, 0.06, 0.95, 0.045, 0.085, { ...fl, offset: 0.009 }), CHROME, 1, 0.2);
    paintAdd(tube([0, 0.25, 0.5, 0.75, 1].map((h) => [s * hw(h), yy(h), fr(h)]), 0.03)); paintAdd(tube([0, 0.25, 0.5, 0.75, 1].map((h) => [s * hw(h), yy(h), re(h)]), 0.045)); paintAdd(tube([0, 0.33, 0.66, 1].map((u) => [s * wr, R - 0.022 + 0.02 * Math.sin(u * Math.PI), lerp(c2, c1, u)]), 0.034)); }
  paintSheet(glassFront, [[0.04, 0.96]], 0.05, 0.95, {}); pane(sub(glassFront, 0.04, 0.96, 0.05, 0.95, { offset: 0.007 })); paintSheet(glassRear, [[0.07, 0.93]], 0.1, 0.92, { flip: true }); pane(sub(glassRear, 0.07, 0.93, 0.1, 0.92, { flip: true, offset: 0.007 }));
  paintAdd(surface((u, v) => { const x = v * 2 - 1; return [x * wr, R - 0.012 + 0.045 * (1 - x * x) + 0.02 * Math.sin(u * Math.PI), lerp(c2 - 0.03, c1 + 0.03, u)]; }, 14, 18)); add(tube([[-0.35 * W, B + 0.03, fr(0.05) + 0.09], [0.12 * W, B + 0.05, fr(0.1) + 0.09]], 0.008, 8, 6), DARK, 0, 0.6);

  // ön və arxa hissə
  const H = [], T2 = [];
  add(face(1, -0.52, 0.52, 0.5, 0.78, 0.004), DARK, 0.2, 0.35); for (let i = 0; i < 4; i++) add(face(1, -0.5, 0.5, 0.53 + i * 0.065, 0.545 + i * 0.065, 0.014), CHROME, 1, 0.22);
  add(face(1, -0.66, 0.66, 0.05, 0.27, 0.005), DARK, 0, 0.75); add(face(1, -0.17, 0.17, 0.31, 0.45, 0.018), 0xf4f4f0, 0, 0.4); add(face(-1, -0.17, 0.17, 0.33, 0.47, 0.018), 0xf4f4f0, 0, 0.4); for (const s of [1, -1]) for (let i = 0; i < 6; i++) add(face(s, -0.13 + i * 0.045, -0.105 + i * 0.045, s > 0 ? 0.345 : 0.365, s > 0 ? 0.415 : 0.435, 0.021, 1), 0x15181c, 0, 0.5);
  add(face(-1, -0.75, 0.75, 0.02, 0.2, 0.006), DARK, 0, 0.75);
  for (const s of [1, -1]) {
    const m = (a, b) => (s > 0 ? [a, b] : [-b, -a]);
    if (k < 0.5) { const e = cap(1)(0.5 + s * 0.36, 0.64); add(new THREE.CylinderGeometry(0.105, 0.105, 0.04, seg(28, 8)).rotateX(Math.PI / 2).translate(e[0], e[1], e[2] + 0.005), CHROME, 1, 0.15); H.push(ball(0.088, 0.088, 0.03, e[0], e[1], e[2] + 0.02)); }
    else { add(face(1, ...m(0.56, 0.99), 0.54, 0.86, 0.004), 0x14181c, 0.6, 0.1); H.push(face(1, ...m(0.6, 0.74), 0.6, 0.79, 0.011), face(1, ...m(0.78, 0.92), 0.6, 0.79, 0.011), face(1, ...m(0.58, 0.98), 0.83, 0.86, 0.012)); const q = side(F - 0.3, F - 0.01, ...(s > 0 ? [0.4, 0.56] : [-0.56, -0.4]), 0.004); add(q, 0x14181c, 0.6, 0.1); }
    T2.push(face(-1, ...m(0.52, 0.98), 0.62, 0.86, 0.009), side(-F + 0.01, -F + 0.24, ...(s > 0 ? [0.42, 0.56] : [-0.56, -0.42]), 0.006)); add(face(-1, ...m(0.5, 1), 0.59, 0.89, 0.004), DARK, 0.3, 0.2);
    add(new THREE.TorusGeometry(0.045, 0.012, seg(10, 5), seg(22, 8)).translate(s * W * 0.58, Y(0.3), -F - 0.06), CHROME, 1, 0.18); add(new THREE.CylinderGeometry(0.04, 0.04, 0.16, seg(18, 8), 1, true).rotateX(Math.PI / 2).translate(s * W * 0.58, Y(0.3), -F), 0x050505, 0.2, 0.8);
    // qapılar, dəstəklər, güzgülər, təkər yuvaları
    const mid = (c1 + c2) / 2, line = (z) => add(side(z - 0.004, z + 0.004, ...(s > 0 ? [0.36, 0.9] : [-0.9, -0.36]), 0.0025, 1, 26), 0x08090a, 0, 0.9), z0 = Math.min(c0 - 0.02, t.axle[0] - Ra - 0.04), z2 = Math.max(c2 - 0.25, t.axle[1] + Ra + 0.03); line(z0); line(mid); line(z2);
    for (const z of [mid + 0.18, z2 + 0.15]) { const e = at(z, s * 0.52); add(tube([[e[0] + s * 0.004, e[1], z - 0.09], [e[0] + s * 0.03, e[1] + 0.004, z - 0.05], [e[0] + s * 0.03, e[1] + 0.004, z + 0.05], [e[0] + s * 0.004, e[1], z + 0.09]], 0.011, 16, 8), CHROME, 1, 0.22); }
    add(side(t.axle[1] + Ra + 0.02, t.axle[0] - Ra - 0.02, ...(s > 0 ? [0.84, 1] : [-1, -0.84]), 0.012, 20, 6), DARK, 0, 0.7);
    paintAdd(ball(0.105, 0.07, 0.06, s * (W + 0.1), B + 0.1, c0 - 0.28)); add(new THREE.CircleGeometry(1, seg(20, 8)).scale(0.085, 0.052, 1).rotateY(Math.PI).translate(s * (W + 0.1), B + 0.1, c0 - 0.342), 0xc8d4dc, 1, 0.03); add(tube([[s * wb, B + 0.04, c0 - 0.28], [s * (W + 0.06), B + 0.07, c0 - 0.28]], 0.016, 4, 8), DARK, 0, 0.6);
    for (const a of t.axle) { add(new THREE.CylinderGeometry(Ra, Ra, 0.3, seg(36, 8), 1, true).rotateZ(Math.PI / 2).translate(s * (W - 0.17), Y(t.r), a), 0x070708, 0, 1); add(new THREE.CircleGeometry(Ra, seg(32, 10)).rotateY(s * Math.PI / 2).translate(s * (W - 0.32), Y(t.r), a), 0x050506, 0, 1); }
  }
  // Qövs haşiyələri, kapot xətləri, ön dodaq, arxa diffuzor, silgilər
  for (const s of [1, -1]) {
    for (const a of t.axle) paintAdd(tube(Array.from({ length: 13 }, (_, i) => { const q = (-8 + i * (196 / 12)) * Math.PI / 180, z = a + Math.cos(q) * Ra, y = t.r + Math.sin(q) * Ra; let x = wide(z); for (let j = 0; j < 12; j++) { const e = at(z, 0.5 + j / 24); if (e[1] <= Y(y)) { x = Math.abs(e[0]); break; } } return [s * (x + 0.004), Y(y), z]; }), 0.02, 40, 8));
    const crease = []; for (let i = 0; i <= 8; i++) { const z = lerp(c0 + 0.1, F - 0.2, i / 8), e = at(z, s * lerp(0.075, 0.055, i / 8)); crease.push([e[0], e[1] - 0.004, z]); } paintAdd(tube(crease, 0.016, 28, 8));
    add(side(c0 + 0.06, F - 0.24, ...(s > 0 ? [0.232, 0.236] : [-0.236, -0.232]), 0.003, 30, 1), 0x08090a, 0, 0.9);
    add(tube([[s * W * 0.12, B + 0.03, fr(0.04) + 0.1], [s * W * 0.42 - 0.2, B + 0.06, fr(0.1) + 0.1], [s * W * 0.12 - 0.42, B + 0.07, fr(0.12) + 0.09]], 0.007, 12, 6), DARK, 0, 0.6);
    for (let i = 0; i < 3; i++) add(new THREE.BoxGeometry(0.012, 0.1, 0.26).translate(s * W * (0.12 + i * 0.14), Y(0.27), -F + 0.02), DARK, 0.1, 0.5);
  }
  add(surface((u, v) => { const x = u * 2 - 1, a = v * Math.PI * 2, z = F + 0.05 * (1 - x ** 4) - 0.09 * x * x * k; return [x * W * 0.88, Y(0.2) + Math.sin(a) * 0.014, z + Math.cos(a) * 0.075]; }, 28, 12, { flip: true }), DARK, 0.1, 0.4);
  if (id === 'coupe') { add(surface((u, v) => { const x = v * 2 - 1, z = lerp(c0 + 0.32, c0 + 0.85, u), e = at(z, 0)[1]; return [x * 0.24, e + 0.004 + 0.05 * Math.sin(u * Math.PI * 0.5) * (1 - x ** 4), z]; }, 14, 16), 0x141618, 0.3, 0.35); }
  if (fine) { // salon: şüşədən görünür
    const sx = W * 0.42, zs = c1 - 0.42, H0 = R - B, SEAT = 0x2a2522, seat = (x, z, w) => { add(new THREE.CapsuleGeometry(0.17, H0 * 0.42, 10, 28).scale(w, 1, 0.42).rotateX(-0.16).translate(x, B + H0 * 0.2, z), SEAT, 0, 0.7); add(ball(0.12, 0.075, 0.05, x, B + H0 * 0.66, z - 0.07), SEAT, 0, 0.7); add(tube([[x - 0.04, B + H0 * 0.42, z - 0.04], [x - 0.04, B + H0 * 0.62, z - 0.07]], 0.007, 4, 8), CHROME, 1, 0.2); };
    add(surface((u, v) => [lerp(-1, 1, v) * wb * 0.97, B + 0.046, lerp(c3 + 0.02, c0 - 0.02, u)], 6, 6), 0x0b0b0c, 0, 1); seat(sx, zs, 1.25); seat(-sx, zs, 1.25); if (c2 < zs - 0.7) for (const x of [-sx * 1.05, 0, sx * 1.05]) seat(x, zs - 0.85, 1.15);
    add(surface((u, v) => { const x = v * 2 - 1, a = u * Math.PI; return [x * wb * 0.9, B + 0.02 + Math.sin(a) * 0.09, lerp(c0 - 0.42, c0 - 0.02, u) + 0.05 * (1 - x * x)]; }, 14, 24), 0x17181a, 0, 0.75); for (const x of [sx - 0.09, sx + 0.09]) add(new THREE.TorusGeometry(0.05, 0.007, 8, 28).translate(x, B + 0.055, c0 - 0.435), CHROME, 1, 0.2);
    const wz = c0 - 0.56, wheel = (g) => g.rotateX(-0.42).translate(sx, B + 0.08, wz); add(wheel(new THREE.TorusGeometry(0.17, 0.014, 14, 48)), 0x101011, 0, 0.5); for (let i = 0; i < 3; i++) add(wheel(new THREE.CapsuleGeometry(0.012, 0.14, 4, 10).translate(0, 0.08, 0).rotateZ(i * 2.09 + 1.05)), 0x2b2d30, 0.6, 0.4); add(wheel(ball(0.045, 0.045, 0.02, 0, 0, 0)), 0x101011, 0, 0.5);
    add(new THREE.BoxGeometry(0.2, 0.055, 0.02, 2, 2, 1).translate(0, R - 0.1, fr(0.86) - 0.04), DARK, 0.2, 0.3);
    // sürücü
    const dv = (g, c, r = 0.7) => DR.push(finish(g, c, 0, r)), dz = zs + 0.14, hy = Math.min(R - 0.19, B + 0.4), SK = 0xd9a07a; dv(ball(0.082, 0.112, 0.098, sx, hy, dz, 30, 22), SK, 0.55); dv(new THREE.SphereGeometry(0.1, 28, 16, 0, Math.PI * 2, 0, 1.75).scale(0.95, 1.12, 1.06).rotateX(-0.4).translate(sx, hy + 0.018, dz - 0.008), 0x17120f, 0.8); dv(ball(0.013, 0.024, 0.02, sx, hy - 0.012, dz + 0.1, 12, 10), SK, 0.55);
    for (const e of [1, -1]) { dv(ball(0.014, 0.009, 0.008, sx + e * 0.034, hy + 0.018, dz + 0.087, 12, 8), 0xf7f5f0, 0.2); dv(ball(0.007, 0.008, 0.005, sx + e * 0.034, hy + 0.018, dz + 0.094, 10, 8), 0x1a100a, 0.1); dv(ball(0.013, 0.027, 0.02, sx + e * 0.084, hy, dz - 0.005, 12, 10), SK, 0.55); }
    dv(tube([[sx, hy - 0.17, dz - 0.02], [sx, hy - 0.06, dz]], 0.047, 8, 20), SK, 0.55); dv(ball(0.2, 0.13, 0.11, sx, hy - 0.27, dz - 0.03, 32, 20), 0x23252b, 0.85); dv(ball(0.17, 0.2, 0.11, sx, hy - 0.36, dz - 0.03, 32, 20), 0x23252b, 0.85);
    for (const e of [1, -1]) { const hand = [sx + e * 0.15, B + 0.15, wz - 0.05]; dv(tube([[sx + e * 0.18, hy - 0.24, dz - 0.02], [sx + e * 0.25, Math.max(B + 0.03, hy - 0.4), dz + 0.12], hand], 0.042, 24, 18), 0x23252b, 0.85); dv(ball(0.036, 0.042, 0.045, ...hand, 16, 12), SK, 0.55); }
  }
  const BAR = { red: [], blue: [] }; if (t.police) {
    for (const s of [1, -1]) { add(side(t.axle[1] + Ra + 0.03, t.axle[0] - Ra - 0.03, ...(s > 0 ? [0.5, 0.63] : [-0.63, -0.5]), 0.006, 30, 6), 0x1746b8, 0.1, 0.35); BAR[s > 0 ? 'red' : 'blue'].push(new THREE.CapsuleGeometry(0.055, 0.42, seg(8, 3), seg(20, 8)).rotateZ(Math.PI / 2).translate(s * 0.31, R + 0.12, (c1 + c2) / 2)); }
    add(new THREE.BoxGeometry(1.2, 0.04, 0.2).translate(0, R + 0.055, (c1 + c2) / 2), DARK, 0.3, 0.4);
  }
  if (fine) { // barmaqlıq toru və antena yalnız yaxından görünür
    for (let i = 0; i < 26; i++) { const x = -0.5 + i * 0.04; add(face(1, x, x + 0.008, 0.51, 0.77, 0.01, 1), 0x3a3e43, 0.8, 0.3); }
    for (let i = 0; i < 30; i++) { const x = -0.63 + i * 0.043; add(face(1, x, x + 0.008, 0.07, 0.25, 0.01, 1), 0x25282c, 0.6, 0.4); }
    add(tube([[wr * 0.6, R, c2 + 0.1], [wr * 0.6, R + 0.05, c2 - 0.02], [wr * 0.6, R + 0.09, c2 - 0.14]], 0.006, 8, 6), DARK, 0, 0.5);
  }
  if (t.spoiler) { T2.push(face(-1, -0.5, 0.5, 0.79, 0.83, 0.009)); paintAdd(surface((u, v) => { const x = u * 2 - 1, a = v * Math.PI * 2; return [x * W * 0.94, Y(t.trunk + 0.25) + Math.sin(a) * 0.018 + x * x * 0.012, -F + 0.2 + Math.cos(a) * 0.14]; }, 24, 18, { flip: true })); for (const s of [1, -1]) { add(new THREE.BoxGeometry(0.025, 0.24, 0.13).translate(s * W * 0.55, Y(t.trunk + 0.12), -F + 0.22), DARK, 0.2, 0.4); paintAdd(new THREE.BoxGeometry(0.015, 0.1, 0.3).translate(s * W * 0.945, Y(t.trunk + 0.26), -F + 0.2)); } }
  else if (id === 'suv') for (const s of [1, -1]) add(tube([[s * wr * 0.9, R + 0.03, c2 + 0.05], [s * wr * 0.9, R + 0.09, c2 + 0.2], [s * wr * 0.9, R + 0.09, c1 - 0.2], [s * wr * 0.9, R + 0.03, c1 - 0.05]], 0.015), CHROME, 1, 0.25);

  // təkər: rezin, disk, millər, əyləc
  const r = t.r, w = 0.115, Wh = [], wa = (g, hex, m, ro) => Wh.push(finish(g, hex, m, ro)), lathe = (p, n = 32) => new THREE.LatheGeometry(p.map((q) => new THREE.Vector2(...q)), seg(n, 12)).rotateZ(Math.PI / 2);
  wa(lathe([[r * 0.7, -w * 0.92], [r * 0.86, -w * 1.02], [r * 0.96, -w * 0.94], [r, -w * 0.72], [r, w * 0.72], [r * 0.96, w * 0.94], [r * 0.86, w * 1.02], [r * 0.7, w * 0.92]]), 0x111214, 0, 0.88); wa(lathe([[r * 0.71, -w * 0.94], [r * 0.67, -w * 0.9], [r * 0.63, -w * 0.3], [r * 0.63, w * 0.3], [r * 0.67, w * 0.9], [r * 0.71, w * 0.94]]), CHROME, 1, 0.24); wa(new THREE.CylinderGeometry(r * 0.5, r * 0.5, 0.03, seg(32, 8)).rotateZ(Math.PI / 2), 0x6d7074, 1, 0.45);
  for (const s of [1, -1]) { if (!t.spokes) wa(lathe([[r * 0.68, s * w * 0.6], [r * 0.5, s * w * 0.95], [r * 0.3, s * w * 0.75], [0.001, s * w * 1.05]]), CHROME, 1, 0.3); for (let i = 0; i < t.spokes; i++) wa(tube([[s * w * 0.72, r * 0.08, 0], [s * w * 0.95, r * 0.36, 0], [s * w * 0.86, r * 0.67, 0]], r * (t.spokes > 6 ? 0.035 : 0.06), 8, 8).rotateX((i / t.spokes) * Math.PI * 2), CHROME, 1, 0.24); wa(new THREE.CylinderGeometry(r * 0.13, r * 0.15, 0.03, seg(20, 8)).rotateZ(Math.PI / 2).translate(s * w * 0.8, 0, 0), 0x2a2d31, 0.8, 0.3); }
  if (fine) { // protektor, bolt və dəlikli əyləc diski
    for (let i = 0; i < 56; i++) for (const q of [-0.68, -0.23, 0.23, 0.68]) wa(new THREE.BoxGeometry(w * 0.36, 0.012, r * 0.085).rotateY(q * 0.5).translate(q * w, r + 0.003, 0).rotateX(((i + (q > 0 ? 0.5 : 0)) / 56) * Math.PI * 2), 0x151618, 0, 0.92);
    for (const s of [1, -1]) for (let i = 0; i < 5; i++) wa(new THREE.CylinderGeometry(0.011, 0.011, 0.03, 6).rotateZ(Math.PI / 2).translate(s * w * 0.86, r * 0.17, 0).rotateX((i / 5) * Math.PI * 2 + 0.3), CHROME, 1, 0.2);
    for (let i = 0; i < 40; i++) wa(new THREE.CylinderGeometry(0.006, 0.006, 0.033, 6).rotateZ(Math.PI / 2).translate(0, r * (0.32 + (i % 3) * 0.065), 0).rotateX((i / 40) * Math.PI * 2), 0x101112, 0.3, 0.8);
  }
  const strip = (l) => merge(l.map((q) => finish(q, 0xffffff))), g = { glass: strip(G), driver: DR.length ? merge(DR) : null, red: BAR.red.length ? strip(BAR.red) : null, blue: BAR.blue.length ? strip(BAR.blue) : null, side, top: Y(t.roof), mid: (c1 + c2) / 2, deck: at, paint: strip(P), parts: merge(D), head: strip(H), tail: strip(T2), wheel: merge(Wh) }; cache.set(key, g); Q.k = 1; return g;
}
export function wheelSpots(id) { const t = TYPES[id]; return [[1, 0], [-1, 0], [1, 1], [-1, 1]].map(([s, a]) => ({ x: s * (t.w / 2 - 0.13), y: t.r - RIDE, z: t.axle[a], front: a === 0 })); }
export function buildCar(id, color) {
  const g = geometry(id), group = new THREE.Group(), wheels = [], mesh = (a, m, s) => { const o = new THREE.Mesh(a, m); o.castShadow = s; o.receiveShadow = true; group.add(o); return o; };
  const body = mesh(g.paint, paint(color), true), parts = mesh(g.parts, mats.parts, false), head = mesh(g.head, mats.head, false), tail = mesh(g.tail, mats.tail, false);
  const glass = mesh(g.glass, mats.glass, false), t = TYPES[id], man = new THREE.Mesh(g.parts, mats.parts); man.visible = false; group.add(man); let red, blue;
  if (t.police) { red = mesh(g.red, mats.red, false); blue = mesh(g.blue, mats.blue, false); const m = decal('police', 'POLİS', '#ffffff'), n = decal('policeDark', 'POLİS', '#1746b8');
    for (const s of [1, -1]) { const q = g.side(...(s > 0 ? [0.62, -0.42] : [-0.42, 0.62]), ...(s > 0 ? [0.625, 0.505] : [-0.625, -0.505]), 0.012, 12, 4), u = q.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i), u.getY(i)); mesh(q, m, false); }
    const z1 = t.l / 2 - 0.35, hood = new THREE.PlaneGeometry(1, 0.3, 12, 4), p = hood.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = z1 - 0.12 - (p.getY(i) + 0.15), e = g.deck(z, Math.abs(x) / t.w); p.setXYZ(i, -x, e[1] + 0.02, z); } hood.computeVertexNormals(); mesh(hood, n, false); }
  if (t.sign) { const o = mesh(new THREE.CapsuleGeometry(0.09, 0.42, 8, 24).rotateZ(Math.PI / 2).scale(1, 1, 0.8).translate(0, g.top + 0.12, g.mid), mats.sign, false); o.castShadow = false; for (const s of [1, -1]) mesh(new THREE.PlaneGeometry(0.42, 0.105).rotateY(s > 0 ? 0 : Math.PI).translate(0, g.top + 0.12, g.mid + s * 0.075), decal('taxi', 'TAKSİ', '#1b1b1b', '#ffcf3f'), false); }
  for (const s of wheelSpots(id)) { const w = mesh(g.wheel, mats.parts, true); w.position.set(s.x, s.y, s.z); wheels.push(w); }
  let level = 1, driving = false; const who = () => { man.visible = driving && level === 2 && !!man.userData.ok; }; const setDetail = (l) => { if (l === level) return; level = l; const n = geometry(id, l); body.geometry = n.paint; parts.geometry = n.parts; head.geometry = n.head; tail.geometry = n.tail; glass.geometry = n.glass; glass.material = l === 2 ? mats.clear : mats.glass; if (n.driver) { man.geometry = n.driver; man.userData.ok = true; } if (red) { red.geometry = n.red; blue.geometry = n.blue; } who(); for (const w of wheels) w.geometry = n.wheel; };
  return { group, wheels, type: id, color, setDetail, setDriver: (on) => { if (on !== driving) { driving = on; who(); } }, setBrake: (on) => (tail.material = on ? mats.brake : mats.tail) };
}
