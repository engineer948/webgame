// Avtosalon: maşın almaq, gücləndirmək və öz maşınını yanına çağırmaq. Salon real dayanacaqlardan birindədir.
import { buildCar, RIDE, TYPES } from '../lib/carModel.js';
const SALE = [['classic', 0x2f7f9e, 300], ['hatch', 0x1f3f8f, 900], ['cab', 0x4b1f63, 1200], ['sedan', 0x15161a, 2200], ['suv', 0xd9dcdf, 3200], ['tuner', 0xf2a21e, 4500], ['coupe', 0xb3121c, 6500], ['super', 0x1f8a3a, 15000]], TUNE = [400, 900, 1800];
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export default {
  id: 'garage', optional: true,
  requires: ['city', 'vehicles', 'player', 'money', 'input', 'render', 'physics'],
  init(core) {
    this.core = core; const city = core.get('city'), { world, CANNON } = core.get('physics'); this.cars = []; this.hint = ''; let own = null; try { own = JSON.parse(localStorage.getItem('car')); } catch { /* köhnə qeyd */ } this.own = own && SALE.some((s) => s[0] === own.type) ? own : null;
    this.lot = city.lots.find((l) => l.salon); if (!this.lot) throw new Error('salon üçün yer yoxdur');
    SALE.forEach(([type, color, price], i) => { const [x, z] = this.lot.at(-17.5 + i * 5, this.lot.gap + this.lot.D - 4), m = buildCar(type, color); city.place(m.group, x, z, this.lot.face + 0.35, RIDE); core.get('render').scene.add(m.group); const b = new CANNON.Body({ type: CANNON.Body.STATIC, shape: new CANNON.Box(new CANNON.Vec3(0.95, 0.7, 2.2)) }); b.position.copy(m.group.position); b.quaternion.copy(m.group.quaternion); world.addBody(b); this.cars.push({ ...m, x, z, price, heading: this.lot.face + 0.35 }); });
    return this;
  },
  get markers() { const p = this.core.get('player').pos; return [{ x: this.lot.x, z: this.lot.z, c: '#2fbf71', label: 'Avtosalon', soft: dist(p, this.lot) > 900 }]; },
  tune(v) { const k = this.own?.level ?? 0; v.spec.power *= 1 + k * 0.14; v.spec.top *= 1 + k * 0.05; v.mine = true; },
  save() { localStorage.setItem('car', JSON.stringify(this.own)); },
  bring(x, z, heading) { const V = this.core.get('vehicles'), old = V.list.find((v) => v.mine); if (old && old !== this.core.get('player').vehicle) V.remove(old); const v = V.spawn(x, z, heading, this.own); v.keep = true; this.tune(v); return v; },
  update() {
    const pl = this.core.get('player'), p = pl.pos, car = pl.vehicle, input = this.core.get('input'), money = this.core.get('money'), say = (t) => this.core.emit('toast', t); this.hint = '';
    if (input.pressed('call')) {
      const mine = this.core.get('vehicles').list.find((v) => v.mine); if (!this.own) say('Hələ öz maşının yoxdur: xəritədə yaşıl nöqtə avtosalondur'); else if (car) say('Əvvəl maşından düş'); else if (mine && dist(mine.body.position, p) < 25) say('Maşının buradadır'); else { const r = this.core.get('city').nearestRoad(p.x, p.z); if (r.d > 40) say('Yola yaxınlaş, maşın bura gələ bilmir'); else { this.bring(r.x, r.z, r.heading); say('Maşının gəldi'); } } }
    if (dist(p, this.lot) > 30) return;
    if (car?.mine && Math.abs(car.speed) < 3) { const k = this.own.level ?? 0; if (k >= TUNE.length) this.hint = 'Mühərrik tam gücləndirilib'; else { this.hint = `U: mühərriki gücləndir, ${TUNE[k]} ₼`; if (input.pressed('tune')) { if (money.pay(TUNE[k], 'mühərrik')) { this.own.level = k + 1; this.save(); car.spec.power *= 1.14; car.spec.top *= 1.05; say(`Mühərrik ${k + 1}/${TUNE.length}`); } else say('Pulun çatmır'); } } return; }
    if (car) { this.hint = 'Maşınlara baxmaq üçün düş (F)'; return; }
    const c = this.cars.reduce((a, b) => (dist(b, p) < dist(a, p) ? b : a)); if (dist(c, p) > 5) return; const name = c.type === 'cab' ? 'Taksi (gəlir +50%)' : TYPES[c.type].name;
    if (this.own?.type === c.type) { this.hint = `${name}: səndə var. G ilə çağır`; return; } this.hint = `B: ${name} al, ${c.price} ₼`;
    if (input.pressed('buy')) { if (!money.pay(c.price, 'maşın')) return say(`Pulun çatmır: ${c.price - money.sum} ₼ lazımdır`); this.own = { type: c.type, color: c.color, level: 0 }; this.save(); const [x, z] = this.lot.at(0, this.lot.gap + 5); this.bring(x, z, this.lot.face); say('Mübarək! Maşın qabaqdadır'); this.core.emit('buy', c.type); }
  },
};
