// Xəritə: OpenStreetMap datasından (ODbL) binalar, yollar, sahil, parklar.
// Fayl formatı assets/map/README.md-də yazılıb. Başqa şəhər üçün baku.json-u dəyişmək kifayətdir.
import { soak } from '../lib/wet.js';
import * as THREE from 'three';
import { uniform, texture, positionWorld, normalMap, vec2, vec3, float, mix, smoothstep, mx_fractal_noise_float, fract, step, uv, vec4, normalWorldGeometry, normalViewGeometry, cameraViewMatrix } from 'three/tsl';
import { water, leaves, tex, canvas } from '../lib/textures.js';
import { U as light, layout, shopLayout, facadeMaterial, shopMaterial, material } from '../lib/facade.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { shared, still } from '../lib/still.js';
import { shade } from '../lib/shade.js';
import { gfx } from '../lib/gfx.js';
const DRIVE = new Set(['tertiary', 'primary', 'trunk_link', 'trunk', 'residential', 'service', 'secondary', 'primary_link',
  'unclassified', 'living_street', 'secondary_link', 'tertiary_link']);
const MAIN = new Set(['primary', 'trunk', 'secondary', 'tertiary']);
// Divar rəngləri: əhəngdaşı, panel, məhəllə suvağı, yeni tikili üzlüyü
const PAINT = [[0xe9dfc9, 0xdfd0b2, 0xeee8da, 0xd6c8a9, 0xe2dbcc, 0xcdc3b0, 0xeadfc8], [0xcfcac0, 0xc3beb2, 0xd6cdb8, 0xb9bdbd, 0xd4c4ae], [], [0xe4d5b4, 0xd9c7a3, 0xcfd3cc, 0xe0c9a8, 0xc7b795, 0xb9c4c6, 0xe6dfd0, 0xd3b48f, 0xd8d2c2], [0xe2d6c0, 0xcfc0a4, 0xdedad2, 0xc4b496, 0xb7aea0]];
const ROOF = [0x8d877c, 0x6f6b66, 0xa39a8a, 0x7b7670];
const GLASS = [0x9fb4c0, 0xa9bcc4, 0xb9c4c8];
const ROAD = 60, CHUNK = 320, CELL = 40;
// Öz modeli olan binalar: landmarks.js qurur. Divar toqquşması buradan gəlir
const MARKS = new Set([253081850, 253082095, 253081914, 152809510, 153876715, 253082269, 901738189]);

const UP = new THREE.Vector3(0, 1, 0), N = new THREE.Vector3(), Q = new THREE.Quaternion();

const NEAR = { line: 420, side: 900, iron: 1300 }; // xırda səthlər uzaqda onsuz da görünmür
class Mesher {
  constructor(H = () => 0) { this.H = H; this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  vert(x, y, z, nx, ny, nz, u, v, c) {
    this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push(u, v); this.c.push(c.r, c.g, c.b);
    return this.p.length / 3 - 1;
  }
  flat(ring, holes, y, c) {
    const pts = ring.map(([x, z]) => new THREE.Vector2(x, z)), hs = holes.map((h) => h.map(([x, z]) => new THREE.Vector2(x, z)));
    const tris = THREE.ShapeUtils.triangulateShape(pts, hs), all = pts.concat(...hs);
    const o = this.p.length / 3;
    for (const v of all) this.vert(v.x, y, v.y, 0, 1, 0, v.x / 8, v.y / 8, c);
    for (const [a, b, d] of tris) {
      const A = all[a], B = all[b], D = all[d];
      const up = (B.y - A.y) * (D.x - A.x) - (B.x - A.x) * (D.y - A.y) > 0;
      this.i.push(o + a, o + (up ? b : d), o + (up ? d : b));
    }
  }
  // Çıxıntı: karniz, kəmər və ya dam məhəccəri
  ledge(ring, y, h, out, c, inner = 0) {
    let area = 0; for (let k = 0; k < ring.length; k++) { const a = ring[k], b = ring[(k + 1) % ring.length]; area += a[0] * b[1] - b[0] * a[1]; }
    for (let k = 0; k < ring.length; k++) {
      let a = ring[k], b = ring[(k + 1) % ring.length]; if (area > 0) [a, b] = [b, a]; const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); if (l < 0.4) continue;
      const tx = dx / l, tz = dz / l, nx = -tz, nz = tx, e = Math.max(0, out), A = [a[0] - tx * e, a[1] - tz * e], B = [b[0] + tx * e, b[1] + tz * e], P = (p, o, yy) => [p[0] + nx * o, yy, p[1] + nz * o];
      const quad = (p, q, r, s, m) => { const o = this.vert(...p, ...m, 0, 0, c); this.vert(...q, ...m, 1, 0, c); this.vert(...r, ...m, 1, 1, c); this.vert(...s, ...m, 0, 1, c); this.i.push(o, o + 1, o + 2, o, o + 2, o + 3); };
      quad(P(A, out, y), P(B, out, y), P(B, out, y + h), P(A, out, y + h), [nx, 0, nz]); quad(P(A, out, y + h), P(B, out, y + h), P(B, -inner, y + h), P(A, -inner, y + h), [0, 1, 0]);
      if (out > 0) quad(P(A, 0, y), P(B, 0, y), P(B, out, y), P(A, out, y), [0, -1, 0]); if (inner) quad(P(B, -inner, y), P(A, -inner, y), P(A, -inner, y + h), P(B, -inner, y + h), [-nx, 0, -nz]);
    }
  }
  // Hər divar öz pəncərə bölgüsünü daşıyır: fa = pəncərə addımı, mərtəbə, mərtəbə sayı, uzunluq; fb = bina ədədi, hündürlük, qapı, variant
  walls(ring, y0, y1, c, { kind, seed, ref = y0, hole = false, shop = false, out = null }) {
    this.fa ??= []; this.fb ??= []; let area = 0;
    for (let k = 0; k < ring.length; k++) { const a = ring[k], b = ring[(k + 1) % ring.length]; area += a[0] * b[1] - b[0] * a[1]; }
    let long = 0; for (let k = 0; k < ring.length; k++) { const a = ring[k], b = ring[(k + 1) % ring.length]; long = Math.max(long, Math.hypot(b[0] - a[0], b[1] - a[1])); }
    for (let k = 0; k < ring.length; k++) {
      let a = ring[k], b = ring[(k + 1) % ring.length]; if (area > 0 !== hole) [a, b] = [b, a];
      const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); if (l < 0.05) continue;
      const nx = -dz / l, nz = dx / l, H = y1 - ref, g = shop ? shopLayout(l, H, seed) : layout(kind, l, H, seed, !hole && l > long * 0.55 && ref <= y0 + 9 && !out?.above), v0 = y0 - ref, v1 = y1 - ref;
      const o = this.vert(a[0], y0, a[1], nx, 0, nz, 0, v0, c);
      this.vert(b[0], y0, b[1], nx, 0, nz, l, v0, c); this.vert(b[0], y1, b[1], nx, 0, nz, l, v1, c); this.vert(a[0], y1, a[1], nx, 0, nz, 0, v1, c);
      for (let q = 0; q < 4; q++) { this.fa.push(g.bw, g.fh, g.floors, l); this.fb.push(seed, H, g.door, g.variant); }
      this.i.push(o, o + 1, o + 2, o, o + 2, o + 3); out?.list.push({ x: a[0], z: a[1], tx: dx / l, tz: dz / l, a: Math.atan2(-dz, dx), l, g, kind, seed, ref, y1, c: out.trim, hole, shop, above: out.above });
    }
  }
  // Məhəllə evinin çardaq damı: dörd yamac, saçaq kənara çıxır
  hip(r, y, c) {
    const d = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]); if (r.length !== 4) return false; let turn = 0; for (let k = 0; k < 4; k++) { const a = r[k], b = r[(k + 1) % 4], e = r[(k + 2) % 4]; turn += Math.sign((b[0] - a[0]) * (e[1] - b[1]) - (b[1] - a[1]) * (e[0] - b[0])); } if (Math.abs(turn) !== 4) return false;
    const cx = (r[0][0] + r[1][0] + r[2][0] + r[3][0]) / 4, cz = (r[0][1] + r[1][1] + r[2][1] + r[3][1]) / 4; let q = r.map(([x, z]) => { const l = Math.hypot(x - cx, z - cz), k = (l + 0.55) / l; return [cx + (x - cx) * k, cz + (z - cz) * k]; }); if (d(q[0], q[1]) < d(q[1], q[2])) q = [q[1], q[2], q[3], q[0]];
    const w = Math.min(d(q[1], q[2]), d(q[3], q[0])), L = Math.min(d(q[0], q[1]), d(q[2], q[3])); if (w > 16 || w < 3) return false; const m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], A = m(q[3], q[0]), B = m(q[1], q[2]), t = Math.min(0.5, (w * 0.5) / L), top = y + Math.min(2.8, w * 0.27) + 0.05, R0 = [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t], R1 = [B[0] + (A[0] - B[0]) * t, B[1] + (A[1] - B[1]) * t], e = y + 0.05;
    const face = (pts) => { const [a, b] = pts, ux = (b[0] - a[0]) / d(a, b), uz = (b[2] - a[2]) / d(a, b) || 0, V = pts.map((p) => new THREE.Vector3(...p)), X = V[1].clone().sub(V[0]).normalize(), n = X.clone().cross(V[2].clone().sub(V[0])).normalize(); const flip = n.y < 0; if (flip) n.negate(); const S = new THREE.Vector3().crossVectors(n, X); if (S.y < 0) S.negate(); const o = this.p.length / 3; for (const p of V) { const v = p.clone().sub(V[0]); this.vert(p.x, p.y, p.z, n.x, n.y, n.z, v.dot(X) / 2.2, v.dot(S) / 2.2, c); } for (let i = 2; i < V.length; i++) flip ? this.i.push(o, o + i, o + i - 1) : this.i.push(o, o + i - 1, o + i); };
    const E = (p) => [p[0], e, p[1]], T = (p) => [p[0], top, p[1]]; face([E(q[0]), E(q[1]), T(R1), T(R0)]); face([E(q[2]), E(q[3]), T(R0), T(R1)]); face([E(q[1]), E(q[2]), T(R1)]); face([E(q[3]), E(q[0]), T(R0)]); return true;
  }
  ribbon(line, w, y, c) { // relyefin üstünə sərilir: ən çox 6 m-lik parçalar
    const H = this.H, pts = [line[0]];
    for (let k = 1; k < line.length; k++) { const [ax, az] = line[k - 1], [bx, bz] = line[k], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 6)); for (let t = 1; t <= n; t++) pts.push([ax + (bx - ax) * t / n, az + (bz - az) * t / n]); }
    const put = (x, z) => this.vert(x, H(x, z) + y, z, 0, 1, 0, x / 7, -z / 7, c);
    for (let k = 0; k < pts.length - 1; k++) {
      const [ax, az] = pts[k], [bx, bz] = pts[k + 1], l = Math.hypot(bx - ax, bz - az); if (l < 0.05) continue;
      const nx = (-(bz - az) / l) * w / 2, nz = ((bx - ax) / l) * w / 2;
      const o = put(ax + nx, az + nz); put(bx + nx, bz + nz); put(bx - nx, bz - nz); put(ax - nx, az - nz);
      this.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
    if (w > 3) for (const [x, z] of line) { // birləşmələrdə künclər boş qalmasın
      const o = put(x, z);
      for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; put(x + Math.cos(a) * w / 2, z + Math.sin(a) * w / 2); }
      for (let k = 0; k < 10; k++) this.i.push(o, o + 1 + ((k + 1) % 10), o + 1 + k);
    }
  }
  mesh(mat) {
    if (!this.i.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    if (this.fa) { g.setAttribute('fa', new THREE.Float32BufferAttribute(this.fa, 4)); g.setAttribute('fb', new THREE.Float32BufferAttribute(this.fb, 4)); }
    g.setIndex(this.i); g.computeBoundingSphere();
    return new THREE.Mesh(g, mat);
  }
}

export default {
  id: 'city',
  requires: ['render', 'physics', 'sky'],
  async init(core) {
    this.core = core;
    const res = await fetch('assets/map/baku.json'); if (!res.ok) throw new Error('xəritə yüklənmədi');
    const d = await res.json(), S = 1 / d.precision, { scene } = core.get('render');
    const tr = await fetch('assets/map/terrain.json'); if (!tr.ok) throw new Error('relyef yüklənmədi');
    this.terrain = await tr.json(); const H = (x, z) => this.height(x, z);
    const ring = (f) => { const o = []; for (let i = 0; i < f.length; i += 2) o.push([f[i] * S, f[i + 1] * S]); return o; };
    const col = (h) => new THREE.Color(h), chunks = new Map();
    const chunk = (x, z) => {
      const k = Math.floor(x / CHUNK) + '|' + Math.floor(z / CHUNK);
      if (!chunks.has(k)) chunks.set(k, { w0: new Mesher(), w1: new Mesher(), w2: new Mesher(), w3: new Mesher(), w4: new Mesher(), w0b: new Mesher(), w1b: new Mesher(), w3b: new Mesher(), w4b: new Mesher(), shop: new Mesher(), roof: new Mesher(), tiles: new Mesher(), iron: new Mesher(), road: new Mesher(H), side: new Mesher(H), line: new Mesher(H) });
      return chunks.get(k);
    };

    // --- binalar və divar şəbəkəsi
    this.buildings = []; this.tops = []; this.bal = []; this.facades = []; this.cells = new Map(); this.blocks = new Map();
    const addCell = (x, z, s) => { const k = Math.floor(x / CELL) + '|' + Math.floor(z / CELL); let c = this.cells.get(k); if (!c) this.cells.set(k, (c = new Set())); c.add(s); };
    this.marks = new Map(); this.addCell = addCell;
    for (const [id, h10, m10, , rings] of d.buildings) {
      const rs = rings.map(ring), out = rs[0], [x, z] = out[0], g0 = Math.min(...out.map((p) => H(...p))), min = m10 * S + g0 - (m10 ? 0 : 1), h = Math.max(3, h10 * S) + g0;
      const tall = h10 * S, kind = tall > 45 ? 2 : tall > 26 ? (id % 5 < 3 ? 1 : 4) : tall < 8.6 ? 3 : id % 6 === 0 ? 1 : id % 9 === 1 ? 4 : 0, seed = (id * 0.61803398875) % 1, tone = kind === 2 ? GLASS : PAINT[kind], c = col(tone[id % tone.length]), roof = col(ROOF[id % ROOF.length]);
      if (MARKS.has(id)) this.marks.set(id, { ring: out, h: h - g0, g: g0 });
      else {
        const ch = chunk(x, z);
        const lo = Math.max(...out.map((p) => H(...p))), hasShop = !m10 && h10 > 85 && kind !== 2 && id % 5 < 3, base = lo + 4.45, trim = c.clone().lerp(col(0xffffff), 0.2), split = hasShop && base < h - 3, ref = m10 ? min : Math.min(lo + 0.1, Math.max(g0, h - Math.max(2.95, (h - g0) * 0.6)));
        for (const r of rs) { const hole = r !== out, s = split && !hole, o = { list: this.facades, trim: trim.clone().multiplyScalar(0.78).getHex(), above: s || m10 > 0 }; ch['w' + kind + (kind !== 2 && (seed * 5.37) % 1 > 0.5 ? 'b' : '')].walls(r, s ? base : min, h, c, { kind, seed, hole, ref: s ? base : ref, out: o }); if (s) { ch.shop.walls(r, min, base, c, { kind, seed, ref: base - 4.4, shop: true, out: o }); } }
        if (split) ch.roof.ledge(out, base - 0.16, 0.32, 0.22, trim);
        const hip = kind === 3 && !m10 && rs.length === 1 && id % 5 < 3 && ch[id % 3 ? 'iron' : 'tiles'].hip(out, h, col(id % 3 ? [0x9aa09f, 0x8a5b48, 0x7d8a86, 0x9c8f80][id % 4] : 0xc9a899));
        if (!hip) { if (kind === 0 || kind === 4) { ch.roof.ledge(out, h - 0.45, 0.45, kind ? 0.12 : 0.38, trim); ch.roof.ledge(out, h, 0.75, 0, trim, 0.22); } else if (kind === 2) ch.roof.ledge(out, h, 1.4, 0, col(0x59646b), 0.3); else ch.roof.ledge(out, h, kind === 1 ? 0.6 : 0.35, 0.06, c, 0.2); }
        ch.roof.flat(out, rs.slice(1), h, roof);
        let cx = 0, cz = 0; for (const p of out) { cx += p[0] / out.length; cz += p[1] / out.length; } if (!hip && h10 > 60 && inside(out, cx, cz)) this.tops.push([cx, h, cz, id]);
      }
      if (m10 < 30) for (const r of rs) for (let i = 0; i < r.length; i++) {
        const a = r[i], b = r[(i + 1) % r.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.05) continue;
        const s = { ax: a[0], az: a[1], bx: b[0], bz: b[1], h, body: null };
        for (let t = 0, n = Math.ceil(l / 15); t <= n; t++) addCell(a[0] + (b[0] - a[0]) * t / n, a[1] + (b[1] - a[1]) * t / n, s);
      }
      const B = { ring: out, h, holes: rs.slice(1) }; this.buildings.push(B); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [px, pz] of out) { x0 = Math.min(x0, px); x1 = Math.max(x1, px); z0 = Math.min(z0, pz); z1 = Math.max(z1, pz); } for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) { const k = i + '|' + j; (this.blocks.get(k) ?? this.blocks.set(k, []).get(k)).push(B); }
    }

    // --- yollar və hərəkət qrafı
    this.nodes = new Map(); this.edges = []; this.paths = [];
    const node = (p) => { const k = p[0].toFixed(1) + '|' + p[1].toFixed(1); if (!this.nodes.has(k)) this.nodes.set(k, { x: p[0], z: p[1], out: [] }); return this.nodes.get(k); };
    const asphalt = col(0xa9a9ad), side = col(0xcfc8ba), foot = col(0xd8cdb8), line = col(0xe9e6dc), lamps = [];
    for (const [ci, w10, flatPts, oneway] of d.roads) {
      const cls = d.roadClasses[ci], w = w10 * S, pts = ring(flatPts), drive = DRIVE.has(cls);
      let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      const mid = pts[pts.length >> 1], ch0 = chunk(...mid), r = ch0.road;
      if (!drive) { ch0.side.ribbon(pts, w, -0.07, foot); if (len > 12) this.paths.push({ pts, len }); continue; }
      const main = MAIN.has(cls), y = main ? 0 : -0.025;
      if (cls !== 'service') ch0.side.ribbon(pts, w + 4, -0.05, side);
      r.ribbon(pts, w, y, asphalt);
      if (main) for (let i = 1; i < pts.length; i++) { // qırıq zolaq xətti
        const [ax, az] = pts[i - 1], [bx, bz] = pts[i], l = Math.hypot(bx - ax, bz - az);
        for (let t = 2; t + 3 < l; t += 8) ch0.line.ribbon([[ax + (bx - ax) * t / l, az + (bz - az) * t / l], [ax + (bx - ax) * (t + 3) / l, az + (bz - az) * (t + 3) / l]], 0.16, 0.03, line);
        for (let t = 10; t < l; t += 36) lamps.push([ax + (bx - ax) * t / l - (bz - az) / l * (w / 2 + 1), az + (bz - az) * t / l + (bx - ax) / l * (w / 2 + 1), Math.atan2(-(bz - az), bx - ax) + Math.PI]);
      }
      const A = node(pts[0]), B = node(pts.at(-1));
      if (A !== B && len > 1) {
        const e = { pts, w, len, main, cls, from: A, to: B, oneway: !!oneway }; A.out.push(e); this.edges.push(e);
        if (!oneway) { const b = { pts: [...pts].reverse(), w, len, main, cls, from: B, to: A, oneway: false }; B.out.push(b); this.edges.push(b); }
      }
    }

    this.roadCells = new Map(); for (const e of this.edges) for (let i = 1; i < e.pts.length; i++) { const [ax, az] = e.pts[i - 1], [bx, bz] = e.pts[i], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 25) || 1; for (let t = 0; t <= n; t++) { const k = Math.floor((ax + (bx - ax) * t / n) / ROAD) + '|' + Math.floor((az + (bz - az) * t / n) / ROAD); let c = this.roadCells.get(k); if (!c) this.roadCells.set(k, (c = new Set())); c.add(e); } }

    // --- quru, dəniz, parklar
    const base = new Mesher(); this.land = d.land.map((l) => ring(l[0]));
    for (const l of this.land) base.flat(l, [], -0.15, col(0xffffff));
    const greens = [], paint = [];
    for (const [k, rs] of d.areas) { if (k === 0) continue; const q = rs.map(ring); paint.push([k, q]); if (k === 2) greens.push(q[0]); }
    this.greens = greens; this.findLots(greens, chunk, asphalt, line); this.pickSalon(); this.findRamps();

    const wetStd = (o, w) => soak(new THREE.MeshStandardNodeMaterial({ vertexColors: true, ...o }), w), mats = {};
    const sun = core.modules.get('sky').u.sun, sheet = (n) => material(n), T = { road: sheet('road'), paving: sheet('paving'), tiles: sheet('tiles'), iron: sheet('iron'), gravel: sheet('gravel'), stone: sheet('stone') };
    for (let k = 0; k < 5; k++) { mats['w' + k] = facadeMaterial(k, sun); if (k !== 2) mats['w' + k + 'b'] = facadeMaterial(k, sun, 1); } mats.shop = shopMaterial(sun);
    // Foto teksturanın normal xəritəsi: z ayrıca saxlanmır, b kanalı parlaqlıqdır
    const photo = (t, q, k = 1) => { const n = texture(t.nor, q), v = n.xy.mul(2).sub(1).mul(k), m = new THREE.MeshStandardNodeMaterial({ vertexColors: true, side: THREE.DoubleSide }); m.normalNode = normalMap(vec3(v.mul(0.5).add(0.5), 1)); m.roughnessNode = n.z; return m; };
    for (const n of ['tiles', 'iron']) { mats[n] = photo(T[n], uv()); mats[n].colorNode = texture(T[n].map, uv()).rgb.mul(1.6); if (n === 'iron') mats[n].metalnessNode = float(0.35); }
    { const up = step(0.6, normalWorldGeometry.y), P = positionWorld, flat = P.xz.div(3.5), wall = vec2(P.x.add(P.z).div(2.2), P.y.div(2.2)), m = (mats.roof = new THREE.MeshStandardNodeMaterial({ vertexColors: true, side: THREE.DoubleSide })); m.colorNode = mix(texture(T.stone.map, wall).rgb, texture(T.gravel.map, flat).rgb, up).mul(2.1); m.roughnessNode = float(0.88); }
    const ground = (t, scale, k, bright) => { const q = positionWorld.xz.div(scale), far = texture(t.map, q.div(9.7)).rgb.dot(vec3(0.33)).mul(1.4).add(0.5), m = photo(t, uv(), k), n = texture(t.nor, q), v = n.xy.mul(2).sub(1).mul(k); m.colorNode = texture(t.map, q).rgb.mul(bright).mul(far); m.roughnessNode = n.z; m.normalNode = cameraViewMatrix.mul(vec4(normalWorldGeometry.add(vec3(v.x, 0, v.y.negate())), 0)).xyz.normalize(); return m; };
    this.nightWet = shared(uniform(0)); const road = ground(T.road, 5, 0.9, 0.62); road.roughnessNode = road.roughnessNode.mul(float(1).sub(this.nightWet.mul(0.52))); mats.road = soak(road, { dark: 0.55 }); mats.side = soak(ground(T.paving, 3, 0.8, 1.35), { pool: 0.6, dark: 0.4 }); mats.line = wetStd({ roughness: 0.55 }, { dark: 0.2 });
    const detail = tex(canvas(512, 512, (g) => { g.fillStyle = '#808080'; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 26000; i++) { const v = 70 + Math.random() * 130; g.fillStyle = `rgba(${v},${v},${v},.35)`; g.fillRect(Math.random() * 512, Math.random() * 512, 1 + Math.random() * 3, 1 + Math.random() * 3); } }), false);
    const groundMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.95 }); groundMat.colorNode = texture(this.groundTexture(paint, 4096)).rgb.mul(texture(detail, positionWorld.xz.div(5)).r.mul(1.1).add(0.45)).mul(texture(detail, positionWorld.xz.div(47)).r.mul(0.7).add(0.65));
    soak(groundMat, { pool: 0, dark: 0.35, film: 0.6 }); this.relief(scene, groundMat, base);
    this.chunks = []; const casters = new Map(); for (const c of chunks.values()) for (const k in mats) { const m = c[k].mesh(mats[k]); if (!m) continue; m.receiveShadow = true; scene.add(still(m)); const o = { m, k, s: m.geometry.boundingSphere }; this.chunks.push(o); if (k[0] === 'w' || ['shop', 'roof', 'tiles', 'iron'].includes(k)) (casters.get(c) ?? casters.set(c, []).get(c)).push(m.geometry); }
    for (const l of casters.values()) scene.add(shade(l)); // bir məhəllənin bütün divarları və damları kölgə üçün bir obyektdir
    this.time = shared(uniform(0)); const wn = water(), seaMat = new THREE.MeshStandardNodeMaterial({ color: 0x07303c, roughness: 0.09, metalness: 0.25 }), wu = positionWorld.xz.div(26);
    const n1 = texture(wn, wu.add(vec2(this.time.mul(0.018), this.time.mul(0.011)))).rgb, n2 = texture(wn, wu.mul(2.7).sub(vec2(this.time.mul(0.03), this.time.mul(0.014)))).rgb; seaMat.normalNode = normalMap(n1.add(n2).mul(0.5), vec2(0.55));
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(30000, 30000, 40, 40).rotateX(-Math.PI / 2), seaMat); sea.position.y = -1.6; sea.receiveShadow = true; scene.add(sea);

    this.flames(); this.plants(scene, greens, 3600); this.lamps(scene, lamps); this.balconies(); this.shopLights(); this.details(scene);
    this.drawMap();
    this.active = new Map(); this.timer = 0;
    return this;
  },

  // Avtosalon başlanğıca ən yaxın ikinci dayanacaqdadır: birincisi gecə yığıncağına qalır
  pickSalon() { const l = [...this.lots].sort((a, b) => Math.hypot(a.x - 831, a.z + 503) - Math.hypot(b.x - 831, b.z + 503)); if (l.length > 3) l[1].salon = true; },

  // Tramplinlər: enli prospektlərin ortasında, iki istiqamətin arasında
  findRamps() {
    this.ramps = []; this.rampCells = new Map(); const L = 9, W = 4, T = 1.9;
    for (const e of [...this.edges].filter((e) => e.main && e.w >= 11 && e.len > 75).sort((a, b) => b.len - a.len)) {
      if (this.ramps.length >= 16) break; let s = e.len / 2, i = 1, l = 1; for (; i < e.pts.length; i++) { l = Math.hypot(e.pts[i][0] - e.pts[i - 1][0], e.pts[i][1] - e.pts[i - 1][1]); if (s <= l) break; s -= l; } if (i === e.pts.length || l < 56) continue;
      s = Math.max(28, Math.min(l - 28, s)); const [ax, az] = e.pts[i - 1], dx = (e.pts[i][0] - ax) / l, dz = (e.pts[i][1] - az) / l, x = ax + dx * s, z = az + dz * s;
      if (this.ramps.some((r) => Math.hypot(r.x - x, r.z - z) < 380) || this.lots.some((r) => Math.hypot(r.x - x, r.z - z) < 90) || Math.hypot(x - 831, z + 503) < 60) continue;
      const r = { x, z, dx, dz, L, W, T, a: Math.atan2(dx, dz) }; this.ramps.push(r); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const k = Math.floor(x / 40) + i + '|' + (Math.floor(z / 40) + j); if (!this.rampCells.has(k)) this.rampCells.set(k, []); this.rampCells.get(k).push(r); }
    }
  },
  rampAt(x, z) {
    if (!this.rampCells?.size) return null; const c = this.rampCells.get(Math.floor(x / 40) + '|' + Math.floor(z / 40)); if (!c) return null;
    for (const r of c) { const u = (x - r.x) * r.dx + (z - r.z) * r.dz, v = (x - r.x) * r.dz - (z - r.z) * r.dx; if (Math.abs(u) <= r.L / 2 && Math.abs(v) <= r.W / 2) { const t = u / r.L + 0.5; return { r, h: r.T * t * (0.55 + 0.45 * t), k: (r.T * (0.55 + 0.9 * t)) / r.L }; } } return null;
  },

  // Yerin hündürlüyü: şəbəkənin üçbucaqları ilə eyni, ona görə təkər yola tam oturur
  height(x, z) { const g = this.ground(x, z), r = this.rampAt(x, z); return r ? g + r.h : g; },
  ground(x, z) {
    const t = this.terrain, u = (x - t.x0) / t.step, v = (z - t.z0) / t.step, i = Math.floor(u), j = Math.floor(v);
    if (i < 0 || j < 0 || i >= t.nx - 1 || j >= t.nz - 1) return 0;
    const a = u - i, b = v - j, k = j * t.nx + i, h = t.h, h10 = h[k + 1], h01 = h[k + t.nx];
    return (a + b <= 1 ? h[k] + (h10 - h[k]) * a + (h01 - h[k]) * b : h[k + t.nx + 1] + (h01 - h[k + t.nx + 1]) * (1 - a) + (h10 - h[k + t.nx + 1]) * (1 - b)) * t.scale;
  },

  normal(x, z, out) {
    const e = 1.5, q = this.rampAt(x, z), nx = this.ground(x - e, z) - this.ground(x + e, z) - (q ? q.k * q.r.dx * 2 * e : 0), nz = this.ground(x, z - e) - this.ground(x, z + e) - (q ? q.k * q.r.dz * 2 * e : 0), l = Math.hypot(nx, 2 * e, nz);
    return out.set(nx / l, (2 * e) / l, nz / l);
  },

  // Obyekti yoxuşa uyğun əyib yerə qoyur
  place(obj, x, z, heading, lift = 0) {
    this.normal(x, z, N); obj.position.set(x, this.height(x, z) + lift, z);
    obj.quaternion.setFromUnitVectors(UP, N).multiply(Q.setFromAxisAngle(UP, heading));
  },

  groundTexture(paint, px) { // parklar və meydanlar yerin şəklinə çəkilir
    const t = this.terrain, w = (t.nx - 1) * t.step, h = (t.nz - 1) * t.step, c = document.createElement('canvas'); c.width = px; c.height = px;
    const g = c.getContext('2d'); g.fillStyle = '#c3b595'; g.fillRect(0, 0, px, px); g.setTransform(px / w, 0, 0, px / h, (-t.x0 * px) / w, (-t.z0 * px) / h);
    for (const [k, rs] of paint) { g.beginPath(); for (const r of rs) { r.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z))); g.closePath(); } g.fillStyle = ['#c3b595', '#4f93a8', '#7f9558', '#cfc4b0'][k]; g.fill('evenodd'); }
    g.setTransform(1, 0, 0, 1, 0, 0);
    for (let i = 0; i < px * 12; i++) { g.fillStyle = i % 2 ? 'rgba(60,45,20,.07)' : 'rgba(255,250,230,.08)'; const s = 1 + Math.random() * 3; g.fillRect(2 + Math.random() * (px - 6), 2 + Math.random() * (px - 6), s, s); }
    const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8; return x;
  },

  relief(scene, mat, base) {
    const t = this.terrain, W = (t.nx - 1) * t.step, D = (t.nz - 1) * t.step, uv = (x, z) => [(x - t.x0) / W, 1 - (z - t.z0) / D];
    for (let i = 0; i < base.u.length / 2; i++) [base.u[i * 2], base.u[i * 2 + 1]] = uv(base.p[i * 3], base.p[i * 3 + 2]);
    const flat = base.mesh(mat); flat.receiveShadow = true; scene.add(still(flat));
    const B = 34, n = new THREE.Vector3();
    for (let bj = 0; bj < t.nz - 1; bj += B) for (let bi = 0; bi < t.nx - 1; bi += B) {
      const w = Math.min(B, t.nx - 1 - bi) + 1, d = Math.min(B, t.nz - 1 - bj) + 1, pos = [], nor = [], tex = [], idx = [];
      for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) {
        const x = t.x0 + (bi + i) * t.step, z = t.z0 + (bj + j) * t.step, h = t.h[(bj + j) * t.nx + bi + i] * t.scale;
        pos.push(x, h > 0 ? h - 0.15 : -0.17, z); this.normal(x, z, n); nor.push(n.x, n.y, n.z); tex.push(...uv(x, z));
      }
      for (let j = 0; j < d - 1; j++) for (let i = 0; i < w - 1; i++) {
        const k = (bj + j) * t.nx + bi + i; if (!(t.h[k] + t.h[k + 1] + t.h[k + t.nx] + t.h[k + t.nx + 1])) continue;
        const a = j * w + i; idx.push(a, a + w, a + 1, a + 1, a + w, a + w + 1);
      }
      if (!idx.length) continue;
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(tex, 2)); g.setIndex(idx);
      const m = new THREE.Mesh(g, mat); m.receiveShadow = true; scene.add(still(m));
    }
  },

  // Alov Qüllələrinin şüşəsi və gecə LED alovu (forması landmarks.js-dədir)
  flames() {
    this.night = shared(uniform(0)); const m0 = (this.flameMat = new THREE.MeshPhysicalNodeMaterial({ color: 0x4f7488, metalness: 0.85, roughness: 0.1, side: THREE.DoubleSide })), P = positionWorld;
    const floors = step(0.12, fract(P.y.div(3.6))).mul(step(0.05, fract(P.x.add(P.z).div(2.6)))); m0.colorNode = mix(vec3(0.05, 0.055, 0.06), vec3(0.3, 0.35, 0.38), floors);
    const y01 = uv().y, nz = mx_fractal_noise_float(vec3(P.x.mul(0.035), P.y.mul(0.028).sub(this.time.mul(0.55)), P.z.mul(0.035)), 4), heat = smoothstep(-0.15, 0.75, nz.add(float(1).sub(y01).mul(0.75)).sub(0.22)); // gecə fasadda LED alov
    m0.emissiveNode = mix(vec3(0.85, 0.03, 0.005), vec3(1, 0.42, 0.05), heat).mul(heat).mul(floors.mul(0.85).add(0.15)).mul(this.night).mul(1.05);
  },
  addWall(ax, az, bx, bz, h) { // sonradan qurulan divarın toqquşması; h: üst səth
    const s = { ax, az, bx, bz, h, body: null }, n = Math.ceil(Math.hypot(bx - ax, bz - az) / 15); for (let t = 0; t <= n; t++) this.addCell(ax + (bx - ax) * t / (n || 1), az + (bz - az) * t / (n || 1), s);
  },
  inBuilding(x, z) { return this.buildings.some((b) => Math.abs(b.ring[0][0] - x) < 160 && Math.abs(b.ring[0][1] - z) < 160 && inside(b.ring, x, z)); },
  nearEdge(x, z, r) { // yolun üstündədir?
    for (const e of this.edges) for (let i = 1; i < e.pts.length; i++) { const [ax, az] = e.pts[i - 1], dx = e.pts[i][0] - ax, dz = e.pts[i][1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(ax + dx * t - x, az + dz * t - z) < r + e.w / 2) return true; } return false;
  },

  plants(scene, greens, max) {
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const spots = [];
    for (const g of greens) {
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (const [x, z] of g) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
      const n = Math.min(160, ((x1 - x0) * (z1 - z0)) / 90);
      for (let i = 0; i < n; i++) { const x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0); if (inside(g, x, z) && !this.blocked(x, z, 2)) spots.push([x, z, 0.7 + rnd() * 0.7]); }
    }
    for (let i = spots.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [spots[i], spots[j]] = [spots[j], spots[i]]; }
    spots.length = Math.min(spots.length, max);
    // Tac: kürə boyu düzülmüş yarpaq topaları; normallar kənara baxır, işıq yumşaq düşür
    const pos = [], nor = [], uvs = [], idx = [], X = new THREE.Vector3(), Yv = new THREE.Vector3(), Z = new THREE.Vector3();
    for (let i = 0; i < 132; i++) { const c = crownPoint(i, 132, rnd), sz = 0.55 + rnd() * 0.4; Z.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(); X.set(0, 1, 0.1).cross(Z).normalize().multiplyScalar(sz); Yv.crossVectors(Z, X); const o = pos.length / 3;
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = [c[0] + X.x * u + Yv.x * v, c[1] + X.y * u + Yv.y * v, c[2] + X.z * u + Yv.z * v], l = Math.hypot(p[0], p[1] - 3.5, p[2]); pos.push(...p); nor.push(p[0] / l, (p[1] - 3.5) / l, p[2] / l); uvs.push(u / 2 + 0.5, v / 2 + 0.5); } idx.push(o, o + 1, o + 2, o, o + 2, o + 3); }
    const crown = new THREE.BufferGeometry(); crown.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); crown.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); crown.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); crown.setIndex(idx);
    const br = [new THREE.CylinderGeometry(0.11, 0.2, 2.9, 12, 4).translate(0, 1.45, 0)]; for (let i = 0; i < 5; i++) br.push(new THREE.CylinderGeometry(0.03, 0.075, 1.7, 7).translate(0, 0.85, 0).rotateZ(0.65).rotateY(i * 1.26).translate(0, 2.3 + i * 0.12, 0));
    const c = new THREE.Color(), list = spots.map(([x, z, s]) => ({ x, y: this.height(x, z) - 0.15, z, s, a: rnd() * 6.3, c: c.setHSL(0.2 + rnd() * 0.09, 0.3 + rnd() * 0.2, 0.62 + rnd() * 0.2).getHex() }));
    this.trees = list; this.leafMat = new THREE.MeshStandardNodeMaterial({ map: leaves(), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.8 }); this.leafMat.normalNode = normalViewGeometry.normalize(); this.scatter(scene, list, crown, this.leafMat, true, true, 2200); this.scatter(scene, list, mergeGeometries(br), new THREE.MeshStandardMaterial({ map: Object.assign(material('bark').map.clone(), { repeat: new THREE.Vector2(1, 2.5) }), roughness: 0.95 }), true, false);
  },

  lamps(scene, list) {
    list = list.filter(([x, z]) => !this.blocked(x, z, 0.5));
    const arm = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 6.4, 0], [0, 7.3, 0.15], [0, 7.75, 0.8], [0, 7.7, 1.7]].map((p) => new THREE.Vector3(...p))), 10, 0.045, 7), pole = mergeGeometries([new THREE.CylinderGeometry(0.055, 0.09, 6.5, 14).translate(0, 3.25, 0), new THREE.CylinderGeometry(0.13, 0.17, 0.7, 14).translate(0, 0.35, 0), arm, new THREE.CapsuleGeometry(0.13, 0.45, 4, 10).rotateX(Math.PI / 2).scale(1, 0.5, 1).translate(0, 7.72, 1.9)]);
    this.lampMat = new THREE.MeshStandardMaterial({ color: 0xfff1d8, emissive: 0xffc27a, emissiveIntensity: 0 }); const items = list.map(([x, z, a]) => ({ x, y: this.height(x, z) - 0.1, z, a, s: 1 }));
    this.lampItems = items; this.lampSpots = items.map((l) => [l.x + Math.sin(l.a) * 1.9, l.y + 7.3, l.z + Math.cos(l.a) * 1.9]);
    this.scatter(scene, items, pole, new THREE.MeshStandardMaterial({ color: 0x24282d, metalness: 0.7, roughness: 0.4 }), true, false); this.scatter(scene, items, new THREE.CapsuleGeometry(0.1, 0.4, 4, 12).rotateX(Math.PI / 2).scale(1, 0.3, 1).translate(0, 7.66, 1.9), this.lampMat, false, false);
  },

  // Əsas yolların yanında binasız, düz yerlər tapıb asfalt dayanacaq çəkir. Gecə yığıncaqları burada olur.
  findLots(greens, chunk, asphalt, line) {
    this.lots = [];
    for (const e of this.edges) {
      if (!e.main || e.len < 45) continue; let s = e.len / 2, i = 1, l = 1;
      for (; i < e.pts.length; i++) { l = Math.hypot(e.pts[i][0] - e.pts[i - 1][0], e.pts[i][1] - e.pts[i - 1][1]); if (s <= l) break; s -= l; } if (i === e.pts.length || l < 30) continue;
      const [ax, az] = e.pts[i - 1], dx = (e.pts[i][0] - ax) / l, dz = (e.pts[i][1] - az) / l, rx = ax + dx * s, rz = az + dz * s, gap = e.w / 2 + 3.5, W = 30, D = 24, at = (u, v) => [rx + dx * u - dz * v, rz + dz * u + dx * v]; // u yol boyu, v yoldan sağa
      const [cx, cz] = at(0, gap + D / 2); if (this.lots.some((o) => Math.hypot(o.x - cx, o.z - cz) < 550)) continue;
      let ok = true, lo = 1e9, hi = -1e9; for (let u = -W / 2; ok && u <= W / 2; u += 6) for (let v = 1; ok && v <= gap + D; v += 6) { const [x, z] = at(u, v), h = this.height(x, z); lo = Math.min(lo, h); hi = Math.max(hi, h); ok = hi - lo < 2.2 && !this.blocked(x, z, 4.5) && this.onLand(x, z) && !greens.some((g) => inside(g, x, z)); }
      if (!ok) continue; const c = chunk(cx, cz);
      for (let v = gap + 1.5; v < gap + D; v += 3) c.road.ribbon([at(-W / 2, v), at(W / 2, v)], 3, -0.012, asphalt);
      for (const u of [-1.5, 1.5]) c.road.ribbon([at(u, 0), at(u, gap + 0.5)], 3, -0.014, asphalt);
      for (let u = -W / 2 + 1; u <= W / 2 - 1; u += 2.8) for (const v of [gap + 1, gap + D - 6.5]) c.line.ribbon([at(u, v), at(u, v + 5.2)], 0.12, 0.02, line);
      const slots = []; for (let k = 0; k < 10; k++) slots.push(at(-W / 2 + 2.4 + k * 2.8, gap + 3.8));
      this.lots.push({ x: cx, z: cz, at, gap, D, slots, face: Math.atan2(dz, -dx), road: { x: rx, z: rz, edge: e, s: e.len / 2 } });
    }
  },

  // Təkrarlanan obyektlər: hər 480 m-lik sahə ayrıca instanced mesh-dir, görünməyən çəkilmir
  scatter(scene, list, geo, mat, shadow, tint = true, far = 900) {
    const cells = new Map(); for (const o of list) { const k = Math.floor(o.x / 480) + '|' + Math.floor(o.z / 480); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(o); }
    this.props ??= []; const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
    for (const l of cells.values()) { const im = new THREE.InstancedMesh(geo, mat, l.length); l.forEach((o, i) => { im.setMatrixAt(i, m.compose(p.set(o.x, o.y, o.z), q.setFromAxisAngle(UP, o.a), s.setScalar(o.s))); if (tint && o.c !== undefined) im.setColorAt(i, c.setHex(o.c)); }); im.castShadow = shadow; im.receiveShadow = true; im.computeBoundingSphere(); scene.add(still(im)); this.props.push({ im, far, shadow }); }
  },

  shopLights() { // gecə vitrinlərin işığı səkiyə düşür
    for (const f of this.facades) if (f.shop) for (let i = f.seed > 0.5 ? 1 : 0; i < f.g.n; i += 2) { const t = (i + 0.5) * f.g.bw; this.lampSpots.push([f.x + f.tx * t - f.tz * 2.8, f.ref + 2.9, f.z + f.tz * t + f.tx * 2.8, 0xffd2a0, 0.13]); }
  },
  balconies() { // köhnə binalarda bəzi pəncərə sütunlarının eyvanı var, giriş qapısının üstündə həmişə
    for (const f of this.facades) { if (f.kind || f.hole || f.shop || f.g.floors < 2 || f.g.bw < 2.7) continue; for (let i = 0; i < f.g.n; i++) { const k = Math.sin(i * 12.9 + f.seed * 78.2) * 43758.5, h = k - Math.floor(k); if (h > 0.2 && i !== f.g.door) continue; const t = (i + 0.5) * f.g.bw; for (let j = 1; j < f.g.floors; j++) if (i === f.g.door ? j === 1 : (j + (h * 50 | 0)) % 2) this.bal.push({ x: f.x + f.tx * t, y: f.ref + j * f.g.fh + 0.08, z: f.z + f.tz * t, a: f.a, s: 1 }); } }
  },

  details(scene) { // eyvanlar, damdakı su çənləri və kondisionerlər
    const bars = []; for (let i = 0; i <= 12; i++) bars.push(new THREE.BoxGeometry(0.03, 0.9, 0.03).translate(-1.2 + i * 0.2, 0.55, 0.92)); for (const s of [1, -1]) for (let i = 0; i < 4; i++) bars.push(new THREE.BoxGeometry(0.03, 0.9, 0.03).translate(s * 1.2, 0.55, 0.12 + i * 0.22)); bars.push(new THREE.BoxGeometry(2.46, 0.05, 0.06).translate(0, 1.02, 0.92), new THREE.BoxGeometry(0.06, 0.05, 0.9).translate(1.2, 1.02, 0.47), new THREE.BoxGeometry(0.06, 0.05, 0.9).translate(-1.2, 1.02, 0.47));
    this.scatter(scene, this.bal, mergeGeometries(bars), new THREE.MeshStandardMaterial({ color: 0x1f2328, metalness: 0.7, roughness: 0.45 }), false, false, 260); this.scatter(scene, this.bal, mergeGeometries([new THREE.BoxGeometry(2.6, 0.16, 1.05).translate(0, 0, 0.5), new THREE.BoxGeometry(0.2, 0.35, 0.7).translate(0.95, -0.22, 0.35), new THREE.BoxGeometry(0.2, 0.35, 0.7).translate(-0.95, -0.22, 0.35)]), new THREE.MeshStandardMaterial({ color: 0xd8cdb4, roughness: 0.8 }), true, false, 480);
    const top = this.tops.map(([x, y, z, id]) => ({ x, y, z, a: id % 6, s: 0.8 + (id % 5) * 0.12 })); this.scatter(scene, top.filter((_, i) => i % 3), mergeGeometries([new THREE.CapsuleGeometry(0.75, 1.5, 4, 14).rotateZ(Math.PI / 2).translate(0, 1.35, 0), new THREE.BoxGeometry(0.12, 0.9, 1.2).translate(0.7, 0.4, 0), new THREE.BoxGeometry(0.12, 0.9, 1.2).translate(-0.7, 0.4, 0)]), new THREE.MeshStandardMaterial({ color: 0xaeb6ba, metalness: 0.75, roughness: 0.38 }), false, false, 1100);
    this.scatter(scene, top.map((o) => ({ ...o, x: o.x + 2.6 })), mergeGeometries([new THREE.BoxGeometry(1.3, 1, 0.9).translate(0, 0.6, 0), new THREE.CylinderGeometry(0.36, 0.36, 0.08, 24).rotateX(Math.PI / 2).translate(0, 0.62, 0.47)].map((g) => g.toNonIndexed())), new THREE.MeshStandardMaterial({ color: 0xc9ccca, metalness: 0.3, roughness: 0.6 }), false, false, 450);
  },

  isGreen(x, z) { const g = this.greenMask, i = Math.floor((x - g.x0) / 2), j = Math.floor((z - g.z0) / 2); return i >= 0 && j >= 0 && i < g.n && j < g.n && g.d[(j * g.n + i) * 4] > 200; },

  drawMap() {
    const gx = -2400, gz = -3400, gn = 3800, gc = canvas(gn, gn, (g) => { g.setTransform(0.5, 0, 0, 0.5, -gx / 2, -gz / 2); const path = (r) => { g.beginPath(); r.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z))); }; g.fillStyle = '#fff'; this.greens.forEach((r) => { path(r); g.fill(); }); g.fillStyle = g.strokeStyle = '#000'; this.buildings.forEach((b) => { path(b.ring); g.fill(); }); for (const e of this.edges) { path(e.pts); g.lineWidth = e.w + 5; g.stroke(); } for (const p of this.paths) { path(p.pts); g.lineWidth = 3.4; g.stroke(); } });
    this.greenMask = { x0: gx, z0: gz, n: gn, d: gc.getContext('2d').getImageData(0, 0, gn, gn).data }; // mini xəritənin şəkli bir dəfə çəkilir
    const x0 = -2000, z0 = -3100, size = 7100, px = 2048, k = px / size, c = document.createElement('canvas'); c.width = c.height = px;
    const g = c.getContext('2d'); g.fillStyle = '#2f6f86'; g.fillRect(0, 0, px, px); g.setTransform(k, 0, 0, k, -x0 * k, -z0 * k);
    const poly = (r, f) => { g.beginPath(); r.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z))); g.closePath(); g.fillStyle = f; g.fill(); };
    this.land.forEach((l) => poly(l, '#d9cfb9')); this.greens.forEach((l) => poly(l, '#a9bf86')); this.buildings.forEach((b) => poly(b.ring, '#b9a988'));
    g.lineCap = g.lineJoin = 'round';
    for (const e of this.edges) { g.beginPath(); e.pts.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z))); g.strokeStyle = e.main ? '#ffffff' : '#f3eee2'; g.lineWidth = Math.max(e.w, 7); g.stroke(); }
    this.map = { canvas: c, x0, z0, k };
  },

  *segments(x, z, r) {
    const seen = new Set();
    for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) {
      for (const s of this.cells.get(i + '|' + j) ?? []) if (!seen.has(s)) { seen.add(s); yield s; }
    }
  },

  blocked(x, z, r) { for (const s of this.segments(x, z, r + 8)) if (near(s, x, z).d < r) return true; return false; },

  // Nöqtə binanın içindədir? (həyətlər sayılmır)
  within(x, z) { for (const b of this.blocks.get(Math.floor(x / CELL) + '|' + Math.floor(z / CELL)) ?? []) if (inside(b.ring, x, z) && !b.holes.some((h) => inside(h, x, z))) return true; return false; },

  // Dairəni (piyadanı) divarlardan kənara itələyir
  pushOut(p, r) {
    for (let k = 0; k < 2; k++) for (const s of this.segments(p.x, p.z, r + 1)) { const n = near(s, p.x, p.z); if (n.d < r && n.d > 1e-5) { p.x += ((p.x - n.x) / n.d) * (r - n.d); p.z += ((p.z - n.z) / n.d) * (r - n.d); } }
  },

  // a→b şüası divara dəyirsə, 0..1 məsafəsini qaytarır
  ray(a, b) {
    let best = 1; const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz);
    for (const s of this.segments((a.x + b.x) / 2, (a.z + b.z) / 2, len / 2 + 1)) {
      const ex = s.bx - s.ax, ez = s.bz - s.az, q = dx * ez - dz * ex; if (Math.abs(q) < 1e-6) continue;
      const t = ((s.ax - a.x) * ez - (s.az - a.z) * ex) / q, u = ((s.ax - a.x) * dz - (s.az - a.z) * dx) / q;
      if (t > 0 && t < best && u >= 0 && u <= 1 && a.y + (b.y - a.y) * t < s.h) best = t;
    }
    return best;
  },

  onLand(x, z) { return this.land.some((l) => inside(l, x, z)); },

  nearestRoad(x, z, filter = () => true) {
    let best = null, bd = Infinity; const ci = Math.floor(x / ROAD), cj = Math.floor(z / ROAD), seen = new Set();
    for (let r = 0; r < 120 && bd > (r - 1) * ROAD; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j += Math.abs(i) === r ? 1 : Math.max(1, 2 * r)) for (const e of this.roadCells.get(ci + i + '|' + (cj + j)) ?? []) {
      if (seen.has(e) || !filter(e)) continue; seen.add(e);
      for (let i = 1; i < e.pts.length; i++) {
        const [ax, az] = e.pts[i - 1], [bx, bz] = e.pts[i], n = near({ ax, az, bx, bz }, x, z);
        if (n.d < bd) { bd = n.d; best = { x: n.x, z: n.z, heading: Math.atan2(bx - ax, bz - az), edge: e, i, d: n.d }; }
      }
    }
    return best;
  },

  // Fizika divarları yalnız maşınların ətrafında mövcuddur
  update(dt) {
    const night = this.core.get('sky').night; this.time.value += dt; this.night.value = night; light.night.value = night;
    this.lampMat.emissiveIntensity = night * 14; this.nightWet.value = night; // gecə asfalt nəm kimi parlayır
    if ((this.timer -= dt) > 0) return; this.timer = 0.25;
    const eye = this.core.get('sky').focus, far = [0.4, 0.65, 1, 1.5][gfx.view]; for (const o of this.props) { const s = o.im.boundingSphere, d = Math.hypot(s.center.x - eye.x, s.center.z - eye.z) - s.radius; o.im.visible = d < o.far * far; o.im.castShadow = o.shadow && d < 160; } for (const o of this.chunks) if (NEAR[o.k]) o.m.visible = Math.hypot(o.s.center.x - eye.x, o.s.center.z - eye.z) - o.s.radius < NEAR[o.k] * far;
    const { world, CANNON } = this.core.get('physics'), keep = new Set();
    const cars = this.core.has('vehicles') ? this.core.get('vehicles').list : [];
    for (const v of cars) for (const s of this.segments(v.body.position.x, v.body.position.z, 28)) {
      keep.add(s); if (this.active.has(s)) continue;
      const l = Math.hypot(s.bx - s.ax, s.bz - s.az), mx = (s.ax + s.bx) / 2, mz = (s.az + s.bz) / 2; let lo = 1e9, hi = -1e9; for (let t = 0; t <= 4; t++) { const g = this.height(s.ax + (s.bx - s.ax) * t / 4, s.az + (s.bz - s.az) * t / 4); lo = Math.min(lo, g); hi = Math.max(hi, g); } const hy = (hi - lo) / 2 + 3.2, b = new CANNON.Body({ type: CANNON.Body.STATIC, shape: new CANNON.Box(new CANNON.Vec3(l / 2 + 0.1, hy, 0.3)) });
      b.position.set(mx, (lo + hi) / 2 + 2.2, mz); b.quaternion.setFromEuler(0, -Math.atan2(s.bz - s.az, s.bx - s.ax), 0);
      world.addBody(b); this.active.set(s, b);
    }
    for (const [s, b] of this.active) if (!keep.has(s)) { world.removeBody(b); this.active.delete(s); }
  },
};

// Tac düzgün kürə deyil: fərqli hündürlükdə yeddi topadan yığılır
const LUMPS = [[0, 4.3, 0, 1.25], [1.05, 3.7, 0.35, 0.95], [-0.95, 3.9, 0.5, 1.0], [0.2, 3.55, -1.1, 0.9], [-0.45, 5.15, -0.3, 0.85], [0.6, 4.9, 0.55, 0.75], [-0.3, 3.3, 1.05, 0.7]];
export function crownPoint(i, n, rnd) { const [x, y, z, R] = LUMPS[i % 7], a = i * 2.39996, v = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - v * v), q = R * (0.7 + rnd() * 0.45); return [x + Math.cos(a) * r * q, y + v * q * 0.85, z + Math.sin(a) * r * q]; }
function near(s, x, z) {
  const dx = s.bx - s.ax, dz = s.bz - s.az, t = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz || 1)));
  const px = s.ax + dx * t, pz = s.az + dz * t; return { x: px, z: pz, d: Math.hypot(x - px, z - pz) };
}
function inside(r, x, z) {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > z !== r[j][1] > z && x < ((r[j][0] - r[i][0]) * (z - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c;
  return c;
}
