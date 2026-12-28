// Silahlar: nişan, atəş, patron, silah dükanı. Güllə bir anlıq şüadır; divar, yer, adam, polis və maşın yoxlanılır.
import * as THREE from 'three';
import { GUNS, gunMesh } from '../lib/guns.js';
import { hold } from '../lib/hold.js';
const $ = (id) => document.getElementById(id), V = THREE.Vector3, F = new V(), R = new V(), U = new V(), O = new V(), P = new V(), TR = 14, DUST = 30;
export default {
  id: 'weapons', optional: true,
  requires: ['player', 'camera', 'input', 'city', 'vehicles', 'traffic', 'people', 'police', 'money', 'places', 'render'],
  init(core) {
    this.core = core; const { scene } = core.get('render'); this.k = 0; this.cool = 0; this.load = 0; this.hot = 9; this.aim = 0; this.kick = 0; this.bloom = 0; this.aiming = false; this.hint = '';
    this.own = { pistol: { mag: 12, res: 36 } }; try { const o = JSON.parse(localStorage.getItem('guns')); if (o && typeof o === 'object') for (const g of GUNS) if (g.mag && Number.isFinite(o[g.id]?.mag) && Number.isFinite(o[g.id]?.res)) this.own[g.id] = { mag: Math.min(g.mag, o[g.id].mag), res: Math.min(999, o[g.id].res) }; } catch { /* köhnə qeyd */ }
    this.mesh = Object.fromEntries(GUNS.slice(1).map((g) => [g.id, gunMesh(g.id)])); for (const m of Object.values(this.mesh)) { m.visible = false; scene.add(m); }
    const add = (geo, color, opacity) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); m.visible = false; m.frustumCulled = false; scene.add(m); return m; };
    const line = new THREE.CylinderGeometry(0.008, 0.008, 1, 5).rotateX(Math.PI / 2).translate(0, 0, 0.5), star = new THREE.PlaneGeometry(0.34, 0.34); this.lines = Array.from({ length: TR }, () => ({ m: add(line, 0xffd9a0, 0.55), t: 0 })); this.flash = Array.from({ length: 5 }, () => ({ m: add(star, 0xffc060, 0.95), t: 0 })); this.li = this.fi = this.di = 0;
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), r = x.createRadialGradient(32, 32, 1, 32, 32, 31); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = r; x.fillRect(0, 0, 64, 64); const tex = new THREE.CanvasTexture(c); for (const f of this.flash) f.m.material.map = tex;
    this.dust = Array.from({ length: DUST }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xb8a88c, transparent: true, depthWrite: false })); s.visible = false; scene.add(s); return { s, t: 9, life: 1, v: new V(), g: 1 }; });
    core.on('died', () => { this.k = 0; }); core.on('busted', () => { this.k = 0; }); return this;
  },
  get spec() { return GUNS[this.k]; },
  get armed() { return this.k > 0 && !this.core.get('player').vehicle; },
  save() { localStorage.setItem('guns', JSON.stringify(this.own)); },
  pick(k) { if (k && !this.own[GUNS[k].id]) return this.core.emit('toast', `${GUNS[k].name} səndə yoxdur`); if (k !== this.k) { this.k = k; this.load = 0; this.cool = 0.25; this.core.emit('click'); } },
  puff(p, color, size, life, up = 0.8) { const d = this.dust[this.di++ % DUST]; d.s.position.copy(p); d.t = 0; d.life = life; d.g = size; d.s.material.color.setHex(color); d.v.set((Math.random() - 0.5) * 0.8, up, (Math.random() - 0.5) * 0.8); d.s.visible = true; },
  // Şüa nəyə dəydi: { t: məsafə, kind, o }
  trace(from, dir, range, skip) {
    const city = this.core.get('city'), hit = { t: range, kind: null, o: null }, end = P.copy(from).addScaledVector(dir, range), w = city.ray(from, end); if (w < 1) { hit.t = w * range; hit.kind = 'wall'; }
    for (let s = 1.5, last = 0; s < hit.t; last = s, s += 1.5) if (from.y + dir.y * s < city.height(from.x + dir.x * s, from.z + dir.z * s)) { let a = last, b = s; for (let i = 0; i < 6; i++) { const m = (a + b) / 2; if (from.y + dir.y * m < city.height(from.x + dir.x * m, from.z + dir.z * m)) b = m; else a = m; } hit.t = b; hit.kind = 'ground'; break; }
    const man = (x, y, z, h, kind, o) => { if (o === skip) return; const dx = x - from.x, dz = z - from.z, q = dir.x * dir.x + dir.z * dir.z || 1e-6, t = (dx * dir.x + dz * dir.z) / q; if (t < 0 || t - 0.25 > hit.t) return; const ex = dx - dir.x * t, ez = dz - dir.z * t, py = from.y + dir.y * t - y; if (ex * ex + ez * ez < 0.1 && py > 0 && py < h) { hit.t = Math.max(0, t - 0.25); hit.kind = kind; hit.o = o; hit.head = py > h - 0.27; } };
    for (const n of this.core.get('people').list) if (!n.dead) man(n.x, n.root.position.y, n.z, 1.8, 'person', n); for (const c of this.core.get('police').men) if (!c.dead) man(c.x, c.man.root.position.y, c.z, 1.85, 'cop', c); const pl = this.core.get('player'); if (!pl.vehicle && !pl.dead) man(pl.pos.x, pl.pos.y, pl.pos.z, 1.8, 'player', pl);
    const car = (x, y, z, h, o) => { if (o === skip) return; const dx = from.x - x, dz = from.z - z; if (dx * dx + dz * dz > (range + 4) ** 2) return; const s = Math.sin(h), k = Math.cos(h), a = [dx * k - dz * s, from.y - y, dx * s + dz * k], d = [dir.x * k - dir.z * s, dir.y, dir.x * s + dir.z * k], b = [0.92, 0.72, 2.2]; let t0 = 0, t1 = hit.t; for (let i = 0; i < 3; i++) { if (Math.abs(d[i]) < 1e-6) { if (Math.abs(a[i]) > b[i]) return; continue; } let u = (-b[i] - a[i]) / d[i], w2 = (b[i] - a[i]) / d[i]; if (u > w2) [u, w2] = [w2, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, w2); if (t0 > t1) return; } hit.t = t0; hit.kind = 'car'; hit.o = o; };
    for (const v of this.core.get('vehicles').list) car(v.body.position.x, v.body.position.y + 0.1, v.body.position.z, v.heading, v); for (const c of this.core.get('traffic').cars) car(c.x, c.group.position.y + 0.1, c.z, c.heading, c); return hit;
  },
  // Bir atəş: lülədən hədəfə. Oyunçu və polis eyni funksiyanı işlədir
  shoot(muzzle, dir, spec, by) {
    const out = []; for (let i = 0; i < (spec.pel ?? 1); i++) { const s = spec.off ?? 0, d = new V(dir.x + (Math.random() - 0.5) * 2 * s, dir.y + (Math.random() - 0.5) * 2 * s, dir.z + (Math.random() - 0.5) * 2 * s).normalize(), h = this.trace(muzzle, d, spec.range, by); out.push(h); const e = new V().copy(muzzle).addScaledVector(d, h.t);
      if (i < 5) { const l = this.lines[this.li++ % TR]; l.m.position.copy(muzzle); l.m.lookAt(e); l.m.scale.set(1, 1, Math.max(0.1, h.t)); l.t = 0.05; l.m.visible = true; } if (h.kind) this.puff(e, h.kind === 'car' ? 0xffd890 : h.kind === 'wall' || h.kind === 'ground' ? 0xb8a88c : 0x8d8f94, 0.3, 0.45);
      if (h.kind === 'car' && h.o.body && h.o.hp !== undefined) { h.o.hp = Math.max(0, h.o.hp - spec.dmg * 0.22); h.o.body.velocity.x += d.x * 0.12; h.o.body.velocity.z += d.z * 0.12; } }
    const f = this.flash[this.fi++ % 5]; f.m.position.copy(muzzle).addScaledVector(dir, 0.06); f.m.quaternion.copy(this.core.get('render').camera.quaternion); f.m.rotateZ(Math.random() * 6); f.m.scale.setScalar(spec.pel ? 2 : 1.2); f.t = 0.045; f.m.visible = true; this.core.emit('shot', { x: muzzle.x, z: muzzle.z, spec, mine: by === this.core.get('player') }); return out;
  },
  blow(h, dmg) { // oyunçunun gülləsi və ya yumruğu
    const pol = this.core.get('police'), d = dmg * (h.head ? 2.2 : 1); if (h.kind === 'person') { h.o.hp = (h.o.hp ?? 60) - d; if (h.o.hp <= 0) { h.o.dead = 9; h.o.play('die', 0.1); pol.crime(1.1); } else { h.o.scare = 6; h.o.vx = F.x * 6; h.o.vz = F.z * 6; pol.crime(0.35); } }
    if (h.kind === 'cop') pol.hitMan(h.o, d); if (h.kind === 'car') { if (h.o.cop) pol.crime(0.25); else if (h.o.edge && !h.o.parked) h.o.max = 22; } if (h.kind === 'cop' || h.kind === 'person') { this.mark = 0.12; this.core.emit('hit'); }
  },
  fire() {
    const s = this.spec, pl = this.core.get('player'), cam = this.core.get('render').camera; this.hot = 0; this.cool = s.rate;
    if (!s.mag) { F.set(Math.sin(pl.heading), 0, Math.cos(pl.heading)); O.copy(pl.pos).setY(pl.pos.y + 1.3); const h = this.trace(O, F, s.range, pl); this.punch = 0.3; this.core.emit('swing'); if (h.kind && h.kind !== 'ground') this.blow(h, s.dmg); return; }
    const a = this.own[s.id]; if (a.mag <= 0) { this.reload(); this.core.emit('click'); this.cool = 0.3; return; } a.mag--; cam.getWorldDirection(F); const near = this.core.get('camera').dist + 0.2; O.copy(cam.position).addScaledVector(F, near); const aim = this.trace(O, F, s.range, pl); O.addScaledVector(F, aim.t); // nişangahın göstərdiyi nöqtə
    const m = this.mesh[s.id], tip = new V(0, 0.05, s.tip).applyQuaternion(m.quaternion).add(m.position), chest = new V(pl.pos.x, pl.pos.y + 1.4, pl.pos.z); if (this.core.get('city').ray(chest, tip) < 1) tip.copy(chest); const dir = O.clone().sub(tip); if (dir.length() < 1) dir.copy(F); dir.normalize();
    const spread = s.spread * (1 + this.bloom) * (this.zoomed ? 1 : 1.9) * (pl.speed > 1.5 ? 1.5 : 1); for (const h of this.shoot(tip, dir, { ...s, off: spread * 0.6 }, pl)) if (h.kind) this.blow(h, s.dmg); this.kick = s.kick; this.bloom = Math.min(2, this.bloom + 0.25); const c = this.core.get('camera'); c.pitch -= s.kick * 0.9; c.yaw += (Math.random() - 0.5) * s.kick * 0.7; if (a.mag === 0) this.reload(); this.dirty = 1;
  },
  reload() { const s = this.spec, a = this.own[s.id]; if (!s.mag || this.load > 0 || a.mag >= s.mag) return; if (!a.res) return this.core.emit('toast', 'Patron bitdi. Silah dükanından al'); this.load = s.load; this.core.emit('reload'); },
  shop() { // dükanda rəqəm: yoxdursa alır, varsa patron alır
    const at = this.core.get('places').at, m = this.core.get('money'), input = this.core.get('input'), say = (t) => this.core.emit('toast', t); this.hint = ''; if (at?.kind !== 'gun' || this.core.get('player').vehicle) return false;
    this.hint = GUNS.slice(1).map((g, i) => `${i + 2}: ${g.name} ${this.own[g.id] ? `patron ${g.ammo[1]}` : g.price} ₼`).join(' · ');
    GUNS.forEach((g, i) => { if (!i || !input.pressed('w' + (i + 1))) return; if (!this.own[g.id]) { if (!m.pay(g.price, 'silah')) return say(`Pulun çatmır: ${g.price - m.sum} ₼ lazımdır`); this.own[g.id] = { mag: g.mag, res: g.ammo[0] }; say(`${g.name} səndədir`); } else { if (!m.pay(g.ammo[1], 'patron')) return say('Pulun çatmır'); this.own[g.id].res = Math.min(999, this.own[g.id].res + g.ammo[0]); say(`+${g.ammo[0]} patron`); } this.pick(i); this.save(); }); return true;
  },
  update(dt) {
    const pl = this.core.get('player'), input = this.core.get('input'), cam = this.core.get('camera'), on = !pl.vehicle && !pl.dead && !cam.portrait && !cam.cine, s0 = this.spec; this.cool -= dt; this.hot += dt; this.kick *= Math.exp(-dt * 14); this.bloom = Math.max(0, this.bloom - dt * 3); this.punch = Math.max(0, (this.punch ?? 0) - dt);
    if (on && !this.shop()) for (let i = 0; i < 5; i++) if (input.pressed('w' + (i + 1))) this.pick(i); if (!on) this.hint = '';
    if (this.load > 0 && this.k && (this.load -= dt) <= 0) { const a = this.own[s0.id], n = Math.min(s0.mag - a.mag, a.res); a.mag += n; a.res -= n; this.dirty = 1; }
    const s = this.spec; this.zoomed = on && this.k > 0 && input.down('aim'); this.aiming = on && this.k > 0 && (this.zoomed || input.down('fire') || this.hot < 1.2); this.aim += ((this.aiming ? 1 : 0) - this.aim) * Math.min(1, dt * 14); if (on && this.k && input.pressed('reset')) this.reload();
    if (on && this.cool <= 0 && this.load <= 0 && (s.auto ? input.down('fire') : input.pressed('fire')) && (!this.k || this.aim > 0.6 || (this.queued = true))) { this.queued = false; this.fire(); } else if (this.queued && this.aim > 0.6 && this.cool <= 0 && this.load <= 0) { this.queued = false; if (on && this.k) this.fire(); }
    for (const l of [...this.lines, ...this.flash]) if (l.m.visible && (l.t -= dt) <= 0) l.m.visible = false; for (const d of this.dust) if (d.s.visible) { d.t += dt; const k = d.t / d.life; if (k >= 1) { d.s.visible = false; continue; } d.s.position.addScaledVector(d.v, dt); d.s.scale.setScalar(d.g * (0.5 + k * 1.8)); d.s.material.opacity = 0.6 * (1 - k); }
    this.smoke = (this.smoke ?? 0) - dt; if (this.smoke < 0) { this.smoke = 0.14; for (const v of this.core.get('vehicles').list) if (v.hp < 35) { O.set(Math.sin(v.heading) * 1.6, 0.6, Math.cos(v.heading) * 1.6).add(v.body.position); this.puff(O, v.hp < 12 ? 0x1c1c1e : 0x8a8c90, 0.8, 1.3, 1.6); } }
    if (this.dirty) { this.dirty = 0; clearTimeout(this.st); this.st = setTimeout(() => this.save(), 800); }
    this.hud(on, s, pl); if ((this.mark = Math.max(0, (this.mark ?? 0) - dt)) > 0 !== this.marked) $('cross').classList.toggle('hit', (this.marked = this.mark > 0));
  },
  pose() { // kameradan əvvəl, animasiyadan sonra: silah ələ oturur
    const pl = this.core.get('player'), s = this.spec, show = !pl.vehicle && !pl.dead && this.k > 0 && pl.grounded !== undefined; for (const k in this.mesh) if (!show || k !== s.id) this.mesh[k].visible = false; if (!show) return; const m = this.mesh[s.id], man = pl.man; hold(man, m, s, this.load > 0 ? Math.min(this.aim, 0.45) : this.aim, Math.max(-0.9, Math.min(0.9, 0.09 - this.core.get('camera').pitch)), this.kick); man.root.updateMatrix(); m.position.applyMatrix4(man.root.matrix); m.quaternion.premultiply(man.root.quaternion);
  },
  hud(on, s, pl) { const show = on && this.k > 0, a = this.own[s.id], text = show ? `${this.load > 0 ? 'Doldurulur' : a.mag + ' / ' + a.res}` : ''; if (this.t0 !== text + show) { this.t0 = text + show; $('gun').hidden = !show; $('gunName').textContent = s.name; $('ammo').textContent = text; } const c = show && this.aiming; if (c !== this.t1) { this.t1 = c; $('cross').hidden = !c; } if (c) { const g = Math.round(7 + (s.spread * (1 + this.bloom) * (this.zoomed ? 1 : 1.9) * 480)); if (g !== this.t2) { this.t2 = g; $('cross').style.setProperty('--g', g + 'px'); } } },
};
