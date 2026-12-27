// Maşın fizikası. Ötürücü, sükan yayı və RaycastVehicle quruluşu Sketchbook-dan
// (src/ts/vehicles/Car.ts, Vehicle.ts; MIT, (c) 2020 swift502) uyğunlaşdırılıb:
// ölçü 1.7 dəfə böyüdülüb, sürətlər şəhər üçün artırılıb, cannon → cannon-es.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Spring } from '../core/spring.js';
export const SCALE = 1.7;
const MASS = 900, GEARS = { R: -11, 0: 0, 1: 9, 2: 17, 3: 26, 4: 35, 5: 46 }, ACCEL = [0, 7.5, 5.6, 4.2, 3.2, 2.5];
export const PAINT = [0xffffff, 0xd8423a, 0x3a6fd8, 0x2f2f35, 0xe8c33a, 0x4fa06a, 0xb9bec4, 0x8a4fb0];

export default {
  id: 'vehicles',
  requires: ['render', 'physics', 'city'],
  async init(core) {
    this.core = core; this.list = []; this.driven = null;
    const gltf = await new GLTFLoader().loadAsync('assets/models/car.glb');
    this.proto = gltf.scene; this.wheelPos = [];
    this.proto.updateMatrixWorld(true);
    const drop = [];
    this.proto.traverse((o) => {
      if (o.userData.data === 'collision' || o.userData.data === 'camera') drop.push(o);
      if (o.isMesh) o.castShadow = true;
      if (o.userData.data === 'wheel') this.wheelPos.push({ name: o.name, p: o.getWorldPosition(new THREE.Vector3()), steer: o.userData.steering === 'true' });
      if (o.userData.seat_type === 'driver') this.seat = o.getWorldPosition(new THREE.Vector3());
    });
    drop.forEach((o) => o.removeFromParent());
    return this;
  },

  // Fizikasız görünüş: həm sürülən maşınlar, həm də trafik bunu işlədir
  model(color = 0xffffff) {
    const g = new THREE.Group(), car = this.proto.clone(true), wheels = [];
    const paint = new Map();
    car.traverse((o) => {
      if (o.userData.data === 'wheel') wheels.push(o);
      else if (o.isMesh && o.material.name === 'Car') { if (!paint.has(o.material)) { const m = o.material.clone(); m.color.setHex(color); paint.set(o.material, m); } o.material = paint.get(o.material); }
    });
    car.scale.setScalar(SCALE); g.add(car);
    return { group: g, car, wheels, color };
  },

  spawn(x, z, heading, { color = 0xffffff, speed = 0, y = 0.9 } = {}) {
    const { world, CANNON } = this.core.get('physics'), { scene } = this.core.get('render');
    const body = new CANNON.Body({ mass: MASS, angularDamping: 0.35, linearDamping: 0.02 });
    const box = (hx, hy, hz, px, py, pz) => body.addShape(new CANNON.Box(new CANNON.Vec3(hx * SCALE, hy * SCALE, hz * SCALE)), new CANNON.Vec3(px * SCALE, py * SCALE, pz * SCALE));
    box(0.61, 0.22, 1.24, 0, 0.12, -0.04); box(0.5, 0.2, 0.55, 0, 0.55, -0.25);
    body.position.set(x, y, z); body.quaternion.setFromEuler(0, heading, 0);
    body.velocity.set(Math.sin(heading) * speed, 0, Math.cos(heading) * speed);
    const ray = new CANNON.RaycastVehicle({ chassisBody: body, indexUpAxis: 1, indexRightAxis: 0, indexForwardAxis: 2 });
    for (const w of this.wheelPos) ray.addWheel({
      radius: 0.235 * SCALE, directionLocal: new CANNON.Vec3(0, -1, 0), axleLocal: new CANNON.Vec3(-1, 0, 0),
      chassisConnectionPointLocal: new CANNON.Vec3(w.p.x * SCALE, w.p.y * SCALE + 0.35, w.p.z * SCALE),
      suspensionStiffness: 32, suspensionRestLength: 0.36, maxSuspensionTravel: 0.4, frictionSlip: w.steer ? 1.9 : 1.7,
      dampingRelaxation: 2.6, dampingCompression: 3.6, rollInfluence: 0.06, maxSuspensionForce: 1e5, useCustomSlidingRotationalSpeed: true, customSlidingRotationalSpeed: -30,
    });
    ray.addToWorld(world);
    const m = this.model(color); scene.add(m.group);
    const v = { ...m, body, ray, steer: new Spring(60, 10, 0.6), gear: 1, shift: 0, speed: 0, rpm: 800, control: { throttle: 0, steer: 0, brake: false }, flipped: 0, hitAt: 0 };
    body.addEventListener('collide', (e) => {
      const force = Math.abs(e.contact.getImpactVelocityAlongNormal());
      if (force > 3 && this.core.time - v.hitAt > 0.25) { v.hitAt = this.core.time; this.core.emit('crash', { vehicle: v, force }); }
    });
    this.list.push(v);
    // Çox maşın yığılmasın: ən köhnə, sürülməyən maşın silinir
    if (this.list.length > 6) { const old = this.list.find((o) => o !== v && o !== this.driven); if (old) this.remove(old); }
    return v;
  },

  remove(v) {
    v.ray.removeFromWorld(this.core.get('physics').world); v.group.removeFromParent();
    this.list.splice(this.list.indexOf(v), 1);
  },

  fixed(dt) {
    for (const v of this.list) {
      const c = v === this.driven ? v.control : { throttle: 0, steer: 0, brake: false }, b = v.body;
      if (v === this.driven) b.wakeUp();
      const q = b.quaternion, fx = 2 * (q.x * q.z + q.w * q.y), fz = 1 - 2 * (q.x * q.x + q.y * q.y), upY = 1 - 2 * (q.x * q.x + q.z * q.z);
      v.speed = b.velocity.x * fx + b.velocity.z * fz;
      let force = 0, brake = v === this.driven ? 0.6 : 25;
      if (v.shift > 0) v.shift -= dt;
      else if (c.throttle < -0.05) { if (v.speed > 1.5) brake = 32 * -c.throttle; else { v.gear = 1; force = -6 * MASS * Math.max(0, 1 - v.speed / GEARS.R) * -c.throttle; } }
      else {
        const top = GEARS[v.gear], power = (top - v.speed) / (top - GEARS[v.gear - 1]);
        if (power < 0.1 && v.gear < 5) { v.gear++; v.shift = 0.18; } else if (v.gear > 1 && power > 1.2) { v.gear--; v.shift = 0.12; }
        else if (c.throttle > 0.05) { if (v.speed < -1) brake = 30; else force = ACCEL[v.gear] * MASS * Math.min(1, Math.max(0, power + 0.35)) * c.throttle; }
      }
      const max = 0.62 / Math.max(1, 1 + Math.abs(v.speed) * 0.09);
      v.steer.target = -c.steer * max; v.steer.simulate(dt);
      this.wheelPos.forEach((w, i) => {
        if (w.steer) v.ray.setSteeringValue(v.steer.position, i);
        v.ray.applyEngineForce(-force / 4, i);
        v.ray.setBrake(c.brake && !w.steer ? 60 : brake, i);
        v.ray.wheelInfos[i].frictionSlip = c.brake && !w.steer ? 0.75 : w.steer ? 1.9 : 1.7;
      });
      v.flipped = upY < 0.35 && b.velocity.length() < 1.5 ? v.flipped + dt : 0;
      if (v.flipped > 1.2) { b.position.y += 1; b.quaternion.setFromEuler(0, Math.atan2(fx, fz), 0); b.angularVelocity.setZero(); v.flipped = 0; }
      const span = v.speed < 0 ? Math.abs(v.speed / GEARS.R) : (v.speed - GEARS[v.gear - 1] * 0.6) / (GEARS[v.gear] - GEARS[v.gear - 1] * 0.6);
      const want = 850 + Math.max(0, Math.min(1.1, span)) * 4600 + Math.abs(c.throttle) * 350;
      v.rpm += (want - v.rpm) * Math.min(1, dt * 9);
    }
  },

  update() {
    for (const v of this.list) {
      v.group.position.copy(v.body.position); v.group.quaternion.copy(v.body.quaternion);
      v.wheels.forEach((w) => {
        const i = this.wheelPos.findIndex((p) => p.name === w.name), info = v.ray.wheelInfos[i];
        w.position.y = this.wheelPos[i].p.y + 0.35 / SCALE - info.suspensionLength / SCALE;
        w.rotation.set(-info.rotation, info.steering, 0, 'YXZ');
      });
    }
  },

  nearest(p, r) { let best = null; for (const v of this.list) { const d = Math.hypot(v.body.position.x - p.x, v.body.position.z - p.z); if (d < r) { r = d; best = v; } } return best; },
};
