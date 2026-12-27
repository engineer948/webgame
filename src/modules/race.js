// Gecə küçə yarışı. Menyu və bağlı trek yoxdur: maşınlar real dayanacağa yığışır, siqnal verirsən,
// hamı şəhərin o biri dayanacağına yarışır. Trafik açıqdır, istədiyin yolla gedirsən, istədiyin vaxt çıxırsan.
import * as THREE from 'three';
import { mrt, vec4, vec2 } from 'three/tsl';
import { Human } from '../lib/human.js';
import { RIDE } from '../lib/carModel.js';
const RIVALS = [['Elvin', 'tuner', 0x12b5c9, 0x18e0ff, 1.0], ['Rüfət', 'coupe', 0xe8e8ea, 0xb04bff, 0.95], ['Murad', 'super', 0x15161a, 0xff2f6d, 0.9]], CROWD = 9;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), $ = (id) => document.getElementById(id);

export default {
  id: 'race', optional: true,
  requires: ['city', 'vehicles', 'player', 'sky', 'input', 'render', 'drift', 'traffic', 'lights', 'pilot'],
  init(core) {
    this.core = core; this.pilot = core.get('pilot'); this.crowd = []; this.rivals = []; this.state = 'idle'; this.at = null; this.crowdAt = null; this.hint = ''; this.path = null; this.marker = null; this.timer = 0; this.clock = 0; this.told = false; this.wins = Number(localStorage.getItem('race.wins') || 0);
    // dayanacaqları yol şəbəkəsi ilə bir-birinə bağlı olanlarla məhdudlaşdırır
    const all = core.get('city').lots.filter((l) => !l.salon); let best = []; for (const l of all) { const f = this.pilot.field(l), ok = all.filter((o) => f.has(o.road.edge.to) || f.has(o.road.edge.from)); if (ok.length > best.length) best = ok; } this.lots = best;
    const c = document.createElement('canvas'); c.width = 128; c.height = 256; const g = c.getContext('2d'); g.filter = 'blur(13px)'; g.strokeStyle = '#fff'; g.lineWidth = 20; g.strokeRect(28, 34, 72, 188); g.filter = 'none'; this.glowTex = new THREE.CanvasTexture(c);
    this.flareMat = new THREE.MeshStandardMaterial({ color: 0xff5a2a, emissive: 0xff3a12, emissiveIntensity: 9 }); this.flares = new THREE.Group(); core.get('render').scene.add(this.flares);
    core.on('enter', (v) => { if (v.keep) this.release(v); }); return this;
  },

  neon(v, color) {
    const m = new THREE.MeshBasicNodeMaterial({ map: this.glowTex, color: new THREE.Color(color).multiplyScalar(1.6), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }); m.mrtNode = mrt({ normal: vec4(0), mr: vec2(0) });
    const o = new THREE.Mesh(new THREE.PlaneGeometry(v.spec.w + 1.7, v.spec.l + 1.9).rotateX(-Math.PI / 2), m); o.position.y = 0.05 - RIDE; o.renderOrder = 3; v.group.add(o);
  },
  spawn(k, lot) {
    const [name, type, color, glow, skill] = RIVALS[k], slot = lot.slots[2 + k * 2], v = this.core.get('vehicles').spawn(slot[0], slot[1], lot.face, { type, color }); v.keep = true; v.name = name; this.neon(v, glow);
    this.rivals.push({ v, k, name, skill, plan: null, i: 0, off: 0, stuck: 0, back: 0, done: false });
  },
  release(v) { const r = this.rivals.find((o) => o.v === v); if (r) this.rivals.splice(this.rivals.indexOf(r), 1); v.keep = false; v.ai = null; v.drift = false; },
  drop(r) { this.release(r.v); if (this.core.get('player').vehicle !== r.v) this.core.get('vehicles').remove(r.v); },

  gather(lot) { // tamaşaçılar və yerdəki məşəllər
    this.scatter(); this.crowdAt = lot; const p = this.core.get('player'), city = this.core.get('city'), { scene } = this.core.get('render'), geo = (this.flareGeo ??= new THREE.CapsuleGeometry(0.025, 0.3, 6, 16).rotateZ(Math.PI / 2));
    for (let i = 0; i < CROWD; i++) { const s = i % 2 ? 1 : -1, [x, z] = lot.at(s * (10.6 + (i % 3) * 1.1 + Math.sin(i * 7) * 0.4), lot.gap + 8 + ((i * 5) % CROWD) * 1.4), h = new Human(scene, p.gltf, p.clips, 1 + ((i * 5) % 11)); h.x = x; h.z = z; h.root.position.set(x, city.height(x, z) - 0.02, z); h.play('idle'); h.mixer.update(i * 0.7); this.crowd.push(h); }
    this.spots = []; for (const [u, v] of [[-4.5, lot.gap - 0.6], [4.5, lot.gap - 0.6], [-14, lot.gap + 1], [14, lot.gap + 1], [-14, lot.gap + lot.D - 1], [14, lot.gap + lot.D - 1]]) { const [x, z] = lot.at(u, v), y = city.height(x, z), m = new THREE.Mesh(geo, this.flareMat); m.position.set(x, y + 0.04, z); m.rotation.y = u + v; this.flares.add(m); this.spots.push([x, y + 0.7, z, 0xff4a1c, 0.16]); }
    city.lampSpots.push(...this.spots);
  },
  scatter() { this.crowd.forEach((h) => h.dispose()); this.crowd = []; this.flares.clear(); if (this.spots) { const L = this.core.get('city').lampSpots; for (const s of this.spots) L.splice(L.indexOf(s), 1); this.spots = null; } this.crowdAt = null; },

  start() {
    // Küçə ilə 1-3 km uzaqda olan təsadüfi dayanacaq
    const far = this.lots.filter((l) => l !== this.at).map((l) => { const D = this.pilot.field(l), p = this.pilot.route(D, this.at.road.x, this.at.road.z); return { l, D, m: p ? this.pilot.length(p) : 1e9 }; }).sort((x, y) => Math.abs(x.m - 1800) - Math.abs(y.m - 1800)).filter((o, i) => !i || (o.m > 1000 && o.m < 3000));
    if (!far.length) return; const { l: to, D, m } = far[Math.floor(Math.random() * far.length)];
    this.from = this.at; this.to = to; this.D = D; this.state = 'count'; this.clock = 0; this.shown = 4; this.order = []; this.away = 0;
    for (const r of [...this.rivals]) this.send(r); const km = m / 1000; this.core.emit('toast', `Finiş o biri dayanacaqdır: ${km.toFixed(1)} km. İstədiyin yolla get`);
  },
  send(r) { // çıxış → yol → finişdəki boş yer
    const L = this.core.get('city'), a = r.v.body.position, home = dist(a, this.at) < 24, road = this.pilot.route(this.D, home ? this.at.road.x : a.x, home ? this.at.road.z : a.z); if (!road) return this.drop(r);
    const slot = this.to.slots[2 + r.k * 2], gate = this.to.at(0, this.to.gap), out = [[a.x, a.z, 6]]; if (home) { const u = (r.k - 1) * 4; out.push([...this.at.at(u, this.at.gap - 1), 6]); } r.plan = this.pilot.plan([...out, ...road, [...gate, 5], [...slot, 5]]); r.i = 0; r.off = 0; r.done = false; r.stuck = 0; r.v.ai = r;
  },
  fixed(dt) { for (const r of [...this.rivals]) if (r.v.ai) { r.hold = this.state === 'count'; r.mine = this.mine; this.pilot.drive(r, dt); } },

  update(dt) {
    const p = this.core.get('player'), night = this.core.get('sky').night, car = p.vehicle, near = (l) => dist(l, p.pos); this.hint = '';
    for (const h of this.crowd) if (near(h.root.position) < 70) h.mixer.update(dt);
    if (!this.lots.length) return;
    if (this.state === 'idle') {
      const lot = this.at, d = lot ? near(lot) : 1e9;
      if (night < 0.45) { this.marker = null; this.told = false; if (d > 60 && (this.crowdAt || this.rivals.length)) { this.scatter(); [...this.rivals].forEach((r) => this.drop(r)); } return; }
      if (!lot || (d > 320 && !this.rivals.some((r) => r.v.ai))) { const n = this.lots.reduce((a, b) => (near(b) < near(a) ? b : a)); if (n !== lot) { [...this.rivals].forEach((r) => this.drop(r)); this.scatter(); this.at = n; } }
      this.marker = this.at; if (!this.told) { this.told = true; this.core.emit('toast', 'Yarışçılar yığışıb: xəritədəki narıncı nöqtəyə sür'); }
      if (near(this.at) < 200) { if (this.crowdAt !== this.at) this.gather(this.at); if (near(this.at) > 45 || !this.rivals.length) for (let k = 0; k < RIVALS.length; k++) if (!this.rivals.some((r) => r.k === k)) this.spawn(k, this.at); }
      const here = car && !car.keep && near(this.at) < 24 && this.rivals.some((r) => !r.v.ai); if (here) { this.hint = 'H: siqnal ver, yarış başlasın'; if (this.core.get('input').pressed('horn')) this.start(); }
      return;
    }
    this.clock += dt; this.marker = this.to;
    if (this.state === 'count') {
      const n = Math.max(0, 3 - Math.floor(this.clock)); if (n !== this.shown) { this.shown = n; $('count').hidden = false; $('count').textContent = n || 'GET!'; this.core.emit('count', n); }
      if (!n) { this.state = 'race'; this.clock = 0; this.hideAt = 0.9; }
    }
    if (this.state === 'race' && this.clock > (this.hideAt ?? 0)) $('count').hidden = true;
    if ((this.timer -= dt) < 0) { this.timer = 0.6; this.path = this.pilot.route(this.D, p.pos.x, p.pos.z); this.mine = this.path ? this.pilot.length(this.path) + dist(p.pos, { x: this.path[0][0], z: this.path[0][1] }) + this.to.gap + this.to.D / 2 : null; this.best = Math.min(this.best ?? 1e9, this.mine ?? 1e9); if (this.clock < 1) this.best = this.mine ?? 1e9; }
    if (this.crowdAt !== this.to && near(this.to) < 220) this.gather(this.to); else if (this.crowdAt && this.crowdAt !== this.to && near(this.crowdAt) > 160) this.scatter();
    const total = this.rivals.length + 1; for (const r of this.rivals) if (r.done && !this.order.includes(r)) this.order.push(r);
    const place = 1 + this.rivals.filter((r) => this.order.includes(r) || this.pilot.left(r) < (this.mine ?? 1e9)).length; this.place = place;
    $('race').hidden = false; $('rpos').textContent = `${place}/${total}`; $('rinfo').textContent = `Finişə ${this.mine > 950 ? (this.mine / 1000).toFixed(1) + ' km' : Math.round((this.mine ?? 0) / 10) * 10 + ' m'}`;
    this.away = !car || (this.mine ?? 0) > this.best + 700 ? this.away + dt : 0;
    if (this.state === 'race' && car && near(this.to) < 17) { const n = this.order.length + 1, t = `${Math.floor(this.clock / 60)}:${String(Math.floor(this.clock % 60)).padStart(2, '0')}`; if (n === 1) localStorage.setItem('race.wins', ++this.wins); this.finish(n === 1 ? `Birinci sən oldun! ${t}. Qələbələr: ${this.wins}` : `${n}-ci yer, ${t}. Birinci ${this.order[0].name} oldu`); this.core.emit('race', { place: n, time: this.clock }); }
    else if (this.away > 12) this.finish('Yarışdan çıxdın');
  },
  finish(text) { this.core.emit('toast', text); this.state = 'idle'; this.at = this.to; this.path = null; this.mine = null; this.best = null; this.away = 0; $('race').hidden = $('count').hidden = true; },
};
