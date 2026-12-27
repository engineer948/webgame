// Xəritə: OpenStreetMap datasından (ODbL) binalar, yollar, sahil, parklar.
// Fayl formatı assets/map/README.md-də yazılıb. Başqa şəhər üçün baku.json-u dəyişmək kifayətdir.
import * as THREE from 'three';
const DRIVE = new Set(['tertiary', 'primary', 'trunk_link', 'trunk', 'residential', 'service', 'secondary', 'primary_link',
  'unclassified', 'living_street', 'secondary_link', 'tertiary_link']);
const MAIN = new Set(['primary', 'trunk', 'secondary', 'tertiary']);
const STONE = [0xe3d3b0, 0xd9c6a0, 0xeadfc6, 0xcdb68f, 0xdcd2bf, 0xc9bda6, 0xe6d9c3];
const GLASS = [0x9fb4c0, 0xa9bcc4, 0xb9c4c8];
const CHUNK = 320, CELL = 40;
const FLAMES = new Set([253081850, 253082095, 253081914]);

const UP = new THREE.Vector3(0, 1, 0), N = new THREE.Vector3(), Q = new THREE.Quaternion();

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
  walls(ring, y0, y1, c) {
    let area = 0;
    for (let k = 0; k < ring.length; k++) { const a = ring[k], b = ring[(k + 1) % ring.length]; area += a[0] * b[1] - b[0] * a[1]; }
    let run = 0;
    for (let k = 0; k < ring.length; k++) {
      let a = ring[k], b = ring[(k + 1) % ring.length]; if (area > 0) [a, b] = [b, a];
      const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); if (l < 0.05) continue;
      const nx = -dz / l, nz = dx / l, u0 = run / 28, u1 = (run + l) / 28, v0 = y0 / 26, v1 = y1 / 26;
      const o = this.vert(a[0], y0, a[1], nx, 0, nz, u0, v0, c);
      this.vert(b[0], y0, b[1], nx, 0, nz, u1, v0, c); this.vert(b[0], y1, b[1], nx, 0, nz, u1, v1, c); this.vert(a[0], y1, a[1], nx, 0, nz, u0, v1, c);
      this.i.push(o, o + 1, o + 2, o, o + 2, o + 3); run += l;
    }
  }
  ribbon(line, w, y, c) { // relyefin üstünə sərilir: ən çox 6 m-lik parçalar
    const H = this.H, pts = [line[0]];
    for (let k = 1; k < line.length; k++) { const [ax, az] = line[k - 1], [bx, bz] = line[k], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 6)); for (let t = 1; t <= n; t++) pts.push([ax + (bx - ax) * t / n, az + (bz - az) * t / n]); }
    const put = (x, z) => this.vert(x, H(x, z) + y, z, 0, 1, 0, 0, 0, c);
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
    g.setIndex(this.i); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; return m;
  }
}

function facade() { // 8x8 pəncərə; gecə bir hissəsi yanır
  const make = (draw) => {
    const c = document.createElement('canvas'); c.width = c.height = 512; draw(c.getContext('2d'));
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  };
  const each = (fn) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) fn(x * 64 + 18, y * 64 + 14, x * 7 + y * 13); };
  return {
    map: make((g) => {
      g.fillStyle = '#fff'; g.fillRect(0, 0, 512, 512);
      for (let y = 0; y < 8; y++) { g.fillStyle = '#e2dccf'; g.fillRect(0, y * 64 + 58, 512, 4); }
      each((x, y, s) => { g.fillStyle = '#cfc6b4'; g.fillRect(x - 4, y - 4, 36, 44); g.fillStyle = s % 3 ? '#4f6472' : '#667d8a'; g.fillRect(x, y, 28, 36); g.fillStyle = '#dfe6e8'; g.fillRect(x + 13, y, 2, 36); });
    }),
    emissiveMap: make((g) => {
      g.fillStyle = '#000'; g.fillRect(0, 0, 512, 512);
      each((x, y, s) => { if ((s * 37) % 11 < 4) { g.fillStyle = ['#ffcf87', '#ffe2b0', '#ffbf6b'][s % 3]; g.fillRect(x, y, 28, 36); } });
    }),
  };
}

export default {
  id: 'city',
  requires: ['render', 'physics', 'sky'],
  async init(core) {
    this.core = core;
    const res = await fetch('assets/map/baku.json'); if (!res.ok) throw new Error('xəritə yüklənmədi');
    const d = await res.json(), S = 1 / d.precision, { scene, mobile } = core.get('render');
    const tr = await fetch('assets/map/terrain.json'); if (!tr.ok) throw new Error('relyef yüklənmədi');
    this.terrain = await tr.json(); const H = (x, z) => this.height(x, z);
    const ring = (f) => { const o = []; for (let i = 0; i < f.length; i += 2) o.push([f[i] * S, f[i + 1] * S]); return o; };
    const col = (h) => new THREE.Color(h), chunks = new Map();
    const chunk = (x, z) => {
      const k = Math.floor(x / CHUNK) + '|' + Math.floor(z / CHUNK);
      if (!chunks.has(k)) chunks.set(k, { wall: new Mesher(), roof: new Mesher(), road: new Mesher(H) });
      return chunks.get(k);
    };

    // --- binalar və divar şəbəkəsi
    this.buildings = []; this.cells = new Map();
    const addCell = (x, z, s) => { const k = Math.floor(x / CELL) + '|' + Math.floor(z / CELL); let c = this.cells.get(k); if (!c) this.cells.set(k, (c = new Set())); c.add(s); };
    const flameRings = [];
    for (const [id, h10, m10, , rings] of d.buildings) {
      const rs = rings.map(ring), out = rs[0], [x, z] = out[0], g0 = Math.min(...out.map((p) => H(...p))), min = m10 * S + g0 - (m10 ? 0 : 1), h = Math.max(3, h10 * S) + g0;
      const c = col(h10 > 450 ? GLASS[id % GLASS.length] : STONE[id % STONE.length]), roof = c.clone().multiplyScalar(0.72);
      const flame = FLAMES.has(id);
      if (flame) flameRings.push({ ring: out, h: h - g0, g: g0 });
      else {
        const ch = chunk(x, z);
        for (const r of rs) ch.wall.walls(r, min, h, c);
        ch.roof.flat(out, rs.slice(1), h, roof);
      }
      if (m10 < 30) for (const r of rs) for (let i = 0; i < r.length; i++) {
        const a = r[i], b = r[(i + 1) % r.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.05) continue;
        const s = { ax: a[0], az: a[1], bx: b[0], bz: b[1], h, body: null };
        for (let t = 0, n = Math.ceil(l / 15); t <= n; t++) addCell(a[0] + (b[0] - a[0]) * t / n, a[1] + (b[1] - a[1]) * t / n, s);
      }
      this.buildings.push({ ring: out, h });
    }

    // --- yollar və hərəkət qrafı
    this.nodes = new Map(); this.edges = []; this.paths = [];
    const node = (p) => { const k = p[0].toFixed(1) + '|' + p[1].toFixed(1); if (!this.nodes.has(k)) this.nodes.set(k, { x: p[0], z: p[1], out: [] }); return this.nodes.get(k); };
    const asphalt = col(0x4a4b4f), side = col(0xb9b1a2), foot = col(0xbdb39f), line = col(0xe9e6dc), lamps = [];
    for (const [ci, w10, flatPts, oneway] of d.roads) {
      const cls = d.roadClasses[ci], w = w10 * S, pts = ring(flatPts), drive = DRIVE.has(cls);
      let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      const mid = pts[pts.length >> 1], r = chunk(...mid).road;
      if (!drive) { r.ribbon(pts, w, -0.07, foot); if (len > 12) this.paths.push({ pts, len }); continue; }
      const main = MAIN.has(cls), y = main ? 0 : -0.025;
      if (cls !== 'service') r.ribbon(pts, w + 4, -0.05, side);
      r.ribbon(pts, w, y, asphalt);
      if (main) for (let i = 1; i < pts.length; i++) { // qırıq zolaq xətti
        const [ax, az] = pts[i - 1], [bx, bz] = pts[i], l = Math.hypot(bx - ax, bz - az);
        for (let t = 2; t + 3 < l; t += 8) r.ribbon([[ax + (bx - ax) * t / l, az + (bz - az) * t / l], [ax + (bx - ax) * (t + 3) / l, az + (bz - az) * (t + 3) / l]], 0.16, 0.03, line);
        for (let t = 10; t < l; t += 36) lamps.push([ax + (bx - ax) * t / l - (bz - az) / l * (w / 2 + 1), az + (bz - az) * t / l + (bx - ax) / l * (w / 2 + 1), Math.atan2(-(bz - az), bx - ax) + Math.PI]);
      }
      const A = node(pts[0]), B = node(pts.at(-1));
      if (A !== B && len > 1) {
        const e = { pts, w, len, main, cls, to: B, oneway: !!oneway }; A.out.push(e); this.edges.push(e);
        if (!oneway) { const b = { pts: [...pts].reverse(), w, len, main, cls, to: A, oneway: false }; B.out.push(b); this.edges.push(b); }
      }
    }

    // --- quru, dəniz, parklar
    const base = new Mesher(); this.land = d.land.map((l) => ring(l[0]));
    for (const l of this.land) base.flat(l, [], -0.15, col(0xffffff));
    const greens = [], paint = [];
    for (const [k, rs] of d.areas) { if (k === 0) continue; const q = rs.map(ring); paint.push([k, q]); if (k === 2) greens.push(q[0]); }
    this.greens = greens;

    const flatMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.wallMat = new THREE.MeshLambertMaterial({ vertexColors: true, ...facade(), emissive: 0xffffff, emissiveIntensity: 0 });
    const groundMat = new THREE.MeshLambertMaterial({ map: this.groundTexture(paint, mobile ? 2048 : 4096) });
    this.relief(scene, groundMat, base);
    for (const c of chunks.values()) for (const [k, mat] of [['road', flatMat], ['wall', this.wallMat], ['roof', flatMat]]) {
      const m = c[k].mesh(mat); if (!m) continue; m.receiveShadow = true; m.castShadow = k !== 'road'; scene.add(m);
    }
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(30000, 30000).rotateX(-Math.PI / 2), new THREE.MeshPhongMaterial({ color: 0x2f7288, shininess: 70, specular: 0x446677 }));
    sea.position.y = -1.6; scene.add(sea);

    this.flames(scene, flameRings); this.plants(scene, greens, mobile ? 1200 : 3000); this.lamps(scene, lamps);
    this.drawMap();
    this.active = new Map(); this.timer = 0;
    return this;
  },

  // Yerin hündürlüyü: şəbəkənin üçbucaqları ilə eyni, ona görə təkər yola tam oturur
  height(x, z) {
    const t = this.terrain, u = (x - t.x0) / t.step, v = (z - t.z0) / t.step, i = Math.floor(u), j = Math.floor(v);
    if (i < 0 || j < 0 || i >= t.nx - 1 || j >= t.nz - 1) return 0;
    const a = u - i, b = v - j, k = j * t.nx + i, h = t.h, h10 = h[k + 1], h01 = h[k + t.nx];
    return (a + b <= 1 ? h[k] + (h10 - h[k]) * a + (h01 - h[k]) * b : h[k + t.nx + 1] + (h01 - h[k + t.nx + 1]) * (1 - a) + (h10 - h[k + t.nx + 1]) * (1 - b)) * t.scale;
  },

  normal(x, z, out) {
    const e = 1.5, nx = this.height(x - e, z) - this.height(x + e, z), nz = this.height(x, z - e) - this.height(x, z + e), l = Math.hypot(nx, 2 * e, nz);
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
    const flat = base.mesh(mat); flat.receiveShadow = true; scene.add(flat);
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
      const m = new THREE.Mesh(g, mat); m.receiveShadow = true; scene.add(m);
    }
  },

  // Alov Qüllələri: real bünövrə yuxarı qalxdıqca yığılıb alov formasını alır
  flames(scene, list) {
    this.flameMat = new THREE.MeshStandardMaterial({ color: 0x7fa3b8, metalness: 0.55, roughness: 0.28, emissive: 0xff5a1f, emissiveIntensity: 0, side: THREE.DoubleSide });
    for (const { ring, h, g: g0 } of list) {
      const n = ring.length, cx = ring.reduce((s, p) => s + p[0], 0) / n, cz = ring.reduce((s, p) => s + p[1], 0) / n;
      const pos = [], idx = [], L = 26;
      for (let j = 0; j <= L; j++) {
        const t = j / L, k = t < 0.35 ? 1 + 0.12 * Math.sin((t / 0.35) * Math.PI / 2) : 1.12 * Math.pow(Math.cos(((t - 0.35) / 0.65) * Math.PI / 2), 0.75);
        const lean = t * t * 9;
        for (const [x, z] of ring) pos.push(cx + (x - cx) * k + lean, g0 + t * h, cz + (z - cz) * k);
      }
      for (let j = 0; j < L; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + ((i + 1) % n); idx.push(a, b, a + n, b, b + n, a + n); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      const m = new THREE.Mesh(g, this.flameMat); m.castShadow = true; scene.add(m);
    }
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
    const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.13, 0.2, 2.4, 5).translate(0, 1.2, 0), new THREE.MeshLambertMaterial({ color: 0x6d5238 }), spots.length);
    const crown = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.7, 1).scale(1, 1.15, 1).translate(0, 3.6, 0), new THREE.MeshLambertMaterial({ color: 0xffffff }), spots.length);
    const m = new THREE.Matrix4(), c = new THREE.Color();
    spots.forEach(([x, z, s], i) => { m.makeScale(s, s, s).setPosition(x, this.height(x, z) - 0.15, z); trunk.setMatrixAt(i, m); crown.setMatrixAt(i, m); crown.setColorAt(i, c.setHSL(0.24 + rnd() * 0.07, 0.36, 0.28 + rnd() * 0.1)); });
    crown.castShadow = true; scene.add(trunk, crown);
  },

  lamps(scene, list) {
    list = list.filter(([x, z]) => !this.blocked(x, z, 0.5));
    const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.1, 7, 5).translate(0, 3.5, 0), new THREE.MeshLambertMaterial({ color: 0x3a3d42 }), list.length);
    this.lampMat = new THREE.MeshBasicMaterial({ color: 0xffd9a0 });
    const head = new THREE.InstancedMesh(new THREE.BoxGeometry(0.35, 0.12, 1.1).translate(0, 7, 0.5), this.lampMat, list.length);
    const m = new THREE.Matrix4();
    list.forEach(([x, z, a], i) => { m.makeRotationY(a).setPosition(x, this.height(x, z) - 0.1, z); pole.setMatrixAt(i, m); head.setMatrixAt(i, m); });
    scene.add(pole, head);
  },

  drawMap() { // mini xəritənin şəkli bir dəfə çəkilir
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
    let best = null, bd = Infinity;
    for (const e of this.edges) if (filter(e)) for (let i = 1; i < e.pts.length; i++) {
      const [ax, az] = e.pts[i - 1], [bx, bz] = e.pts[i], n = near({ ax, az, bx, bz }, x, z);
      if (n.d < bd) { bd = n.d; best = { x: n.x, z: n.z, heading: Math.atan2(bx - ax, bz - az), edge: e, i, d: n.d }; }
    }
    return best;
  },

  // Fizika divarları yalnız maşınların ətrafında mövcuddur
  update(dt) {
    const night = this.core.get('sky').night; this.wallMat.emissiveIntensity = night * 0.95;
    this.flameMat.emissiveIntensity = night * (0.75 + 0.25 * Math.sin(this.core.time * 2.3)); this.lampMat.color.setHex(0xffd9a0).multiplyScalar(0.45 + night * 2);
    if ((this.timer -= dt) > 0) return; this.timer = 0.25;
    const { world, CANNON } = this.core.get('physics'), keep = new Set();
    const cars = this.core.has('vehicles') ? this.core.get('vehicles').list : [];
    for (const v of cars) for (const s of this.segments(v.body.position.x, v.body.position.z, 28)) {
      keep.add(s); if (this.active.has(s)) continue;
      const l = Math.hypot(s.bx - s.ax, s.bz - s.az), b = new CANNON.Body({ type: CANNON.Body.STATIC, shape: new CANNON.Box(new CANNON.Vec3(l / 2, 3, 0.2)) });
      const mx = (s.ax + s.bx) / 2, mz = (s.az + s.bz) / 2; b.position.set(mx, this.height(mx, mz) + 2.4, mz); b.quaternion.setFromEuler(0, -Math.atan2(s.bz - s.az, s.bx - s.ax), 0);
      world.addBody(b); this.active.set(s, b);
    }
    for (const [s, b] of this.active) if (!keep.has(s)) { world.removeBody(b); this.active.delete(s); }
  },
};

function near(s, x, z) {
  const dx = s.bx - s.ax, dz = s.bz - s.az, t = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz || 1)));
  const px = s.ax + dx * t, pz = s.az + dz * t; return { x: px, z: pz, d: Math.hypot(x - px, z - pz) };
}
function inside(r, x, z) {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > z !== r[j][1] > z && x < ((r[j][0] - r[i][0]) * (z - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c;
  return c;
}
