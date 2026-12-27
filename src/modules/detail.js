// Yaxın plan detalları: oyunçunun ətrafında yüksək poliqonlu pəncərələr, markizalar, yarpaqlar,
// maşın və adamların yaxınlıq səviyyəsi (LOD). Uzaqda yüngül model qalır.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const E = new THREE.Euler(), CELL = 40, UP = new THREE.Vector3(0, 1, 0), AWN = [0xb23a32, 0x2f6b4f, 0x2d4f86, 0xc98a2b, 0x7a3b5e];
const index = (list) => { const m = new Map(); for (const o of list) { const k = Math.floor(o.x / CELL) + '|' + Math.floor(o.z / CELL); if (!m.has(k)) m.set(k, []); m.get(k).push(o); } return m; };
const solid = (g) => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); return g; };
const join = (l) => mergeGeometries(l.map(solid));

function windowGeometry(style) { // ölçülər fasad teksturasındakı pəncərələrlə üst-üstə düşür
  const w = style ? 1.37 : 0.82, y0 = style ? 0.81 : 0.61, y1 = style ? 2.59 : 2.69, t = style ? 0.09 : 0.15, d = style ? 0.07 : 0.13;
  const line = (s, w, a, b) => { s.moveTo(-w, a); s.lineTo(w, a); if (style) s.lineTo(w, b), s.lineTo(-w, b); else { s.lineTo(w, b - 0.46); s.quadraticCurveTo(0, b + 0.3, -w, b - 0.46); } s.closePath(); return s; };
  const frame = (o, i, depth, z, bevel) => { const s = line(new THREE.Shape(), w + o, y0 - (style ? o : 0), y1 + o); s.holes.push(line(new THREE.Path(), w + i, y0 - i + (style ? 0 : 0.01), y1 + i)); return new THREE.ExtrudeGeometry(s, { depth, curveSegments: 14, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3 }).translate(0, 0, z); };
  const rod = (x, y, sx, sy) => new THREE.CapsuleGeometry(0.022, Math.max(sx, sy), 4, 10).rotateZ(sx > sy ? Math.PI / 2 : 0).translate(x, y, 0.03);
  const g = [frame(t, 0, d, 0, 0.022), frame(-0.005, -0.05, 0.03, 0.01, 0.01), rod(0, (y0 + y1) / 2, 0, y1 - y0 - 0.2)];
  if (!style) {
    g.push(rod(0, y0 + 1.32, w * 2 - 0.1, 0)); const sill = new THREE.Shape(); sill.moveTo(0, 0); sill.lineTo(0.24, 0); sill.quadraticCurveTo(0.27, 0.05, 0.22, 0.08); sill.lineTo(0.2, 0.12); sill.lineTo(0, 0.12); g.push(new THREE.ExtrudeGeometry(sill, { depth: w * 2 + 0.5, bevelEnabled: false, curveSegments: 6 }).rotateY(-Math.PI / 2).translate(w + 0.25, y0 - 0.14, 0));
    for (const s of [1, -1]) { const b = new THREE.Shape(); b.moveTo(0, 0); b.quadraticCurveTo(0.03, 0.2, 0.18, 0.24); b.lineTo(0, 0.24); g.push(new THREE.ExtrudeGeometry(b, { depth: 0.12, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 8 }).rotateY(-Math.PI / 2).translate(s * w * 0.78 + 0.06, y0 - 0.38, 0)); }
    const key = new THREE.Shape(); key.moveTo(-0.07, 0); key.lineTo(0.07, 0); key.lineTo(0.11, 0.34); key.lineTo(-0.11, 0.34); g.push(new THREE.ExtrudeGeometry(key, { depth: 0.17, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2 }).translate(0, y1 - 0.1, 0));
  }
  return join(g);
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
  for (let i = 0; i < 420; i++) { const a = r() * 6.283, y = r() * 2 - 1, q = Math.sqrt(1 - y * y), d = 1.35 + r() * 0.85, c = [Math.cos(a) * q * d, 3.9 + y * d * 1.12, Math.sin(a) * q * d], z = 0.2 + r() * 0.2, o = p.length / 3; Z.set(r() - 0.5, r() - 0.5, r() - 0.5).normalize(); X.set(0, 1, 0.1).cross(Z).normalize().multiplyScalar(z); Y.crossVectors(Z, X);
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
const beltGeometry = () => join([sweep([[0, 0], [0.07, 0], [0.11, 0.04], [0.07, 0.09], [0.13, 0.13], [0.13, 0.19], [0, 0.22]], 3.5), ...[-1, 1].map((s) => box(0.9, 0.34, 0.05).translate(s * 0.875, -0.3, 0.02))]);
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
    this.core = core; const city = core.get('city'), wins = [[], []], awn = [], corners = [], benches = [], flowers = [];
    for (const f of city.facades) {
      const r = f.ring; let area = 0, run = 0; for (let k = 0; k < r.length; k++) { const a = r[k], b = r[(k + 1) % r.length]; area += a[0] * b[1] - b[0] * a[1]; }
      for (let k = 0; k < r.length; k++) {
        let a = r[k], b = r[(k + 1) % r.length]; if (area > 0 !== f.hole) [a, b] = [b, a]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.05) continue; if (!f.style && !f.hole && l > 5) { const n = area > 0 ? r[(k - 1 + r.length) % r.length] : r[(k + 2) % r.length], m = Math.hypot(n[0] - b[0], n[1] - b[1]); if (m > 5 && Math.abs(((b[0] - a[0]) * (n[0] - b[0]) + (b[1] - a[1]) * (n[1] - b[1])) / l / m) < 0.12 && (b[0] - a[0]) * (n[1] - b[1]) - (b[1] - a[1]) * (n[0] - b[0]) < 0) corners.push({ x: b[0], z: b[1], a: Math.atan2(-(b[1] - a[1]), b[0] - a[0]), f }); } const tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l, half = f.style ? 1.5 : 1.08, ang = Math.atan2(-tz, tx);
        for (let c = Math.ceil((run + half - 1.75) / 3.5) * 3.5 + 1.75 - run; c <= l - half; c += 3.5) wins[f.style].push({ x: a[0] + tx * c, z: a[1] + tz * c, a: ang, f });
        if (f.shop !== false) for (let c = Math.ceil((run - 0.2) / 3.5) * 3.5 + 1.75 - run; c <= l - 1.6; c += 3.5) if (c > 1.6 && (Math.round(run + c) + r.length) % 3) awn.push({ x: a[0] + tx * c, y: f.shop + 3.28, z: a[1] + tz * c, a: ang, s: 1, c: AWN[Math.floor((run + c) / 3.5) % AWN.length] });
        run += l;
      }
    }
    for (const p of city.paths) for (let i = 1; i < p.pts.length; i++) { const [ax, az] = p.pts[i - 1], [bx, bz] = p.pts[i], l = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / l, dz = (bz - az) / l; for (let t = 7; t < l - 3; t += 21) for (const e of [1, -1]) { const x = ax + dx * t - dz * 2.7 * e, z = az + dz * t + dx * 2.7 * e; if (!city.isGreen(x, z) || !city.isGreen(x - dz * e * 2, z + dx * e * 2)) continue; const y = city.height(x, z) - 0.15; if (((t * 7 + i) | 0) % 2) benches.push({ x, y, z, a: Math.atan2(dz * e, -dx * e), s: 1 }); else flowers.push({ x, y, z, a: t, s: 1 + (i % 3) * 0.2, c: [0xd8352f, 0xf0c531, 0xe46aa5, 0xf4f0ea, 0x8a4fc0][(i + (t | 0)) % 5] }); } }
    // Bordür daşları yalnız yaxınlaşanda, xana-xana hesablanır
    const curb = { map: new Map(), get(k) {
      if (this.map.has(k)) return this.map.get(k); const [ci, cj] = k.split('|').map(Number), out = [], es = new Set(); for (let i = Math.floor((ci * CELL - 12) / 60); i <= Math.floor((ci * CELL + CELL + 12) / 60); i++) for (let j = Math.floor((cj * CELL - 12) / 60); j <= Math.floor((cj * CELL + CELL + 12) / 60); j++) for (const e of city.roadCells.get(i + '|' + j) ?? []) es.add(e);
      const E = [...es].filter((e, i, all) => !all.slice(0, i).some((o) => o.from === e.to && o.to === e.from && Math.abs(o.len - e.len) < 0.01)), on = (x, z, me) => E.some((o) => o !== me && o.pts.some((b, i) => { if (!i) return false; const a = o.pts[i - 1], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) < o.w / 2 + 0.05; }));
      for (const e of E) if (e.cls !== 'service') for (let i = 1; i < e.pts.length; i++) { const [ax, az] = e.pts[i - 1], [bx, bz] = e.pts[i], l = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / l, dz = (bz - az) / l; for (let t = 1; t < l; t += 2) for (const s of [1, -1]) { const q = s * (e.w / 2 + 0.1), x = ax + dx * t - dz * q, z = az + dz * t + dx * q; if (Math.floor(x / CELL) !== ci || Math.floor(z / CELL) !== cj || on(x, z, e) || city.lots.some((o) => Math.hypot(o.road.x - x, o.road.z - z) < o.gap + 1.5)) continue; const k1 = city.ground(x + dx, z + dz), k0 = city.ground(x - dx, z - dz); out.push({ x, y: (k0 + k1) / 2, z, a: Math.atan2(-dz, dx), p: Math.atan2(k1 - k0, 2), s: 1 }); } }
      this.map.set(k, out); return out;
    } };
    const top = (o, put) => { if (o.f.y1 - o.f.y0 > 5) put(o.x, o.f.y1 - 0.42, o.z, o.a, 1, o.f.c); }, belt = (o, put) => { for (let y = Math.ceil((o.f.y0 + 1) / 3.25) * 3.25; y + 3.05 < o.f.y1; y += 6.5) put(o.x, y + 0.02, o.z, o.a, 1, o.f.c); }, stack = (o, put) => { for (let y = Math.ceil(o.f.y0 / 3.25) * 3.25; y + 3.4 < o.f.y1; y += 3.25) put(o.x, y, o.z, o.a, 1, o.f.c); };
    const cool = (o, put) => { const h = Math.abs(Math.sin(o.x * 12.9 + o.z * 78.2) * 43758.5) % 1; if (h < 0.4) put(o.x + Math.cos(o.a) * 1.75, Math.ceil((o.f.y0 + 1) / 3.25 + Math.floor(h * 10)) * 3.25 + 1.6, o.z - Math.sin(o.a) * 1.75, o.a, 1, 0xffffff, o.f.y1 - 2); };
    const column = (o, put) => { const lo = o.f.style ? 0.7 : 0.25; for (let y = Math.ceil((o.f.y0 - lo) / 3.25) * 3.25; y + 3.05 < o.f.y1; y += 3.25) put(o.x, y, o.z, o.a, 1, o.f.c); }, one = (o, put) => put(o.x, o.y, o.z, o.a, o.s, o.c ?? 0xffffff);
    const M = (o) => new THREE.MeshStandardMaterial({ roughness: 0.75, ...o });
    this.pools = [[wins[0], windowGeometry(0), M({ side: THREE.DoubleSide }), [48, 85, 130], 5200, column], [wins[1], windowGeometry(1), M({ metalness: 0.4, roughness: 0.45, side: THREE.DoubleSide }), [48, 85, 130], 4200, column], [awn, awningGeometry(), M({ side: THREE.DoubleSide, roughness: 0.9 }), [70, 130, 200], 420, one],
      [city.trees, leafGeometry(), city.leafMat, [28, 60, 95], 420, one], [city.lampItems, binGeometry(), M({ color: 0x2a2f34, metalness: 0.6, roughness: 0.45, side: THREE.DoubleSide }), [60, 110, 160], 90, one],
      [wins[0], corniceGeometry(), M({ side: THREE.DoubleSide }), [45, 85, 130], 1100, top], [wins[0], beltGeometry(), M({ side: THREE.DoubleSide }), [35, 70, 110], 1800, belt], [corners, quoinGeometry(), M({}), [45, 80, 120], 900, stack], [wins[0], acGeometry(), M({ color: 0xd9d9d4, metalness: 0.2, roughness: 0.5 }), [35, 65, 100], 420, cool],
      [city.bal, balconyGeometry(), M({ color: 0x23272c, metalness: 0.7, roughness: 0.4, side: THREE.DoubleSide }), [40, 75, 120], 420, one], [curb, curbGeometry(), M({ color: 0xb9b5ac, roughness: 0.85 }), [45, 80, 120], 900, one], [benches, benchGeometry(), M({ color: 0x7a5233, roughness: 0.7 }), [45, 85, 120], 160, one], [flowers, flowerGeometry(), M({ roughness: 0.8 }), [35, 60, 90], 160, one]].map(([list, geo, mat, r, max, each]) => {
      const mesh = new THREE.InstancedMesh(geo, mat, max); mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3); mesh.count = 0; mesh.frustumCulled = false; mesh.receiveShadow = true; core.get('render').scene.add(mesh); return { cells: list.get ? list : index(list), mesh, r, max, each, at: null };
    });
    this.next = 0; this.timer = 0; core.on('quality', () => this.pools.forEach((p) => (p.at = null)));
    return this;
  },
  fill(p, x, z, r) {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color(), n = Math.ceil(r / CELL), i0 = Math.floor(x / CELL), j0 = Math.floor(z / CELL), near = []; let k = 0;
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (const o of p.cells.get(i0 + i + '|' + (j0 + j)) ?? []) { const d = Math.hypot(o.x - x, o.z - z); if (d < r) near.push([d, o]); }
    near.sort((a, b) => a[0] - b[0]); for (const [, o] of near) p.each(o, (x, y, z, a, e, col, lim) => { if (k >= p.max || y > lim) return; p.mesh.setMatrixAt(k, m.compose(v.set(x, y, z), o.p ? q.setFromEuler(E.set(0, a, o.p, 'YXZ')) : q.setFromAxisAngle(UP, a), s.setScalar(e))); p.mesh.setColorAt(k++, c.setHex(col)); });
    p.mesh.count = k; p.mesh.visible = k > 0; p.mesh.instanceMatrix.needsUpdate = p.mesh.instanceColor.needsUpdate = true;
  },
  update(dt) {
    const { camera, level } = this.core.get('render'), pos = this.core.get('player').pos;
    const p = this.pools[this.next++ % this.pools.length]; // kadrda bir hovuz: yük yayılır
    if (level === 0) { p.mesh.visible = false; p.at = null; } else if (!p.at || Math.hypot(p.at.x - pos.x, p.at.z - pos.z) > 9) { p.at = { x: pos.x, z: pos.z }; this.fill(p, pos.x, pos.z, p.r[level - 1]); }
    if ((this.timer -= dt) > 0) return; this.timer = 0.2; let budget = 2;
    const far = level === 3 ? 1.8 : 1, top = level, set = (o, g, near, mid) => { near *= far; mid *= far; const d = g.position.distanceTo(camera.position), l = Math.min(top === 0 ? 1 : 2, d < near ? 2 : d < mid ? 1 : 0); if (l !== (o.lod ?? 1) && budget-- > 0) { o.lod = l; o.setDetail(l); } };
    const mine = this.core.get('player').vehicle; for (const v of this.core.get('vehicles').list) set(v, v.group, v === mine ? 40 : 24, 75);
    for (const c of this.core.get('traffic').cars) set(c, c.group, 18, 65); const man = this.core.get('player').man; set(man, man.root, 14, 40); for (const h of this.core.get('people').list) set(h, h.root, 9, 32);
    if (this.core.has('race')) for (const h of this.core.get('race').crowd) set(h, h.root, 10, 34); if (this.core.has('garage')) for (const c of this.core.get('garage').cars) set(c, c.group, 26, 80); const f = this.core.has('taxi') && this.core.get('taxi').man; if (f) set(f, f.root, 14, 40);
  },
};
