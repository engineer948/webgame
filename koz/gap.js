// "Açıq": Arası oyadan koddakı boşluq. Q saxlayanda dünyanın yarıqları köz kimi işıldayır, E ilə biri açılır; hər dəfə sistem onu bir az da tapır.
import * as THREE from 'three';
import { vec2, vec3, vec4, float, attribute, uv, uniform, mix, smoothstep, abs, sin, atan, fract, step, mx_noise_float } from 'three/tsl';
import { many, glow, U } from './gfx.js';
const MAX = 48, REACH = 7, SEE = 34, CONE = Math.cos(0.6), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
// en, hündürlük, kameraya tərəf irəli çıxma; door divara yapışıq qalır, qalanları kameraya baxır
const KIND = { door: [1.5, 2.3, 0.03, 'Qapını aç'], drone: [1.7, 1.2, 1.15, 'Dronu öz tərəfinə keçir'], light: [0.9, 0.9, 0.3, 'İşığı söndür'], camera: [0.8, 0.8, 0.3, 'Kameranı kor et'] };
const O = new THREE.Object3D(), C = new THREE.Vector3(), F = new THREE.Vector3(), D = new THREE.Vector3();

function crack() { // bir gövdə və budaqlar; b.x = mərkəzdən yol (0..1), b.y = lentin eni üzrə -1..1
  let s = 417; const r = (a, b) => ((s = (s * 16807) % 2147483647) / 2147483647) * (b - a) + a, P = [], B = [], I = [];
  const vein = (x, y, ang, len, w, a0, a1, deep) => {
    const n = Math.max(3, Math.round(len / 0.045)), pts = [[x, y]]; let a = ang; for (let i = 0; i < n; i++) { a = ang + r(-0.95, 0.95) * (i % 2 ? 1 : 0.55); x += (Math.cos(a) * len) / n; y += (Math.sin(a) * len) / n; pts.push([x, y]); if (deep && i > 0 && r(0, 1) < 0.5) vein(x, y, a + (r(0, 1) < 0.5 ? -1 : 1) * r(0.6, 1.25), len * r(0.2, 0.42), w * 0.6, a0 + ((a1 - a0) * i) / n, a1, deep - 1); }
    const at = P.length / 3; pts.forEach(([px, py], i) => { const p = pts[Math.max(0, i - 1)], q = pts[Math.min(n, i + 1)], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, t = i / n, h = w * (1 - t * 0.88) * r(0.7, 1.3), nx = (-(q[1] - p[1]) / l) * h, ny = ((q[0] - p[0]) / l) * h; for (const e of [-1, 1]) { P.push(px + nx * e, py + ny * e, 0); B.push(a0 + (a1 - a0) * t, e); } if (i) { const k = at + i * 2; I.push(k - 2, k - 1, k, k - 1, k + 1, k); } });
  };
  vein(0, 0, 1.62, 0.5, 0.027, 0, 1, 2); vein(0, 0, -1.45, 0.5, 0.027, 0, 1, 2); vein(0, 0, 0.35, 0.3, 0.02, 0.05, 0.85, 1); vein(0, 0, 3.5, 0.32, 0.02, 0.05, 0.85, 1);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('vein', new THREE.Float32BufferAttribute(B, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => +(i % 3 === 2)), 3)); g.setIndex(I); return g;
}
const layer = () => new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
const CSS = `#gap{position:absolute;left:clamp(20px,3.4vw,54px);bottom:clamp(24px,5vh,54px);width:190px;font-size:17px;text-shadow:0 1px 3px #000,0 0 10px #000}
#gap p{margin:0 0 7px;white-space:nowrap}#gap label{display:flex;justify-content:space-between;margin-bottom:5px}#gap i{display:block;height:3px;background:#c9d0d833;position:relative}#gap i::after{content:'';position:absolute;inset:0;background:linear-gradient(90deg,#c9380f,var(--ember));transform-origin:left;transform:scaleX(var(--k,0))}
#gap.hot label{color:var(--ember);font-weight:600}
#gapuse{position:absolute;left:50%;top:62%;transform:translateX(-50%);display:flex;gap:12px;align-items:center;font-size:22px;white-space:nowrap;text-shadow:0 1px 8px #000}#gapuse kbd{font:600 18px/1 Spectral,serif;padding:7px 11px 5px;border:1px solid currentColor;border-radius:3px}`;

export class Gap {
  constructor(G) {
    this.G = G; this.seams = []; this._on = false; this.k = 0; this.trace = 0; this.onFull = null; this.pick = null; this.veiled = 0; this.held = this.was = this.full = false; this.idle = 9; this.look = uniform(0);
    const c = crack(), h = new THREE.PlaneGeometry(1, 1); this.a = new THREE.InstancedBufferAttribute(new Float32Array(1001 * 4), 4).setUsage(THREE.DynamicDrawUsage); this.b = new THREE.InstancedBufferAttribute(new Float32Array(1001 * 4), 4).setUsage(THREE.DynamicDrawUsage); c.setAttribute('seam', this.a); h.setAttribute('seam', this.b);
    // yarıq: x toxum, y açılma 0..1, z istilik, w seçilib
    const m = layer(), S = attribute('seam', 'vec4'), V = attribute('vein', 'vec2'), way = V.x, front = S.y.mul(1.12), open = smoothstep(front, front.sub(0.1), way), tip = smoothstep(0.12, 0, abs(way.sub(front.sub(0.05)))).mul(S.y.oneMinus()), breath = mx_noise_float(vec3(way.mul(5), S.x, U.t.mul(1.3))).mul(0.45).add(0.75), core = smoothstep(1, 0.15, abs(V.y));
    const heat = core.mul(breath).add(tip).add(S.w.mul(0.35)).mul(S.z); m.colorNode = vec4(mix(vec3(0.8, 0.05, 0.004), vec3(1, 0.27, 0.035), smoothstep(0.35, 1.3, heat)).mul(heat.mul(1.5).add(0.3)).mul(open), 1); glow(m);
    // lövhə: y növ (0 işıltı, 1 seçim halqası, 2 gizlənmə), z güc
    const q = layer(), T = attribute('seam', 'vec4'), p = uv().sub(0.5).mul(2), R = p.length(), soft = smoothstep(1, 0, R).pow(3).mul(vec3(1, 0.2, 0.03)).mul(0.3);
    const ang = atan(p.y, p.x).div(6.2832).add(U.t.mul(0.045)), dash = step(0.3, fract(ang.mul(6))), ring = smoothstep(0.028, 0.012, abs(R.sub(0.86))).mul(dash).mul(vec3(1, 0.34, 0.08)).mul(1.5);
    const edge = mx_noise_float(vec3(p.y.mul(5), U.t.mul(3), T.x)).mul(0.22), body = float(1).sub(vec2(p.x.mul(1.35), p.y.mul(1.04)).length()), torn = smoothstep(0.045, 0, abs(body.sub(0.12).add(edge))).mul(step(0.45, fract(sin(p.y.mul(46).add(U.t.mul(2)).floor().mul(12.9898)).mul(43758.5453)))).mul(vec3(1, 0.24, 0.04)).mul(0.9);
    q.colorNode = vec4(mix(mix(soft, ring, step(0.5, T.y)), torn, step(1.5, T.y)).mul(T.z), 1); glow(q, 0.6);
    this.root = new THREE.Group(); this.lines = many(c, m, 0); this.halos = many(h, q, 0); for (const o of [this.lines, this.halos]) { o.frustumCulled = false; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.root.add(o); } this.lines.renderOrder = 7; this.halos.renderOrder = 6; this.root.visible = false; G.scene.add(this.root);
    if (!document.getElementById('gapcss')) { const s = document.createElement('style'); s.id = 'gapcss'; s.textContent = CSS; document.head.append(s); }
    const el = (this.el = document.createElement('div')); el.id = 'gap'; el.hidden = true; el.innerHTML = '<p>Q saxla: açıqları gör, E: istifadə et</p><label><span>İz</span><span></span></label><i></i>'; this.say = el.querySelector('label span:last-child'); const tip2 = (this.tip = document.createElement('div')); tip2.id = 'gapuse'; tip2.hidden = true; tip2.innerHTML = '<kbd>E</kbd><span></span>'; this.tipText = tip2.lastChild; document.getElementById('hud').append(el, tip2); this.sk = this.ss = -1;
  }
  get on() { return this._on; }
  set on(v) { this._on = !!v; this.el.hidden = !v; if (!v) { this.held = false; this.k = 0; this.veiled = 0; this.pick = null; this.root.visible = false; this.tip.hidden = true; } }
  get hidden() { return this.veiled > 0; }
  get target() { return this.pick; }
  set(list) { this.pick = null; this.tip.hidden = true; this.seams = list.slice(0, MAX).map((s, i) => { s.seed = (i * 7.31) % 19; s.heal = 0; s.used = false; s.flash = 0; s.pos = new THREE.Vector3(s.x, s.y, s.z); return s; }); }
  clear() { this.set([]); }
  reset() { this.trace = 0; this.full = false; this.veiled = 0; for (const s of this.seams) { s.used = false; s.heal = s.flash = 0; } }
  hold(v) { this.held = this._on && !!v; }
  veil(sec) { this.veiled = Math.max(this.veiled, sec); this.G.snd.heal(); }
  use() { // yalnız görünən yarıq: Q saxlanılmayıbsa E başqa işlərə qalır
    const s = this._on && this.k > 0.25 ? this.pick : null; if (!s) return null; const n = this.G.snd; s.used = true; s.heal = s.sec ?? Infinity; s.flash = 1; this.pick = null; this.tip.hidden = true; this.idle = 0; this.add(0.22);
    n.noise(0.5, 1700, 0.3, 'bandpass'); n.tone(196, 0.7, 0.13, 'triangle', 392); if (s.kind === 'door') n.thud(0.6); else n.empty(); return s;
  }
  add(v) { this.trace = clamp(this.trace + v); if (this.trace >= 1 && !this.full) { this.full = true; this.G.snd.telegraph(); this.onFull?.(); } }
  update(dt) {
    if (!this._on) return; const { camera, aras, snd } = this.G;
    if (this.held && !this.was) { snd.tone(82, 0.6, 0.07, 'triangle', 123); snd.noise(0.35, 700, 0.08, 'bandpass'); } this.was = this.held;
    this.k = clamp(this.k + dt * (this.held ? 2.4 : -3.2)); this.idle += dt; if (this.held) this.add(0.02 * dt); else if (this.idle > 1) this.trace = Math.max(0, this.trace - 0.03 * dt); if (this.trace < 0.6) this.full = false;
    if (this.veiled > 0 && (this.veiled -= dt) <= 0) { this.veiled = 0; snd.dodge(); }
    if (this.held) { const e = Math.min(1, dt * 7 * this.k); U.sat.value += (0.95 - U.sat.value) * e; U.slope.value.x += (0.72 - U.slope.value.x) * e; U.slope.value.y += (0.78 - U.slope.value.y) * e; U.slope.value.z += (0.9 - U.slope.value.z) * e; } // buraxanda gradeStep öz baxışına qaytarır
    camera.getWorldDirection(F); let best = null, bd = REACH, n = 0, h = 0; const e = this.k * this.k * (3 - 2 * this.k);
    for (let i = 0; i < this.seams.length; i++) { const s = this.seams[i]; if (s.follow) { const f = s.follow(); if (f) s.pos.copy(f); } if (s.flash > 0) s.flash = Math.max(0, s.flash - dt * 1.4); if (s.used && (s.heal -= dt) <= 0) s.used = false; if (s.used || s.off) continue; const d = Math.hypot(s.pos.x - aras.pos.x, s.pos.z - aras.pos.z); if (d < bd) { D.copy(s.pos).sub(camera.position).normalize(); if (D.dot(F) > CONE) { bd = d; best = s; } } }
    if (this.k <= 0.25) best = null; if (best !== this.pick) { this.pick = best; this.tip.hidden = !best; if (best) { this.tipText.textContent = best.label ?? KIND[best.kind][3]; snd.beep(); } }
    for (let i = 0; i < this.seams.length; i++) {
      const s = this.seams[i], far = s.pos.distanceTo(camera.position), on = !s.used && !s.off && far < SEE, open = Math.max(on ? e : 0, s.flash); if (open <= 0.001) continue; const [w, H, out] = KIND[s.kind], pick = s === this.pick ? 1 : 0, z = 1 + s.flash * 0.35, hot = s.flash > 0 ? s.flash * 2.2 : smooth(far) * (pick ? 1.25 : 0.85);
      O.position.copy(s.pos); if (s.kind === 'door') { O.rotation.set(0, s.ry ?? 0, 0); const a = s.ry ?? 0, sd = Math.sign((camera.position.x - s.pos.x) * Math.sin(a) + (camera.position.z - s.pos.z) * Math.cos(a)) || 1; O.position.x += Math.sin(a) * out * sd; O.position.z += Math.cos(a) * out * sd; } else { O.quaternion.copy(camera.quaternion); O.position.add(D.copy(camera.position).sub(s.pos).normalize().multiplyScalar(Math.min(s.out ?? out, far * 0.5))); }
      O.scale.set((i % 2 ? -1 : 1) * w * z, H * z, 1); O.updateMatrix(); this.lines.setMatrixAt(n, O.matrix); this.a.setXYZW(n++, s.seed, open, hot, pick);
      O.scale.set(w * 1.5, H * 1.25, 1); h = this.plate(h, s.seed, 0, open * hot); if (pick) { O.quaternion.copy(camera.quaternion); O.position.add(D.copy(camera.position).sub(O.position).normalize().multiplyScalar(0.12)); const r = clamp(far * 0.13, 0.5, 1.1); O.scale.set(r, r, 1); h = this.plate(h, s.seed, 1, e); }
    }
    if (this.veiled > 0 && aras.root.visible) { O.position.set(aras.pos.x, aras.pos.y + 0.92, aras.pos.z); O.rotation.set(0, Math.atan2(camera.position.x - aras.pos.x, camera.position.z - aras.pos.z), 0); O.scale.set(1.25, 2.15, 1); h = this.plate(h, 3, 2, Math.min(1, this.veiled * 2)); }
    this.root.visible = n + h > 0; if (n + h) { this.lines.count = n; this.lines.visible = n > 0; this.halos.count = h; this.lines.instanceMatrix.needsUpdate = this.halos.instanceMatrix.needsUpdate = this.a.needsUpdate = this.b.needsUpdate = true; }
    const t = Math.round(this.trace * 100), v = Math.ceil(this.veiled); if (t !== this.sk) { this.sk = t; this.el.style.setProperty('--k', t / 100); this.el.classList.toggle('hot', t >= 70); } if (v !== this.ss) { this.ss = v; this.say.textContent = v ? `Görünmürsən: ${v}` : ''; }
  }
  plate(h, seed, type, power) { O.updateMatrix(); this.halos.setMatrixAt(h, O.matrix); this.b.setXYZW(h, seed, type, power, 0); return h + 1; }
  dispose() { this.on = false; this.root.removeFromParent(); this.el.remove(); this.tip.remove(); for (const o of [this.lines, this.halos]) { o.geometry.dispose(); o.material.dispose(); } }
}
const smooth = (d) => clamp((SEE - d) / 8);
