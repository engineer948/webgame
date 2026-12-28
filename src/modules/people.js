// Piyadalar: səkilərlə gəzir, üstünə sürətlə maşın gələndə qaçırlar.
import { Human } from '../lib/human.js';
import { gfx, on } from '../lib/gfx.js';
const LINES = ['Ay bala, yavaş!', 'Kor olmusan?', 'Bu nə sürməkdi?!', 'Nömrəni yazdım!', 'Vay dədəm vay!', 'Səkidi bura, səki!'];
export default {
  id: 'people', optional: true,
  requires: ['player', 'city', 'render', 'vehicles'],
  init(core) { this.core = core; this.list = []; this.pool = []; this.near = []; this.filled = false; this.wait = 0; this.frame = 0; on(['people'], () => { this.max = [6, 12, 20][gfx.people]; this.scan = 0; }, true); this.scan = 0; this.quiet = 0; core.on('shot', (s) => { for (const n of this.list) { const dx = n.x - s.x, dz = n.z - s.z, d = Math.hypot(dx, dz) || 1; if (n.dead || d > 45) continue; const a = (Math.random() - 0.5) * 0.9, c = Math.cos(a), q = Math.sin(a); n.vx = ((dx * c - dz * q) / d) * 5.6; n.vz = ((dx * q + dz * c) / d) * 5.6; n.scare = 5 + Math.random() * 3; } }); return this; },
  add(path) {
    const used = Array(12).fill(0); for (const n of this.list) used[n.who]++; let who = 1 + Math.floor(Math.random() * 11); for (let i = 1; i < 12; i++) if (used[i] < used[who]) who = i; // eyni adam yan-yana təkrarlanmasın
    const at = this.pool.findIndex((o) => o.who === who), n = at < 0 ? new Human(this.core.get('render').scene, who) : this.pool.splice(at, 1)[0]; if (at >= 0) this.core.get('render').scene.add(n.root); n.who = who; n.lag = 0; Object.assign(n, { path: path.pts, i: 1, dir: 1, speed: 1.15 + Math.random() * 0.6, scare: 0, dead: 0, hp: 60, x: path.pts[0][0], z: path.pts[0][1], vx: 0, vz: 0 });
    n.play('walk'); this.list.push(n);
  },
  drop(n) { if (this.pool.length < 12) { n.root.removeFromParent(); this.pool.push(n); } else n.dispose(); }, // gedən adam sonra təkrar işlənir
  update(dt) {
    const p = this.core.get('player'), city = this.core.get('city'), car = p.vehicle;
    this.quiet -= dt;
    if ((this.scan -= dt) <= 0) {
      this.scan = 1.5; const d = (n) => Math.hypot(n.x - p.pos.x, n.z - p.pos.z);
      for (const n of [...this.list].sort((a, b) => d(a) - d(b)).filter((n, i) => i >= this.max || d(n) >= 130)) { this.list.splice(this.list.indexOf(n), 1); this.drop(n); }
      this.near = city.paths.filter(({ pts: [[x, z]] }) => { const q = Math.hypot(x - p.pos.x, z - p.pos.z); return q > 18 && q < 100; });
    }
    if ((this.wait -= dt) <= 0 && this.list.length < this.max && this.near.length) {
      this.wait = 0.1; const any = () => this.near[Math.floor(Math.random() * this.near.length)];
      if (this.filled) this.add(any()); else { this.filled = true; for (let i = this.list.length; i < this.max; i++) this.add(any()); }
    }
    this.frame++; let k = 0;
    for (const n of [...this.list]) {
      if (n.dead) { n.mixer.update(dt); if ((n.dead -= dt) <= 0) { this.list.splice(this.list.indexOf(n), 1); this.drop(n); } continue; }
      if (car && Math.abs(car.speed) > 5) {
        const b = car.body, dx = n.x - b.position.x, dz = n.z - b.position.z, d = Math.hypot(dx, dz);
        if (d < 11 && (dx * b.velocity.x + dz * b.velocity.z > 0 || d < 3.5)) { // maşının yolundan yana tullanır
          const s = Math.hypot(b.velocity.x, b.velocity.z), side = Math.sign(dx * -b.velocity.z + dz * b.velocity.x) || 1; n.vx = (-b.velocity.z / s) * side * 8; n.vz = (b.velocity.x / s) * side * 8;
          if (n.scare <= 0 && this.quiet < 0) { this.quiet = 5; this.core.emit('toast', LINES[Math.floor(Math.random() * LINES.length)]); } n.scare = 1.1;
        }
      }
      let vx, vz;
      if (n.scare > 0) { n.scare -= dt; vx = n.vx; vz = n.vz; }
      else {
        const [tx, tz] = n.path[n.i], dx = tx - n.x, dz = tz - n.z, l = Math.hypot(dx, dz);
        if (l < 0.4) { if (n.i + n.dir < 0 || n.i + n.dir >= n.path.length) n.dir *= -1; n.i += n.dir; }
        vx = (dx / (l || 1)) * n.speed; vz = (dz / (l || 1)) * n.speed;
      }
      n.x += vx * dt; n.z += vz * dt; if (n.scare > 0) city.pushOut(n, 0.4);
      n.play(n.scare > 0 ? 'sprint' : 'walk'); n.action.timeScale = n.scare > 0 ? 1.25 : n.speed / 1.35;
      n.root.position.set(n.x, city.height(n.x, n.z), n.z); const h = Math.atan2(vx, vz); n.root.rotation.y += Math.atan2(Math.sin(h - n.root.rotation.y), Math.cos(h - n.root.rotation.y)) * Math.min(1, dt * 8); n.lag += dt; // uzaqdakının animasiyası 3 kadrdan bir
      if (Math.hypot(n.x - p.pos.x, n.z - p.pos.z) < 45 || (this.frame + k++) % 3 === 0) { n.mixer.update(n.lag); n.lag = 0; }
    }
  },
};
