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
  film() { // görüntü effektlərinə sürət və fokus məsafəsi verir
    const r = this.core.get('render'), p = this.core.get('player'), v = p.vehicle; r.cine = !!(this.portrait || this.cine); r.frame(this.core.get('sky'), v && !this.cine ? Math.max(0, Math.min(1, (Math.abs(v.speed) - 12) / 40)) : 0, r.camera.position.distanceTo(p.pos));
  },
  shoot(dt) { // kino kamera: qısa planlar növbə ilə dəyişir, önü kəsiləndə dərhal növbətiyə keçir
    const { camera } = this.core.get('render'), city = this.core.get('city'), p = this.core.get('player'), c = this.cine, car = !!p.vehicle, v = car ? p.vehicle.body.velocity : { x: 0, z: 0 }, S = Math.sin(p.heading), C = Math.cos(p.heading), at = (f, r, y) => new THREE.Vector3(p.pos.x + S * f - C * r, p.pos.y + y, p.pos.z + C * f + S * r), look = at(0, 0, car ? 0.35 : 1.2), z = car ? 1 : 0.62; this.core.get('input').takeLook(); c.t -= dt;
    const PLANS = [[46, (t) => at(5.6 * z, 3.2 * z, 0.55 + (car ? 0 : 0.6))], [40, (t) => at(-6.2 * z, -2.1 * z, 0.35 + (car ? 0 : 0.7))], [24, null], [50, (t) => { const a = p.heading + 2.4 + t * 0.22; return new THREE.Vector3(p.pos.x + Math.sin(a) * 13 * z, p.pos.y + 7.5 * z, p.pos.z + Math.cos(a) * 13 * z); }], [34, (t) => at(9 * z, -1.5 + t * 0.5, 0.7 + (car ? 0 : 0.6))], [30, (t) => at(0.4, 7.4 * z, 0.8 + (car ? 0 : 0.5))]];
    const next = () => { c.i = (c.i + 1) % PLANS.length; c.t = c.len = 4.2 + Math.random() * 2; c.cut = true; if (!PLANS[c.i][1]) { const f = car ? Math.max(10, Math.hypot(v.x, v.z) * 1.9) : 7; c.at = at(f, 4.6, 0); c.at.y = city.height(c.at.x, c.at.z) + 0.9; } }; if (c.t <= 0) next();
    for (let k = 0; k < PLANS.length; k++) { const [fov, f] = PLANS[c.i], e = f ? f(c.len - c.t) : c.at.clone(); e.y = Math.max(e.y, city.height(e.x, e.z) + 0.35); if (city.ray(look, e) < 1 || (!f && e.distanceTo(look) > 60)) { if (k < PLANS.length - 1) next(); else { e.copy(at(-5, 0, 2)); c.cut = true; } if (k < PLANS.length - 1) continue; } if (c.cut || !f) camera.position.copy(e); else camera.position.lerp(e, Math.min(1, dt * 14)); c.cut = false; if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); } break; }
    camera.lookAt(look);
  },
  title(dt) { // menyu arxası: axşam küçəsində qırmızı maşının ətrafında ağır-ağır dolanır
    const { camera } = this.core.get('render'), city = this.core.get('city'), v = this.core.get('vehicles').list[0], c = v.group.position; this.tt = (this.tt ?? 0) + dt; const a = v.heading - 0.8 + Math.sin(this.tt * 0.09) * 0.3, S = Math.sin(a), C = Math.cos(a), side = innerWidth > 760 ? 1.5 : 0, e = new THREE.Vector3(c.x + S * 7.2, 0, c.z + C * 7.2);
    e.y = Math.max(city.height(e.x, e.z) + 0.75, c.y + 0.35); camera.position.copy(e); if (camera.fov !== 38) { camera.fov = 38; camera.updateProjectionMatrix(); } camera.lookAt(c.x - C * side, c.y + 0.75, c.z + S * side);
  },
  pose(dt) { // personaj ekranı: oyunçunun qabağından, bütün boy və ya üz
    const { camera } = this.core.get('render'), p = this.core.get('player'), s = this.portrait, tall = p.man.body.height, a = p.heading + s.yaw, k = Math.min(1, dt * 6), far = s.face ? 1.05 : 3.9, y = s.face ? tall - 0.13 : tall * 0.52; this.core.get('input').takeLook(); s.d = (s.d ?? far) + (far - (s.d ?? far)) * k; s.y = (s.y ?? y) + (y - (s.y ?? y)) * k;
    const side = innerWidth > 760 ? (-115 / innerHeight) * s.d : 0, c = Math.cos(a), q = Math.sin(a); this.t.set(p.pos.x - c * side, p.pos.y + s.y, p.pos.z + q * side); camera.position.set(this.t.x + q * s.d, this.t.y + s.d * 0.04, this.t.z + c * s.d); camera.lookAt(this.t); if (camera.fov !== 32) { camera.fov = 32; camera.updateProjectionMatrix(); }
  },
  // Oyunçudan sonra işləsin deyə main.js-dən çağırılır
  late(dt) {
    this.film(); if (this.portrait) return this.pose(dt); if (!document.body.classList.contains('playing')) return this.title(dt); if (this.core.get('input').pressed('cine')) { this.cine = this.cine ? null : { t: 0, i: -1 }; document.body.classList.toggle('cine', !!this.cine); this.core.emit('toast', this.cine ? 'Kino kamera. K: geri' : 'Adi kamera'); if (!this.cine) this.theta = null; } if (this.cine) return this.shoot(dt);
    const { camera } = this.core.get('render'), p = this.core.get('player'), look = this.core.get('input').takeLook(), car = p.vehicle;
    const gun = !car && this.core.has('weapons') && this.core.get('weapons'), aim = gun ? gun.aim : 0, slow = gun && gun.zoomed ? 0.6 : 1;
    if (look.x || look.y) { this.idle = 0; this.yaw -= look.x * 0.0028 * slow; this.pitch = Math.max(-0.12 - aim * 0.6, Math.min(1.3, this.pitch + look.y * 0.0024 * slow)); } else this.idle += dt;
    this.zoom = Math.max(0.55, Math.min(2.6, this.zoom + look.zoom * 0.12));
    if (this.core.get('input').pressed('view')) this.zoom = this.zoom > 1.5 ? 0.6 : this.zoom + 0.6;
    if (this.theta === null) { this.theta = 0; this.yaw = p.heading; this.pitch = 0.2; }
    if (car && this.idle > 1.2 && Math.abs(car.speed) > 2) {
      const h = p.heading, d = Math.atan2(Math.sin(h - this.yaw), Math.cos(h - this.yaw)); this.yaw += d * Math.min(1, dt * 3.2); this.pitch += (0.2 - this.pitch) * Math.min(1, dt * 2);
    }
    const fast = car ? Math.min(1, Math.abs(car.speed) / 40) : 0;
    if (!aim && this.pitch < -0.12) this.pitch += (-0.12 - this.pitch) * Math.min(1, dt * 5);
    this.want = (car ? 7.6 + fast * 2 : 4.6 * this.zoom * (1 - aim) + aim * (gun.zoomed ? 1.7 : 2.6)) * (car ? this.zoom : 1); const sx = aim * 0.52; this.t.set(p.pos.x - Math.cos(this.yaw) * sx, p.pos.y + (car ? 1.1 : 1.6), p.pos.z + Math.sin(this.yaw) * sx);
    const c = Math.cos(this.pitch), dir = new THREE.Vector3(-Math.sin(this.yaw) * c, Math.sin(this.pitch), -Math.cos(this.yaw) * c), end = this.t.clone().addScaledVector(dir, this.want);
    const hit = this.core.get('city').ray(this.t, end), free = hit < 1 ? Math.max(0.6, this.want * hit - 0.4) : this.want;
    this.dist = free < this.dist ? free : this.dist + (free - this.dist) * Math.min(1, dt * 5);
    camera.position.copy(this.t).addScaledVector(dir, this.dist); camera.position.y = Math.max(this.core.get('city').height(camera.position.x, camera.position.z) + (aim > 0.3 ? 0.25 : 0.6), camera.position.y);
    if (this.shake > 0.01) { camera.position.x += (Math.random() - 0.5) * this.shake; camera.position.y += (Math.random() - 0.5) * this.shake; this.shake *= Math.exp(-dt * 7); }
    camera.lookAt(this.t); const fov = 62 + fast * 16 - (gun && gun.zoomed ? 18 : 0); if (Math.abs(camera.fov - fov) > 0.1) { camera.fov += (fov - camera.fov) * Math.min(1, dt * (gun ? 10 : 4)); camera.updateProjectionMatrix(); }
  },
};
