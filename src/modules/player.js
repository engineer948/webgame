// Piyada və maşına minmə. Animasiya vəziyyətləri və sürət yayı Sketchbook-un
// Character sinfindən (MIT, (c) 2020 swift502) uyğunlaşdırılıb.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Spring } from '../core/spring.js';
import { SCALE } from './vehicles.js';
const START = { x: 640, z: 250 };

export class Boxman { // piyadalar modulu da istifadə edir
  constructor(scene, clips, root) {
    this.root = root; this.mixer = new THREE.AnimationMixer(root); this.clips = clips; this.name = '';
    root.scale.setScalar(SCALE); root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } }); scene.add(root);
  }
  play(name, fade = 0.15) {
    if (this.name === name) return; this.name = name;
    const next = this.mixer.clipAction(THREE.AnimationClip.findByName(this.clips, name));
    next.reset().fadeIn(fade).play(); this.action?.fadeOut(fade); this.action = next;
  }
}

export default {
  id: 'player',
  requires: ['render', 'input', 'city', 'vehicles', 'camera', 'sky'],
  async init(core) {
    this.core = core; const { scene } = core.get('render');
    const gltf = await new GLTFLoader().loadAsync('assets/models/boxman.glb'); this.gltf = gltf;
    this.man = new Boxman(scene, gltf.animations, gltf.scene);
    const r = core.get('city').nearestRoad(START.x, START.z, (e) => e.main);
    this.pos = new THREE.Vector3(r.x + 6, 0, r.z); core.get('city').pushOut(this.pos, 0.5);
    this.vy = 0; this.heading = r.heading; this.vehicle = null; this.vx = new Spring(60, 50, 0.8); this.vz = new Spring(60, 50, 0.8);
    this.safe = this.pos.clone(); this.safeAt = 0;
    core.get('vehicles').spawn(r.x, r.z, r.heading, { color: 0xd8423a });
    return this;
  },

  enter(v) {
    this.vehicle = v; this.core.get('vehicles').driven = v; this.man.play('driving', 0.05);
    const s = this.core.get('vehicles').seat; v.group.add(this.man.root);
    this.man.root.position.set(s.x * SCALE, (s.y - 0.32) * SCALE, s.z * SCALE); this.man.root.rotation.set(0, 0, 0);
    this.core.get('camera').theta = null; this.core.emit('enter', v);
  },

  exit() {
    const v = this.vehicle; if (Math.abs(v.speed) > 7) return this.core.emit('toast', 'Əvvəl yavaşı');
    const h = this.heading, city = this.core.get('city');
    for (const s of [1, -1]) { // sürücü tərəfi divara dirənibsə, o biri tərəfdən düş
      const p = { x: v.body.position.x + Math.cos(h) * 2 * s, z: v.body.position.z - Math.sin(h) * 2 * s, y: 1 }, from = { x: v.body.position.x, z: v.body.position.z, y: 1 };
      this.pos.set(p.x, 0, p.z); if (city.ray(from, p) === 1) break;
    }
    this.vehicle = null; this.core.get('vehicles').driven = null; v.control = { throttle: 0, steer: 0, brake: false };
    this.core.get('render').scene.add(this.man.root); this.vx.position = this.vz.position = this.vx.velocity = this.vz.velocity = 0; this.vy = 0; this.core.emit('exit', v);
  },

  target() { // minilə bilən ən yaxın maşın: dayanan və ya trafikdəki
    const v = this.core.get('vehicles').nearest(this.pos, 4.2); if (v) return { v };
    const t = this.core.has('traffic') && this.core.get('traffic').nearest(this.pos, 4.2); return t ? { t } : null;
  },

  reset() {
    const r = this.core.get('city').nearestRoad(this.safe.x, this.safe.z);
    if (this.vehicle) { const b = this.vehicle.body; b.position.set(r.x, 1, r.z); b.velocity.setZero(); b.angularVelocity.setZero(); b.quaternion.setFromEuler(0, r.heading, 0); }
    else { this.pos.set(r.x, 0, r.z); this.vy = 0; }
  },

  fixed(dt) {
    const input = this.core.get('input'), city = this.core.get('city'), mv = input.move();
    if (this.vehicle) { this.vehicle.control = { throttle: mv.y, steer: mv.x, brake: input.down('jump') }; return; }
    const cam = this.core.get('camera').yaw ?? 0, l = Math.min(1, Math.hypot(mv.x, mv.y)), speed = l < 0.1 ? 0 : (input.down('sprint') ? 8.5 : 4.6) * Math.max(l, 0.5);
    const a = cam + Math.atan2(-mv.x, mv.y); // yaw: kameranın baxdığı istiqamət
    this.vx.target = Math.sin(a) * speed; this.vz.target = Math.cos(a) * speed; this.vx.simulate(dt); this.vz.simulate(dt);
    this.pos.x += this.vx.position * dt; this.pos.z += this.vz.position * dt; this.speed = Math.hypot(this.vx.position, this.vz.position);
    if (speed) { const d = Math.atan2(Math.sin(a - this.heading), Math.cos(a - this.heading)); this.heading += d * Math.min(1, dt * 12); }
    if (this.jump) { this.jump = false; if (this.pos.y <= 0) this.vy = 5.2; }
    this.vy -= 13 * dt; this.pos.y += this.vy * dt; if (this.pos.y <= 0 && !this.wet) { this.pos.y = 0; this.vy = 0; }
    city.pushOut(this.pos, 0.42);
    for (const v of this.core.get('vehicles').list) this.pushCar(v.body.position, Math.atan2(2 * (v.body.quaternion.x * v.body.quaternion.z + v.body.quaternion.w * v.body.quaternion.y), 1 - 2 * (v.body.quaternion.x ** 2 + v.body.quaternion.y ** 2)));
    if (this.core.has('traffic')) for (const c of this.core.get('traffic').cars) this.pushCar(c.group.position, c.heading);
  },

  pushCar(c, h) {
    const dx = this.pos.x - c.x, dz = this.pos.z - c.z; if (dx * dx + dz * dz > 12 || this.pos.y > 1.6) return;
    const s = Math.sin(h), k = Math.cos(h), lx = dx * k - dz * s, lz = dx * s + dz * k, ox = 1.45 - Math.abs(lx), oz = 2.6 - Math.abs(lz); if (ox < 0 || oz < 0) return;
    const px = ox < oz ? Math.sign(lx) * ox : 0, pz = ox < oz ? 0 : Math.sign(lz) * oz; this.pos.x += px * k + pz * s; this.pos.z += -px * s + pz * k;
  },

  update(dt) {
    const input = this.core.get('input'), city = this.core.get('city');
    if (input.pressed('use')) {
      if (this.vehicle) this.exit();
      else { const t = this.target(); if (t) { this.enter(t.v ?? this.core.get('traffic').take(t.t)); if (t.t) this.core.emit('toast', 'Ay qardaş, maşınımı hara aparırsan?!'); } }
    }
    if (input.pressed('jump') && !this.vehicle) this.jump = true;
    if (input.pressed('reset')) this.reset();
    if (this.vehicle) { const v = this.vehicle, q = v.body.quaternion; this.pos.copy(v.body.position); this.heading = Math.atan2(2 * (q.x * q.z + q.w * q.y), 1 - 2 * (q.x * q.x + q.y * q.y)); }
    else {
      const m = this.man; m.root.position.copy(this.pos); m.root.rotation.set(0, this.heading, 0);
      m.play(this.pos.y > 0.05 ? (this.vy > 0 ? 'jump_running' : 'falling') : this.speed > 6 ? 'sprint' : this.speed > 0.6 ? 'run' : 'idle');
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
