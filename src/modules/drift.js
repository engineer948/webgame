// Drift: istənilən küçədə və dayanacaqda. Dönəndə əl əyləcini bas, sonra qazla saxla.
// Sükan sürüşmə bucağını idarə edir (tam sükan ≈ 43°), qaz sürəti saxlayır.
import * as THREE from 'three';
const MARKS = 2400, PUFFS = 220, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const WORDS = [[400, 'Pis deyil'], [1200, 'Əla drift!'], [3000, 'Ay səni!'], [7000, 'Bakının kralı!']];
export default {
  id: 'drift', optional: true,
  requires: ['vehicles', 'player', 'city', 'render'],
  init(core) {
    this.core = core; this.points = 0; this.time = 0; this.best = Number(localStorage.getItem('drift.best') || 0); this.box = document.getElementById('drift');
    const { scene } = core.get('render'), g = new THREE.BufferGeometry(); // təkər izləri: dairəvi bufer
    this.mp = new Float32Array(MARKS * 12); const idx = []; for (let i = 0; i < MARKS; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2);
    g.setAttribute('position', new THREE.BufferAttribute(this.mp, 3)); const up = new Float32Array(MARKS * 12); for (let i = 1; i < up.length; i += 3) up[i] = 1; g.setAttribute('normal', new THREE.BufferAttribute(up, 3)); g.setIndex(idx); this.marks = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x0c0c0d, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false })); this.marks.frustumCulled = false; this.mi = 0;
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), r = x.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(255,255,255,.75)'); r.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = r; x.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c); this.puffs = Array.from({ length: PUFFS }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false })); s.visible = false; scene.add(s); return { s, t: 9 }; }); this.pi = 0; this.emit = 0;
    scene.add(this.marks);
    core.on('crash', ({ vehicle }) => { if (vehicle === this.v && this.points > 50) this.end(false); });
    core.on('exit', () => this.end(true));
    return this;
  },
  end(kept) {
    if (this.v) { this.v.drift = false; this.v.counter = 0; } this.v = null; const p = Math.round(this.points); this.points = 0; this.time = 0;
    if (p < 100) { this.box.hidden = true; return; }
    this.core.emit('drift', { points: kept ? p : 0 }); this.box.classList.toggle('lost', !kept);
    let text = kept ? WORDS.filter(([n]) => p >= n).at(-1)?.[1] ?? '' : 'Vurdun, xal getdi';
    if (kept && p > this.best) { this.best = p; localStorage.setItem('drift.best', p); text += ' Yeni rekord'; }
    document.getElementById('dpts').textContent = p; document.getElementById('dinfo').textContent = text; clearTimeout(this.hide); this.hide = setTimeout(() => (this.box.hidden = true), 2200);
  },
  fixed(dt) { // oyunçu və yarışan rəqiblər eyni drift modeli ilə sürüşür, xalı yalnız oyunçu yığır
    const mine = this.core.get('player').vehicle; for (const v of this.core.get('vehicles').list) if (v === mine || v.ai) this.slide(v, dt, v === mine); else v.drift = false;
  },
  slide(v, dt, mine) {
    const b = v.body, c = v.control, sp = Math.hypot(b.velocity.x, b.velocity.z), slip = sp > 1 ? wrap(Math.atan2(b.velocity.x, b.velocity.z) - v.heading) : 0; v.slip = slip;
    if (!v.drift) {
      if (c.brake && sp > 7 && v.speed > 0 && Math.abs(c.steer) > 0.3 && v.wheelsDown > 2) { v.drift = true; v.calm = 0; if (mine) { this.v = v; this.box.classList.remove('lost'); clearTimeout(this.hide); } }
      else return;
    }
    v.calm = Math.abs(slip) < 0.16 && !c.brake ? v.calm + dt : 0;
    if (sp < 4 || v.calm > 0.35 || v.speed < 0) { if (mine) return this.end(true); v.drift = false; v.counter = 0; return; }
    if (v.wheelsDown < 2) return;
    const k = Math.max(0.55, Math.min(1.15, 16 / sp)), rate = (-c.steer * 1.9 + slip * 1.2) * k * (c.brake ? 1.35 : 1);
    b.angularVelocity.y += (rate - b.angularVelocity.y) * Math.min(1, dt * 6);
    const turn = -slip * (c.brake ? 0.8 : 1.3) * k * dt, cs = Math.cos(turn), sn = Math.sin(turn), vx = b.velocity.x * cs + b.velocity.z * sn, vz = b.velocity.z * cs - b.velocity.x * sn;
    const acc = Math.max(0, c.throttle) * 5.2 * v.spec.power * (sp > 32 ? 0.4 : 1) - Math.abs(Math.sin(slip)) * 7.5 - (c.brake ? 3.5 : 0) + Math.min(0, c.throttle) * 9 - sp * 0.06, f = Math.max(0, 1 + (acc * dt) / sp);
    b.velocity.x = vx * f; b.velocity.z = vz * f;
    v.spots.forEach((w, i) => { v.ray.wheelInfos[i].frictionSlip = 0.04; v.ray.applyEngineForce(0, i); v.ray.setBrake(0, i); });
    v.counter = Math.max(-0.6, Math.min(0.6, slip * 0.9)); // ön təkərlər əks sükan göstərir
    if (mine && Math.abs(slip) > 0.2) { this.time += dt; this.points += sp * Math.abs(slip) * dt * 14 * (1 + Math.min(4, this.time / 3)); }
  },
  update(dt) {
    const city = this.core.get('city');
    for (const v of this.core.get('vehicles').list) {
      if (!(v.drift && v.wheelsDown > 1 && Math.abs(v.slip) > 0.15)) { v.last = [null, null]; continue; } v.last ??= [null, null];
      const sn = Math.sin(v.heading), cs = Math.cos(v.heading);
      [2, 3].forEach((wi, k) => {
        const s = v.spots[wi], x = v.body.position.x + s.x * cs + s.z * sn, z = v.body.position.z - s.x * sn + s.z * cs, L = v.last[k];
        if (L && Math.hypot(x - L.x, z - L.z) < 0.35) return;
        const px = cs * 0.11, pz = -sn * 0.11, e = { x, z, a: [x - px, city.height(x - px, z - pz) + 0.05, z - pz], b: [x + px, city.height(x + px, z + pz) + 0.05, z + pz] };
        if (L && Math.hypot(x - L.x, z - L.z) < 4) { this.mp.set([...L.a, ...L.b, ...e.a, ...e.b], (this.mi++ % MARKS) * 12); this.marks.geometry.attributes.position.needsUpdate = true; }
        v.last[k] = e;
        const p = this.puffs[this.pi++ % PUFFS]; p.t = 0; p.s.visible = true; p.s.position.set(x, city.height(x, z) + 0.3, z); p.dx = v.body.velocity.x * 0.15 + (Math.random() - 0.5); p.dz = v.body.velocity.z * 0.15 + (Math.random() - 0.5);
      });
      if (v === this.v && this.points > 50) { this.box.hidden = false; document.getElementById('dpts').textContent = Math.round(this.points); document.getElementById('dinfo').textContent = `${Math.round(Math.abs(v.slip) * 57.3)}°  x${(1 + Math.min(4, this.time / 3)).toFixed(1)}`; }
    }
    const dark = 1 - this.core.get('sky').night * 0.65;
    for (const p of this.puffs) if (p.s.visible) { p.t += dt; if (p.t > 1.5) { p.s.visible = false; continue; } p.s.position.x += p.dx * dt; p.s.position.z += p.dz * dt; p.s.position.y += dt * 0.9; p.s.scale.setScalar(0.8 + p.t * 2.6); p.s.material.opacity = 0.42 * (1 - p.t / 1.5); p.s.material.color.setScalar(dark); }
  },
};
