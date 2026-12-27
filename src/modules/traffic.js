// Trafik: real yol qrafı üzrə sağ zolaqla gedən kinematik maşınlar.
import { RIDE } from '../lib/carModel.js';
import { PAINT, TRAFFIC } from './vehicles.js';
import { gfx, on } from '../lib/gfx.js';
export default {
  id: 'traffic', optional: true,
  requires: ['city', 'vehicles', 'physics', 'player', 'render', 'sky'],
  init(core) {
    this.core = core; this.cars = []; this.pool = new Map(); this.filled = false; on(['cars'], () => { this.max = [10, 18, 28][gfx.cars]; this.still = [5, 9, 14][gfx.cars]; this.scan = 0; }, true); this.hits = []; core.on('crash', ({ vehicle, force, other }) => { if (other?.car && force > 3.5) this.hits.push([other.car, vehicle, force]); }); this.near = []; this.scan = 0; this.fixed(0); return this;
  },
  place(c, dt) { // zolaqdakı nöqtə: yolun oxundan sağa
    const p = c.edge.pts; let s = c.s, i = 1, l = 0;
    for (; i < p.length; i++) { l = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (s <= l || i === p.length - 1) break; s -= l; }
    const t = Math.min(1, s / (l || 1)), dx = (p[i][0] - p[i - 1][0]) / (l || 1), dz = (p[i][1] - p[i - 1][1]) / (l || 1), off = c.edge.oneway ? c.edge.w * 0.2 : c.edge.w * 0.25;
    const x = p[i - 1][0] + dx * l * t - dz * off, z = p[i - 1][1] + dz * l * t + dx * off, k = dt ? Math.min(1, dt * 5) : 1, h = Math.atan2(dx, dz);
    c.x += (x - c.x) * k; c.z += (z - c.z) * k; c.heading += Math.atan2(Math.sin(h - c.heading), Math.cos(h - c.heading)) * k;
  },
  add(edge, parked = false) { // əvvəl yer yoxlanır, model yalnız yer uyğundursa qurulur
    const c = { edge, s: Math.random() * edge.len, x: 0, z: 0, heading: 0, speed: 6, max: 8 + Math.random() * 6, stuck: 0, parked }; this.place(c, 0);
    if (parked) { const city = this.core.get('city'), k = edge.w / 2 + 0.95 - edge.w * (edge.oneway ? 0.2 : 0.25); c.speed = 0; c.x -= Math.cos(c.heading) * k; c.z += Math.sin(c.heading) * k; if (city.blocked(c.x, c.z, 1.6) || city.nearestRoad(c.x, c.z, (e) => e.cls !== 'service').d < edge.w / 2 + 0.6 || city.lampItems.some((l) => Math.hypot(l.x - c.x, l.z - c.z) < 3) || city.lots.some((l) => Math.hypot(l.x - c.x, l.z - c.z) < 30)) return; }
    if (this.cars.some((o) => Math.hypot(o.x - c.x, o.z - c.z) < 9) || this.core.get('vehicles').nearest(c, 9)) return;
    const { CANNON, world } = this.core.get('physics'), type = TRAFFIC[Math.floor(Math.random() * TRAFFIC.length)], color = type === 'cab' ? 0x4b1f63 : PAINT[Math.floor(Math.random() * PAINT.length)];
    const old = this.pool.get(type + color)?.pop(); Object.assign(c, old ?? this.core.get('vehicles').model(type, color)); if (old) { c.setBrake(false); c.setDetail(1); }
    c.body = new CANNON.Body({ type: CANNON.Body.KINEMATIC, mass: 0, shape: new CANNON.Box(new CANNON.Vec3(1.04, 0.7, 2.1)) });
    c.body.car = c; c.setDriver(!parked); world.addBody(c.body); this.core.get('render').scene.add(c.group); this.cars.push(c); this.pose(c);
  },
  pose(c) { this.core.get('city').place(c.group, c.x, c.z, c.heading, RIDE); c.body.position.set(c.x, c.group.position.y, c.z); c.body.quaternion.copy(c.group.quaternion); },
  drop(c) { this.core.get('physics').world.removeBody(c.body); c.group.removeFromParent(); this.cars.splice(this.cars.indexOf(c), 1); const k = c.type + c.color, { group, wheels, type, color, setDetail, setDriver, setBrake } = c; if (!this.pool.has(k)) this.pool.set(k, []); if (this.pool.get(k).length < 3) this.pool.get(k).push({ group, wheels, type, color, setDetail, setDriver, setBrake }); },
  nearest(p, r) { let b = null; for (const c of this.cars) { const d = Math.hypot(c.x - p.x, c.z - p.z); if (d < r) { r = d; b = c; } } return b; },
  take(c) { this.drop(c); return this.core.get('vehicles').spawn(c.x, c.z, c.heading, { type: c.type, color: c.color, speed: c.speed }); },
  fixed(dt) {
    const p = this.core.get('player');
    for (const [c, v, force] of this.hits.splice(0)) if (this.cars.includes(c)) { // zərbədən sonra maşın həqiqi fizikaya keçir
      const o = this.take(c), b = o.body.velocity, a = v.body.velocity; b.x += a.x * 0.55; b.z += a.z * 0.55; b.y += Math.min(2.5, force * 0.12); o.body.angularVelocity.y = (Math.random() - 0.5) * Math.min(5, force * 0.35);
    }
    if ((this.scan -= dt) <= 0) {
      this.scan = 1;
      this.near = this.core.get('city').edges.filter((e) => e.cls !== 'service' && e.len > 15 && inRange(e.pts[0], p.pos, 60, 300));
      for (const c of [...this.cars]) if (Math.hypot(c.x - p.pos.x, c.z - p.pos.z) > 340) this.drop(c);
      const far = (c) => Math.hypot(c.x - p.pos.x, c.z - p.pos.z), extra = (parked, n) => this.cars.filter((c) => c.parked === parked).sort((a, b) => far(a) - far(b)).slice(n);
      for (const c of [...extra(false, this.max), ...extra(true, this.still)]) this.drop(c);
    }
    if (this.near.length) { // ilk doldurmadan sonra bir çağırışda ən çox bir maşın cəhdi
      const still = this.cars.filter((c) => c.parked).length, moving = this.cars.length - still, any = () => this.near[Math.floor(Math.random() * this.near.length)];
      if (!this.filled) { this.filled = true; for (let i = moving; i < this.max; i++) this.add(any()); for (let i = still; i < this.still; i++) this.add(any(), true); }
      else if (moving < this.max) this.add(any()); else if (still < this.still) this.add(any(), true);
    }
    for (const c of [...this.cars]) {
      if (c.parked) continue; const fx = Math.sin(c.heading), fz = Math.cos(c.heading); let gap = 99;
      const see = (x, z, r) => { const dx = x - c.x, dz = z - c.z, f = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx); if (f > 0 && f < 18 && side < r) gap = Math.min(gap, f); };
      for (const o of this.cars) if (o !== c && Math.cos(o.heading - c.heading) > -0.3) see(o.x, o.z, 1.7);
      for (const v of this.core.get('vehicles').list) see(v.body.position.x, v.body.position.z, 2);
      if (!p.vehicle) see(p.pos.x, p.pos.z, 1.8);
      const want = gap < 6.5 ? 0 : Math.min(c.max * (c.edge.main ? 1.3 : 0.8), (gap - 6) * 1.2);
      c.speed += Math.max(-14 * dt, Math.min(4 * dt, want - c.speed)); c.stuck = c.speed < 0.3 ? c.stuck + dt : 0;
      if (c.stuck > 3 && gap < 6.5 && c.stuck < 3 + dt * 1.5) this.core.emit('honk', c);
      if (c.stuck > 14 && Math.hypot(c.x - p.pos.x, c.z - p.pos.z) > 45) { this.drop(c); continue; }
      c.s += c.speed * dt;
      if (c.s >= c.edge.len) {
        const back = c.edge.pts.at(-2), end = c.edge.pts.at(-1), out = c.edge.to.out.filter((e) => { const a = e.pts[1], d1x = end[0] - back[0], d1z = end[1] - back[1], d2x = a[0] - end[0], d2z = a[1] - end[1]; return (d1x * d2x + d1z * d2z) / (Math.hypot(d1x, d1z) * Math.hypot(d2x, d2z) || 1) > -0.5; });
        const pick = out.filter((e) => e.cls !== 'service'), next = pick.length ? pick : out; if (!next.length) { this.drop(c); continue; }
        c.s -= c.edge.len; c.edge = next[Math.floor(Math.random() * next.length)];
      }
      const ox = c.x, oz = c.z; this.place(c, dt); this.pose(c);
      if (dt) c.body.velocity.set((c.x - ox) / dt, 0, (c.z - oz) / dt); c.roll = (c.roll ?? 0) + (c.speed * dt) / 0.34;
    }
  },
  update() { for (const c of this.cars) { for (const w of c.wheels) w.rotation.x = c.roll; } },
};
const inRange = ([x, z], p, a, b) => { const d = Math.hypot(x - p.x, z - p.z); return d > a && d < b; };
