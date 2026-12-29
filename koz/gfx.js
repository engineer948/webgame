// KÖZ: render, materiallar, səma, qar və alov. Hər şey three.js TSL ilədir, WebGPU yoxdursa WebGL2.
import * as THREE from 'three';
import { pass, mrt, output, normalView, directionToColor, colorToDirection, sample, vec2, vec3, vec4, float, uniform, uniformArray, smoothstep, mix, max, min, pow, dot, abs, step, fract, sin, luminance, screenUV, renderOutput, convertToTexture, uv, attribute, texture, positionWorld, positionLocal, positionView, normalWorldGeometry, normalLocal, cameraViewMatrix, cameraPosition, mx_noise_float, instanceIndex, hash, time, mod, fog } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { smaa } from 'three/addons/tsl/display/SMAANode.js';

export const U = { // bütün dünyaya ortaq ədədlər
  t: uniform(0), life: uniform(1), sun: uniform(new THREE.Vector3(0, 0.3, -1).normalize()), fog: uniform(new THREE.Color(0x0b1420)), dens: uniform(0.016), glow: uniform(new THREE.Vector3(0, 6, -96)), glowK: uniform(0), snow: uniform(1), fall: uniform(1),
  melt: uniformArray([new THREE.Vector4(), new THREE.Vector4()]), cold: uniform(0), fade: uniform(1), expo: uniform(1), lit: uniform(0.02), wind: uniform(1),
};
const N = normalWorldGeometry, P = positionWorld, flat = step(0.7, abs(N.y)), T = vec3(N.z, 0, N.x.negate());
const inRoom = step(-11.2, P.x).mul(step(P.x, -5.25)).mul(step(P.y, 3.25)).mul(step(-4.2, P.z)).mul(step(P.z, 1.6)); // Arasın evi: içəridə qar olmur
const melted = () => { let k = float(0); for (let i = 0; i < 2; i++) { const m = U.melt.element(i), d = P.xz.sub(m.xz).length().add(mx_noise_float(P.xz.mul(1.3)).mul(0.7)); k = max(k, smoothstep(m.w, m.w.mul(0.72).sub(0.01), d).mul(step(0.01, m.w))); } return k; };
const snowCol = vec3(0.62, 0.68, 0.78);

export async function textures(names) {
  const L = new THREE.TextureLoader(), o = {}; await Promise.all(names.flatMap((n) => ['d', 'n'].map(async (k) => { const t = await L.loadAsync(`assets/tex/${n}_${k}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (k === 'd') t.colorSpace = THREE.SRGBColorSpace; (o[n] ??= {})[k] = t; }))); return o;
}
// Dünya koordinatı ilə döşənən foto tekstura + üfüqi səthlərdə qar + his
export function surface(t, { size = 3, rough = 0.85, metal = 0, soot = 0.5, snow = true, nk = 0.8 } = {}) {
  const m = new THREE.MeshStandardNodeMaterial({ vertexColors: true, side: THREE.DoubleSide }), q = mix(vec2(dot(P, T), P.y), P.xz, flat).div(size), c = texture(t.d, q).rgb.mul(3.4), v = texture(t.n, q).xy.mul(2).sub(1);
  const dirt = mix(float(1), smoothstep(-0.7, 0.75, mx_noise_float(P.mul(vec3(0.5, 0.17, 0.5)))).mul(0.8).add(0.2), soot), base = attribute('color', 'vec3').mul(c).mul(dirt);
  const S = snow ? smoothstep(0.42, 0.75, N.y.add(v.y.mul(0.1)).add(mx_noise_float(P.mul(1.7)).mul(0.22))).mul(inRoom.oneMinus()).mul(U.snow).mul(melted().oneMinus()) : float(0);
  m.colorNode = vec4(mix(base, snowCol, S), 1); m.roughnessNode = mix(float(rough), float(0.95), S); m.metalnessNode = float(metal).mul(S.oneMinus());
  m.normalNode = cameraViewMatrix.mul(vec4(N.add(T.mul(v.x.mul(nk).mul(S.oneMinus()))).add(vec3(v.x.mul(flat).mul(nk), v.y.mul(-nk).mul(flat.oneMinus()), v.y.mul(flat).mul(nk)).mul(S.oneMinus())), 0)).xyz.normalize(); return m;
}
// Yer: ayaqla tapdanmış qar; ocaq yananda əriyir, altından yaş daş çıxır
export function ground(t) {
  const m = new THREE.MeshStandardNodeMaterial(), q = P.xz.div(3.4), c = texture(t.d, q).rgb.mul(2.6), v = texture(t.n, q).xy.mul(2).sub(1), path = attribute('path', 'float'), n1 = mx_noise_float(P.xz.mul(2.1)), n2 = mx_noise_float(P.xz.mul(9)), k = melted(), bare = max(k, smoothstep(0.55, 0.95, path.add(n1.mul(0.3)).add(n2.mul(0.12))).mul(0.5));
  const G = attribute('normal', 'vec3'), sn = vec3(n1.mul(0.08).add(mx_noise_float(P.xz.mul(23)).mul(0.07)).add(n2.mul(0.05)), 0, mx_noise_float(P.xz.mul(2.7).add(31)).mul(0.08).add(mx_noise_float(P.xz.mul(26).add(9)).mul(0.07))), puddle = smoothstep(-0.05, 0.3, mx_noise_float(P.xz.mul(0.8).add(7))).mul(k);
  const spark = step(0.9965, hash(P.x.mul(90).floor().add(P.z.mul(90).floor().mul(977)))).mul(bare.oneMinus());
  m.colorNode = vec4(mix(snowCol.mul(mix(float(1), float(0.62), path)).mul(n1.mul(0.08).add(1)), c.mul(0.13).mul(puddle.mul(-0.55).add(1)), bare), 1); m.roughnessNode = mix(mix(float(0.9), float(0.2), spark), mix(float(0.42), float(0.05), puddle), bare); m.metalnessNode = float(0);
  m.normalNode = cameraViewMatrix.mul(vec4(G.add(sn.mul(bare.oneMinus())).add(vec3(v.x, 0, v.y).mul(bare).mul(puddle.oneMinus())), 0)).xyz.normalize(); return m;
}
export const plain = (color, o = {}) => new THREE.MeshStandardNodeMaterial({ color, roughness: 0.8, side: THREE.DoubleSide, ...o });

// Şüşəsiz qara pəncərə, bir neçəsinin dərinliyində zəif köz işığı
export function windowMat() { const m = new THREE.MeshStandardNodeMaterial({ color: 0x05070a, roughness: 0.6 }), id = P.div(vec3(3.4, 3.4, 3.4)).floor(), h = hash(id.x.add(id.y.mul(57)).add(id.z.mul(131)).add(4000)); m.emissiveNode = vec3(1, 0.34, 0.08).mul(step(h, U.lit)).mul(sin(U.t.mul(2.3).add(h.mul(900))).mul(0.25).add(0.75)).mul(0.9); return m; }
// Köz: içindən yanan çatlaqlar
export function emberMat(heat) { const m = new THREE.MeshStandardNodeMaterial({ color: 0x14100e, roughness: 0.95 }), p = P.mul(21), n = abs(mx_noise_float(p)).oneMinus(), n2 = mx_noise_float(P.mul(9).add(vec3(0, U.t.mul(0.25), 0))).mul(0.5).add(0.5), k = pow(n, 8).mul(n2.mul(1.5).add(0.25)).mul(heat); m.emissiveNode = mix(vec3(0.9, 0.06, 0.008), vec3(1, 0.36, 0.06), k.clamp(0, 1)).mul(k).mul(5.5); return m; }

// Səma və sönən günəş
export function sky() {
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false, fog: false }), d = positionLocal.normalize(), a = dot(d, U.sun).clamp(-1, 1).acos(), R = 0.115, L = U.life, up = d.y.max(0);
  const day = mix(vec3(0.95, 0.5, 0.24), vec3(0.16, 0.3, 0.5), smoothstep(0, 0.45, up)), night = mix(vec3(0.018, 0.032, 0.052), vec3(0.003, 0.006, 0.013), smoothstep(0, 0.5, up)), clouds = smoothstep(-0.15, 0.75, mx_noise_float(vec3(d.x.div(up.add(0.16)).mul(1.3), d.z.div(up.add(0.16)).mul(1.3), U.t.mul(0.012))).add(mx_noise_float(vec3(d.x.div(up.add(0.16)).mul(3.7), d.z.div(up.add(0.16)).mul(3.7), 3)).mul(0.45)));
  const disc = smoothstep(R, R * 0.975, a), s = d.sub(U.sun).mul(24), cr = abs(mx_noise_float(s.mul(0.75))).oneMinus(), cr2 = abs(mx_noise_float(s.mul(2.1).add(9))).oneMinus(), vein = pow(cr, 13).add(pow(cr2, 16).mul(0.35)).mul(mx_noise_float(s.mul(0.4).add(U.t.mul(0.05))).mul(0.6).add(0.55)), limb = smoothstep(R * 0.55, R, a);
  const dead = vec3(0.006, 0.006, 0.008).add(vec3(1, 0.13, 0.02).mul(vein).mul(1.15)), live = vec3(1, 0.75, 0.42).mul(9), halo = pow(max(float(1).sub(a.div(1.2)), 0), 7), rim = smoothstep(R * 1.35, R, a).mul(disc.oneMinus());
  let c = mix(night, day, L).mul(mix(float(1), float(1.7), clouds.mul(0.6))); c = c.add(vec3(1, 0.5, 0.2).mul(halo).mul(L.mul(1.6))).add(vec3(0.7, 0.09, 0.02).mul(rim).mul(L.oneMinus()).mul(0.3)).add(vec3(0.3, 0.05, 0.02).mul(halo).mul(L.oneMinus()).mul(0.16));
  const eaten = smoothstep(-0.1, 0.1, mx_noise_float(s.mul(0.55)).mul(0.5).add(L.mul(1.5)).sub(0.7)); c = mix(c, mix(dead, live, eaten.mul(L)).mul(limb.mul(-0.25).add(1)), disc.mul(mix(clouds.mul(-0.55).add(1), float(1), L)));
  const st = d.mul(210).floor(), star = step(0.9982, hash(st.x.add(500).add(st.y.add(500).mul(1009)).add(st.z.add(500).mul(9176)))); c = c.add(vec3(0.5, 0.6, 0.8).mul(star).mul(smoothstep(0.1, 0.5, up)).mul(L.oneMinus()).mul(clouds.oneMinus()).mul(disc.oneMinus()).mul(0.4));
  m.colorNode = vec4(c, 1); const o = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), m); o.frustumCulled = false; o.renderOrder = -10; return o;
}
export function fogNode() { const D = positionView.length(), k = float(1).sub(D.mul(U.dens).mul(D.mul(U.dens)).negate().exp()), near = pow(float(1).sub(P.sub(U.glow).length().div(75)).clamp(0, 1), 2.8); return fog(U.fog.add(vec3(0.46, 0.115, 0.018).mul(near).mul(U.glowK)), k); }

// Qar: kameranın ətrafındakı qutuda sonsuz yağır, evin içinə düşmür
export function snowfall(count = 7000) {
  const m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, fog: false }), i = float(instanceIndex), B = vec3(34, 17, 34), r = vec3(hash(i), hash(i.add(11111)), hash(i.add(22222))), sp = hash(i.add(33333)), w = U.t.mul(U.wind), sway = vec3(sin(U.t.mul(sp.add(0.6)).add(i)).mul(0.35), 0, sin(U.t.mul(sp.mul(0.7).add(0.5)).add(i.mul(1.7))).mul(0.35));
  const raw = r.mul(B).add(vec3(w.mul(0.9), U.t.mul(sp.mul(0.9).add(0.8)).negate(), w.mul(0.35))).add(sway), p = mod(raw.sub(cameraPosition).add(B.mul(0.5)), B).sub(B.mul(0.5)).add(cameraPosition), D = p.sub(cameraPosition).length();
  const room = step(-11, p.x).mul(step(p.x, -4.9)).mul(step(p.y, 3.3)).mul(step(-4.1, p.z)).mul(step(p.z, 1.6)); m.positionNode = p; m.scaleNode = vec2(sp.mul(0.022).add(0.014)).mul(step(hash(i.add(44444)), U.fall)).mul(room.oneMinus());
  const e = uv().sub(0.5).length(), warm = pow(float(1).sub(p.sub(U.glow).length().div(70)).clamp(0, 1), 2).mul(U.glowK); m.colorNode = vec4(mix(vec3(0.3, 0.36, 0.46), vec3(1, 0.42, 0.14), warm.mul(1.2).clamp(0, 1)), smoothstep(0.5, 0.08, e).mul(smoothstep(1, 3.2, D)).mul(0.8)); const s = new THREE.Sprite(m); s.count = count; s.frustumCulled = false; s.renderOrder = 5; return s;
}

// Alov: kameraya baxan lövhələr, forma küylə. Bütün alovlar bir çağırışla çəkilir.
const O = new THREE.Object3D();
export class Fires {
  constructor(scene, max = 72) {
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }), q = uv(), s = hash(instanceIndex).mul(90), x = q.x.sub(0.5).mul(2), y = q.y, tt = U.t;
    const n = mx_noise_float(vec3(x.mul(1.6), y.mul(1.7).sub(tt.mul(1.5)), s)), n2 = mx_noise_float(vec3(x.mul(4.2), y.mul(3.6).sub(tt.mul(2.6)), s.add(20))), X = x.add(n.mul(y.mul(0.75).add(0.05))), w = pow(y.oneMinus().max(0), 0.75).mul(0.62).mul(smoothstep(-0.06, 0.2, y)).add(0.02), d = float(1).sub(abs(X).div(w)), k = smoothstep(0, 0.75, d.add(n2.mul(0.75)).sub(y.mul(0.35))).mul(smoothstep(1, 0.72, y)).mul(smoothstep(0.98, 0.7, abs(x)));
    m.colorNode = vec4(mix(mix(vec3(0.75, 0.05, 0.004), vec3(1, 0.27, 0.03), smoothstep(0.1, 0.55, k)), vec3(1, 0.66, 0.26), smoothstep(0.55, 1, k)).mul(k).mul(k.mul(3).add(0.7)), 1);
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), m, max); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.list = []; this.max = max; scene.add(this.mesh);
    const g = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }); this.at = Array.from({ length: 24 }, () => new THREE.Vector4(0, -99, 0, 0)); const src = uniformArray(this.at), i = float(instanceIndex), S = src.element(instanceIndex.mod(24)), h1 = hash(i.add(7)), h2 = hash(i.add(777)), h3 = hash(i.add(7777)), a = fract(U.t.mul(h1.mul(0.35).add(0.22)).add(h2)); // qığılcımlar
    g.positionNode = S.xyz.add(vec3(sin(i.mul(12.9)).mul(0.35).add(sin(U.t.mul(1.7).add(i)).mul(a).mul(0.5)), a.mul(h3.mul(2.4).add(1.6)), sin(i.mul(78.2)).mul(0.35).add(sin(U.t.mul(1.3).add(i.mul(2))).mul(a).mul(0.5))).mul(S.w)); g.scaleNode = vec2(h3.mul(0.016).add(0.01)).mul(a.oneMinus()).mul(S.w.sqrt()).mul(step(0.001, S.w)); g.colorNode = vec4(vec3(1, 0.36, 0.07).mul(5).mul(a.oneMinus()), smoothstep(0.5, 0.1, uv().sub(0.5).length()).mul(smoothstep(0.8, 2.6, S.xyz.sub(cameraPosition).length()))); this.sparks = new THREE.Sprite(g); this.sparks.count = 700; this.sparks.frustumCulled = false; this.sparks.renderOrder = 6; scene.add(this.sparks);
    const h = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }); const H = src.element(instanceIndex); h.positionNode = H.xyz.add(vec3(0, H.w.mul(0.55), 0)); h.scaleNode = vec2(H.w.mul(6)); h.colorNode = vec4(vec3(1, 0.3, 0.06).mul(pow(smoothstep(0.5, 0, uv().sub(0.5).length()), 3)).mul(0.13).mul(smoothstep(1.5, 9, H.xyz.sub(cameraPosition).length())), 1); this.halo = new THREE.Sprite(h); this.halo.count = 24; this.halo.frustumCulled = false; this.halo.renderOrder = 7; scene.add(this.halo); // dumanda işıq dairəsi
  }
  add(x, y, z, size, wide = 0.7) { const f = { x, y, z, size, wide, k: 1 }; this.list.push(f); return f; }
  update(cam) { let n = 0; for (const f of this.list) { const s = f.size * f.k; if (n >= this.max) break; O.position.set(f.x, f.y, f.z); O.rotation.set(0, Math.atan2(cam.position.x - f.x, cam.position.z - f.z), 0); O.scale.set(Math.max(1e-4, s * f.wide), Math.max(1e-4, s), 1); O.updateMatrix(); this.mesh.setMatrixAt(n++, O.matrix); } this.mesh.count = this.max; O.scale.set(1e-5, 1e-5, 1e-5); O.updateMatrix(); for (; n < this.max; n++) this.mesh.setMatrixAt(n, O.matrix); this.mesh.instanceMatrix.needsUpdate = true;
    const L = this.list.filter((f) => f.k * f.size > 0.02).sort((a, b) => Math.hypot(a.x - cam.position.x, a.z - cam.position.z) - Math.hypot(b.x - cam.position.x, b.z - cam.position.z)); this.at.forEach((v, i) => { const f = L[i]; f ? v.set(f.x, f.y, f.z, f.size * f.k) : v.set(0, -99, 0, 0); }); }
}

export async function renderer(el) {
  const q = new URLSearchParams(location.search), r = new THREE.WebGPURenderer({ antialias: false, powerPreference: 'high-performance', forceWebGL: q.has('webgl') }); await r.init(); r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; el.append(r.domElement);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, 0.08, 2000), post = new THREE.PostProcessing(r); post.outputColorTransform = false; scene.fogNode = fogNode();
  const p = pass(scene, camera); p.setMRT(mrt({ output, normal: directionToColor(normalView) })); p.getTexture('normal').type = THREE.UnsignedByteType; const nt = p.getTextureNode('normal'), depth = p.getTextureNode('depth'), normal = sample((u) => colorToDirection(nt.sample(u))), g = ao(depth, normal, camera); g.radius.value = 0.7; g.samples.value = 8; g.resolutionScale = 0.5; g.scale.value = 1.15;
  const c = p.getTextureNode('output'), far = smoothstep(40, 14, p.getViewZNode().negate()), lit = min(c.rgb.mul(mix(float(1), g.getTextureNode().r, far.mul(0.75))), vec3(30)), src = convertToTexture(vec4(lit.mul(U.expo), 1)), b = bloom(src, 0.5, 0.75, 0.75);
  const o = renderOutput(src.add(b)).rgb.clamp(0, 1), l = luminance(o), tone = mix(vec3(l), o, 1.12).mul(mix(vec3(0.9, 1, 1.12), vec3(1.05, 0.99, 0.92), smoothstep(0.04, 0.5, l))), d = screenUV.sub(0.5), vg = smoothstep(1.0, 0.28, d.length()).mul(0.42).add(0.58), grain = fract(sin(dot(screenUV.add(fract(time)), vec2(127.1, 311.7))).mul(43758.5453)).sub(0.5).mul(0.03);
  const fr = smoothstep(0.62, 0.2, min(min(screenUV.x, screenUV.x.oneMinus()).mul(2.2), min(screenUV.y, screenUV.y.oneMinus()).mul(2.4)).add(mx_noise_float(screenUV.mul(vec2(9, 5))).mul(0.16)).add(abs(mx_noise_float(screenUV.mul(vec2(46, 26)))).mul(0.14)).add(U.cold.oneMinus().mul(0.95))); // donanda ekranın kənarları buzlanır
  const full = vec4(mix(tone.mul(vg), vec3(0.5, 0.63, 0.76).mul(abs(mx_noise_float(screenUV.mul(vec2(80, 45)))).mul(0.5).add(0.55)), fr.mul(0.62)).add(grain).mul(U.fade), 1); post.outputNode = smaa(full);
  let k = 1, t0 = 0, sum = 0, n = 0, hold = 0; const size = () => { r.setPixelRatio(Math.min(devicePixelRatio, Math.sqrt(4.2e6 / (innerWidth * innerHeight))) * k); r.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }; addEventListener('resize', size); size();
  const tune = () => { const t = performance.now(), e = t - t0; t0 = t; if (e > 250 || document.hidden) return; sum += e; if (++n < 80) return; const ms = sum / n; sum = n = 0; if (hold-- > 0) return; if (ms > 20 && k > 0.55) { k *= 0.86; hold = 2; size(); } }; // ləng kompüterdə dəqiqlik özü azalır
  return { r, scene, camera, draw: () => { tune(); post.render(); } };
}
