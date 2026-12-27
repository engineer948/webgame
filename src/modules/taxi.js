// Taksi işi: istənilən maşınla T bas. Müştəri səkidə gözləyir, tez və zərbəsiz aparsan, çaypulu artır.
import { Human } from '../lib/human.js';
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), $ = (id) => document.getElementById(id);
const HELLO = ['Salam, qaqa. Tələsirəm!', 'Kondisioner işləyir?', 'Sahillə get, tıxac var', 'Kartla olar?', 'Yavaş sür, xahiş edirəm'], BYE = ['Çox sağ ol!', 'Halal olsun', 'Beş ulduz yazıram', 'Allah köməyin olsun'], pick = (a) => a[Math.floor(Math.random() * a.length)];
export default {
  id: 'taxi', optional: true,
  requires: ['pilot', 'player', 'city', 'money', 'input', 'render', 'race'],
  init(core) { this.core = core; this.state = 'off'; this.man = null; this.goal = null; this.path = null; this.timer = 0; this.hits = 0; core.on('crash', ({ vehicle, force }) => { if (vehicle === core.get('player').vehicle && force > 3 && this.state === 'ride') this.hits++; }); core.on('busted', () => this.stop('Növbə bitdi')); return this; },
  spot(min, max) { // yolun sağ səkisində, qraf üzrə çatıla bilən nöqtə
    const city = this.core.get('city'), p = this.core.get('player').pos, pilot = this.core.get('pilot');
    const near = city.edges.filter((e) => { if (e.cls === 'service' || e.len < 30) return false; const [x, z] = e.pts[e.pts.length >> 1], d = Math.hypot(x - p.x, z - p.z); return d > min * 0.7 && d < max * 1.2; });
    for (let i = 0; i < 60 && near.length; i++) { const e = pick(near); const k = 1 + Math.floor(Math.random() * (e.pts.length - 1)), [ax, az] = e.pts[k - 1], [bx, bz] = e.pts[k], l = Math.hypot(bx - ax, bz - az); if (l < 12) continue; const x = (ax + bx) / 2, z = (az + bz) / 2, d = Math.hypot(x - p.x, z - p.z); if (d < min || d > max) continue;
      const dx = (bx - ax) / l, dz = (bz - az) / l, q = e.w / 2 + 1.3, m = { x: x - dz * q, z: z + dx * q }; if (city.blocked(m.x, m.z, 0.8)) continue; let s = l / 2; for (let j = 1; j < k; j++) s += Math.hypot(e.pts[j][0] - e.pts[j - 1][0], e.pts[j][1] - e.pts[j - 1][1]);
      const D = pilot.field({ road: { x, z, edge: e, s } }), way = pilot.route(D, p.x, p.z); if (!way) continue; return { x, z, man: m, a: Math.atan2(dz, -dx), D, len: pilot.length(way) }; } return null;
  },
  next() { this.goal = this.spot(70, 320); if (!this.goal) { this.stop(); return this.core.emit('toast', 'Yaxınlıqda müştəri yoxdur'); } this.state = 'pickup'; const p = this.core.get('player'), city = this.core.get('city'), { man } = this.goal; this.man?.dispose(); this.man = new Human(this.core.get('render').scene, p.gltf, p.clips, 1 + Math.floor(Math.random() * 11)); this.man.root.position.set(man.x, city.height(man.x, man.z) - 0.04, man.z); this.man.root.rotation.y = this.goal.a; this.man.play('idle'); },
  stop(text) { if (this.state === 'off') return; this.state = 'off'; this.man?.dispose(); this.man = null; this.goal = this.path = null; $('job').hidden = true; if (text) this.core.emit('toast', text); },
  get markers() { return this.goal ? [{ ...(this.state === 'pickup' ? this.goal.man : this.goal), c: '#ffd23f' }] : []; },
  update(dt) {
    const pl = this.core.get('player'), car = pl.vehicle, p = pl.pos, input = this.core.get('input');
    if (input.pressed('taxi')) { if (this.state !== 'off') this.stop('Növbəni bitirdin'); else if (!car) this.core.emit('toast', 'Taksi üçün əvvəl maşına min'); else if (this.core.get('race').state !== 'idle') this.core.emit('toast', 'Əvvəl yarışı bitir'); else { this.next(); if (this.state === 'pickup') this.core.emit('toast', 'Taksi növbəsi: sarı nöqtədə müştəri gözləyir'); } }
    if (this.state === 'off') return; if (this.core.get('race').state !== 'idle') return this.stop('Yarış başladı, növbə bitdi'); if (!car) { this.out = (this.out ?? 0) + dt; if (this.out > 20) this.stop('Maşını tərk etdin, növbə bitdi'); return; } this.out = 0;
    const g = this.goal, d = dist(p, g), stopped = Math.abs(car.speed) < 1.2; if ((this.timer -= dt) < 0) { this.timer = 0.8; this.path = this.core.get('pilot').route(g.D, p.x, p.z); }
    if (this.man) { this.man.mixer.update(dt); const m = this.man.root.position, q = Math.hypot(p.x - m.x, p.z - m.z);
      if (q < 9 && stopped) { const a = Math.atan2(p.x - m.x, p.z - m.z); this.man.root.rotation.y = a; this.man.play('run'); m.x += Math.sin(a) * 2.6 * dt; m.z += Math.cos(a) * 2.6 * dt; if (q < 2) { this.man.dispose(); this.man = null; const to = this.spot(450, 1700); if (!to) return this.stop('Müştəri fikrini dəyişdi'); this.goal = to; this.state = 'ride'; this.clock = 0; this.hits = 0; this.limit = to.len / 11 + 20; this.timer = 0; this.core.emit('toast', pick(HELLO)); } } else this.man.play('idle'); }
    else if (this.state === 'ride') { this.clock += dt; if (d < 9 && stopped) { const base = 4 + g.len * 0.035 * (car.type === 'cab' ? 1.5 : 1), late = this.clock / this.limit, tip = Math.max(0, base * (late < 1 ? 0.6 : 0.1) - this.hits * 4), sum = Math.round(base + tip); this.core.get('money').add(sum, 'taksi'); this.core.emit('toast', this.hits > 3 ? 'Bir də sənə minmərəm!' : pick(BYE)); this.core.emit('fare', sum); this.next(); return; } }
    const el = $('job'); el.hidden = false; const m = Math.round(dist(p, this.state === 'pickup' ? g.man : g) / 10) * 10; el.textContent = this.state === 'pickup' ? `Müştəriyə ${m} m. Yanında dayan` : `Mənzilə ${m} m, ${Math.max(0, Math.round(this.limit - this.clock))} san${this.hits ? `, zərbə ${this.hits}` : ''}`;
  },
};
