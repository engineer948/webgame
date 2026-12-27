// Polis: vurmaq, maşın götürmək və küçə yarışı ulduz qazandırır. Gizlənsən, axtarış soyuyur; dayansan, tutulursan.
import * as THREE from 'three';
import { flash } from '../lib/carModel.js';
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), $ = (id) => document.getElementById(id);
export default {
  id: 'police', optional: true,
  requires: ['pilot', 'vehicles', 'player', 'city', 'money', 'traffic', 'render', 'drift'],
  init(core) {
    this.core = core; this.heat = 0; this.units = []; this.lost = 0; this.held = 0; this.wait = 0; this.think = 0; this.calm = 0;
    const { scene } = core.get('render'); this.lamp = new THREE.PointLight(0xff1020, 0, 26, 1.6); scene.add(this.lamp);
    const mine = (v) => v === core.get('player').vehicle;
    core.on('crash', ({ vehicle, force, other }) => { if (!mine(vehicle) || force < 4) return; if (other?.owner?.cop) { if (Math.abs(vehicle.speed) > Math.abs(other.owner.speed) + 2) this.crime(0.4); } else if (other?.car || other?.owner) this.crime(0.45); });
    core.on('steal', (c) => this.crime(c.parked ? 0.35 : 0.7)); core.on('count', (n) => { if (n === 0) this.after = 12; });
    core.on('enter', (v) => { if (v.cop) { this.units = this.units.filter((u) => u.v !== v); v.cop = v.keep = false; v.ai = null; this.crime(2); } }); return this;
  },
  get stars() { return Math.min(5, Math.floor(this.heat)); },
  crime(n) { const was = this.stars; this.heat = Math.min(5.9, this.heat + n); this.calm = 0; if (this.stars > was) { this.lost = 0; if (!was) this.core.emit('toast', 'Polis səni axtarır!'); } },
  clear() { this.met = false; this.heat = 0; this.held = this.lost = 0; for (const u of this.units) { u.v.keep = false; u.v.ai = null; u.v.drift = false; } this.gone = this.units.map((u) => u.v); this.units = []; },
  chart() { // oyunçunun yerindən bütün yaxın qovşaqlara məsafə
    const city = this.core.get('city'), p = this.core.get('player').pos, r = city.nearestRoad(p.x, p.z), e = r.edge; let s = Math.hypot(r.x - e.pts[r.i - 1][0], r.z - e.pts[r.i - 1][1]); for (let k = 1; k < r.i; k++) s += Math.hypot(e.pts[k][0] - e.pts[k - 1][0], e.pts[k][1] - e.pts[k - 1][1]);
    return this.core.get('pilot').field({ road: { x: r.x, z: r.z, edge: e, s } }, 900);
  },
  call() { // görünməyən yerdən, yoldan gəlir
    const p = this.core.get('player').pos, city = this.core.get('city'), D = this.chart(); for (let i = 0; i < 12; i++) { const a = Math.random() * 6.283, d = 110 + Math.random() * 70, r = city.nearestRoad(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d, (e) => e.cls !== 'service'); if (!r) return; const q = dist(r, p); if (q < 80 || q > 260 || this.core.get('vehicles').nearest(r, 9) || this.core.get('traffic').nearest(r, 8)) continue;
      const way = this.core.get('pilot').route(D, r.x, r.z, r); if (!way) continue; const to = way.find((w) => Math.hypot(w[0] - r.x, w[1] - r.z) > 6) ?? way.at(-1), v = this.core.get('vehicles').spawn(r.x, r.z, Math.atan2(to[0] - r.x, to[1] - r.z), { type: 'police', color: 0xf3f4f5 }); v.keep = true; v.cop = true; const u = { v, plan: null, i: 0, off: 0, stuck: 0, back: 0, skill: 0.95 + this.stars * 0.03, k: this.units.length }; v.ai = u; this.units.push(u); return; }
  },
  fixed(dt) {
    if (!this.units.length) return; const pl = this.core.get('player'), p = pl.pos, pilot = this.core.get('pilot'), city = this.core.get('city'), tv = pl.vehicle ? pl.vehicle.body.velocity : { x: 0, z: 0 };
    if ((this.think -= dt) < 0) { this.think = 1.3; const D = this.chart();
      for (const u of this.units) { const b = u.v.body.position; if (dist(b, p) < 45) { u.plan = null; continue; } const road = pilot.route(D, b.x, b.z); if (road && road.length > 1) { u.plan = pilot.plan([[b.x, b.z, 6], ...road]); for (const q of u.plan.slice(-8)) q.v = Math.max(q.v, 18); u.i = 0; u.done = false; } } }
    for (const u of this.units) {
      const v = u.v, b = v.body.position, d = dist(b, p); if (u.plan && d > 32 && !u.done) { u.mine = null; pilot.drive(u, dt); continue; }
      const c = (v.control = { throttle: 0, steer: 0, brake: false }), lead = Math.min(1.1, d / 22), side = (u.k % 2 ? 1 : -1) * Math.min(3, d * 0.12), h = pl.heading, tx = p.x + tv.x * lead + Math.cos(h) * side, tz = p.z + tv.z * lead - Math.sin(h) * side, err = wrap(Math.atan2(tx - b.x, tz - b.z) - v.heading), sp = Math.max(0, v.speed), run = Math.hypot(tv.x, tv.z);
      v.drift = false; if (u.back > 0) { u.back -= dt; c.throttle = -0.8; c.steer = Math.sign(err || 1); continue; }
      c.steer = Math.max(-1, Math.min(1, -err * (1.5 + sp * 0.05))); const goal = run < 3 && d < 14 ? (d < 7 ? 0 : 4) : Math.min(46, run + 4 + d * 0.45) * (Math.abs(err) > 0.9 ? 0.45 : 1); c.throttle = sp < goal ? 1 : sp > goal + 2 ? -1 : 0;
      if (Math.abs(err) > 1.9 && sp < 5 && d > 7) u.back = 1; u.stuck = sp < 0.8 && goal > 3 ? u.stuck + dt : 0; if (u.stuck > 1.6) { u.stuck = 0; u.back = 1.2; }
    }
  },
  update(dt) {
    const pl = this.core.get('player'), p = pl.pos, car = pl.vehicle, city = this.core.get('city'), V = this.core.get('vehicles'); if (this.after && (this.after -= dt) <= 0) { this.after = 0; this.crime(1.2); }
    for (const v of [...(this.gone ?? [])]) if (dist(v.body.position, p) > 120 || !V.list.includes(v)) { this.gone.splice(this.gone.indexOf(v), 1); if (V.list.includes(v) && v !== car) V.remove(v); }
    const n = this.stars; if (car && Math.abs(car.speed) > 36 && n === 0 && (this.calm -= dt) < -20) { this.calm = 0; this.crime(1); }
    const want = n ? Math.min(4, n + (n > 2 ? 0 : 1) - (n === 1 ? 1 : 0)) : 0; if ((this.wait -= dt) < 0 && this.units.length < want) { this.wait = 2.2; this.call(); }
    for (const u of [...this.units]) if (dist(u.v.body.position, p) > 420) { this.units.splice(this.units.indexOf(u), 1); V.remove(u.v); }
    let near = null, nd = 1e9, seen = false; for (const u of this.units) { const b = u.v.body.position, d = dist(b, p); if (d < nd) { nd = d; near = u.v; } if (d < 85 && city.ray({ x: b.x, y: b.y + 1, z: b.z }, { x: p.x, y: p.y + 1, z: p.z }) === 1) seen = true; }
    this.near = near; this.nd = nd; this.seen = seen; const t = this.core.time; if (this.units.length) flash(t);
    this.lamp.intensity = near && nd < 90 ? 60 : 0; if (near) { this.lamp.color.set(Math.floor(t * 7) % 2 ? 0xff1020 : 0x1840ff); this.lamp.position.copy(near.body.position); this.lamp.position.y += 1.5; }
    if (n) {
      if (seen) this.met = true; this.lost = seen ? 0 : this.lost + dt; if (this.lost > (this.met ? 9 : 35)) { this.heat = Math.max(0, this.heat - dt * 0.28); if (!this.stars) { this.clear(); this.core.emit('toast', 'Polisdən qaçdın!'); this.core.get('money').add(40 * Math.max(1, this.top ?? 1), 'qaçış'); this.top = 0; } }
      this.top = Math.max(this.top ?? 0, n); const still = car ? Math.abs(car.speed) < 1.5 : true; this.held = nd < (car ? 9 : 6) && still ? this.held + dt : Math.max(0, this.held - dt * 2);
      if (this.held > 2.6) { const fine = Math.min(this.core.get('money').sum, 60 * n); this.clear(); this.top = 0; this.core.emit('toast', fine ? `Tutuldun. Cərimə ${fine} ₼` : 'Tutuldun. Pulun yoxdur, xəbərdarlıqla buraxdılar'); this.core.get('money').add(-fine, 'cərimə'); this.core.emit('busted', fine); }
    } else if (this.heat > 0) this.heat = Math.max(0, this.heat - dt * 0.02);
    const s = $('stars'); s.hidden = !n; if (n) { s.textContent = '★'.repeat(n) + '☆'.repeat(5 - n); s.classList.toggle('cool', this.lost > 1 && Math.floor(t * 3) % 2 === 0); }
  },
};
