// Yaxın plan detalları: oyunçunun ətrafında yüksək poliqonlu pəncərələr, markizalar, yarpaqlar,
// maşın və adamların yaxınlıq səviyyəsi (LOD). Uzaqda yüngül model qalır.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { texture, positionWorld, vec2 } from 'three/tsl';
import { crownPoint } from './city.js';
import { still } from '../lib/still.js';
import { KIND, ARCH, material } from '../lib/facade.js';
import { gfx, on } from '../lib/gfx.js';
import * as B from '../lib/parts.js';
const E = new THREE.Euler(), CELL = 40, TILE = 160, UP = new THREE.Vector3(0, 1, 0), AWN = [0x7d2f28, 0x2e4a3b, 0x2c3a4d, 0xb9ad94, 0x54443a];
const index = (list) => { const m = new Map(); for (const o of list) { const k = Math.floor(o.x / CELL) + '|' + Math.floor(o.z / CELL); if (!m.has(k)) m.set(k, []); m.get(k).push(o); } return m; };
const solid = (g) => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); return g; };
const join = (l) => mergeGeometries(l.map(solid));

// Pəncərə haşiyəsi: ölçülər facade.js-dəki KIND ilə eynidir. Şüşə və çərçivə şeyderdə divarın içindədir, burada yalnız daş hissə var.
function windowGeometry(kind, arched) {
  const K = KIND[kind], w = K.w / 2, y0 = K.y, y1 = K.y + K.h, t = kind ? 0.11 : 0.17, R = K.w * ARCH, g = [];
  const line = (s, e) => { const W = w + e, T = y1 + e; s.moveTo(-W, y0); s.lineTo(W, y0); if (arched) { const r = R + e, cy = y1 - R, a = Math.asin(W / r); for (let i = 0; i <= 16; i++) { const q = a - (i / 16) * 2 * a; s.lineTo(Math.sin(q) * r, cy + Math.cos(q) * r); } } else { s.lineTo(W, T); s.lineTo(-W, T); } s.closePath(); return s; };
  const ring = (o, i, depth) => { const s = line(new THREE.Shape(), o); s.holes.push(line(new THREE.Path(), i)); return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 }); };
  g.push(ring(t, 0.014, kind ? 0.03 : 0.06)); if (!kind) g.push(ring(t, t - 0.05, 0.1));
  g.push(sweep([[0, 0], [0.13, 0], [0.17, 0.03], [0.17, 0.07], [0, 0.1]], K.w + t * 2 + 0.16).translate(0, y0 - 0.1, 0));
  if (!kind) {
    for (const s of [1, -1]) g.push(sweep([[0, 0], [0.03, 0.02], [0.11, 0.17], [0.11, 0.2], [0, 0.2]], 0.13).translate(s * (w + 0.02), y0 - 0.3, 0));
    if (arched) { const k = new THREE.Shape(); k.moveTo(-0.08, 0); k.lineTo(0.08, 0); k.lineTo(0.12, 0.34); k.lineTo(-0.12, 0.34); g.push(new THREE.ExtrudeGeometry(k, { depth: 0.13, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 }).translate(0, y1 - 0.05, 0)); }
    else { g.push(sweep([[0, 0], [0.09, 0], [0.13, 0.05], [0.22, 0.09], [0.22, 0.14], [0, 0.17]], K.w + 0.7).translate(0, y1 + 0.3, 0)); for (const s of [1, -1]) g.push(sweep([[0, 0], [0.04, 0.02], [0.12, 0.22], [0.12, 0.26], [0, 0.26]], 0.12).translate(s * (w + 0.22), y1 + 0.05, 0)); }
  }
  return join(g);
}
function grilleGeometry() { // birinci mərtəbənin dəmir barmaqlığı
  const K = KIND[3], w = K.w / 2, y = K.y + K.h / 2, g = []; for (let i = 0; i <= 8; i++) g.push(new THREE.CylinderGeometry(0.008, 0.008, K.h, 6).translate(-w + (i / 8) * K.w, y, 0.05)); for (const h of [-0.46, -0.16, 0.16, 0.46]) g.push(new THREE.CylinderGeometry(0.01, 0.01, K.w, 6).rotateZ(Math.PI / 2).translate(0, y + h * K.h, 0.05));
  for (let i = 0; i < 4; i++) g.push(new THREE.TorusGeometry(0.11, 0.007, 6, 20).translate(-w + (i + 0.5) * K.w / 4, y, 0.05)); return join(g);
}
function railGeometry() { // yeni tikilidə fransız eyvanının şüşəli məhəccəri
  const K = KIND[4], g = [new THREE.CylinderGeometry(0.022, 0.022, K.w + 0.1, 10).rotateZ(Math.PI / 2).translate(0, K.y + 1.05, 0.06), new THREE.CylinderGeometry(0.014, 0.014, K.w + 0.1, 8).rotateZ(Math.PI / 2).translate(0, K.y + 0.1, 0.06)]; for (let i = 0; i <= 14; i++) g.push(new THREE.CylinderGeometry(0.007, 0.007, 0.95, 6).translate(-K.w / 2 + (i / 14) * K.w, K.y + 0.575, 0.06)); return join(g);
}
function awningGeometry() { // dalğalı ətəkli parça markiza
  const N = 72, p = [], nr = [], idx = [], P = []; for (let j = 0; j <= 7; j++) { const t = j / 6; P.push(j < 7 ? [1.15 * t, -0.62 * t * t - 0.05 * Math.sin(t * Math.PI)] : [1.15, -0.62]); }
  for (let i = 0; i <= N; i++) { const u = i / N, x = (u - 0.5) * 3.1; P.forEach(([z, y], j) => { p.push(x, y - (j === 7 ? 0.13 + 0.06 * Math.abs(Math.sin(u * Math.PI * 9)) : 0), z); nr.push(0, j === 7 ? 0.1 : 0.85, j === 7 ? 1 : 0.5); }); }
  for (let i = 0; i < N; i++) for (let j = 0; j < 7; j++) { const a = i * 8 + j; idx.push(a, a + 1, a + 8, a + 1, a + 9, a + 8); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nr, 3)); g.setIndex(idx);
  const rods = [1.5, -1.5].map((x) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(x, -0.7, 0.02), new THREE.Vector3(x, -0.72, 0.6), new THREE.Vector3(x, -0.63, 1.13)]), 14, 0.016, 8)); return join([g, ...rods]);
}
function leafGeometry() { // yaxın ağacın üstünə əlavə olunan xırda yarpaq topaları
  let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, p = [], n = [], u = [], idx = [], X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
  for (let i = 0; i < 420; i++) { const c = crownPoint(i, 420, r), z = 0.24 + r() * 0.2, o = p.length / 3; Z.set(r() - 0.5, r() - 0.5, r() - 0.5).normalize(); X.set(0, 1, 0.1).cross(Z).normalize().multiplyScalar(z); Y.crossVectors(Z, X);
    for (const [e, f] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const v = [c[0] + X.x * e + Y.x * f, c[1] + X.y * e + Y.y * f, c[2] + X.z * e + Y.z * f], l = Math.hypot(v[0], v[1] - 3.5, v[2]); p.push(...v); n.push(v[0] / l, (v[1] - 3.5) / l, v[2] / l); u.push(e / 2 + 0.5, f / 2 + 0.5); } idx.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(idx); return g;
}
function binGeometry() { // fənər dibi: halqalar və zibil qabı
  const L = (pts, n = 32) => new THREE.LatheGeometry(pts.map((q) => new THREE.Vector2(...q)), n), g = [L([[0.24, 0], [0.24, 0.06], [0.19, 0.12], [0.2, 0.2], [0.15, 0.3], [0.17, 0.62], [0.13, 0.72], [0.15, 0.78], [0.09, 0.86]]), L([[0.08, 3.1], [0.12, 3.15], [0.12, 3.22], [0.08, 3.27]]), L([[0.07, 6.1], [0.11, 6.16], [0.11, 6.24], [0.06, 6.3]])];
  g.push(L([[0.001, 0.12], [0.19, 0.12], [0.23, 0.85], [0.25, 0.87], [0.23, 0.9], [0.2, 0.86], [0.17, 0.2]]).translate(0, 0, -0.62)); for (let i = 0; i < 22; i++) g.push(new THREE.CapsuleGeometry(0.009, 0.68, 3, 6).rotateX(-0.055).translate(0, 0.49, 0.222).rotateY((i / 22) * Math.PI * 2).translate(0, 0, -0.62)); return join(g);
}

const box = (x, y, z, r = 0.02) => { const s = new THREE.Shape(), a = x / 2 - r, b = y / 2 - r; s.moveTo(-a, -b); s.lineTo(a, -b); s.lineTo(a, b); s.lineTo(-a, b); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: z - 2 * r, bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelSegments: 2 }).translate(0, 0, r - z / 2); };
const sweep = (pts, w) => { const s = new THREE.Shape(); pts.forEach(([z, y], i) => (i ? s.lineTo(z, y) : s.moveTo(z, y))); return new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(w / 2, 0, 0); };
function corniceGeometry() { // profilli karniz, altında oyma dayaqlar
  const g = [sweep([[0, 0], [0.16, 0], [0.2, 0.05], [0.2, 0.12], [0.3, 0.16], [0.42, 0.26], [0.46, 0.27], [0.46, 0.36], [0.5, 0.38], [0.5, 0.44], [0, 0.44]], 3.5), sweep([[0, -0.62], [0.05, -0.62], [0.08, -0.58], [0.05, -0.53], [0, -0.53]], 3.5)];
  for (let i = 0; i < 5; i++) { const b = new THREE.Shape(); b.moveTo(0, -0.32); b.quadraticCurveTo(0.1, -0.32, 0.12, -0.2); b.quadraticCurveTo(0.14, -0.06, 0.34, -0.04); b.lineTo(0.34, 0.02); b.lineTo(0, 0.02); g.push(new THREE.ExtrudeGeometry(b, { depth: 0.13, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 8 }).rotateY(-Math.PI / 2).translate(-1.4 + i * 0.7 + 0.065, 0, 0)); }
  for (let i = 0; i < 16; i++) g.push(new THREE.BoxGeometry(0.1, 0.1, 0.08).translate(-1.64 + i * 0.2187, -0.42, 0.04)); return join(g);
}
const beltGeometry = () => join([sweep([[0, 0], [0.07, 0], [0.11, 0.04], [0.07, 0.09], [0.13, 0.13], [0.13, 0.19], [0, 0.22]], 3.5)]);
function quoinGeometry() { const g = []; for (let i = 0; i < 6; i++) { const w = i % 2 ? 0.42 : 0.66; g.push(box(w, 0.5, 0.1, 0.022).translate(-w / 2 + 0.05, 0.27 + i * 0.5417, 0.02), box(1.08 - w, 0.5, 0.1, 0.022).rotateY(Math.PI / 2).translate(0.02, 0.27 + i * 0.5417, -(1.08 - w) / 2 + 0.05)); } return join(g); }
function acGeometry() { // divardakı kondisioner: pər, barmaqlıq, borular
  const g = [box(0.86, 0.58, 0.32, 0.03).translate(0, 0, 0.27)]; for (let i = 0; i < 7; i++) g.push(new THREE.TorusGeometry(0.05 + i * 0.03, 0.005, 6, 36).translate(-0.12, 0, 0.44)); for (let i = 0; i < 5; i++) g.push(new THREE.BoxGeometry(0.05, 0.2, 0.012).translate(0, 0.12, 0).rotateY(0.5).rotateZ(i * 1.2566).translate(-0.12, 0, 0.425)); for (let i = 0; i < 9; i++) g.push(new THREE.BoxGeometry(0.16, 0.012, 0.02).translate(0.29, -0.2 + i * 0.05, 0.435));
  for (const s of [1, -1]) g.push(box(0.04, 0.04, 0.42, 0.008).translate(s * 0.3, -0.31, 0.21)); g.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.42, -0.1, 0.25], [0.56, -0.2, 0.2], [0.56, -0.7, 0.03], [0.56, -1.9, 0.03]].map((p) => new THREE.Vector3(...p))), 30, 0.018, 8)); return join(g);
}
function balconyGeometry() { // dəmir naxış və dibçəklər
  const g = []; for (let i = 0; i < 9; i++) { const x = -1.08 + i * 0.27; for (const s of [1, -1]) g.push(new THREE.TorusGeometry(0.075, 0.009, 7, 22, Math.PI * 1.55).rotateZ(s > 0 ? 0.6 : Math.PI + 0.6).translate(x, 0.53 + s * 0.09, 0.94)); g.push(new THREE.SphereGeometry(0.02, 10, 8).translate(x, 0.53, 0.95)); }
  g.push(new THREE.CapsuleGeometry(0.032, 2.42, 6, 14).rotateZ(Math.PI / 2).translate(0, 1.05, 0.93)); for (const x of [-0.75, 0.75]) { g.push(box(0.8, 0.2, 0.22, 0.025).translate(x, 0.92, 1.08)); } return join(g);
}
function curbGeometry() { return join([box(1.96, 0.24, 0.2, 0.03).translate(0, 0.02, 0)]); }
function benchGeometry() { const g = []; for (let i = 0; i < 5; i++) g.push(box(1.7, 0.035, 0.075, 0.01).translate(0, 0.46, -0.17 + i * 0.088)); for (let i = 0; i < 4; i++) g.push(box(1.7, 0.075, 0.03, 0.01).translate(0, 0.58 + i * 0.095, -0.235 - i * 0.022)); for (const s of [1, -1]) g.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.24, 0], [0.2, 0.22], [0.22, 0.42], [-0.2, 0.42], [-0.32, 0.95]].map(([z, y]) => new THREE.Vector3(s * 0.7, y, z))), 40, 0.024, 10), new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.26, 0.68], [0.05, 0.7], [0.24, 0.66], [0.22, 0.42]].map(([z, y]) => new THREE.Vector3(s * 0.7, y, z))), 30, 0.02, 10), new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.3, 0], [-0.2, 0.22], [-0.2, 0.42]].map(([z, y]) => new THREE.Vector3(s * 0.7, y, z))), 20, 0.024, 10)); return join(g); }
function flowerGeometry() { const p = []; for (let i = 0; i < 46; i++) { const a = i * 2.39996, r = 0.75 * Math.sqrt(i / 46), x = Math.cos(a) * r, z = Math.sin(a) * r, h = 0.2 + ((i * 7) % 5) * 0.03; for (let k = 0; k < 6; k++) p.push(new THREE.SphereGeometry(0.026, 6, 4).scale(1, 0.35, 0.62).translate(0.032, 0, 0).rotateZ(0.35).rotateY(k * 1.047).translate(x, h, z)); p.push(new THREE.CylinderGeometry(0.004, 0.005, h, 4).translate(x, h / 2, z)); } return join(p); }

export default {
  id: 'detail', optional: true,
  requires: ['render', 'city', 'player', 'vehicles', 'traffic', 'people'],
  init(core) {
    this.core = core; const city = core.get('city'), wins = [[], [], [], [], []], awn = [], corners = [], bays = [[], [], [], [], []], ends = [], shops = [], doors = [[], [], [], [], []], benches = [], flowers = [], fins = [], lips = [], rnd = (a, b) => { const k = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return k - Math.floor(k); };
    city.facades.forEach((f, n) => {
      const at = (t) => ({ x: f.x + f.tx * t, z: f.z + f.tz * t, a: f.a, f });
      if (f.kind === 2) { if (f.g.floors && f.l > 3) { const m = Math.max(1, Math.round(f.l / 1.55 / 2)); for (let i = 0; i <= m; i++) fins.push(at((f.l * i) / m)); lips.push(at(f.l / 2)); } return; }
      if (!f.above && !f.hole && !f.shop && f.l > 1.2) for (let i = 0, m = Math.max(1, f.g.n); i < m; i++) if (i !== f.g.door) bays[f.kind].push({ ...at(((i + 0.5) * f.l) / m), w: f.l / m, i });
      if (!f.shop && !f.hole && f.l > 6 && f.kind !== 4 && rnd(f.seed, 5) < 0.75) ends.push(at(0.35));
      if (!f.above && f.g.door >= 0 && !f.shop) doors[f.kind].push(at((f.g.door + 0.5) * f.g.bw));
      if (f.shop) { for (let i = 0; i < f.g.n; i++) shops.push({ ...at((i + 0.5) * f.g.bw), i }); const w = f.g.bw - 0.7; for (let i = 0; i < f.g.n; i++) if (w > 2.4 && rnd(i, f.seed) < 0.24) awn.push({ ...at((i + 0.5) * f.g.bw), y: f.ref + 3.02, s: [w / 3.1, 1, 1], c: AWN[Math.floor(rnd(f.seed, i) * AWN.length)] }); return; }
      for (let i = 0; i < f.g.n; i++) wins[f.kind].push({ ...at((i + 0.5) * f.g.bw), i });
      if (!f.kind && !f.hole && f.l > 5) { const e = city.facades[n + 1], q = [f, city.facades[n - 1]].concat(e ?? []); for (const o of q) if (o && o !== f && o.ref === f.ref && !o.shop && o.l > 5 && Math.hypot(o.x - f.x - f.tx * f.l, o.z - f.z - f.tz * f.l) < 0.1 && Math.abs(o.tx * f.tx + o.tz * f.tz) < 0.12 && f.tx * o.tz - f.tz * o.tx < 0) corners.push(at(f.l)); }
    });
    for (const p of city.paths) for (let i = 1; i < p.pts.length; i++) { const [ax, az] = p.pts[i - 1], [bx, bz] = p.pts[i], l = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / l, dz = (bz - az) / l; for (let t = 7; t < l - 3; t += 21) for (const e of [1, -1]) { const x = ax + dx * t - dz * 2.7 * e, z = az + dz * t + dx * 2.7 * e; if (!city.isGreen(x, z) || !city.isGreen(x - dz * e * 2, z + dx * e * 2)) continue; const y = city.height(x, z) - 0.15; if (((t * 7 + i) | 0) % 2) benches.push({ x, y, z, a: Math.atan2(dz * e, -dx * e), s: 1 }); else flowers.push({ x, y, z, a: t, s: 1 + (i % 3) * 0.2, c: [0xd8352f, 0xf0c531, 0xe46aa5, 0xf4f0ea, 0x8a4fc0][(i + (t | 0)) % 5] }); } }
    // Bordür daşları yalnız yaxınlaşanda, xana-xana hesablanır
    const curb = { map: new Map(), queue: new Set(), get(k) { // hazır deyilsə növbəyə yazılır
      if (this.map.has(k)) return this.map.get(k); this.queue.add(k); }, build(k) {
      const [ci, cj] = k.split('|').map(Number), out = [], es = new Set(); for (let i = Math.floor((ci * CELL - 12) / 60); i <= Math.floor((ci * CELL + CELL + 12) / 60); i++) for (let j = Math.floor((cj * CELL - 12) / 60); j <= Math.floor((cj * CELL + CELL + 12) / 60); j++) for (const e of city.roadCells.get(i + '|' + j) ?? []) es.add(e);
      const E = [...es].filter((e, i, all) => !all.slice(0, i).some((o) => o.from === e.to && o.to === e.from && Math.abs(o.len - e.len) < 0.01)), on = (x, z, me) => E.some((o) => o !== me && o.pts.some((b, i) => { if (!i) return false; const a = o.pts[i - 1], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) < o.w / 2 + 0.05; }));
      for (const e of E) if (e.cls !== 'service') for (let i = 1; i < e.pts.length; i++) { const [ax, az] = e.pts[i - 1], [bx, bz] = e.pts[i], l = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / l, dz = (bz - az) / l; for (let t = 1; t < l; t += 2) for (const s of [1, -1]) { const q = s * (e.w / 2 + 0.1), x = ax + dx * t - dz * q, z = az + dz * t + dx * q; if (Math.floor(x / CELL) !== ci || Math.floor(z / CELL) !== cj || on(x, z, e) || city.lots.some((o) => Math.hypot(o.road.x - x, o.road.z - z) < o.gap + 1.5)) continue; const k1 = city.ground(x + dx, z + dz), k0 = city.ground(x - dx, z - dz); out.push({ x, y: (k0 + k1) / 2, z, a: Math.atan2(-dz, dx), p: Math.atan2(k1 - k0, 2), s: 1 }); } }
      this.map.set(k, out);
    } };
    this.curb = curb;
    const each = (o, f0, f) => { const { g, ref } = o.f; for (let j = f0; j < g.floors; j++) f(ref + j * g.fh, j); }, wide = (o) => [o.f.g.bw / 3.5, 1, 1];
    const top = (o, put) => { if (o.f.y1 - o.f.ref > 5) put(o.x, o.f.y1 - 0.42, o.z, o.a, wide(o), o.f.c); }, belt = (o, put) => { if (o.f.g.floors > 1) put(o.x, o.f.ref + o.f.g.fh, o.z, o.a, wide(o), o.f.c); }, stack = (o, put) => each(o, 0, (y) => put(o.x, y, o.z, o.a, [1, o.f.g.fh / 3.25, 1], o.f.c));
    const cool = (dense) => (o, put) => each(o, 1, (y, j) => { if (rnd(o.x + j * 3.1, o.z) < dense) put(o.x + Math.cos(o.a) * o.f.g.bw * 0.5, y + 1.05, o.z - Math.sin(o.a) * o.f.g.bw * 0.5, o.a, 0.92, 0xffffff); });
    const column = (want) => (o, put) => { if (o.f.kind === 0 && (o.f.g.variant >= 0.45) !== want) return; each(o, 0, (y, j) => { if (j || o.i !== o.f.g.door) put(o.x, y, o.z, o.a, 1, o.f.c); }); }, ground = (o, put) => { if (rnd(o.f.seed, 3) < 0.45 && o.i !== o.f.g.door && o.f.g.floors) put(o.x, o.f.ref, o.z, o.a, 1, 0xffffff); }, upper = (o, put) => each(o, 1, (y) => put(o.x, y, o.z, o.a, 1, 0xffffff)), one = (o, put) => put(o.x, o.y, o.z, o.a, o.s, o.c ?? 0xffffff);
    const grey = (f) => [0xb9b5ab, 0x9fa6a8, 0xc6bda6, 0x8f9d97, 0xb7a48a][Math.floor(rnd(f.seed, 17) * 5)], paint = (f, i, j) => [0x8fa3ad, 0xc9b88f, 0x7f8f80, 0xb98d6b, 0xd2d0c8, 0x6f8797][Math.floor(rnd(f.seed * 99 + i, j) * 6)], unit = (f) => f.g.bw / 3.3, cos = Math.cos, sin = Math.sin;
    const pil = (f) => f.kind === 0 && f.g.floors > 2 && !f.hole && rnd(f.seed, 2) < 0.5, edge = (o, t = 0.5) => [o.x + cos(o.a) * o.f.g.bw * t, o.z - sin(o.a) * o.f.g.bw * t];
    const shafts = (o, put) => { const f = o.f; if (!pil(f) || o.i >= f.g.n - 1) return; const y0 = f.ref + f.g.fh + 0.25, [x, z] = edge(o); put(x, y0, z, o.a, [1, f.y1 - 1.75 - y0, 1], f.c); }, caps = (o, put) => { const f = o.f; if (!pil(f) || o.i >= f.g.n - 1) return; const [x, z] = edge(o); put(x, f.y1 - 1.76, z, o.a, 1, f.c); put(x, f.ref + f.g.fh + 0.22, z, o.a, [1.12, 0.3, 0.9], f.c); };
    const rust = (o, put) => { const f = o.f; if (f.above || f.hole || o.i >= f.g.n - 1 || !f.g.floors || rnd(f.seed, 9) > 0.65) return; const [x, z] = edge(o), w = f.g.bw - KIND[0].w - 0.62; if (w > 0.4) put(x, f.ref, z, o.a, [w, f.g.fh / 3.55, 1], f.c); }, base = (o, put) => put(o.x, o.f.ref, o.z, o.a, [o.w, 1, 1], o.f.kind === 0 ? 0xb5aa94 : o.f.kind === 4 ? 0x5b5b5c : 0x9c968a);
    const drain = (o, put) => each(o, 0, (y) => put(o.x, y, o.z, o.a, [1, o.f.g.fh, 1], rnd(o.f.seed, 6) < 0.5 ? 0x7d7a72 : 0x4f4a44));
    const hasB = (o, d) => o.f.g.floors > 2 && !o.f.hole && o.i !== o.f.g.door && o.f.g.bw > 2.7 && rnd(o.f.seed * 31 + o.i, 4) < d, bal = (o, put, d, pick, col) => { if (hasB(o, d)) each(o, 1, (y, j) => { if (pick(o, j)) put(o.x, y, o.z, o.a, [unit(o.f), 1, 1], col(o.f, o.i, j)); }); }, shut = (o, j) => rnd(o.x + j, o.z) < 0.42, rail4 = (o, put) => { if (!hasB(o, 0.45)) upper(o, put); };
    const some = (d, y0, dx) => (o, put) => { if (hasB(o, 0.36)) each(o, 1, (y, j) => { if (!shut(o, j) && rnd(o.z + j, o.x) < d) put(o.x + cos(o.a) * dx, y + y0, o.z - sin(o.a) * dx, o.a, 1, [0xffffff, 0xd9dfe6, 0xe9d9c4, 0xb9c9d6][Math.floor(rnd(o.x, j) * 4)]); }); };
    const frames = (o, put) => { if (rnd(o.f.seed, 12) < 0.75) each(o, 0, (y, j) => { if (j || o.i !== o.f.g.door) put(o.x, y, o.z, o.a, 1, rnd(o.f.seed, 13) < 0.5 ? 0x34373a : 0xd9d7d1); }); }, sills = (o, put) => each(o, 0, (y, j) => { if ((j || o.i !== o.f.g.door) && !hasB(o, 0.36)) put(o.x, y, o.z, o.a, 1, 0xc7c3b8); }), bands = (o, put) => each(o, 1, (y) => put(o.x, y, o.z, o.a, [o.f.g.bw, 1, 1], rnd(o.f.seed, 13) < 0.5 ? 0x6b6c6d : 0xe3ded2));
    const wood = (o, put) => { if (rnd(o.f.seed, 21) < 0.42 && o.f.g.bw > 2.6) each(o, 0, (y, j) => { if (j || o.i !== o.f.g.door) put(o.x, y, o.z, o.a, 1, [0x3f5f52, 0x4c6f8a, 0x6b4128, 0x7a3a2c, 0x8b8a72][Math.floor(rnd(o.f.seed, 22) * 5)]); }); }, enter = (col) => (o, put) => put(o.x, o.f.ref, o.z, o.a, 1, col(o.f));
    const signs = (o, put) => { const w = Math.min(o.f.g.bw - 0.7, 4.3); if (w > 2) put(o.x, o.f.ref, o.z, o.a, [w / 4.3, 1, 1], [0x2b2d30, 0x6d675d, 0x40352a][Math.floor(rnd(o.f.seed, o.i) * 3)]); }, piers = (o, put) => { if (o.i >= o.f.g.n - 1) return; const [x, z] = edge(o); put(x, o.f.ref, z, o.a, 1, o.f.c); };
    const M = (o) => new THREE.MeshStandardMaterial({ roughness: 0.75, ...o });
    const stone = () => { const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.82 }), P = positionWorld; m.colorNode = texture(material('stone').map, vec2(P.x.add(P.z).div(2.2), P.y.div(2.2))).rgb.mul(2.6); return m; };
    // [siyahı, yaxın forma, material, radiuslar, ən çox, qayda, uzaq forma]
    const st = stone(), mat = M({ side: THREE.DoubleSide, roughness: 0.8 }), met = M({ metalness: 0.55, roughness: 0.42 }), pane = new THREE.MeshStandardMaterial({ color: 0x5d737d, metalness: 0.85, roughness: 0.08 }), W = (k, t) => B.lows.window(KIND[k].w, KIND[k].h, KIND[k].y, t), c1 = B.casing(KIND[1].w, KIND[1].h, KIND[1].y, 0.07, 0.07), c4 = B.casing(KIND[4].w, KIND[4].h, KIND[4].y, 0.16, 0.1), R1 = [40, 70, 110], P = (list, g, m, r, max, f) => [list, g.hi?.(), m, r, max, f, g.lo?.()];
    const parts = [P(wins[0], B.shaft, st, R1, 500, shafts), P(wins[0], B.capital, st, R1, 900, caps), P(wins[0], B.rustic, st, R1, 500, rust), ...[0, 1, 3, 4].map((k) => P(bays[k], B.plinth, st, R1, 500, base)), P(ends, B.pipe, met, R1, 700, drain),
      P(wins[1], B.balcony, mat, [45, 80, 125], 500, (o, put) => bal(o, put, 0.36, () => true, paint)), P(wins[1], B.glazing, mat, [45, 80, 125], 260, (o, put) => bal(o, put, 0.36, shut, () => 0xdedcd4)), P(wins[1], B.panes, pane, [45, 80, 125], 260, (o, put) => bal(o, put, 0.36, shut, () => 0xffffff)), P(wins[1], B.washing, mat, [35, 60, 95], 90, some(0.3, 0, 0)), P(wins[1], B.dish, met, [40, 75, 120], 90, some(0.2, 1.5, 1.35)), P(wins[1], c1, mat, R1, 900, sills),
      P(wins[4], B.terrace, mat, [45, 80, 125], 420, (o, put) => bal(o, put, 0.45, () => true, (f) => (rnd(f.seed, 13) < 0.5 ? 0x55575a : 0xd8d4ca))), P(wins[4], B.sheet, pane, [45, 80, 125], 420, (o, put) => bal(o, put, 0.45, () => true, () => 0xffffff)), P(wins[4], c4, mat, R1, 900, frames), P(wins[4], B.band, mat, R1, 900, bands), P(wins[3], B.shutters, mat, R1, 420, wood),
      P(doors[0], B.portal, st, [50, 90, 140], 40, enter((f) => f.c)), P(doors[1], B.canopy, mat, [50, 90, 140], 40, enter(grey)), P(doors[4], B.canopy, mat, [50, 90, 140], 40, enter(() => 0x5d6063)), P(doors[3], B.hood, mat, [45, 80, 120], 60, enter(() => 0x8a6a55)), P(shops, B.signbox, met, [50, 90, 140], 160, signs), P(shops, B.pier, st, [50, 90, 140], 160, piers), P(fins, B.fin, met, null, 0, (o, put) => put(o.x, o.f.ref, o.z, o.a, [1, o.f.y1 - o.f.ref, 1], 0x5c666c)), P(lips, B.lip, met, null, 0, (o, put) => each(o, 0, (y) => put(o.x, y, o.z, o.a, [o.f.l, 1, 1], 0x4c555a)))];
    const table = [[wins[0], windowGeometry(0, true), st, [48, 85, 130], 3600, column(true), W(0, 0.17)], [wins[0], windowGeometry(0, false), st, [48, 85, 130], 3600, column(false), W(0, 0.17)], [wins[3], windowGeometry(3, false), st, [40, 70, 110], 1400, column(), W(3, 0.11)], [wins[3], grilleGeometry(), M({ color: 0x25282a, metalness: 0.6, roughness: 0.5 }), [35, 60, 90], 260, ground], [wins[4], railGeometry(), M({ color: 0x2a2d30, metalness: 0.7, roughness: 0.35 }), [40, 70, 110], 1200, rail4, B.lows.rail(KIND[4].w, KIND[4].y)], [awn, awningGeometry(), M({ side: THREE.DoubleSide, roughness: 0.9 }), [70, 130, 200], 420, one],
      [city.trees, leafGeometry(), city.leafMat, [28, 60, 95], 420, one], [city.lampItems, binGeometry(), M({ color: 0x2a2f34, metalness: 0.6, roughness: 0.45, side: THREE.DoubleSide }), [60, 110, 160], 90, one],
      [wins[0], corniceGeometry(), st, [45, 85, 130], 1100, top, B.lows.top()], [wins[0], beltGeometry(), st, [35, 70, 110], 1800, belt, B.lows.belt()], [corners, quoinGeometry(), st, [45, 80, 120], 900, stack, B.lows.quoin()], [wins[0], acGeometry(), M({ color: 0xd9d9d4, metalness: 0.2, roughness: 0.5 }), [35, 65, 100], 220, cool(0.1)], [wins[1], acGeometry(), M({ color: 0xcfcfc8, metalness: 0.2, roughness: 0.5 }), [40, 75, 110], 520, cool(0.3)],
      [city.bal, balconyGeometry(), M({ color: 0x23272c, metalness: 0.7, roughness: 0.4, side: THREE.DoubleSide }), [40, 75, 120], 420, one], [curb, curbGeometry(), M({ color: 0xb9b5ac, roughness: 0.85 }), [45, 80, 120], 900, one], [benches, benchGeometry(), M({ color: 0x7a5233, roughness: 0.7 }), [45, 85, 120], 160, one], [flowers, flowerGeometry(), M({ roughness: 0.8 }), [35, 60, 90], 160, one], ...parts];
    this.far(table.filter((t) => t[6])); this.pools = table.filter((t) => t[1]).map(([list, geo, mat, r, max, each]) => {
      const mesh = new THREE.InstancedMesh(geo, mat, max); mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3); mesh.count = 0; mesh.frustumCulled = false; mesh.receiveShadow = true; core.get('render').scene.add(still(mesh)); return { cells: list.get ? list : index(list), mesh, r, max, each, at: null };
    });
    this.next = 0; this.timer = 0; on(['detail'], () => this.pools.forEach((p) => (p.at = null)));
    return this;
  },
  // Uzaq detallar: hər hissə növü şəhərdə bir obyektdir. Matrislər 160 m-lik xanalarla əvvəlcədən hesablanır, oyunçu yer dəyişəndə yaxın xanalar köçürülür
  far(table) {
    const scene = this.core.get('render').scene, m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color(); this.tiles = []; this.farNext = 0; let n = 0;
    for (const [list, , mat, , , each, geo] of table) {
      geo.computeBoundingBox(); const dz = geo.boundingBox.max.z < 0.5 ? 0.72 : 0.95, cells = new Map(); // yaxın formanın içində gizlənir, üst-üstə titrəmir
      for (const o of list) { const k = Math.floor(o.x / TILE) + '|' + Math.floor(o.z / TILE); let l = cells.get(k); if (!l) cells.set(k, (l = { m: [], c: [] })); each(o, (x, y, z, a, e, col) => { m.compose(v.set(x, y, z), q.setFromAxisAngle(UP, a), Array.isArray(e) ? s.set(e[0] * 0.985, e[1], e[2] * dz) : s.set(e * 0.985, e, e * dz)); for (let i = 0; i < 16; i++) l.m.push(m.elements[i]); c.setHex(col); l.c.push(c.r, c.g, c.b); }); }
      let max = 0; for (const [k, l] of cells) { l.n = l.m.length / 16; l.m = new Float32Array(l.m); l.c = new Float32Array(l.c); n += l.n; } for (const k of cells.keys()) { const [i, j] = k.split('|').map(Number); let t = 0; for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) t += cells.get(i + a + '|' + (j + b))?.n ?? 0; max = Math.max(max, t); } if (!max) continue;
      const o = new THREE.InstancedMesh(geo, mat, max); o.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3); o.count = 0; o.frustumCulled = false; o.receiveShadow = true; scene.add(still(o)); this.tiles.push({ o, cells, max, at: null });
    }
    this.farStat = n;
  },
  farFill() { // kadrda bir növ
    const t = this.tiles[this.farNext++ % this.tiles.length], R = [0, 130, 260, 460][gfx.detail], p = this.core.get('render').camera.position; if (!R) { t.o.visible = false; t.at = null; return; }
    if (t.at && Math.hypot(t.at.x - p.x, t.at.z - p.z) < 40) return; t.at = { x: p.x, z: p.z }; const { o, cells, max } = t, ci = Math.floor(p.x / TILE), cj = Math.floor(p.z / TILE), l = []; let n = 0;
    for (let i = ci - 3; i <= ci + 3; i++) for (let j = cj - 3; j <= cj + 3; j++) { const c = cells.get(i + '|' + j); if (!c) continue; const dx = Math.max(i * TILE - p.x, p.x - (i + 1) * TILE, 0), dz = Math.max(j * TILE - p.z, p.z - (j + 1) * TILE, 0), d = Math.hypot(dx, dz); if (d < R) l.push([d, c]); }
    l.sort((a, b) => a[0] - b[0]); for (const [, c] of l) { if (n + c.n > max) break; o.instanceMatrix.array.set(c.m, n * 16); o.instanceColor.array.set(c.c, n * 3); n += c.n; }
    for (const [a, k] of [[o.instanceMatrix, 16], [o.instanceColor, 3]]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * k); a.needsUpdate = true; } o.count = n; o.visible = n > 0; o.stamp++;
  },
  fill(p, x, z, r) {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color(), n = Math.ceil(r / CELL), i0 = Math.floor(x / CELL), j0 = Math.floor(z / CELL), near = []; let k = 0;
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (const o of p.cells.get(i0 + i + '|' + (j0 + j)) ?? []) { const d = Math.hypot(o.x - x, o.z - z); if (d < r) near.push([d, o]); }
    near.sort((a, b) => a[0] - b[0]); if (p.cells === this.curb) { const q = [...this.curb.queue], d = (key) => { const [i, j] = key.split('|'); return Math.hypot((+i + 0.5) * CELL - x, (+j + 0.5) * CELL - z); }; this.curb.queue = new Set(q.sort((a, b) => d(a) - d(b))); } for (const [, o] of near) p.each(o, (x, y, z, a, e, col) => { if (k >= p.max) return; p.mesh.setMatrixAt(k, m.compose(v.set(x, y, z), o.p ? q.setFromEuler(E.set(0, a, o.p, 'YXZ')) : q.setFromAxisAngle(UP, a), Array.isArray(e) ? s.set(...e) : s.setScalar(e))); p.mesh.setColorAt(k++, c.setHex(col)); });
    p.mesh.count = k; p.mesh.visible = k > 0; p.mesh.instanceMatrix.needsUpdate = p.mesh.instanceColor.needsUpdate = true; p.mesh.stamp++;
  },
  update(dt) {
    const { camera } = this.core.get('render'), pos = this.core.get('player').pos;
    const p = this.pools[this.next++ % this.pools.length]; // kadrda bir hovuz: yük yayılır
    if (!gfx.detail) { p.mesh.visible = false; p.at = null; } else if (!p.at || Math.hypot(p.at.x - pos.x, p.at.z - pos.z) > 14) { p.at = { x: pos.x, z: pos.z }; this.fill(p, pos.x, pos.z, p.r[gfx.detail - 1]); }
    this.farFill();
    const { queue } = this.curb; if (gfx.detail && queue.size) { const k = queue.values().next().value; queue.delete(k); this.curb.build(k); if (!queue.size) for (const o of this.pools) if (o.cells === this.curb) o.at = null; } // kadrda ən çox bir yeni xana
    if ((this.timer -= dt) > 0) return; this.timer = 0.05; let budget = 1;
    const far = gfx.model === 2 ? 1.8 : 1, set = (o, g, near, mid) => { near *= far; mid *= far; const d = g.position.distanceTo(camera.position), l = Math.min(gfx.model === 0 ? 1 : 2, d < near ? 2 : d < mid ? 1 : 0); if (l !== (o.lod ?? 1) && budget-- > 0) { o.lod = l; o.setDetail(l); } };
    const mine = this.core.get('player').vehicle; for (const v of this.core.get('vehicles').list) set(v, v.group, v === mine ? 40 : 15, 60);
    for (const c of this.core.get('traffic').cars) set(c, c.group, 13, 55); const man = this.core.get('player').man; set(man, man.root, 14, 40); for (const h of this.core.get('people').list) set(h, h.root, 9, 32);
    if (this.core.has('race')) for (const h of this.core.get('race').crowd) set(h, h.root, 10, 34); if (this.core.has('garage')) for (const c of this.core.get('garage').cars) set(c, c.group, 14, 80); const f = this.core.has('taxi') && this.core.get('taxi').man; if (f) set(f, f.root, 14, 40);
  },
};
