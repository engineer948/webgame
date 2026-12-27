// Piyadalar: səkilərlə gəzir, üstünə sürətlə maşın gələndə qaçırlar.
import { Human } from '../lib/human.js';
const LINES = ['Ay bala, yavaş!', 'Kor olmusan?', 'Bu nə sürməkdi?!', 'Nömrəni yazdım!', 'Vay dədəm vay!', 'Səkidi bura, səki!'];
export default {
  id: 'people', optional: true,
  requires: ['player', 'city', 'render', 'vehicles'],
  init(core) { this.core = core; this.list = []; this.max = 20; this.scan = 0; this.quiet = 0; return this; },
  add(path) {
    const used = Array(12).fill(0); for (const n of this.list) used[n.who]++; let who = 1 + Math.floor(Math.random() * 11); for (let i = 1; i < 12; i++) if (used[i] < used[who]) who = i; // eyni adam yan-yana təkrarlanmasın
    const n = new Human(this.core.get('render').scene, who); n.who = who; Object.assign(n, { path: path.pts, i: 1, dir: 1, speed: 1.15 + Math.random() * 0.6, scare: 0, x: path.pts[0][0], z: path.pts[0][1], vx: 0, vz: 0 });
    n.play('walk'); this.list.push(n);
  },
  update(dt) {
    const p = this.core.get('player'), city = this.core.get('city'), car = p.vehicle;
    this.quiet -= dt;
    if ((this.scan -= dt) <= 0) {
      this.scan = 1.5; const d = (n) => Math.hypot(n.x - p.pos.x, n.z - p.pos.z);
      this.list = this.list.filter((n) => d(n) < 130 || (n.dispose(), false));
      const near = city.paths.filter(({ pts: [[x, z]] }) => { const q = Math.hypot(x - p.pos.x, z - p.pos.z); return q > 18 && q < 100; });
      for (let i = this.list.length; i < this.max && near.length; i++) this.add(near[Math.floor(Math.random() * near.length)]);
    }
    for (const n of this.list) {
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
      n.root.position.set(n.x, city.height(n.x, n.z), n.z); const h = Math.atan2(vx, vz); n.root.rotation.y += Math.atan2(Math.sin(h - n.root.rotation.y), Math.cos(h - n.root.rotation.y)) * Math.min(1, dt * 8); n.mixer.update(dt);
    }
  },
};
