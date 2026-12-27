// Adamlar: Sketchbook skeleti və animasiyaları (MIT), bədən isə burada kodla qurulur.
// Sümüklər real insan nisbətinə uzadılır, animasiyalar da ona uyğun düzəldilir.
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { loft, ball, finish, merge, partsMaterial, Q, seg } from './shape.js';
const FIT = { leg_lower: [1, 1.55, 1], butt_bone: [1, 1.487, 1], arm_upper: [0.6, 1, 0.92], body_upper: [1, 0.86, 1], head: [1, 0.84, 1], leg_upper: [0.62, 1, 1] }, fit = (name) => FIT[name.replace(/\.?[LR]$/, '')], LEG = 0.676, ARM = 0.436;
export function retarget(clips) { return clips.map((c) => { c = c.clone(); for (const t of c.tracks) if (t.name.endsWith('.position')) { const f = fit(t.name.slice(0, -9)); if (f) for (let i = 0; i < t.values.length; i++) t.values[i] *= f[i % 3]; } return c; }); }
const SKIN = [0xe8b896, 0xd9a07a, 0xc68a62, 0xf0c6a8], HAIR = [0x17120f, 0x2b1c13, 0x4a3020, 0x0d0d0f, 0x7b7b7b], TOP = [0x23252b, 0x8c2f2a, 0x2c4a72, 0xd9d4c8, 0x3e5a43, 0x7a5a36, 0x51396b, 0xc9a43c], LEGS = [0x25304a, 0x1b1c20, 0x4b4a45, 0x6f6350], SHOE = [0xf0f0ee, 0x1a1a1c, 0x5b3a24];
const variants = new Map(), mat = partsMaterial();
const DETAIL = [0.4, 1, 1.9]; // uzaq, orta, yaxın
function build(v, level) {
  const id = v + '|' + level; if (variants.has(id)) return variants.get(id); Q.k = DETAIL[level]; const fine = level === 2; const pick = (a, m) => a[(v * m + (v >> 1)) % a.length], skin = pick(SKIN, 3), hair = pick(HAIR, 7), topc = v ? pick(TOP, 5) : 0x1d1f25, leg = v ? pick(LEGS, 3) : 0x2b3a58, shoe = v ? pick(SHOE, 5) : 0xf0f0ee, woman = v % 2 === 1, list = [];
  const put = (bone, g, c, r = 0.8, m = 0) => { finish(g, c, m, r); list.push({ bone, g }); };
  put('head', loft([[-0.06, 0.082, 0.082], [0.05, 0.068, 0.072], [0.16, 0.068, 0.074, 0, 0.005]], 20), skin, 0.55); put('head', loft([[0.105, 0.03, 0.03, 0, 0.055], [0.13, 0.066, 0.072, 0, 0.045], [0.19, 0.092, 0.105, 0, 0.02], [0.27, 0.11, 0.128, 0, 0.004], [0.35, 0.11, 0.13, 0, -0.004], [0.42, 0.075, 0.09, 0, -0.008], [0.447, 0.004, 0.004, 0, -0.008]], 28, 6), skin, 0.55);
  put('head', ball(0.016, 0.034, 0.024, 0, 0.245, 0.128, 12, 10), skin, 0.55); put('head', ball(0.032, 0.0075, 0.012, 0, 0.187, 0.114, 12, 8), 0xa85c50, 0.5);
  for (const s of [1, -1]) { put('head', ball(0.018, 0.034, 0.026, s * 0.11, 0.26, 0, 12, 10), skin, 0.55); put('head', ball(0.021, 0.0135, 0.012, s * 0.043, 0.285, 0.115, 14, 10), 0xf7f5f0, 0.2); put('head', ball(0.0105, 0.0115, 0.006, s * 0.042, 0.285, 0.1255, 12, 8), 0x24160d, 0.12); put('head', ball(0.03, 0.0065, 0.012, s * 0.045, 0.314, 0.118, 12, 8), hair, 0.9); }
  put('head', new THREE.SphereGeometry(1, seg(30, 10), seg(18, 7), 0, Math.PI * 2, 0, Math.PI * 0.56).scale(0.121, 0.13, 0.142).rotateX(-0.42).translate(0, 0.33, -0.012), hair, 0.75); if (woman) put('head', loft([[0.36, 0.115, 0.08, 0, -0.06], [0.2, 0.125, 0.06, 0, -0.085], [0.02, 0.1, 0.045, 0, -0.1], [-0.06, 0.03, 0.02, 0, -0.1]], 22), hair, 0.7);
  const sh = woman ? 0.9 : 1; put('body_lower', loft([[-0.15, 0.09, 0.09], [-0.09, 0.2, 0.145], [0.02, 0.222, 0.152], [0.12, 0.2, 0.14]], 26), leg); put('body_lower', loft([[0.07, 0.217, 0.153], [0.2, 0.2 * sh, 0.138], [0.42, 0.225 * sh, 0.15], [0.5, 0.235 * sh, 0.155]], 26), topc); put('body_lower', loft([[0.045, 0.221, 0.157], [0.085, 0.219, 0.156]], 26, 2), 0x15110d, 0.4);
  put('body_upper', loft([[-0.02, 0.228 * sh, 0.152], [0.14, 0.255 * sh, 0.168, 0, 0.006], [0.28, 0.285 * sh, 0.162], [0.36, 0.305 * sh, 0.142], [0.41, 0.24 * sh, 0.122], [0.45, 0.135, 0.102], [0.48, 0.09, 0.09]], 28), topc); put('body_upper', loft([[0.445, 0.1, 0.098], [0.5, 0.094, 0.094]], 22, 2), topc);
  for (const s of ['L', 'R']) {
    put('arm_upper' + s, ball(0.076, 0.07, 0.078, 0, 0.012, 0), topc); put('arm_upper' + s, loft([[0, 0.075, 0.077], [0.2, 0.073, 0.075], [ARM, 0.063, 0.065]], 20), topc); const bare = v % 3 === 1; put('arm_lower' + s, ball(0.064, 0.064, 0.064, 0, 0, 0), bare ? skin : topc); put('arm_lower' + s, loft([[0, 0.063, 0.065], [0.14, 0.061, 0.063], [ARM - 0.04, 0.044, 0.046]], 20), bare ? skin : topc);
    put('arm_lower' + s, loft([[ARM - 0.07, 0.034, 0.036], [ARM, 0.036, 0.046], [ARM + 0.07, 0.03, 0.05], [ARM + 0.15, 0.022, 0.036], [ARM + 0.17, 0.004, 0.006]], 16), skin, 0.55); put('arm_lower' + s, ball(0.016, 0.045, 0.016, 0, ARM + 0.045, -0.048, 10, 8), skin, 0.55);
    put('leg_upper' + s, ball(0.12, 0.12, 0.125, 0, 0.02, 0), leg); put('leg_upper' + s, loft([[0, 0.118, 0.126], [0.3, 0.102, 0.108], [LEG, 0.076, 0.08]], 22), leg); put('leg_lower' + s, ball(0.077, 0.08, 0.081, 0, 0, 0), leg); put('leg_lower' + s, loft([[0, 0.076, 0.08], [0.2, 0.076, 0.086, 0, 0.012], [0.42, 0.06, 0.064], [LEG - 0.06, 0.062, 0.068]], 22), leg);
    put('leg_lower' + s, new THREE.SphereGeometry(1, seg(24, 8), seg(16, 6)).scale(0.062, 0.052, 0.155).translate(0, LEG + 0.02, -0.07), shoe, 0.5); put('leg_lower' + s, new THREE.BoxGeometry(0.12, 0.022, 0.29, 4, 1, 8).translate(0, LEG + 0.066, -0.068), shoe === 0xf0f0ee ? 0xdadada : 0x111111, 0.8);
  }
  if (fine) { // barmaqlar, yaxalıq, cib, bağcıq: yalnız yaxından
    for (const s of ['L', 'R']) {
      for (let i = 0; i < 4; i++) put('arm_lower' + s, new THREE.CapsuleGeometry(0.0105, 0.07 - Math.abs(i - 1.3) * 0.01, 6, 12).translate(0.004, ARM + 0.165, -0.032 + i * 0.022), skin, 0.55);
      put('arm_lower' + s, loft([[ARM - 0.075, 0.049, 0.051], [ARM - 0.045, 0.05, 0.052]], 22, 3), topc); put('leg_lower' + s, loft([[LEG - 0.07, 0.068, 0.074], [LEG - 0.04, 0.069, 0.075]], 24, 3), leg);
      for (let i = 0; i < 4; i++) put('leg_lower' + s, new THREE.CapsuleGeometry(0.0045, 0.055, 4, 8).rotateZ(Math.PI / 2).translate(0, LEG - 0.026 + i * 0.006, -0.07 - i * 0.024), 0xc9c9c5, 0.7);
    }
    put('body_upper', new THREE.TorusGeometry(0.094, 0.014, 12, 36).rotateX(Math.PI / 2).translate(0, 0.495, 0), topc); put('body_lower', new THREE.BoxGeometry(0.05, 0.036, 0.012).translate(0, 0.065, 0.158), 0xc9b37a, 0.25, 1);
    put('body_upper', new THREE.CapsuleGeometry(0.0045, 0.36, 4, 8).translate(0, 0.17, 0.17), 0xb9bcc0, 0.3, 1);
    for (const s of [1, -1]) { put('head', new THREE.TorusGeometry(0.021, 0.0035, 8, 24).scale(1, 0.62, 1).translate(s * 0.043, 0.285, 0.118), skin, 0.6); put('head', ball(0.0045, 0.0045, 0.003, s * 0.0425, 0.2855, 0.1312, 10, 8), 0x020202, 0.05); }
    for (let i = 0; i < 90; i++) { const a = i * 2.39996, y = 0.22 + (i / 90) * 0.77, r = Math.sqrt(1 - y * y); put('head', new THREE.CapsuleGeometry(0.0065, 0.05, 3, 6).rotateX(1.52).rotateY(Math.atan2(Math.cos(a) * r, Math.sin(a) * r)).translate(Math.cos(a) * r * 0.121, y * 0.13, Math.sin(a) * r * 0.142).rotateX(-0.42).translate(0, 0.331, -0.012), hair, 0.7); }
  }
  Q.k = 1; variants.set(id, list); return list;
}
export class Human {
  constructor(scene, gltf, clips, variant = 0) {
    const root = clone(gltf.scene), bones = [], by = {}; root.traverse((o) => { if (o.isBone) { by[o.name] = bones.length; bones.push(o); const f = fit(o.name); if (f) o.position.multiply(new THREE.Vector3(...f)); } }); const old = []; root.traverse((o) => o.isSkinnedMesh && old.push(o)); old.forEach((o) => o.removeFromParent());
    this.shape = (level) => { const parts = build(variant, level), key = parts; if (!parts.geo) { for (const { bone, g } of parts) { const n = g.attributes.position.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4); for (let i = 0; i < n; i++) { si[i * 4] = by[bone]; sw[i * 4] = 1; } g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); } key.geo = merge(parts.map((p) => p.g)); } return parts.geo; };
    const mesh = new THREE.SkinnedMesh(this.shape(1), mat); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; root.add(mesh); mesh.bind(new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4())), new THREE.Matrix4());
    this.root = root; this.mesh = mesh; this.clips = clips; this.mixer = new THREE.AnimationMixer(root); this.name = ''; root.scale.setScalar(1.7); scene.add(root);
  }
  play(name, fade = 0.15) { if (this.name === name) return; this.name = name; const next = this.mixer.clipAction(THREE.AnimationClip.findByName(this.clips, name)); next.reset().fadeIn(fade).play(); this.action?.fadeOut(fade); this.action = next; }
  setDetail(l) { if (l !== (this.level ?? 1)) { this.level = l; this.mesh.geometry = this.shape(l); } }
  dispose() { this.mixer.stopAllAction(); this.root.removeFromParent(); this.mesh.skeleton.dispose(); }
}
