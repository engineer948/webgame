// Sürücü: yol qrafında marşrut tapır və fiziki maşını ona uyğun sürür (sükan, əyləc, drift, trafikdən yayınma).
// Yarış rəqibləri və polis eyni sürücünü işlədir. Sürülən obyekt: { v, plan, i, off, skill, hold, mine }.
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export default {
  id: 'pilot',
  requires: ['city', 'vehicles', 'player', 'traffic'],
  init(core) {
    this.core = core;
    const { nodes, edges } = core.get('city'); for (const n of nodes.values()) n.links = [];
    for (const e of edges) { e.from.links.push([e, false]); if (e.oneway) e.to.links.push([e, true]); } // yarışda birtərəfli nişana baxan yoxdur
    return this;
  },

  // Finişdən hər qovşağa ən sərfəli yol (Dijkstra); əsas yollar üstün tutulur
  field(lot, limit = 1e9) {
    const D = new Map(), heap = [], push = (n, c, d, next) => { const o = D.get(n); if (o && o.c <= c) return; const e = { n, c, d, next }; D.set(n, e); heap.push(e); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p].c <= heap[i].c) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let m = i; for (const k of [2 * i + 1, 2 * i + 2]) if (k < heap.length && heap[k].c < heap[m].c) m = k; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return t; };
    const { edge, s } = lot.road; push(edge.from, s, s, null); push(edge.to, edge.len - s, edge.len - s, null);
    while (heap.length) { const t = pop(); if (D.get(t.n) !== t) continue; if (t.c > limit) break; for (const [e, rev] of t.n.links) { const m = rev ? e.from : e.to; push(m, t.c + e.len / (e.main ? 1.3 : e.cls === 'service' ? 0.35 : 0.8), t.d + e.len, { e, rev, n: t.n }); } }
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

  length: (p) => { let l = 0; for (let i = 1; i < p.length; i++) l += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return l; },
  left(r) { const P = r.plan, a = r.v.body.position; return P ? P.at(-1).s - P[r.i].s - ((a.x - P[r.i].x) * (P[Math.min(r.i + 1, P.length - 1)].x - P[r.i].x) + (a.z - P[r.i].z) * (P[Math.min(r.i + 1, P.length - 1)].z - P[r.i].z)) / 4 : 0; },

  drive(r, dt) {
    const v = r.v, b = v.body.position, P = r.plan, c = { throttle: 0, steer: 0, brake: false }; v.control = c; if (r.hold) return;
    if (r.done) { c.throttle = v.speed > 1.6 ? -1 : 0; if (Math.abs(v.speed) < 1.6) { v.ai = null; v.drift = false; } return; }
    let bd = 1e9, bi = r.i; for (let k = r.i; k < Math.min(P.length, r.i + 14); k++) { const d = dist(b, P[k]); if (d < bd) { bd = d; bi = k; } } r.i = bi;
    if (dist(b, P.at(-1)) < 5 || (r.i >= P.length - 2 && bd < 9)) { r.done = true; return; }
    const at = P[r.i], nx = P[Math.min(r.i + 1, P.length - 1)], pv = P[Math.max(0, r.i - 1)], sp = Math.max(0, v.speed), dl = Math.hypot(nx.x - pv.x, nx.z - pv.z) || 1, dx = (nx.x - pv.x) / dl, dz = (nx.z - pv.z) / dl;
    // Trafik: boş zolağı seç (sağ, orta, sol), hamısı doludursa yavaşı
    const cur = -(b.x - at.x) * dz + (b.z - at.z) * dx, reach = 10 + sp * 1.4, open = P.length - r.i > 8 && r.i > 6, opts = open ? [0.25, 0, -0.27, 0.42].map((k) => k * at.w) : [0], room = opts.map(() => reach); let slow = 99;
    const see = (x, z, vf, own) => { const rx = x - b.x, rz = z - b.z, f = rx * dx + rz * dz; if (f < 1 || f > reach) return; const lat = cur - rx * dz + rz * dx, close = sp - vf; if (own && close < 1) return; opts.forEach((o, i) => { if (Math.abs(lat - o) < 2.1) room[i] = Math.min(room[i], vf < -1 ? f * 0.6 : f + Math.max(0, vf) * 0.8); }); if (Math.abs(lat - cur) < 1.9 && f < 7 + Math.max(0, close) * 0.75) slow = Math.min(slow, Math.max(2, vf + (f - 6) * 0.9)); };
    for (const o of this.core.get('traffic').cars) see(o.x, o.z, o.speed * (Math.sin(o.heading) * dx + Math.cos(o.heading) * dz), false);
    for (const o of this.core.get('vehicles').list) if (o !== v) see(o.body.position.x, o.body.position.z, o.body.velocity.x * dx + o.body.velocity.z * dz, true);
    for (const o of this.core.get('city').ramps) see(o.x, o.z, 0, false);
    let pick = 0, ps = -1e9; opts.forEach((o, i) => { const s = room[i] - Math.abs(o - r.off) * 2.2 - i * 0.6; if (s > ps) { ps = s; pick = i; } }); r.off += Math.max(-6 * dt, Math.min(6 * dt, opts[pick] - r.off));
    const la = 6 + sp * 0.48, target = P[r.i].s + la; let j = r.i; while (j < P.length - 1 && P[j].s < target) j++; const t = P[j], u = P[Math.max(0, j - 1)], tl = Math.hypot(t.x - u.x, t.z - u.z) || 1, tx = t.x - ((t.z - u.z) / tl) * r.off, tz = t.z + ((t.x - u.x) / tl) * r.off;
    const want = Math.atan2(tx - b.x, tz - b.z), err = wrap(want - v.heading);
    // Arxada qalan bir az tələsir, çox qabağa gedən bir az rahatlaşır
    const gap = r.mine != null ? this.left(r) - r.mine : 0, pace = r.skill * (gap > 60 ? 1.07 : gap < -90 ? 0.88 : 1), look = P[Math.min(P.length - 1, r.i + 1)].v; let goal = Math.min(look * pace, 50 * pace, slow);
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
};
