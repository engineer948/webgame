// Adamlar: MakeHuman bədənləri (CC0) + Quaternius animasiyaları (CC0). Skeletin bütün sümükləri duruşda sıfır dönmə ilədir,
// ona görə eyni kliplər hər boya və hər bədənə, oyunda yaradılan personaja da uyğun gəlir.
import * as THREE from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { attribute, texture, uv, mix, vec3, vec4, float, normalView, positionViewDirection, dot, step, pow, max, uniform, clamp, smoothstep } from 'three/tsl';
import { MakeHuman } from './makehuman.js';
const CAST = 12, COPS = 2, bodies = []; let CLIPS = null, kit = null;
export const gunzip = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); };
function material(map) {
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, alphaTest: 0.38 }), t = texture(map, uv()), part = attribute('part', 'vec2'), skin = step(0.5, part.y).mul(step(part.y, 1.5)).mul(step(0.2, part.x)), rim = pow(float(1).sub(max(dot(normalView, positionViewDirection), 0)), 2.5);
  const body = clamp(part.y.sub(3), 0, 1), skinTone = uniform(map.userData.skin ?? new THREE.Color(0xc99a80)), inner = smoothstep(0.45, 0.55, body), lum = dot(t.rgb, vec3(0.3, 0.59, 0.11)), cami = mix(t.rgb.mul(0.45), vec3(0.72, 0.7, 0.68), smoothstep(0.35, 0.6, lum)); // nazik parça: qolda, çiyində və beldə dəri, sinədə altdakı mayka görünür; kənara baxanda parça sıxlaşır
  const sheer = mix(mix(skinTone, cami, inner), t.rgb, clamp(rim.mul(0.6).add(mix(0.72, 0.4, smoothstep(0.05, 0.4, lum))), 0, 0.95));
  m.colorNode = vec4(mix(mix(t.rgb, t.rgb.mul(vec3(1.12, 0.93, 0.86)), rim.mul(skin)), sheer, step(2.5, part.y)), t.a); m.roughnessNode = part.x; m.metalnessNode = float(0); return m; // dərinin kənarı işıqda qızarır
}
function pack({ pos, nor, uv: uvs, joints, weights, part }, lods, bones, info, map) {
  const A = { position: new THREE.BufferAttribute(pos, 3), normal: new THREE.BufferAttribute(nor, 3), uv: new THREE.BufferAttribute(uvs, 2), skinIndex: new THREE.BufferAttribute(Uint16Array.from(joints), 4), skinWeight: new THREE.BufferAttribute(weights, 4, true), part: new THREE.BufferAttribute(Float32Array.from(part, (x, i) => (i % 2 ? x : x / 255)), 2) };
  const geos = lods.map((l) => { const g = new THREE.BufferGeometry(); for (const k in A) g.setAttribute(k, A[k]); g.setIndex(new THREE.BufferAttribute(l, 1)); return g; }); while (geos.length < 3) geos.push(geos[0]);
  const hip = bones[0][2], clips = CLIPS.map((c) => { const p = c.hips.slice(); for (let i = 0; i < p.length; i += 3) { p[i] = hip[0] + p[i] * hip[1]; p[i + 1] *= hip[1]; p[i + 2] = hip[2] + p[i + 2] * hip[1]; } return new THREE.AnimationClip(c.name, c.time, [...c.tracks, new THREE.VectorKeyframeTrack('Hips.position', c.times, p)]); });
  return { geos, bones, clips, mat: material(map), ...info };
}
async function load(i) {
  const [b, map] = await Promise.all([gunzip(`assets/people/${i}.bin`), new THREE.TextureLoader().loadAsync(`assets/people/${i}.webp`), MeshoptDecoder.ready]), n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); let o = 4 + n;
  const v = new Uint8Array(h.count * 24); MeshoptDecoder.decodeVertexBuffer(v, h.count, 24, new Uint8Array(b, o, h.vert)); o += h.vert; const lods = h.lods.map(([c, s]) => { const x = new Uint8Array(c * 4); MeshoptDecoder.decodeIndexBuffer(x, c, 4, new Uint8Array(b, o, s)); o += s; return new Uint32Array(x.buffer); });
  const u = new Uint16Array(v.buffer), s8 = new Int8Array(v.buffer), N = h.count, m = { pos: new Float32Array(N * 3), nor: new Float32Array(N * 3), uv: new Float32Array(N * 2), joints: new Uint8Array(N * 4), weights: new Uint8Array(N * 4), part: new Uint8Array(N * 2) };
  for (let i = 0; i < N; i++) { for (let k = 0; k < 3; k++) { m.pos[i * 3 + k] = h.lo[k] + (u[i * 12 + k] / 65535) * h.span; m.nor[i * 3 + k] = s8[i * 24 + 8 + k] / 127; } for (let k = 0; k < 2; k++) { m.uv[i * 2 + k] = u[i * 12 + 6 + k] / 65535; m.part[i * 2 + k] = v[i * 24 + 6 + k]; } for (let k = 0; k < 4; k++) { m.joints[i * 4 + k] = v[i * 24 + 16 + k]; m.weights[i * 4 + k] = v[i * 24 + 20 + k]; } }
  Object.assign(map, { flipY: false, colorSpace: THREE.SRGBColorSpace, anisotropy: 8 }); return pack(m, lods, h.bones, { height: h.height, female: h.female }, map);
}
// Sürmək, sevinmək kimi pozalar: sümüklərin dünya dönmələri dərəcə ilə, qalanı əl ilə qurulub
function pose(names, name, time, keys) {
  const par = CLIPS.parents, E = (r) => new THREE.Quaternion().setFromEuler(new THREE.Euler(...r.map((x) => (x * Math.PI) / 180), 'YXZ')), times = keys.map((k) => k[0] * time), w = keys.map(([, k]) => { const o = names.map(() => null); names.forEach((n, i) => { const p = par[i]; o[i] = k[n] ? E(k[n]) : p < 0 ? new THREE.Quaternion() : o[p].clone(); }); return o; });
  const tracks = names.map((n, i) => { const v = []; for (const o of w) { const q = par[i] < 0 ? o[i] : o[par[i]].clone().invert().multiply(o[i]); v.push(q.x, q.y, q.z, q.w); } return new THREE.QuaternionKeyframeTrack(`${n}.quaternion`, times, v); }), hips = new Float32Array(keys.flatMap(([, k]) => k.at ?? [0, 1, 0])); return { name, time, times, tracks, hips };
}
export async function loadPeople() {
  const [b, first] = [await gunzip('assets/people/clips.bin')], n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), B = h.bones; let o = 4 + n;
  CLIPS = h.clips.map(([name, time, F]) => { const q = new Int16Array(b, o, F * B.length * 4); o += q.byteLength; const hips = new Float32Array(b.slice(o, o + F * 12)); o += F * 12; const times = Float32Array.from({ length: F }, (_, i) => (i / (F - 1)) * time); return { name, time, times, hips, tracks: B.map((k, i) => { const v = new Float32Array(F * 4); for (let f = 0; f < F; f++) for (let c = 0; c < 4; c++) v[f * 4 + c] = q[(f * B.length + i) * 4 + c] / 32767; return new THREE.QuaternionKeyframeTrack(`${k}.quaternion`, times, v); }) }; });
  CLIPS.parents = h.parents; const sit = { at: [0, 0.6, 0], Hips: [-14, 0, 0], Spine2: [-8, 0, 0], Neck: [0, 0, 0], Head: [2, 0, 0], LeftUpLeg: [-78, 8, 4], RightUpLeg: [-78, -8, -4], LeftLeg: [-18, 4, 0], RightLeg: [-18, -4, 0], LeftFoot: [-28, 6, 0], RightFoot: [-28, -6, 0], LeftArm: [-48, 0, -32], RightArm: [-48, 0, 32], LeftForeArm: [-82, -26, -36], RightForeArm: [-82, 26, 36] };
  const up = (a, y) => ({ at: [0, y, 0], LeftArm: [0, 0, 95 + a], LeftForeArm: [-20, 0, 125 + a], RightArm: [0, 0, -95 - a], RightForeArm: [-20, 0, -125 - a], Head: [-8, a, 0], LeftUpLeg: [-4, 0, -4], RightUpLeg: [-4, 0, 4], LeftLeg: [4, 0, -4], RightLeg: [4, 0, 4], LeftFoot: [0, 8, 0], RightFoot: [0, -8, 0] });
  CLIPS.push(pose(B, 'driving', 1, [[0, sit], [1, sit]]), pose(B, 'cheer', 0.9, [[0, up(-14, 0.985)], [0.5, up(16, 1.02)], [1, up(-14, 0.985)]]));
  await Promise.all(Array.from({ length: CAST + COPS }, async (_, i) => { bodies[i] = await load(i); }));
}
// Oyunun içindəki MakeHuman: data yalnız lazım olanda yüklənir
export async function studio() {
  if (kit) return kit; const dir = 'assets/makehuman/', meta = await (await fetch(dir + 'body.json')).json(), pics = new Map();
  const pixels = (f, n) => { if (!pics.has(f)) pics.set(f, (async () => { const r = await fetch(dir + f); if (!r.ok) throw new Error(f); const im = await createImageBitmap(await r.blob()), c = new OffscreenCanvas(n, n), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, n, n); return g.getImageData(0, 0, n, n).data; })()); return pics.get(f); };
  return (kit = await MakeHuman.open(meta, (f) => gunzip(dir + f), pixels));
}
const skinColor = (d) => { const s = [0, 0, 0]; let n = 0; for (let y = 8; y < 1024; y += 16) for (let x = 8; x < 1024; x += 16, n++) for (let k = 0; k < 3; k++) s[k] += d[(y * 2048 + x) * 4 + k]; return new THREE.Color().setRGB(s[0] / n / 255, s[1] / n / 255, s[2] / n / 255, THREE.SRGBColorSpace); }; // şəffaf parçanın altındakı dəri rəngi
export async function makeBody(look, old) { // look → bədən; şəkil dəyişməyibsə, köhnə atlas saxlanır
  const mh = await studio(), m = await mh.build(look), key = JSON.stringify(m.cells); let map = old?.map; if (old?.key !== key) { const a = await mh.atlas(m.cells); map = new THREE.DataTexture(a.data, a.width, a.height); Object.assign(map, { colorSpace: THREE.SRGBColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 8, needsUpdate: true }); map.userData.skin = skinColor(a.data); }
  const b = pack(m, [m.idx], m.bones, { height: m.height, female: m.female, key, map, own: true, tris: m.idx.length / 3 }, map); if (map === old?.map) { b.mat.dispose(); b.mat = old.mat; } return b;
}
export function freeBody(b, next) { b.geos[0].dispose(); if (b.map !== next?.map) { b.map.dispose(); b.mat.dispose(); } }
export const person = (i) => bodies[i % CAST], officer = (i) => bodies[CAST + (i % COPS)];
const seats = new WeakMap();
export function sitter(body, t) { // sürücü pozasında donmuş mesh: baş və əllər maşının ölçüsünə görə qoyulur (iki sümüklü IK)
  let m = seats.get(body); if (!m) seats.set(body, (m = new Map())); if (m.has(t.model)) return m.get(t.model);
  const V = THREE.Vector3, B = body.bones, id = Object.fromEntries(B.map((b, i) => [b[0], i])), rest = B.map((b) => new V(...b[2])), E = (x, y = 0, z = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ')), low = t.roof < 1.2, lean = low ? -0.42 : -0.2, set = { Hips: E(lean), Neck: E(lean * 0.4), Head: E(0), LeftUpLeg: E(-1.45, 0.1), RightUpLeg: E(-1.45, -0.1), LeftLeg: E(-0.75), RightLeg: E(-0.75), LeftFoot: E(-0.6), RightFoot: E(-0.6) }, rot = [], at = [];
  const put = (i) => { const p = B[i][1]; at[i] = p < 0 ? new V() : rest[i].clone().sub(rest[p]).applyQuaternion(rot[p]).add(at[p]); }; B.forEach(([n, p], i) => { rot[i] = set[n] ?? (p < 0 ? E(0) : rot[p]); put(i); });
  const move = new V(t.head[0], t.head[1] - 0.075, t.head[2] - 0.05).sub(at[id.Head]); at.forEach((a) => a.add(move));
  for (const [s, e] of [['Left', 1], ['Right', -1]]) { const a = id[s + 'Arm'], f = id[s + 'ForeArm'], h = id[s + 'Hand'], S = at[a], T = new V(t.head[0] + e * 0.16, t.hand[0] - 0.02, t.hand[1] - 0.07), l1 = rest[f].distanceTo(rest[a]), l2 = rest[h].distanceTo(rest[f]), D = T.clone().sub(S), d = Math.min(D.length(), (l1 + l2) * 0.985); D.normalize(); const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), pole = new V(e * 0.7, -1, -0.1), q = pole.addScaledVector(D, -pole.dot(D)).normalize(), elbow = S.clone().addScaledVector(D, x).addScaledVector(q, Math.sqrt(Math.max(0, l1 * l1 - x * x))), end = S.clone().addScaledVector(D, d);
    rot[a] = new THREE.Quaternion().setFromUnitVectors(rest[f].clone().sub(rest[a]).normalize(), elbow.clone().sub(S).normalize()); rot[f] = new THREE.Quaternion().setFromUnitVectors(rest[h].clone().sub(rest[f]).normalize(), end.clone().sub(elbow).normalize()); at[f] = elbow; at[h] = end; const kids = B.map((b, i) => i).filter((i) => i >= h && (i === h || B[i][0].startsWith(s + 'Hand'))); rot[h] = rot[f].clone().multiply(E(0, 0, 0)); for (const i of kids) if (i !== h) { const p = B[i][1]; rot[i] = rot[p].clone(); put(i); if (/[123]$/.test(B[i][0]) && !/Thumb/.test(B[i][0])) { const k = rest[id[s + 'HandPinky1']].clone().sub(rest[id[s + 'HandIndex1']]).applyQuaternion(rot[h]).normalize(); rot[i].premultiply(new THREE.Quaternion().setFromAxisAngle(k, -e * 0.55)); } } }
  const mats = B.map((_, i) => new THREE.Matrix4().compose(at[i], rot[i], new V(1, 1, 1)).multiply(new THREE.Matrix4().makeTranslation(-rest[i].x, -rest[i].y, -rest[i].z))), src = body.geos[body.own ? 0 : 1], A = src.attributes, n = A.position.count, P = new Float32Array(n * 3), N = new Float32Array(n * 3), v = new V(), o = new V(), w = new V();
  for (let i = 0; i < n; i++) { for (const [a, out, dir] of [[A.position, P, 0], [A.normal, N, 1]]) { v.fromBufferAttribute(a, i); o.set(0, 0, 0); for (let k = 0; k < 4; k++) { const c = A.skinWeight.getComponent(i, k); if (!c) continue; w.copy(v); dir ? w.transformDirection(mats[A.skinIndex.getComponent(i, k)]) : w.applyMatrix4(mats[A.skinIndex.getComponent(i, k)]); o.addScaledVector(w, c); } o.toArray(out, i * 3); } }
  const g = new THREE.BufferGeometry(), I = src.index.array, keep = [], floor = 0.24; for (let i = 0; i < I.length; i += 3) if (P[I[i] * 3 + 1] > floor && P[I[i + 1] * 3 + 1] > floor && P[I[i + 2] * 3 + 1] > floor) keep.push(I[i], I[i + 1], I[i + 2]); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', A.uv); g.setAttribute('part', A.part); g.setIndex(keep); m.set(t.model, g); return g;
}
export class Human {
  constructor(scene, who = 0) { this.root = new THREE.Group(); scene.add(this.root); this.wear(typeof who === 'number' ? bodies[who % CAST] : who); }
  wear(body) {
    this.mixer?.stopAllAction(); this.mesh?.removeFromParent(); this.mesh?.skeleton.dispose(); this.body = body; const bones = body.bones.map(([n]) => Object.assign(new THREE.Bone(), { name: n })), inv = [];
    body.bones.forEach(([, p, at], i) => { const q = p < 0 ? [0, 0, 0] : body.bones[p][2]; bones[i].position.set(at[0] - q[0], at[1] - q[1], at[2] - q[2]); if (p >= 0) bones[p].add(bones[i]); inv.push(new THREE.Matrix4().makeTranslation(-at[0], -at[1], -at[2])); });
    const m = new THREE.SkinnedMesh(body.geos[this.level ?? 1], body.mat); m.add(bones[0]); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.root.add(m); m.bind(new THREE.Skeleton(bones, inv), new THREE.Matrix4()); this.mesh = m; this.bones = bones; this.mixer = new THREE.AnimationMixer(m); const now = this.name; this.name = ''; this.action = null; if (now) this.play(now, 0);
  }
  play(name, fade = 0.2) { if (this.name === name) return; this.name = name; const next = this.mixer.clipAction(this.body.clips.find((c) => c.name === name)); next.reset(); next.setLoop(name === 'die' ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); next.clampWhenFinished = true; if (this.action && fade) { next.fadeIn(fade); this.action.fadeOut(fade); } else this.mixer.stopAllAction(); next.play(); this.action = next; }
  setDetail(l) { if (l !== this.level) { this.level = l; this.mesh.geometry = this.body.geos[l]; this.mesh.castShadow = l > 0; } }
  dispose() { this.mixer.stopAllAction(); this.root.removeFromParent(); this.mesh.skeleton.dispose(); }
}
