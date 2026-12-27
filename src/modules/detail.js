// Yaxın plan detalları: oyunçunun ətrafında yüksək poliqonlu pəncərələr, markizalar, yarpaqlar,
// maşın və adamların yaxınlıq səviyyəsi (LOD). Uzaqda yüngül model qalır.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const CELL = 40, UP = new THREE.Vector3(0, 1, 0), AWN = [0xb23a32, 0x2f6b4f, 0x2d4f86, 0xc98a2b, 0x7a3b5e];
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

export default {
  id: 'detail', optional: true,
  requires: ['render', 'city', 'player', 'vehicles', 'traffic', 'people'],
  init(core) {
    this.core = core; const city = core.get('city'), wins = [[], []], awn = [];
    for (const f of city.facades) {
      const r = f.ring; let area = 0, run = 0; for (let k = 0; k < r.length; k++) { const a = r[k], b = r[(k + 1) % r.length]; area += a[0] * b[1] - b[0] * a[1]; }
      for (let k = 0; k < r.length; k++) {
        let a = r[k], b = r[(k + 1) % r.length]; if (area > 0 !== f.hole) [a, b] = [b, a]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.05) continue; const tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l, half = f.style ? 1.5 : 1.08, ang = Math.atan2(-tz, tx);
        for (let c = Math.ceil((run + half - 1.75) / 3.5) * 3.5 + 1.75 - run; c <= l - half; c += 3.5) wins[f.style].push({ x: a[0] + tx * c, z: a[1] + tz * c, a: ang, f });
        if (f.shop !== false) for (let c = Math.ceil((run - 0.2) / 3.5) * 3.5 + 1.75 - run; c <= l - 1.6; c += 3.5) if (c > 1.6 && (Math.round(run + c) + r.length) % 3) awn.push({ x: a[0] + tx * c, y: f.shop + 3.28, z: a[1] + tz * c, a: ang, s: 1, c: AWN[Math.floor((run + c) / 3.5) % AWN.length] });
        run += l;
      }
    }
    const column = (o, put) => { const lo = o.f.style ? 0.7 : 0.25; for (let y = Math.ceil((o.f.y0 - lo) / 3.25) * 3.25; y + 3.05 < o.f.y1; y += 3.25) put(o.x, y, o.z, o.a, 1, o.f.c); }, one = (o, put) => put(o.x, o.y, o.z, o.a, o.s, o.c ?? 0xffffff);
    const M = (o) => new THREE.MeshStandardMaterial({ roughness: 0.75, ...o });
    this.pools = [[wins[0], windowGeometry(0), M({ side: THREE.DoubleSide }), [48, 85], 2600, column], [wins[1], windowGeometry(1), M({ metalness: 0.4, roughness: 0.45, side: THREE.DoubleSide }), [48, 85], 2200, column], [awn, awningGeometry(), M({ side: THREE.DoubleSide, roughness: 0.9 }), [70, 130], 260, one],
      [city.trees, leafGeometry(), city.leafMat, [28, 55], 260, one], [city.lampItems, binGeometry(), M({ color: 0x2a2f34, metalness: 0.6, roughness: 0.45, side: THREE.DoubleSide }), [60, 110], 60, one]].map(([list, geo, mat, r, max, each]) => {
      const mesh = new THREE.InstancedMesh(geo, mat, max); mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3); mesh.count = 0; mesh.frustumCulled = false; mesh.receiveShadow = true; core.get('render').scene.add(mesh); return { cells: index(list), mesh, r, max, each, at: null };
    });
    this.next = 0; this.timer = 0; core.on('quality', () => this.pools.forEach((p) => (p.at = null)));
    return this;
  },
  fill(p, x, z, r) {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color(), n = Math.ceil(r / CELL), i0 = Math.floor(x / CELL), j0 = Math.floor(z / CELL), near = []; let k = 0;
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (const o of p.cells.get(i0 + i + '|' + (j0 + j)) ?? []) { const d = Math.hypot(o.x - x, o.z - z); if (d < r) near.push([d, o]); }
    near.sort((a, b) => a[0] - b[0]); for (const [, o] of near) p.each(o, (x, y, z, a, e, col) => { if (k >= p.max) return; p.mesh.setMatrixAt(k, m.compose(v.set(x, y, z), q.setFromAxisAngle(UP, a), s.setScalar(e))); p.mesh.setColorAt(k++, c.setHex(col)); });
    p.mesh.count = k; p.mesh.visible = k > 0; p.mesh.instanceMatrix.needsUpdate = p.mesh.instanceColor.needsUpdate = true;
  },
  update(dt) {
    const { camera, level } = this.core.get('render'), pos = this.core.get('player').pos;
    const p = this.pools[this.next++ % this.pools.length]; // kadrda bir hovuz: yük yayılır
    if (level === 0) { p.mesh.visible = false; p.at = null; } else if (!p.at || Math.hypot(p.at.x - pos.x, p.at.z - pos.z) > 9) { p.at = { x: pos.x, z: pos.z }; this.fill(p, pos.x, pos.z, p.r[level - 1]); }
    if ((this.timer -= dt) > 0) return; this.timer = 0.2; let budget = 2;
    const top = level, set = (o, g, near, mid) => { const d = g.position.distanceTo(camera.position), l = Math.min(top === 0 ? 1 : 2, d < near ? 2 : d < mid ? 1 : 0); if (l !== (o.lod ?? 1) && budget-- > 0) { o.lod = l; o.setDetail(l); } };
    const mine = this.core.get('player').vehicle; for (const v of this.core.get('vehicles').list) set(v, v.group, v === mine ? 40 : 24, 75);
    for (const c of this.core.get('traffic').cars) set(c, c.group, 18, 65); const man = this.core.get('player').man; set(man, man.root, 14, 40); for (const h of this.core.get('people').list) set(h, h.root, 9, 32);
    if (this.core.has('race')) for (const h of this.core.get('race').crowd) set(h, h.root, 10, 34);
  },
};
