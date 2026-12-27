// Gecə küçə yarışı. Menyu və bağlı trek yoxdur: maşınlar real dayanacağa yığışır, siqnal verirsən,
// hamı şəhərin o biri dayanacağına yarışır. Trafik açıqdır, istədiyin yolla gedirsən, istədiyin vaxt çıxırsan.
import * as THREE from 'three';
import { mrt, vec4, vec2 } from 'three/tsl';
import { Human } from '../lib/human.js';
import { RIDE } from '../lib/carModel.js';
const RIVALS = [['Elvin', 'coupe', 0x12b5c9, 0x18e0ff, 1.0], ['Rüfət', 'coupe', 0xe8e8ea, 0xb04bff, 0.95], ['Murad', 'sedan', 0x15161a, 0xff2f6d, 0.9]], CROWD = 9;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), $ = (id) => document.getElementById(id);

export default {
  id: 'race', optional: true,
  requires: ['city', 'vehicles', 'player', 'sky', 'input', 'render', 'drift', 'traffic', 'lights'],
  init(core) {
    this.core = core; this.crowd = []; this.rivals = []; this.state = 'idle'; this.at = null; this.crowdAt = null; this.hint = ''; this.path = null; this.marker = null; this.timer = 0; this.clock = 0; this.told = false; this.wins = Number(localStorage.getItem('race.wins') || 0);
    const { nodes, edges } = core.get('city'); for (const n of nodes.values()) n.links = [];
    for (const e of edges) { e.from.links.push([e, false]); if (e.oneway) e.to.links.push([e, true]); } // yarışda birtərəfli nişana baxan yoxdur
    // dayanacaqları yol şəbəkəsi ilə bir-birinə bağlı olanlarla məhdudlaşdırır
    const all = core.get('city').lots; let best = []; for (const l of all) { const f = this.field(l), ok = all.filter((o) => f.has(o.road.edge.to) || f.has(o.road.edge.from)); if (ok.length > best.length) best = ok; } this.lots = best;
    const c = document.createElement('canvas'); c.width = 128; c.height = 256; const g = c.getContext('2d'); g.filter = 'blur(13px)'; g.strokeStyle = '#fff'; g.lineWidth = 20; g.strokeRect(28, 34, 72, 188); g.filter = 'none'; this.glowTex = new THREE.CanvasTexture(c);
    this.flareMat = new THREE.MeshStandardMaterial({ color: 0xff5a2a, emissive: 0xff3a12, emissiveIntensity: 9 }); this.flares = new THREE.Group(); core.get('render').scene.add(this.flares);
    core.on('enter', (v) => { if (v.keep) this.release(v); }); return this;
  },

  // Finişdən hər qovşağa ən sərfəli yol (Dijkstra); əsas yollar üstün tutulur
  field(lot) {
    const D = new Map(), heap = [], push = (n, c, d, next) => { const o = D.get(n); if (o && o.c <= c) return; const e = { n, c, d, next }; D.set(n, e); heap.push(e); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p].c <= heap[i].c) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let m = i; for (const k of [2 * i + 1, 2 * i + 2]) if (k < heap.length && heap[k].c < heap[m].c) m = k; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return t; };
    const { edge, s } = lot.road; push(edge.from, s, s, null); push(edge.to, edge.len - s, edge.len - s, null);
    while (heap.length) { const t = pop(); if (D.get(t.n) !== t) continue; for (const [e, rev] of t.n.links) { const m = rev ? e.from : e.to; push(m, t.c + e.len / (e.main ? 1.3 : e.cls === 'service' ? 0.35 : 0.8), t.d + e.len, { e, rev, n: t.n }); } }
    D.lot = lot; return D;
  },

  // Verilən nöqtədən finişə qədər yol: [[x, z, en], ...]
  route(D, x, z, r = this.core.get('city').nearestRoad(x, z)) {
    const lot = D.lot, e = r.edge, p = e.pts, i = r.i, seg = (k) => Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]); let a = Math.hypot(r.x - p[i - 1][0], r.z - p[i - 1][1]); for (let k = 1; k < i; k++) a += seg(k);
    const out = [[r.x, r.z, e.w]], walk = (pts, w) => pts.forEach((q) => out.push([q[0], q[1], w])), dest = lot.road, same = e.pts === dest.edge.pts || (e.from === dest.edge.to && e.to === dest.edge.from && Math.abs(e.len - dest.edge.len) < 0.1);
    if (same) { out.push([dest.x, dest.z, e.w]); return out; }
    const A = D.get(e.from), B = D.get(e.to); if (!A && !B) return null; const fwd = B && (!A || B.c + e.len - a <= A.c + a); walk(fwd ? p.slice(i) : p.slice(0, i).reverse(), e.w);
    let t = fwd ? B : A; while (t?.next) { const { e: q, rev, n } = t.next; walk(rev ? q.pts.slice(0) .slice(1) : [...q.pts].reverse().slice(1), q.w); t = D.get(n); }
    const E = dest.edge, k = E.pts.findIndex((_, j) => j && Math.abs((dest.x - E.pts[j - 1][0]) * (E.pts[j][1] - E.pts[j - 1][1]) - (dest.z - E.pts[j - 1][1]) * (E.pts[j][0] - E.pts[j - 1][0])) < 0.5 && (dest.x - E.pts[j - 1][0]) * (dest.x - E.pts[j][0]) + (dest.z - E.pts[j - 1][1]) * (dest.z - E.pts[j][1]) <= 0);
    if (t) walk(t.n === E.from ? E.pts.slice(1, k) : E.pts.slice(k).reverse().slice(1), E.w); out.push([dest.x, dest.z, E.w]); return out;
  },

  // Yolu 4 m-lik addımlarla düzür, dönmələri yumşaldır və hər nöqtə üçün mümkün sürəti hesablayır
  plan(pts) {
    const q = [pts[0]]; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4)); if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.3) continue; for (let t = 1; t <= n; t++) q.push([a[0] + (b[0] - a[0]) * t / n, a[1] + (b[1] - a[1]) * t / n, b[2]]); }
    const N = q.length, P = q.map((p, i) => { const m = Math.min(2, i, N - 1 - i); let x = 0, z = 0; for (let k = -m; k <= m; k++) { x += q[i + k][0]; z += q[i + k][1]; } return { x: x / (2 * m + 1), z: z / (2 * m + 1), w: p[2] ?? 6, v: 60, s: 0, turn: 0 }; });
    for (let i = 1; i < N; i++) P[i].s = P[i - 1].s + dist(P[i], P[i - 1]);
    for (let i = 2; i < N - 2; i++) { const a = Math.atan2(P[i].x - P[i - 2].x, P[i].z - P[i - 2].z), b = Math.atan2(P[i + 2].x - P[i].x, P[i + 2].z - P[i].z); P[i].turn = wrap(b - a) / 2; P[i].v = Math.min(60, Math.sqrt(11 / Math.max(0.003, Math.abs(wrap(b - a)) / 8))); }
    P[N - 1].v = 5; for (let i = N - 2; i >= 0; i--) P[i].v = Math.min(P[i].v, Math.sqrt(P[i + 1].v ** 2 + 2 * 8 * (P[i + 1].s - P[i].s))); return P;
  },

  neon(v, color) {
    const m = new THREE.MeshBasicNodeMaterial({ map: this.glowTex, color: new THREE.Color(color).multiplyScalar(1.6), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }); m.mrtNode = mrt({ normal: vec4(0), mr: vec2(0) });
    const o = new THREE.Mesh(new THREE.PlaneGeometry(v.spec.w + 1.7, v.spec.l + 1.9).rotateX(-Math.PI / 2), m); o.position.y = 0.05 - RIDE; o.renderOrder = 3; v.group.add(o);
  },
  spawn(k, lot) {
    const [name, type, color, glow, skill] = RIVALS[k], slot = lot.slots[2 + k * 2], v = this.core.get('vehicles').spawn(slot[0], slot[1], lot.face, { type, color }); v.keep = true; v.name = name; this.neon(v, glow);
    this.rivals.push({ v, k, name, skill, plan: null, i: 0, off: 0, stuck: 0, back: 0, done: false });
  },
  release(v) { const r = this.rivals.find((o) => o.v === v); if (r) this.rivals.splice(this.rivals.indexOf(r), 1); v.keep = false; v.ai = null; v.drift = false; },
  drop(r) { this.release(r.v); if (this.core.get('player').vehicle !== r.v) this.core.get('vehicles').remove(r.v); },

  gather(lot) { // tamaşaçılar və yerdəki məşəllər
    this.scatter(); this.crowdAt = lot; const p = this.core.get('player'), city = this.core.get('city'), { scene } = this.core.get('render'), geo = (this.flareGeo ??= new THREE.CapsuleGeometry(0.025, 0.3, 6, 16).rotateZ(Math.PI / 2));
    for (let i = 0; i < CROWD; i++) { const s = i % 2 ? 1 : -1, [x, z] = lot.at(s * (10.6 + (i % 3) * 1.1 + Math.sin(i * 7) * 0.4), lot.gap + 8 + ((i * 5) % CROWD) * 1.4), h = new Human(scene, p.gltf, p.clips, 1 + ((i * 5) % 11)); h.x = x; h.z = z; h.root.position.set(x, city.height(x, z) - 0.02, z); h.play('idle'); h.mixer.update(i * 0.7); this.crowd.push(h); }
    this.spots = []; for (const [u, v] of [[-4.5, lot.gap - 0.6], [4.5, lot.gap - 0.6], [-14, lot.gap + 1], [14, lot.gap + 1], [-14, lot.gap + lot.D - 1], [14, lot.gap + lot.D - 1]]) { const [x, z] = lot.at(u, v), y = city.height(x, z), m = new THREE.Mesh(geo, this.flareMat); m.position.set(x, y + 0.04, z); m.rotation.y = u + v; this.flares.add(m); this.spots.push([x, y + 0.7, z, 0xff4a1c, 0.16]); }
    city.lampSpots.push(...this.spots);
  },
  scatter() { this.crowd.forEach((h) => h.dispose()); this.crowd = []; this.flares.clear(); if (this.spots) { const L = this.core.get('city').lampSpots; for (const s of this.spots) L.splice(L.indexOf(s), 1); this.spots = null; } this.crowdAt = null; },

  start() {
    // Küçə ilə 1-3 km uzaqda olan təsadüfi dayanacaq
    const far = this.lots.filter((l) => l !== this.at).map((l) => { const D = this.field(l), p = this.route(D, this.at.road.x, this.at.road.z); return { l, D, m: p ? this.length(p) : 1e9 }; }).sort((x, y) => Math.abs(x.m - 1800) - Math.abs(y.m - 1800)).filter((o, i) => !i || (o.m > 1000 && o.m < 3000));
    if (!far.length) return; const { l: to, D, m } = far[Math.floor(Math.random() * far.length)];
    this.from = this.at; this.to = to; this.D = D; this.state = 'count'; this.clock = 0; this.shown = 4; this.order = []; this.away = 0;
    for (const r of [...this.rivals]) this.send(r); const km = m / 1000; this.core.emit('toast', `Finiş o biri dayanacaqdır: ${km.toFixed(1)} km. İstədiyin yolla get`);
  },
  length: (p) => { let l = 0; for (let i = 1; i < p.length; i++) l += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return l; },
  send(r) { // çıxış → yol → finişdəki boş yer
    const L = this.core.get('city'), a = r.v.body.position, home = dist(a, this.at) < 24, road = this.route(this.D, home ? this.at.road.x : a.x, home ? this.at.road.z : a.z); if (!road) return this.drop(r);
    const slot = this.to.slots[2 + r.k * 2], gate = this.to.at(0, this.to.gap), out = [[a.x, a.z, 6]]; if (home) { const u = (r.k - 1) * 4; out.push([...this.at.at(u, this.at.gap - 1), 6]); } r.plan = this.plan([...out, ...road, [...gate, 5], [...slot, 5]]); r.i = 0; r.off = 0; r.done = false; r.stuck = 0; r.v.ai = r;
  },
  left(r) { const P = r.plan, a = r.v.body.position; return P ? P.at(-1).s - P[r.i].s - ((a.x - P[r.i].x) * (P[Math.min(r.i + 1, P.length - 1)].x - P[r.i].x) + (a.z - P[r.i].z) * (P[Math.min(r.i + 1, P.length - 1)].z - P[r.i].z)) / 4 : 0; },

  drive(r, dt) {
    const v = r.v, b = v.body.position, P = r.plan, c = { throttle: 0, steer: 0, brake: false }; v.control = c; if (this.state === 'count') return;
    if (r.done) { c.throttle = v.speed > 1.6 ? -1 : 0; if (Math.abs(v.speed) < 1.6) { v.ai = null; v.drift = false; } return; }
    let bd = 1e9, bi = r.i; for (let k = r.i; k < Math.min(P.length, r.i + 14); k++) { const d = dist(b, P[k]); if (d < bd) { bd = d; bi = k; } } r.i = bi;
    if (dist(b, P.at(-1)) < 5 || (r.i >= P.length - 2 && bd < 9)) { r.done = true; return; }
    const at = P[r.i], nx = P[Math.min(r.i + 1, P.length - 1)], pv = P[Math.max(0, r.i - 1)], sp = Math.max(0, v.speed), dl = Math.hypot(nx.x - pv.x, nx.z - pv.z) || 1, dx = (nx.x - pv.x) / dl, dz = (nx.z - pv.z) / dl;
    // Trafik: boş zolağı seç (sağ, orta, sol), hamısı doludursa yavaşı
    const cur = -(b.x - at.x) * dz + (b.z - at.z) * dx, reach = 10 + sp * 1.4, open = P.length - r.i > 8 && r.i > 6, opts = open ? [0.25, 0, -0.27, 0.42].map((k) => k * at.w) : [0], room = opts.map(() => reach); let slow = 99;
    const see = (x, z, vf, own) => { const rx = x - b.x, rz = z - b.z, f = rx * dx + rz * dz; if (f < 1 || f > reach) return; const lat = cur - rx * dz + rz * dx, close = sp - vf; if (own && close < 1) return; opts.forEach((o, i) => { if (Math.abs(lat - o) < 2.1) room[i] = Math.min(room[i], vf < -1 ? f * 0.6 : f + Math.max(0, vf) * 0.8); }); if (Math.abs(lat - cur) < 1.9 && f < 7 + Math.max(0, close) * 0.75) slow = Math.min(slow, Math.max(2, vf + (f - 6) * 0.9)); };
    for (const o of this.core.get('traffic').cars) see(o.x, o.z, o.speed * (Math.sin(o.heading) * dx + Math.cos(o.heading) * dz), false);
    for (const o of this.core.get('vehicles').list) if (o !== v) see(o.body.position.x, o.body.position.z, o.body.velocity.x * dx + o.body.velocity.z * dz, true);
    let pick = 0, ps = -1e9; opts.forEach((o, i) => { const s = room[i] - Math.abs(o - r.off) * 2.2 - i * 0.6; if (s > ps) { ps = s; pick = i; } }); r.off += Math.max(-6 * dt, Math.min(6 * dt, opts[pick] - r.off));
    const la = 6 + sp * 0.48, target = P[r.i].s + la; let j = r.i; while (j < P.length - 1 && P[j].s < target) j++; const t = P[j], u = P[Math.max(0, j - 1)], tl = Math.hypot(t.x - u.x, t.z - u.z) || 1, tx = t.x - ((t.z - u.z) / tl) * r.off, tz = t.z + ((t.x - u.x) / tl) * r.off;
    const want = Math.atan2(tx - b.x, tz - b.z), err = wrap(want - v.heading);
    // Arxada qalan bir az tələsir, çox qabağa gedən bir az rahatlaşır
    const gap = this.mine != null ? this.left(r) - this.mine : 0, pace = r.skill * (gap > 60 ? 1.07 : gap < -90 ? 0.88 : 1), look = P[Math.min(P.length - 1, r.i + 1)].v; let goal = Math.min(look * pace, 50 * pace, slow);
    let ahead = 0, apex = 60; for (let k = r.i; k < Math.min(P.length - 3, r.i + 3 + Math.floor(sp / 5)); k++) { ahead += P[k].turn; apex = Math.min(apex, P[k].v); }
    if (v.drift) { // sürüşəndə: lazım olan sürüşmə bucağını hesabla, sükanı ona görə tut
      const kf = Math.max(0.55, Math.min(1.15, 16 / Math.max(1, sp))), slip = v.slip, va = Math.atan2(v.body.velocity.x, v.body.velocity.z), w = Math.max(-1.6, Math.min(1.6, wrap(want - va) * 2.4)), sw = Math.max(-0.75, Math.min(0.75, -w / (1.3 * kf))), rate = w + 4 * (slip - sw);
      c.steer = Math.max(-1, Math.min(1, -(rate / kf - 1.2 * slip) / 1.9)); c.throttle = Math.hypot(v.body.velocity.x, v.body.velocity.z) > apex + 2.5 ? -0.7 : 1;
      r.slideT = (r.slideT ?? 0) + dt; if (Math.abs(ahead) < 0.3 && r.slideT > 0.5 && (Math.abs(slip) < 0.3 || r.slideT > 2.5)) { c.steer = Math.max(-1, Math.min(1, -err * 2)); v.drift = false; v.counter = 0; } // dönmə bitdi: tutuş qayıdır
    } else {
      r.slideT = 0; c.steer = Math.max(-1, Math.min(1, -err * (1.6 + sp * 0.075)));
      if (Math.abs(ahead) > 0.75 && sp > 9 && sp < apex + 4 && Math.abs(c.steer) > 0.3 && Math.sign(-c.steer) === Math.sign(ahead) && at.w > 5.5 && slow > 90) { c.brake = true; c.steer = -Math.sign(ahead); }
      c.throttle = sp < goal ? 1 : sp > goal + 1 ? -Math.min(1, (sp - goal) / 4) : 0;
    }
    if (r.back > 0) { r.back -= dt; c.throttle = -0.8; c.brake = false; c.steer = Math.sign(err || 1); return; }
    if (Math.abs(err) > 1.9 && sp < 5) { r.back = 0.9; return; }
    r.stuck = Math.abs(v.speed) < 1.2 && slow > 3 ? r.stuck + dt : Math.abs(v.speed) < 1.2 ? r.stuck + dt * 0.4 : Math.max(0, r.stuck - dt * 2);
    if (r.stuck > 1.6) { r.tries = (r.tries ?? 0) + 1; r.stuck = 0; r.back = 1.3; if (r.tries > 2 && (dist(b, this.core.get('player').pos) > 70 || r.tries > 5)) { const k = Math.min(P.length - 2, r.i + 3); this.core.get('vehicles').teleport(v, P[k].x, P[k].z, Math.atan2(P[k + 1].x - P[k].x, P[k + 1].z - P[k].z)); r.i = k; r.off = 0; r.back = 0; r.tries = 0; } }
    if (sp > 12) r.tries = 0;
  },

  fixed(dt) { for (const r of [...this.rivals]) if (r.v.ai) this.drive(r, dt); },

  update(dt) {
    const p = this.core.get('player'), night = this.core.get('sky').night, car = p.vehicle, near = (l) => dist(l, p.pos); this.hint = '';
    for (const h of this.crowd) if (near(h.root.position) < 70) h.mixer.update(dt);
    if (!this.lots.length) return;
    if (this.state === 'idle') {
      const lot = this.at, d = lot ? near(lot) : 1e9;
      if (night < 0.45) { this.marker = null; this.told = false; if (d > 60 && (this.crowdAt || this.rivals.length)) { this.scatter(); [...this.rivals].forEach((r) => this.drop(r)); } return; }
      if (!lot || (d > 320 && !this.rivals.some((r) => r.v.ai))) { const n = this.lots.reduce((a, b) => (near(b) < near(a) ? b : a)); if (n !== lot) { [...this.rivals].forEach((r) => this.drop(r)); this.scatter(); this.at = n; } }
      this.marker = this.at; if (!this.told) { this.told = true; this.core.emit('toast', 'Yarışçılar yığışıb: xəritədəki narıncı nöqtəyə sür'); }
      if (near(this.at) < 200) { if (this.crowdAt !== this.at) this.gather(this.at); if (near(this.at) > 45 || !this.rivals.length) for (let k = 0; k < RIVALS.length; k++) if (!this.rivals.some((r) => r.k === k)) this.spawn(k, this.at); }
      const here = car && !car.keep && near(this.at) < 24 && this.rivals.some((r) => !r.v.ai); if (here) { this.hint = 'H: siqnal ver, yarış başlasın'; if (this.core.get('input').pressed('horn')) this.start(); }
      return;
    }
    this.clock += dt; this.marker = this.to;
    if (this.state === 'count') {
      const n = Math.max(0, 3 - Math.floor(this.clock)); if (n !== this.shown) { this.shown = n; $('count').hidden = false; $('count').textContent = n || 'GET!'; this.core.emit('count', n); }
      if (!n) { this.state = 'race'; this.clock = 0; this.hideAt = 0.9; }
    }
    if (this.state === 'race' && this.clock > (this.hideAt ?? 0)) $('count').hidden = true;
    if ((this.timer -= dt) < 0) { this.timer = 0.6; this.path = this.route(this.D, p.pos.x, p.pos.z); this.mine = this.path ? this.length(this.path) + dist(p.pos, { x: this.path[0][0], z: this.path[0][1] }) + this.to.gap + this.to.D / 2 : null; this.best = Math.min(this.best ?? 1e9, this.mine ?? 1e9); if (this.clock < 1) this.best = this.mine ?? 1e9; }
    if (this.crowdAt !== this.to && near(this.to) < 220) this.gather(this.to); else if (this.crowdAt && this.crowdAt !== this.to && near(this.crowdAt) > 160) this.scatter();
    const total = this.rivals.length + 1; for (const r of this.rivals) if (r.done && !this.order.includes(r)) this.order.push(r);
    const place = 1 + this.rivals.filter((r) => this.order.includes(r) || this.left(r) < (this.mine ?? 1e9)).length; this.place = place;
    $('race').hidden = false; $('rpos').textContent = `${place}/${total}`; $('rinfo').textContent = `Finişə ${this.mine > 950 ? (this.mine / 1000).toFixed(1) + ' km' : Math.round((this.mine ?? 0) / 10) * 10 + ' m'}`;
    this.away = !car || (this.mine ?? 0) > this.best + 700 ? this.away + dt : 0;
    if (this.state === 'race' && car && near(this.to) < 17) { const n = this.order.length + 1, t = `${Math.floor(this.clock / 60)}:${String(Math.floor(this.clock % 60)).padStart(2, '0')}`; if (n === 1) localStorage.setItem('race.wins', ++this.wins); this.finish(n === 1 ? `Birinci sən oldun! ${t}. Qələbələr: ${this.wins}` : `${n}-ci yer, ${t}. Birinci ${this.order[0].name} oldu`); this.core.emit('race', { place: n, time: this.clock }); }
    else if (this.away > 12) this.finish('Yarışdan çıxdın');
  },
  finish(text) { this.core.emit('toast', text); this.state = 'idle'; this.at = this.to; this.path = null; this.mine = null; this.best = null; this.away = 0; $('race').hidden = $('count').hidden = true; },
};
