// Can: 100. Zərbə, yıxılma və güllə azaldır, bir az gözləsən yarıya qədər bərpa olunur. Bitəndə klinikada oyanırsan.
const $ = (id) => document.getElementById(id);
export default {
  id: 'health', optional: true,
  requires: ['player', 'money', 'vehicles', 'city', 'places'],
  init(core) {
    this.core = core; this.hp = 100; this.quiet = 9; this.down = 0; this.red = 0; const pl = core.get('player');
    core.on('crash', ({ vehicle, force }) => { if (vehicle === pl.vehicle && force > 8) this.hurt((force - 8) * 1.7, 'qəza'); });
    core.on('fall', (v) => this.hurt((v - 9) * 9, 'yıxılma')); core.on('busted', () => { this.hp = Math.max(this.hp, 60); }); return this;
  },
  hurt(n) { const pl = this.core.get('player'); if (pl.dead || n <= 0 || this.safe > 0) return; this.hp -= n; this.quiet = 0; this.red = Math.min(1, this.red + 0.25 + n / 60); this.core.emit('hurt', n); if (this.hp <= 0) this.die(); },
  heal(n = 100) { this.hp = Math.min(100, this.hp + n); },
  die() { const pl = this.core.get('player'); this.hp = 0; if (pl.vehicle) { pl.vehicle.body.velocity.scale(0.2, pl.vehicle.body.velocity); pl.vehicle.speed = 0; pl.exit(); } pl.dead = true; this.down = 3.4; this.core.emit('died'); this.core.emit('toast', 'Huşunu itirdin'); document.body.classList.add('dead'); },
  wake() {
    const pl = this.core.get('player'), m = this.core.get('money'), c = this.core.get('places').nearest('clinic', pl.pos), fee = Math.min(m.sum, 50, Math.ceil(m.sum * 0.1)); pl.out = null; pl.pos.set(c.fx, this.core.get('city').height(c.fx, c.fz), c.fz); pl.safe.copy(pl.pos); pl.vy = 0; pl.heading = c.a; this.core.get('camera').theta = null; pl.dead = false; this.hp = 100; this.safe = 3;
    document.body.classList.remove('dead'); this.core.emit('toast', fee ? `Klinikada oyandın. Müalicə ${fee} ₼` : 'Klinikada oyandın'); m.add(-fee, 'müalicə');
  },
  update(dt) {
    this.safe = Math.max(0, (this.safe ?? 0) - dt); if (this.down > 0 && (this.down -= dt) <= 0) this.wake();
    this.quiet += dt; if (this.quiet > 6 && this.hp < 50 && !this.core.get('player').dead) this.hp = Math.min(50, this.hp + dt * 5);
    this.red = Math.max(0, this.red - dt * 1.4); const w = Math.round(this.hp); if (w !== this.shown) { this.shown = w; $('hp').style.width = w + '%'; $('life').classList.toggle('low', w < 30); } const o = Math.round(this.red * 20) / 20; if (o !== this.glow) { this.glow = o; $('blood').style.opacity = o; }
  },
};
