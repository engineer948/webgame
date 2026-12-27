// Trafik: real yol qrafı üzrə sağ zolaqla gedən kinematik maşınlar.
import { RIDE } from '../lib/carModel.js';
import { PAINT, TRAFFIC } from './vehicles.js';
export default {
  id: 'traffic', optional: true,
  requires: ['city', 'vehicles', 'physics', 'player', 'render', 'sky'],
  init(core) {
    this.core = core; this.cars = []; this.max = core.get('render').mobile ? 14 : 28; this.near = []; this.scan = 0; this.fixed(0); return this;
  },
  place(c, dt) { // zolaqdakı nöqtə: yolun oxundan sağa
    const p = c.edge.pts; let s = c.s, i = 1, l = 0;
    for (; i < p.length; i++) { l = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (s <= l || i === p.length - 1) break; s -= l; }
    const t = Math.min(1, s / (l || 1)), dx = (p[i][0] - p[i - 1][0]) / (l || 1), dz = (p[i][1] - p[i - 1][1]) / (l || 1), off = c.edge.oneway ? c.edge.w * 0.2 : c.edge.w * 0.25;
    const x = p[i - 1][0] + dx * l * t - dz * off, z = p[i - 1][1] + dz * l * t + dx * off, k = dt ? Math.min(1, dt * 5) : 1, h = Math.atan2(dx, dz);
    c.x += (x - c.x) * k; c.z += (z - c.z) * k; c.heading += Math.atan2(Math.sin(h - c.heading), Math.cos(h - c.heading)) * k;
  },
  add(edge) {
    const { CANNON, world } = this.core.get('physics'), color = PAINT[Math.floor(Math.random() * PAINT.length)], m = this.core.get('vehicles').model(TRAFFIC[Math.floor(Math.random() * TRAFFIC.length)], color);
    const c = { ...m, edge, s: Math.random() * edge.len, x: 0, z: 0, heading: 0, speed: 6, max: 8 + Math.random() * 6, stuck: 0 }; this.place(c, 0);
    if (this.cars.some((o) => Math.hypot(o.x - c.x, o.z - c.z) < 9) || this.core.get('vehicles').nearest(c, 9)) return;
    c.body = new CANNON.Body({ type: CANNON.Body.KINEMATIC, mass: 0, shape: new CANNON.Box(new CANNON.Vec3(1.04, 0.7, 2.1)) });
    world.addBody(c.body); this.core.get('render').scene.add(c.group); this.cars.push(c); this.pose(c);
  },
  pose(c) { this.core.get('city').place(c.group, c.x, c.z, c.heading, RIDE); c.body.position.set(c.x, c.group.position.y, c.z); c.body.quaternion.copy(c.group.quaternion); },
  drop(c) { this.core.get('physics').world.removeBody(c.body); c.group.removeFromParent(); this.cars.splice(this.cars.indexOf(c), 1); },
  nearest(p, r) { let b = null; for (const c of this.cars) { const d = Math.hypot(c.x - p.x, c.z - p.z); if (d < r) { r = d; b = c; } } return b; },
  take(c) { this.drop(c); return this.core.get('vehicles').spawn(c.x, c.z, c.heading, { type: c.type, color: c.color, speed: c.speed }); },
  fixed(dt) {
    const p = this.core.get('player');
    if ((this.scan -= dt) <= 0) {
      this.scan = 1;
      this.near = this.core.get('city').edges.filter((e) => e.cls !== 'service' && e.len > 15 && inRange(e.pts[0], p.pos, 60, 300));
      for (const c of [...this.cars]) if (Math.hypot(c.x - p.pos.x, c.z - p.pos.z) > 340) this.drop(c);
      for (let i = this.cars.length; i < this.max && this.near.length; i++) this.add(this.near[Math.floor(Math.random() * this.near.length)]);
    }
    for (const c of [...this.cars]) {
      const fx = Math.sin(c.heading), fz = Math.cos(c.heading); let gap = 99;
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
