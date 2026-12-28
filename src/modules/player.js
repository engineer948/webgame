// Piyada və maşına minmə. Animasiya vəziyyətləri və sürət yayı Sketchbook-un
// Character sinfindən (MIT, (c) 2020 swift502) uyğunlaşdırılıb.
import * as THREE from 'three';
import { Spring } from '../core/spring.js';
import { Human, loadPeople, makeBody } from '../lib/human.js';
const START = { x: 900, z: -330 };

export default {
  id: 'player',
  requires: ['render', 'input', 'city', 'vehicles', 'camera', 'sky'],
  async init(core) {
    this.core = core; const { scene } = core.get('render');
    await loadPeople(); this.man = new Human(scene, 0); this.look = null; try { this.look = JSON.parse(localStorage.getItem('me')); } catch { /* köhnə qeyd */ }
    if (this.look) try { this.man.wear(await makeBody(this.look)); } catch (e) { console.warn('Öz personajın qurulmadı', e); }
    const r = core.get('city').nearestRoad(START.x, START.z, (e) => e.main);
    this.pos = new THREE.Vector3(r.x + 6, 0, r.z); this.pos.y = core.get('city').height(this.pos.x, this.pos.z); core.get('city').pushOut(this.pos, 0.5);
    this.vy = 0; this.heading = r.heading; this.vehicle = null; this.vx = new Spring(60, 50, 0.8); this.vz = new Spring(60, 50, 0.8);
    this.safe = this.pos.clone(); this.safeAt = 0;
    core.get('vehicles').spawn(r.x, r.z, r.heading, { type: 'coupe', color: 0xd8423a });
    return this;
  },

  enter(v) {
    this.vehicle = v; this.core.get('vehicles').driven = v; this.man.play('driving', 0.05);
    this.man.root.visible = false;
    this.core.get('camera').theta = null; this.core.emit('enter', v);
  },

  exit() {
    const v = this.vehicle; if (Math.abs(v.speed) > 7) return this.core.emit('toast', 'Əvvəl yavaşı');
    const h = this.heading, city = this.core.get('city');
    for (const s of [1, -1]) { // sürücü tərəfi divara dirənibsə, o biri tərəfdən düş
      const p = { x: v.body.position.x + Math.cos(h) * 2 * s, z: v.body.position.z - Math.sin(h) * 2 * s, y: v.body.position.y }, from = v.body.position;
      this.pos.set(p.x, city.height(p.x, p.z), p.z); if (city.ray(from, p) === 1) break;
    }
    this.vehicle = null; this.core.get('vehicles').driven = null; v.control = { throttle: 0, steer: 0, brake: false };
    this.man.root.visible = true; this.vx.position = this.vz.position = this.vx.velocity = this.vz.velocity = 0; this.vy = 0; this.core.emit('exit', v);
  },

  target() { // minilə bilən ən yaxın maşın: dayanan və ya trafikdəki
    const v = this.core.get('vehicles').nearest(this.pos, 4.2); if (v) return { v };
    const t = this.core.has('traffic') && this.core.get('traffic').nearest(this.pos, 4.2); return t ? { t } : null;
  },

  reset() {
    this.out = null;
    const r = this.core.get('city').nearestRoad(this.safe.x, this.safe.z);
    if (this.vehicle) this.core.get('vehicles').teleport(this.vehicle, r.x, r.z, r.heading);
    else { this.pos.set(r.x, this.core.get('city').height(r.x, r.z), r.z); this.vy = 0; }
  },

  fixed(dt) {
    const input = this.core.get('input'), city = this.core.get('city'), mv = input.move();
    if (this.vehicle) { this.vehicle.control = { throttle: mv.y, steer: mv.x, brake: input.down('jump') }; return; }
    if (this.dead) { mv.x = mv.y = 0; this.jump = false; } const gun = this.core.has('weapons') && this.core.get('weapons'), aim = !!gun && gun.aiming && !this.dead;
    const cam = this.core.get('camera').yaw ?? 0, l = Math.min(1, Math.hypot(mv.x, mv.y)), speed = l < 0.1 ? 0 : (aim ? 2.6 : input.down('sprint') ? 8.5 : 4.6) * Math.max(l, 0.5);
    const a = cam + Math.atan2(-mv.x, mv.y); // yaw: kameranın baxdığı istiqamət
    this.vx.target = Math.sin(a) * speed; this.vz.target = Math.cos(a) * speed; this.vx.simulate(dt); this.vz.simulate(dt);
    this.pos.x += this.vx.position * dt; this.pos.z += this.vz.position * dt; this.speed = Math.hypot(this.vx.position, this.vz.position);
    this.back = aim && mv.y < 0; if (aim) this.heading = cam; else if (speed) { const d = Math.atan2(Math.sin(a - this.heading), Math.cos(a - this.heading)); this.heading += d * Math.min(1, dt * 12); }
    if (this.jump) { this.jump = false; if (this.grounded) this.vy = 5.2; }
    this.vy -= 13 * dt; this.pos.y += this.vy * dt; city.pushOut(this.pos, 0.42);
    if (city.within(this.pos.x, this.pos.z)) { if (this.out) { this.pos.x = this.out.x; this.pos.z = this.out.z; } } else (this.out ??= {}, this.out.x = this.pos.x, this.out.z = this.pos.z); // binanın içinə düşmək olmur
    const g = city.height(this.pos.x, this.pos.z); this.air = this.pos.y - g;
    const fall = this.vy; this.grounded = this.air <= 0 || (this.vy <= 0 && this.air < 0.25); if (this.grounded) { this.pos.y = g; this.vy = 0; if (fall < -9) this.core.emit('fall', -fall); }
    for (const v of this.core.get('vehicles').list) this.pushCar(v.body.position, Math.atan2(2 * (v.body.quaternion.x * v.body.quaternion.z + v.body.quaternion.w * v.body.quaternion.y), 1 - 2 * (v.body.quaternion.x ** 2 + v.body.quaternion.y ** 2)));
    if (this.core.has('traffic')) for (const c of this.core.get('traffic').cars) this.pushCar(c.group.position, c.heading);
  },

  pushCar(c, h) {
    const dx = this.pos.x - c.x, dz = this.pos.z - c.z; if (dx * dx + dz * dz > 12 || this.air > 1.6) return;
    const s = Math.sin(h), k = Math.cos(h), lx = dx * k - dz * s, lz = dx * s + dz * k, ox = 1.45 - Math.abs(lx), oz = 2.6 - Math.abs(lz); if (ox < 0 || oz < 0) return;
    const px = ox < oz ? Math.sign(lx) * ox : 0, pz = ox < oz ? 0 : Math.sign(lz) * oz; this.pos.x += px * k + pz * s; this.pos.z += -px * s + pz * k;
  },

  update(dt) {
    const input = this.core.get('input'), city = this.core.get('city');
    if (input.pressed('use') && !this.dead) {
      if (this.vehicle) this.exit();
      else { const t = this.target(); if (t) { this.enter(t.v ?? this.core.get('traffic').take(t.t)); if (t.t) { this.core.emit('steal', t.t); if (!t.t.parked) this.core.emit('toast', 'Ay qardaş, maşınımı hara aparırsan?!'); } } }
    }
    if (input.pressed('jump') && !this.vehicle) this.jump = true;
    if (input.pressed('reset') && !this.dead && (this.vehicle || !(this.core.has('weapons') && this.core.get('weapons').armed))) this.reset(); // silah əldədirsə, R patron doldurur
    if (this.vehicle) { const v = this.vehicle, q = v.body.quaternion; this.pos.copy(v.body.position); this.heading = Math.atan2(2 * (q.x * q.z + q.w * q.y), 1 - 2 * (q.x * q.x + q.y * q.y)); }
    else {
      const m = this.man; m.root.position.copy(this.pos); m.root.rotation.set(0, this.heading, 0);
      m.play(this.dead ? 'die' : !this.grounded ? (this.vy > 0 ? 'jump_running' : 'falling') : this.speed > 6 ? 'sprint' : this.speed > 2.2 ? 'run' : this.speed > 0.4 ? 'walk' : 'idle'); if (m.name === 'walk') m.action.timeScale = Math.max(0.6, this.speed / 1.3) * (this.back ? -1 : 1); if (m.name === 'run' || m.name === 'sprint') m.action.timeScale = Math.max(0.6, this.speed / (m.name === 'run' ? 3.7 : 6.4)) * (this.back ? -1 : 1);
    }
    this.man.mixer.update(dt);
    if ((this.safeAt -= dt) < 0) { // dənizə düşəni son quru nöqtəyə qaytarır
      this.safeAt = 0.4;
      if (city.onLand(this.pos.x, this.pos.z)) this.safe.copy(this.pos);
      else { this.reset(); this.core.emit('toast', 'Xəzər soyuqdur, geri qayıt!'); this.core.emit('splash'); }
    }
    this.core.get('sky').focus.copy(this.pos);
  },
};
