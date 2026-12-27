// Orbit kamera, Sketchbook CameraOperator əsasında (MIT, (c) 2020 swift502);
// əlavə: maşının arxasına düşmək və divardan keçməmək.
import * as THREE from 'three';
export default {
  id: 'camera',
  requires: ['render', 'input', 'city'],
  init(core) {
    this.core = core; this.yaw = 0; this.pitch = 0.22; this.dist = 5.5; this.want = 5.5; this.idle = 9; this.zoom = 1; this.t = new THREE.Vector3(); this.shake = 0;
    core.on('crash', ({ vehicle, force }) => { if (core.get('player').vehicle === vehicle) this.shake = Math.min(0.5, force * 0.03); });
    return this;
  },
  // Oyunçudan sonra işləsin deyə main.js-dən çağırılır
  late(dt) {
    const { camera } = this.core.get('render'), p = this.core.get('player'), look = this.core.get('input').takeLook(), car = p.vehicle;
    if (look.x || look.y) { this.idle = 0; this.yaw -= look.x * 0.0028; this.pitch = Math.max(-0.12, Math.min(1.3, this.pitch + look.y * 0.0024)); } else this.idle += dt;
    this.zoom = Math.max(0.55, Math.min(2.6, this.zoom + look.zoom * 0.12));
    if (this.core.get('input').pressed('view')) this.zoom = this.zoom > 1.5 ? 0.6 : this.zoom + 0.6;
    if (this.theta === null) { this.theta = 0; this.yaw = p.heading; this.pitch = 0.2; }
    if (car && this.idle > 1.2 && Math.abs(car.speed) > 2) {
      const h = p.heading, d = Math.atan2(Math.sin(h - this.yaw), Math.cos(h - this.yaw)); this.yaw += d * Math.min(1, dt * 3.2); this.pitch += (0.2 - this.pitch) * Math.min(1, dt * 2);
    }
    const fast = car ? Math.min(1, Math.abs(car.speed) / 40) : 0;
    this.want = (car ? 7.6 + fast * 2 : 4.6) * this.zoom; this.t.set(p.pos.x, p.pos.y + (car ? 1.1 : 1.6), p.pos.z);
    const c = Math.cos(this.pitch), dir = new THREE.Vector3(-Math.sin(this.yaw) * c, Math.sin(this.pitch), -Math.cos(this.yaw) * c), end = this.t.clone().addScaledVector(dir, this.want);
    const hit = this.core.get('city').ray(this.t, end), free = hit < 1 ? Math.max(0.6, this.want * hit - 0.4) : this.want;
    this.dist = free < this.dist ? free : this.dist + (free - this.dist) * Math.min(1, dt * 5);
    camera.position.copy(this.t).addScaledVector(dir, this.dist); camera.position.y = Math.max(this.core.get('city').height(camera.position.x, camera.position.z) + 0.6, camera.position.y);
    if (this.shake > 0.01) { camera.position.x += (Math.random() - 0.5) * this.shake; camera.position.y += (Math.random() - 0.5) * this.shake; this.shake *= Math.exp(-dt * 7); }
    camera.lookAt(this.t); const fov = 62 + fast * 16; if (Math.abs(camera.fov - fov) > 0.1) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 4); camera.updateProjectionMatrix(); }
  },
};
