// Polis (uydurma, bölməsi yoxdur): 1 ulduzda tutmağa çalışır, 2-dən yuxarı maşından düşüb atəş açır. Vurmaq, maşın götürmək və küçə yarışı ulduz qazandırır. Gizlənsən, axtarış soyuyur; dayansan, tutulursan.
import * as THREE from 'three';
import { flash } from '../lib/carModel.js';
import { Human, officer } from '../lib/human.js';
import { GUNS, gunMesh } from '../lib/guns.js';
import { hold } from '../lib/hold.js';
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), $ = (id) => document.getElementById(id);
const SIDE = { ...GUNS[1], dmg: 7, off: 0.012 }, LONG = { ...GUNS[4], dmg: 6, off: 0.02 }, SAY = ['Dayan, polis!', 'Əllərini qaldır!', 'Tərpənmə!', 'Silahı yerə qoy!'];
export default {
  id: 'police', optional: true,
  requires: ['people', 'pilot', 'vehicles', 'player', 'city', 'money', 'traffic', 'render', 'drift'],
  init(core) {
    this.core = core; this.heat = 0; this.units = []; this.lost = 0; this.held = 0; this.wait = 0; this.think = 0; this.calm = 0; this.men = []; this.pool = []; this.say = 0;
    const { scene } = core.get('render'); this.lamp = new THREE.PointLight(0xff1020, 0, 26, 1.6); scene.add(this.lamp);
    const mine = (v) => v === core.get('player').vehicle;
    core.on('crash', ({ vehicle, force, other }) => { if (!mine(vehicle) || force < 4) return; if (other?.owner?.cop) { if (Math.abs(vehicle.speed) > Math.abs(other.owner.speed) + 2) this.crime(0.4); } else if (other?.car || other?.owner) this.crime(0.45); });
    core.on('steal', (c) => this.crime(c.parked ? 0.35 : 0.7)); core.on('count', (n) => { if (n === 0) this.after = 12; });
    core.on('shot', (s) => { if (s.mine && this.core.get('people').list.some((o) => dist(o, s) < 55)) this.crime(0.12); }); core.on('died', () => { this.top = 0; this.dying = 2.5; });
    core.on('enter', (v) => { if (v.cop) { this.units = this.units.filter((u) => u.v !== v); v.cop = v.keep = false; v.ai = null; this.crime(2); } }); return this;
  },
  get stars() { return Math.min(5, Math.floor(this.heat)); },
  crime(n) { const was = this.stars; this.heat = Math.min(5.9, this.heat + n); this.calm = 0; if (this.stars > was) { this.lost = 0; if (!was) this.core.emit('toast', 'Polis səni axtarır!'); } },
  // --- piyada polislər
  hop(u) { // maşından düşür
    const b = u.v.body.position, h = u.v.heading, city = this.core.get('city'), n = this.stars > 2 ? 2 : 1; u.crew = n; for (let i = 0; i < n; i++) { const s = i ? -1 : 1, at = { x: b.x + Math.cos(h) * 1.7 * s, z: b.z - Math.sin(h) * 1.7 * s }; city.pushOut(at, 0.4); if (city.within(at.x, at.z)) { at.x = b.x; at.z = b.z; }
      const heavy = this.stars > 3, m = this.pool.pop() ?? { man: new Human(this.core.get('render').scene, officer(this.made = (this.made ?? 0) + 1)), side: gunMesh('pistol'), long: gunMesh('rifle') }; Object.assign(m, { x: at.x, z: at.z, u, hp: 100, dead: 0, aim: 0, cool: 0.9 + Math.random(), burst: 0, face: h, strafe: Math.random() < 0.5 ? 1 : -1, turn: 2, stuck: 0, spec: heavy ? LONG : SIDE }); m.gun = heavy ? m.long : m.side; const { scene } = this.core.get('render'); scene.add(m.man.root); m.man.root.add(m.side, m.long); m.side.visible = m.long.visible = false; m.man.name = ''; m.man.play('idle', 0); this.men.push(m); }
    u.v.control = { throttle: 0, steer: 0, brake: true }; u.out = true; u.v.ai = null; if (this.say <= 0) { this.say = 7; this.core.emit('toast', SAY[Math.floor(Math.random() * SAY.length)]); }
  },
  leave(m, back) { this.men.splice(this.men.indexOf(m), 1); m.man.root.removeFromParent(); this.pool.push(m); const u = m.u; if (back) u.crew--; if (!this.men.some((o) => o.u === u && !o.dead)) { if (back && this.units.includes(u)) { u.out = false; u.crew = 0; u.v.ai = u; u.plan = null; } else this.scrap(u); } },
  scrap(u) { if (!this.units.includes(u)) return; this.units.splice(this.units.indexOf(u), 1); u.v.keep = false; u.v.ai = null; (this.gone ??= []).push(u.v); }, // boş qalan polis maşını
  hitMan(m, d) { if (m.dead) return; m.hp -= d; this.crime(0.5); if (m.hp > 0) return; m.dead = 10; m.man.play('die', 0.1); m.gun.visible = false; this.crime(0.9); this.wait = Math.max(this.wait, 5); if (!this.men.some((o) => o.u === m.u && !o.dead)) this.scrap(m.u); },
  walk(dt) {
    const pl = this.core.get('player'), p = pl.pos, city = this.core.get('city'), W = this.core.has('weapons') && this.core.get('weapons'), car = pl.vehicle, run = car ? Math.abs(car.speed) : pl.speed ?? 0, meek = run < 0.6 && (!W || W.hot > 5), t = { x: p.x, y: p.y + (car ? 0.5 : 1.25), z: p.z }; this.say -= dt;
    for (const m of [...this.men]) {
      if (m.dead) { m.man.mixer.update(dt); if ((m.dead -= dt) <= 0) this.leave(m); continue; } const u = m.u, b = u.v.body.position, d = dist(m, p), y = city.height(m.x, m.z), see = d < 60 && city.ray({ x: m.x, y: y + 1.5, z: m.z }, t) === 1; m.sees = see;
      const live = this.stars > 0 && !pl.dead, go = !live || (d > 38 && run > 5) || d > 75, shoot = live && this.stars > 1 && !meek; let tx = p.x, tz = p.z, sp = 0;
      if (go) { tx = b.x; tz = b.z; sp = 5.4; if (dist(m, b) < 2.7 || (m.stuck > 4 && d > 40)) { this.leave(m, true); continue; } } else if (!shoot || !see) sp = d > (car ? 3.2 : 1.5) ? (d > 5 ? 5.4 : 2.2) : 0; else if (d > 20) sp = 4.6; else if (d < 6) { tx = 2 * m.x - p.x; tz = 2 * m.z - p.z; sp = 2; } else { if ((m.turn -= dt) < 0) { m.turn = 1.5 + Math.random() * 2; m.strafe = [1, -1, 0][Math.floor(Math.random() * 3)]; } const q = Math.atan2(p.x - m.x, p.z - m.z) + (Math.PI / 2) * m.strafe; tx = m.x + Math.sin(q); tz = m.z + Math.cos(q); sp = m.strafe ? 1.5 : 0; }
      if (m.side1 > 0) { m.side1 -= dt; const a = Math.atan2(tx - m.x, tz - m.z) + 1.3 * m.strafe1; tx = m.x + Math.sin(a) * 3; tz = m.z + Math.cos(a) * 3; } // divara dirənəndə yan keçir
      const l = Math.hypot(tx - m.x, tz - m.z) || 1, ox = m.x, oz = m.z; m.x += ((tx - m.x) / l) * sp * dt; m.z += ((tz - m.z) / l) * sp * dt; for (const o of this.men) if (o !== m) { const q = dist(o, m); if (q < 0.9 && q > 0.01) { m.x += ((m.x - o.x) / q) * dt * 2; m.z += ((m.z - o.z) / q) * dt * 2; } } city.pushOut(m, 0.4); if (city.within(m.x, m.z)) { m.x = ox; m.z = oz; } const real = Math.hypot(m.x - ox, m.z - oz) / dt; m.stuck = sp > 1.4 && real < sp * 0.35 ? m.stuck + dt : Math.max(0, m.stuck - dt); if (m.stuck > 0.7 && !(m.side1 > 0)) { m.side1 = 1.4; m.strafe1 = Math.random() < 0.5 ? 1 : -1; m.stuck = go ? m.stuck : 0; }
      const aiming = live && !go && see && d < 40, want = aiming ? Math.atan2(p.x - m.x, p.z - m.z) : sp ? Math.atan2(m.x - ox, m.z - oz) : m.face; m.face += wrap(want - m.face) * Math.min(1, dt * 9); m.aim += ((aiming ? 1 : 0) - m.aim) * Math.min(1, dt * 7);
      const r = m.man; r.root.position.set(m.x, city.height(m.x, m.z), m.z); r.root.rotation.y = m.face; const v = sp ? real : 0; r.play(v > 2.6 ? 'run' : v > 0.3 ? 'walk' : 'idle'); r.action.timeScale = r.name === 'run' ? Math.max(0.6, v / 3.7) : r.name === 'walk' ? Math.max(0.6, v / 1.3) : 1; r.setDetail(d < 12 ? 2 : d < 45 ? 1 : 0); r.mixer.update(dt); m.kick = (m.kick ?? 0) * Math.exp(-dt * 14); const pitch = Math.max(-0.7, Math.min(0.7, Math.atan2(t.y - (y + 1.45), Math.max(1, d)))); m.side.visible = m.long.visible = false; if (d < 80) hold(r, m.gun, m.spec, m.aim, pitch, m.kick);
      if ((m.cool -= dt) < 0 && shoot && aiming && m.aim > 0.9 && W && d < 42) { // uzaqdan və qaçana az dəyir
        r.root.updateMatrix(); const tip = new THREE.Vector3(0, 0.05, m.spec.tip).applyQuaternion(m.gun.quaternion).add(m.gun.position).applyMatrix4(r.root.matrix), dir = new THREE.Vector3(t.x, t.y, t.z).sub(tip).normalize(), miss = 0.018 + d * 0.0012 + Math.min(0.05, run * 0.005); for (const h of W.shoot(tip, dir, { ...m.spec, off: miss }, m)) { const H = this.core.has('health') && this.core.get('health'); if (h.kind === 'player') H && H.hurt(m.spec.dmg); else if (h.kind === 'car' && h.o === car) H && H.hurt(m.spec.dmg * 0.4); } m.kick = m.spec.kick; m.burst = m.spec === LONG ? (m.burst + 1) % 4 : 0; m.cool = m.burst ? 0.13 : 0.75 + Math.random() * 0.7;
      }
    }
  },
  clear() { this.met = false; for (const m of [...this.men]) { this.men.splice(this.men.indexOf(m), 1); m.man.root.removeFromParent(); this.pool.push(m); } this.heat = 0; this.held = this.lost = 0; for (const u of this.units) { u.v.keep = false; u.v.ai = null; u.v.drift = false; } this.gone = this.units.map((u) => u.v); this.units = []; },
  chart() { // oyunçunun yerindən bütün yaxın qovşaqlara məsafə
    const city = this.core.get('city'), p = this.core.get('player').pos, r = city.nearestRoad(p.x, p.z), e = r.edge; let s = Math.hypot(r.x - e.pts[r.i - 1][0], r.z - e.pts[r.i - 1][1]); for (let k = 1; k < r.i; k++) s += Math.hypot(e.pts[k][0] - e.pts[k - 1][0], e.pts[k][1] - e.pts[k - 1][1]);
    return this.core.get('pilot').field({ road: { x: r.x, z: r.z, edge: e, s } }, 900);
  },
  call() { // görünməyən yerdən, yoldan gəlir
    const p = this.core.get('player').pos, city = this.core.get('city'), D = this.chart(); for (let i = 0; i < 12; i++) { const a = Math.random() * 6.283, d = 110 + Math.random() * 70, r = city.nearestRoad(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d, (e) => e.cls !== 'service'); if (!r) return; const q = dist(r, p); if (q < 80 || q > 260 || this.core.get('vehicles').nearest(r, 9) || this.core.get('traffic').nearest(r, 8)) continue;
      const way = this.core.get('pilot').route(D, r.x, r.z, r); if (!way) continue; const to = way.find((w) => Math.hypot(w[0] - r.x, w[1] - r.z) > 6) ?? way.at(-1), v = this.core.get('vehicles').spawn(r.x, r.z, Math.atan2(to[0] - r.x, to[1] - r.z), { type: 'police', color: 0xf3f4f5 }); v.keep = true; v.cop = true; const u = { v, plan: null, i: 0, off: 0, stuck: 0, back: 0, skill: 0.95 + this.stars * 0.03, k: this.units.length }; v.ai = u; this.units.push(u); return; }
  },
  fixed(dt) {
    if (!this.units.length) return; const pl = this.core.get('player'), p = pl.pos, pilot = this.core.get('pilot'), city = this.core.get('city'), tv = pl.vehicle ? pl.vehicle.body.velocity : { x: 0, z: 0 };
    if ((this.think -= dt) < 0) { this.think = 1.3; const D = this.chart();
      for (const u of this.units) { if (u.out) continue; const b = u.v.body.position; if (dist(b, p) < 45) { u.plan = null; continue; } const road = pilot.route(D, b.x, b.z); if (road && road.length > 1) { u.plan = pilot.plan([[b.x, b.z, 6], ...road]); for (const q of u.plan.slice(-8)) q.v = Math.max(q.v, 18); u.i = 0; u.done = false; } } }
    for (const u of this.units) {
      if (u.out || u.hold) continue; const v = u.v, b = v.body.position, d = dist(b, p); if (u.plan && d > 32 && !u.done) { u.mine = null; pilot.drive(u, dt); continue; }
      const c = (v.control = { throttle: 0, steer: 0, brake: false }), lead = Math.min(1.1, d / 22), side = (u.k % 2 ? 1 : -1) * Math.min(3, d * 0.12), h = pl.heading, tx = p.x + tv.x * lead + Math.cos(h) * side, tz = p.z + tv.z * lead - Math.sin(h) * side, err = wrap(Math.atan2(tx - b.x, tz - b.z) - v.heading), sp = Math.max(0, v.speed), run = Math.hypot(tv.x, tv.z);
      v.drift = false; if (u.back > 0) { u.back -= dt; c.throttle = -0.8; c.steer = Math.sign(err || 1); continue; }
      c.steer = Math.max(-1, Math.min(1, -err * (1.5 + sp * 0.05))); const goal = run < 3 && d < 14 ? (d < 7 ? 0 : 4) : Math.min(46, run + 4 + d * 0.45) * (Math.abs(err) > 0.9 ? 0.45 : 1); c.throttle = sp < goal ? 1 : sp > goal + 2 ? -1 : 0;
      if (Math.abs(err) > 1.9 && sp < 5 && d > 7) u.back = 1; u.stuck = sp < 0.8 && goal > 3 ? u.stuck + dt : 0; if (u.stuck > 1.6) { u.stuck = 0; u.back = 1.2; }
    }
  },
  update(dt) {
    const pl = this.core.get('player'), p = pl.pos, car = pl.vehicle, city = this.core.get('city'), V = this.core.get('vehicles'); if (this.dying && (this.dying -= dt) <= 0) { this.dying = 0; this.clear(); } if (this.after && (this.after -= dt) <= 0) { this.after = 0; this.crime(1.2); }
    for (const v of [...(this.gone ?? [])]) if (dist(v.body.position, p) > 120 || !V.list.includes(v)) { this.gone.splice(this.gone.indexOf(v), 1); if (V.list.includes(v) && v !== car) V.remove(v); }
    const n = this.stars; if (car && Math.abs(car.speed) > 36 && n === 0 && (this.calm -= dt) < -20) { this.calm = 0; this.crime(1); }
    const want = n ? Math.min(4, n + (n > 2 ? 0 : 1) - (n === 1 ? 1 : 0)) : 0; if ((this.wait -= dt) < 0 && this.units.length < want) { this.wait = 2.2; this.call(); }
    this.walk(dt); const slow = car ? Math.abs(car.speed) < 2.5 : true; for (const u of this.units) if (n && !u.out && !pl.dead) { const d = dist(u.v.body.position, p); u.near = d < (n > 1 ? 24 : 15) && Math.abs(u.v.speed) < 3 && slow ? (u.near ?? 0) + dt : 0; if (d < (n > 1 ? 20 : 11) && slow && !car) u.v.control = { throttle: u.v.speed > 1 ? -1 : 0, steer: 0, brake: true }, u.hold = true; else u.hold = false; if (u.near > 0.35 && this.men.length < 6) this.hop(u); }
    for (const u of [...this.units]) if (dist(u.v.body.position, p) > 420 && !u.out) { this.units.splice(this.units.indexOf(u), 1); V.remove(u.v); }
    let near = null, nd = 1e9, seen = false; for (const u of this.units) { const b = u.v.body.position, d = dist(b, p); if (d < nd) { nd = d; near = u.v; } if (d < 85 && city.ray({ x: b.x, y: b.y + 1, z: b.z }, { x: p.x, y: p.y + 1, z: p.z }) === 1) seen = true; }
    let md = 1e9; for (const m of this.men) if (!m.dead) { md = Math.min(md, dist(m, p)); if (m.sees) seen = true; }
    this.near = near; this.nd = nd; this.seen = seen; const t = this.core.time; if (this.units.length) flash(t);
    this.lamp.intensity = near && nd < 90 ? 60 : 0; if (near) { this.lamp.color.set(Math.floor(t * 7) % 2 ? 0xff1020 : 0x1840ff); this.lamp.position.copy(near.body.position); this.lamp.position.y += 1.5; }
    if (n) {
      if (seen) this.met = true; this.lost = seen ? 0 : this.lost + dt; if (this.lost > (this.met ? 9 : 35)) { this.heat = Math.max(0, this.heat - dt * 0.28); if (!this.stars) { this.clear(); this.core.emit('toast', 'Polisdən qaçdın!'); this.core.get('money').add(40 * Math.max(1, this.top ?? 1), 'qaçış'); this.top = 0; } }
      this.top = Math.max(this.top ?? 0, n); const W = this.core.has('weapons') && this.core.get('weapons'), still = car ? Math.abs(car.speed) < 1.5 : (pl.speed ?? 0) < 0.6 && (!W || W.hot > 4); this.held = !pl.dead && md < (car ? 5 : 2.3) && still ? this.held + dt : Math.max(0, this.held - dt * 2);
      if (this.held > (car ? 2.4 : 1.2)) { const fine = Math.min(this.core.get('money').sum, 60 * n); this.clear(); this.top = 0; this.core.emit('toast', fine ? `Tutuldun. Cərimə ${fine} ₼` : 'Tutuldun. Pulun yoxdur, xəbərdarlıqla buraxdılar'); this.core.get('money').add(-fine, 'cərimə'); this.core.emit('busted', fine); }
    } else if (this.heat > 0) this.heat = Math.max(0, this.heat - dt * 0.02);
    const s = $('stars'); s.hidden = !n; if (n) { s.textContent = '★'.repeat(n) + '☆'.repeat(5 - n); s.classList.toggle('cool', this.lost > 1 && Math.floor(t * 3) % 2 === 0); }
  },
};
