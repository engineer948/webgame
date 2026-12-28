// Maşın fizikası. Ötürücü, sükan yayı və RaycastVehicle quruluşu Sketchbook-dan
// (src/ts/vehicles/Car.ts, Vehicle.ts; MIT, (c) 2020 swift502) uyğunlaşdırılıb.
import * as THREE from 'three';
import { Spring } from '../core/spring.js';
import { TYPES, RIDE, buildCar, wheelSpots, setLights, loadCars } from '../lib/carModel.js';
const MASS = 1100, GEARS = { R: -11, 0: 0, 1: 9, 2: 17, 3: 26, 4: 35, 5: 46 }, ACCEL = [0, 7.5, 5.8, 4.4, 3.4, 2.7], REST = 0.34, MAX = 12, STOP = 72; // STOP: ayaq əyləci, 100 km/saatdan təxminən 30 m
export const PAINT = [0xf4f4f2, 0xf4f4f2, 0xc8372f, 0x2f5fb8, 0x22242a, 0x22242a, 0xe0b52e, 0x3f8a5a, 0xa9aeb4, 0x6b2f7d];
export const TRAFFIC = ['classic', 'sedan', 'sedan', 'hatch', 'hatch', 'hatch', 'suv', 'tuner', 'coupe', 'cab', 'cab'];
const n = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), q0 = new THREE.Quaternion(), qh = new THREE.Quaternion(), qx = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);

export default {
  id: 'vehicles',
  requires: ['render', 'physics', 'city', 'sky'],
  async init(core) { this.core = core; this.list = []; this.driven = null; await loadCars(); return this; },
  model(type, color) { return buildCar(type, color); },

  spawn(x, z, heading, { type = 'sedan', color = 0xffffff, speed = 0 } = {}) {
    if (this.list.length >= MAX) this.remove(this.list.filter((o) => o !== this.driven && !o.keep).sort((a, b) => Math.hypot(b.body.position.x - x, b.body.position.z - z) - Math.hypot(a.body.position.x - x, a.body.position.z - z))[0] ?? this.list.find((o) => o !== this.driven));
    const { world, CANNON } = this.core.get('physics'), { scene } = this.core.get('render'), city = this.core.get('city'), t = TYPES[type];
    let slot = 0; while (this.list.some((v) => v.slot === slot)) slot++;
    const body = new CANNON.Body({ mass: MASS, angularDamping: 0.35, linearDamping: 0.015, allowSleep: false, collisionFilterGroup: 1 | (1 << (16 + slot)) });
    const box = (hx, hy, hz, y, zz) => body.addShape(new CANNON.Box(new CANNON.Vec3(hx, hy, hz)), new CANNON.Vec3(0, y, zz));
    box(t.w / 2, (t.belt - 0.3) / 2, t.l / 2, (t.belt + 0.3) / 2 - RIDE, 0); box(t.w * 0.38, (t.roof - t.belt) / 2, (t.cab[1] - t.cab[2]) / 2, (t.roof + t.belt) / 2 - RIDE, (t.cab[1] + t.cab[2]) / 2);
    body.position.set(x, city.height(x, z) + RIDE + 0.12, z); city.normal(x, z, n); q0.setFromAxisAngle(up, heading); body.quaternion.copy(new THREE.Quaternion().setFromUnitVectors(up, n).multiply(q0));
    body.velocity.set(Math.sin(heading) * speed, 0, Math.cos(heading) * speed);
    // Kuzov üçün yer: maşının altına toxunan müstəvi, yalnız bu maşınla toqquşur
    const floor = new CANNON.Body({ type: CANNON.Body.STATIC, shape: new CANNON.Plane(), collisionFilterGroup: 1 << (4 + slot), collisionFilterMask: 1 << (16 + slot) }); this.layFloor(floor, body.position); world.addBody(floor);
    const ray = new CANNON.RaycastVehicle({ chassisBody: body, indexUpAxis: 1, indexRightAxis: 0, indexForwardAxis: 2 }), spots = wheelSpots(type);
    for (const w of spots) ray.addWheel({
      radius: t.r, directionLocal: new CANNON.Vec3(0, -1, 0), axleLocal: new CANNON.Vec3(-1, 0, 0), chassisConnectionPointLocal: new CANNON.Vec3(w.x, w.y + REST - 0.075, w.z),
      suspensionStiffness: 32, suspensionRestLength: REST, maxSuspensionTravel: 0.25, frictionSlip: 1.8, dampingRelaxation: 2.6, dampingCompression: 3.6, rollInfluence: 0.05, maxSuspensionForce: 1e5, useCustomSlidingRotationalSpeed: true, customSlidingRotationalSpeed: -30,
    });
    ray.addToWorld(world);
    // Təkərlər ümumi şüa axtarışı əvəzinə birbaşa relyefi oxuyur: sürətli və səliqəli
    ray.world = { rayTest: (a, b, r) => {
      const fa = a.y - city.height(a.x, a.z), fb = b.y - city.height(b.x, b.z); if (fb > 0) return;
      const k = fa <= 0 ? 0 : fa / (fa - fb); r.hitPointWorld.set(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k);
      city.normal(r.hitPointWorld.x, r.hitPointWorld.z, r.hitNormalWorld); r.distance = k * a.distanceTo(b); r.body = floor; r.hasHit = true;
    } };
    const m = this.model(type, color); scene.add(m.group);
    const v = { ...m, slot, floor, body, ray, spots, spec: { ...t }, steer: new Spring(60, 10, 0.6), gear: 1, shift: 0, speed: 0, heading, rpm: 800, control: { throttle: 0, steer: 0, brake: false }, hp: 100, flipped: 0, hitAt: 0, wheelsDown: 0, drift: false, spin: 0 };
    body.addEventListener('collide', (e) => {
      if (e.body === floor) return; const force = Math.abs(e.contact.getImpactVelocityAlongNormal());
      if (force > 3 && this.core.time - v.hitAt > 0.25) { v.hitAt = this.core.time; if (force > 7) v.hp = Math.max(0, v.hp - (force - 7) * 2.2); this.core.emit('crash', { vehicle: v, force, other: e.body }); }
    });
    body.owner = v; this.list.push(v); return v;
  },

  // Maşını yalnız bununla köçür: altındakı müstəvi də onunla getməlidir
  teleport(v, x, z, heading) {
    const b = v.body, city = this.core.get('city'); city.normal(x, z, n); b.position.set(x, city.height(x, z) + RIDE + 0.1, z);
    b.quaternion.copy(q0.setFromUnitVectors(up, n).multiply(qh.setFromAxisAngle(up, heading))); b.velocity.setZero(); b.angularVelocity.setZero();
    v.gear = 1; v.speed = 0; v.heading = heading; v.out = null; this.layFloor(v.floor, b.position);
  },

  layFloor(floor, p) { // müstəvini maşının altındakı yoxuşa uyğunlaşdırır
    const city = this.core.get('city'); city.normal(p.x, p.z, n); floor.position.set(p.x, city.height(p.x, p.z), p.z);
    floor.quaternion.copy(q0.setFromUnitVectors(up, n).multiply(qx)); floor.aabbNeedsUpdate = true;
  },

  remove(v) {
    const { world } = this.core.get('physics'); v.ray.removeFromWorld(world); world.removeBody(v.floor); v.group.removeFromParent();
    this.list.splice(this.list.indexOf(v), 1);
  },

  fixed(dt) {
    const city = this.core.get('city'); for (const v of this.list) {
      const mine = v === this.driven || !!v.ai, c = mine ? v.control : { throttle: 0, steer: 0, brake: false }, b = v.body, q = b.quaternion;
      const fx = 2 * (q.x * q.z + q.w * q.y), fy = 2 * (q.y * q.z - q.w * q.x), fz = 1 - 2 * (q.x * q.x + q.y * q.y), upY = 1 - 2 * (q.x * q.x + q.z * q.z);
      v.speed = b.velocity.x * fx + b.velocity.y * fy + b.velocity.z * fz; v.heading = Math.atan2(fx, fz); v.wheelsDown = v.ray.wheelInfos.filter((w) => w.isInContact).length;
      if (city.within(b.position.x, b.position.z)) { if (v.out) { b.position.x = v.out.x; b.position.z = v.out.z; b.position.y = Math.max(b.position.y, city.height(v.out.x, v.out.z) + RIDE); b.velocity.x *= -0.15; b.velocity.z *= -0.15; } } else (v.out ??= {}, v.out.x = b.position.x, v.out.z = b.position.z); // divardan keçən maşın geri qaytarılır
      this.layFloor(v.floor, b.position);
      const top = GEARS[v.gear] * v.spec.top, low = GEARS[v.gear - 1] * v.spec.top;
      let force = 0, brake = mine ? 2.4 : 60;
      if (v.shift > 0) v.shift -= dt;
      else if (c.throttle < -0.05) { if (v.speed > 1.5) brake = STOP * -c.throttle; else { v.gear = 1; force = -6.5 * MASS * Math.max(0, 1 - v.speed / GEARS.R) * -c.throttle; } }
      else {
        const power = (top - v.speed) / (top - low);
        if (power < 0.1 && v.gear < 5) { v.gear++; v.shift = 0.15; } else if (v.gear > 1 && power > 1.2) { v.gear--; v.shift = 0.1; }
        else if (c.throttle > 0.05) { if (v.speed < -1) brake = STOP; else force = ACCEL[v.gear] * v.spec.power * (v.hp < 35 ? 0.45 : 1) * MASS * Math.min(1, Math.max(0, power + 0.35)) * c.throttle; }
      }
      if (mine && Math.abs(c.throttle) < 0.05 && v.speed < 1 && !v.drift) brake = STOP; // yoxuşda geri yuvarlanmasın
      v.braking = mine && (c.throttle < -0.05 || c.brake) && v.speed > 0.5;
      v.steer.target = (-c.steer * 0.62) / (1 + Math.abs(v.speed) * 0.075); v.steer.simulate(dt);
      v.spots.forEach((w, i) => {
        if (w.front) v.ray.setSteeringValue(v.steer.position, i);
        v.ray.applyEngineForce(-force / 4, i); v.ray.setBrake(c.brake ? (w.front ? (v.drift || Math.abs(c.steer) > 0.3 ? brake : 40) : 75) : brake, i); v.ray.wheelInfos[i].frictionSlip = c.throttle < -0.05 && v.speed > 1.5 ? 2.6 : 1.9;
      });
      v.flipped = upY < 0.35 && b.velocity.length() < 2 ? v.flipped + dt : 0;
      if (v.flipped > 1.2) { b.position.y += 1; b.quaternion.setFromEuler(0, v.heading, 0); b.angularVelocity.setZero(); v.flipped = 0; }
      const span = v.speed < 0 ? Math.abs(v.speed / GEARS.R) : (v.speed - low * 0.6) / (top - low * 0.6);
      const want = 850 + Math.max(0, Math.min(1.1, span)) * 4600 + Math.abs(c.throttle) * (v.drift ? 1600 : 350);
      v.rpm += (want - v.rpm) * Math.min(1, dt * 9); v.spin += ((v.drift ? v.speed + c.throttle * 14 : v.speed) * dt) / v.spec.r;
    }
  },

  update() {
    setLights(this.core.get('sky').night);
    for (const v of this.list) {
      v.setBrake(!!v.braking); v.setDriver(v === this.driven || !!v.ai, v === this.driven && this.core.has('player') ? this.core.get('player').man.body : null); v.group.position.copy(v.body.position); v.group.quaternion.copy(v.body.quaternion);
      v.wheels.forEach((w, i) => {
        const info = v.ray.wheelInfos[i], s = v.spots[i]; w.position.y = s.y + REST - 0.075 - Math.max(REST - 0.25, Math.min(REST + 0.08, info.suspensionLength));
        w.rotation.set(s.front ? v.speedRoll ?? v.spin : v.spin, s.front ? (v.counter ?? 0) + info.steering : 0, 0, 'YXZ');
      });
    }
  },

  nearest(p, r) { let best = null; for (const v of this.list) { const d = Math.hypot(v.body.position.x - p.x, v.body.position.z - p.z); if (d < r) { r = d; best = v; } } return best; },
};
