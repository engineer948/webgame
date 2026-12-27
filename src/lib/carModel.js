// Maşınlar: assets/cars-dakı açıq lisenziyalı modellər (mənbələr CREDITS.md-də, çevirici tools/cars.mjs-də).
// Yeni maşın üçün modeli çevir və TYPES-a bir sətir əlavə et.
import * as THREE from 'three';
import { attribute, uniform, vec3 } from 'three/tsl';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { finish, merge, tube, ball, partsMaterial } from './shape.js';
export const RIDE = 0.62;       // kuzov mərkəzinin yerdən hündürlüyü
export const MAN_SCALE = 1.7;   // personajı real boya gətirir
// l, w, belt, roof, cab: toqquşma qutuları; axle, track, r: təkərlər; head: sürücünün başı, hand: sükan [y, z]
export const TYPES = {
  classic: { model: 'classic', name: 'Xəzri Köhnə 67', l: 4.6, w: 1.95, belt: 1.2, roof: 1.85, cab: [0, 0.45, -1.9], axle: [1.429, -1.191], track: [0.784, 0.784], r: 0.39, power: 0.74, top: 0.78, head: [0.36, 1.45, -0.02], hand: [1.14, 0.42] },
  hatch: { model: 'hatch', name: 'Xəzri Şəhər', l: 4.5, w: 1.86, belt: 0.98, roof: 1.5, cab: [0, 0.4, -1.3], axle: [1.29, -1.493], track: [0.787, 0.787], r: 0.316, power: 0.9, top: 0.88, head: [0.37, 1.2, -0.1], hand: [0.97, 0.42] },
  sedan: { model: 'sedan', name: 'Xəzri Biznes', l: 4.95, w: 1.9, belt: 1.0, roof: 1.49, cab: [0, 0.45, -1.2], axle: [1.575, -1.341], track: [0.817, 0.817], r: 0.344, power: 1, top: 1, head: [0.38, 1.2, 0.05], hand: [0.96, 0.55] },
  suv: { model: 'suv', name: 'Xəzri Pikap', l: 5.4, w: 2.05, belt: 1.35, roof: 2.0, cab: [0, 0.75, -0.45], axle: [1.66, -1.864], track: [0.882, 0.882], r: 0.448, power: 0.95, top: 0.92, head: [0.42, 1.74, 0.08], hand: [1.33, 0.62] },
  tuner: { model: 'tuner', name: 'Gilavar GT 96', l: 4.45, w: 1.8, belt: 0.95, roof: 1.4, cab: [0, 0.35, -1.05], axle: [1.354, -1.236], track: [0.74, 0.74], r: 0.312, power: 1.2, top: 1.1, head: [0.35, 1.14, -0.12], hand: [0.9, 0.36] },
  coupe: { model: 'coupe', name: 'Gilavar Drift', l: 4.35, w: 1.98, belt: 0.85, roof: 1.14, cab: [0, 0.6, -0.75], axle: [1.487, -1.314], track: [0.9, 0.9], r: 0.303, power: 1.28, top: 1.15, head: [0.38, 0.93, 0.18], hand: [0.7, 0.86] },
  super: { model: 'super', name: 'Gilavar V12', l: 4.55, w: 2.05, belt: 0.8, roof: 1.13, cab: [0, 0.6, -0.8], axle: [1.217, -1.415], track: [0.801, 0.88], r: 0.357, power: 1.55, top: 1.32, head: [0.36, 0.9, 0.0], hand: [0.72, 0.48] },
};
TYPES.cab = { ...TYPES.sedan, name: 'Taksi', power: 0.92, top: 0.9, sign: true };
TYPES.police = { ...TYPES.sedan, name: 'Polis', power: 1.12, top: 1.08, police: true };
const store = {}, fbx = (g, m) => { // sıxılmış atributları adi ədədlərə açır
  const o = new THREE.BufferGeometry(), v = new THREE.Vector3(), n = g.attributes.position.count, arr = (a, k, f) => { const q = new Float32Array(n * k); for (let i = 0; i < n; i++) f(a, i, q); return new THREE.BufferAttribute(q, k); }, nm = new THREE.Matrix3().getNormalMatrix(m), at = g.attributes;
  o.setAttribute('position', arr(at.position, 3, (a, i, q) => v.fromBufferAttribute(a, i).applyMatrix4(m).toArray(q, i * 3))); o.setAttribute('normal', arr(at.normal, 3, (a, i, q) => v.fromBufferAttribute(a, i).applyMatrix3(nm).normalize().toArray(q, i * 3)));
  if (at.uv) o.setAttribute(at.color ? 'mr' : 'uv', arr(at.uv, 2, (a, i, q) => { q[i * 2] = a.getX(i); q[i * 2 + 1] = a.getY(i); })); if (at.color) o.setAttribute('color', arr(at.color, 3, (a, i, q) => { q[i * 3] = a.getX(i); q[i * 3 + 1] = a.getY(i); q[i * 3 + 2] = a.getZ(i); })); o.setIndex(g.index); return o;
};
const night = { head: uniform(0.4), tail: uniform(0.3), brake: uniform(5) }, glow = (k, tint) => { const m = partsMaterial(), c = attribute('color', 'vec3'); m.emissiveNode = c.mul(0.65).add(0.35).mul(vec3(...tint)).mul(night[k]); return m; }, HEAD = [1, 0.9, 0.72], TAIL = [1, 0.05, 0.03];
const mats = { parts: partsMaterial(), head: glow('head', HEAD), tail: glow('tail', TAIL), brake: glow('brake', TAIL), glass: new THREE.MeshPhysicalMaterial({ color: 0x0a1014, metalness: 0.55, roughness: 0.045, side: THREE.DoubleSide }), clear: new THREE.MeshPhysicalMaterial({ color: 0x1a262c, metalness: 0.3, roughness: 0.04, transparent: true, opacity: 0.4 }), lens: new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.03, transparent: true, opacity: 0.14 }), red: new THREE.MeshStandardMaterial({ color: 0x7a0a10, emissive: 0xff1020 }), blue: new THREE.MeshStandardMaterial({ color: 0x0a1c7a, emissive: 0x1040ff }), sign: new THREE.MeshStandardMaterial({ color: 0xffd24a, emissive: 0xffb020, roughness: 0.4 }), stripe: new THREE.MeshPhysicalMaterial({ color: 0x1746b8, roughness: 0.35, clearcoat: 1 }) }, paints = new Map(), glowing = [];

export async function loadCars() {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), names = [...new Set(Object.values(TYPES).map((t) => t.model))];
  await Promise.all(names.map(async (id) => {
    const g = await loader.loadAsync(`assets/cars/${id}.glb`), L = (store[id] = { b: [[], [], []], w: [[], [], []], d: {}, tex: {}, top: g.scene.userData.top ?? 1.5 }); g.scene.updateMatrixWorld(true);
    g.scene.traverse((o) => { if (!o.isMesh) return; const box = /^[bwd]/.test(o.name) && g.parser.associations.get(o)?.nodes !== undefined ? o : o.parent, n = box.name, [role, tex] = o.material.name.split('|'), geo = fbx(o.geometry, o.matrixWorld);
      if (n[0] === 'd') { L.d[n.slice(1)] = geo; return; } if (tex) L.tex[role + tex] ??= textured(role, o.material); L[n[0]][+n[1]].push({ geo, role, tex: tex && role + tex }); });
  }));
}
function textured(role, s) { // toxuması olan hissə; işıqlar öz toxuması ilə yanır
  const make = (k, tint) => { const m = new THREE.MeshStandardMaterial({ map: s.map, color: s.color, normalMap: s.normalMap, metalnessMap: s.metalnessMap, roughnessMap: s.roughnessMap, metalness: s.metalness, roughness: s.roughness, alphaTest: s.alphaTest, side: THREE.DoubleSide }); if (s.map) s.map.anisotropy = 8; if (k) { m.emissiveMap = s.map; m.emissive.setRGB(...tint); glowing.push([m, k]); } return m; };
  return role === 'head' ? { on: make('head', HEAD) } : role === 'tail' ? { on: make('tail', TAIL), brake: make('brake', TAIL) } : { on: make() };
}

// Yazılar və nişanlar bizimdir: real marka yoxdur
const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t; }, word = (g, s, x, y, size, c) => { g.fillStyle = c; g.font = `800 ${size}px system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y); }, made = {}, once = (k, f) => (made[k] ??= f());
const decal = (k, text, fg, bg) => once(k, () => { const t = canvas(512, 128, (g) => { if (bg) { g.fillStyle = bg; g.fillRect(0, 0, 512, 128); } word(g, text, 256, 70, 104, fg); }); return new THREE.MeshStandardMaterial({ map: t, alphaTest: bg ? 0 : 0.5, roughness: 0.4, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: bg ? t : null, emissiveIntensity: 0 }); });
const badge = () => once('badge', () => new THREE.MeshStandardMaterial({ metalness: 0.75, roughness: 0.25, alphaTest: 0.5, side: THREE.DoubleSide, map: canvas(256, 256, (g) => { const disc = (r, c) => { g.fillStyle = c; g.beginPath(); g.arc(128, 128, r, 0, 7); g.fill(); }; disc(124, '#e8ecef'); disc(106, '#10243f'); g.fillStyle = '#f4f6f8'; for (const s of [-1, 0, 1]) { g.beginPath(); const x = 128 + s * 44, h = s ? 84 : 126; g.moveTo(x, 196); g.bezierCurveTo(x - 34, 186, x - 26, 196 - h * 0.55, x + s * -6, 196 - h); g.bezierCurveTo(x + 26, 196 - h * 0.55, x + 34, 186, x, 196); g.fill(); } }) })); // üç alov qülləsi
const PLATES = ['10-XZ-967', '90-GL-055', '10-BK-777', '77-AB-196', '99-OD-010', '10-QZ-412'], plate = (i) => once('plate' + i, () => new THREE.MeshStandardMaterial({ roughness: 0.45, side: THREE.DoubleSide, map: canvas(512, 112, (g) => { g.fillStyle = '#111'; g.fillRect(0, 0, 512, 112); g.fillStyle = '#f6f6f2'; g.fillRect(5, 5, 502, 102); ['#0092bc', '#e4002b', '#00af66'].forEach((c, k) => { g.fillStyle = c; g.fillRect(16, 20 + k * 12, 44, 12); }); word(g, 'AZ', 38, 78, 28, '#111'); word(g, PLATES[i], 288, 60, 84, '#111'); }) }));

export const flash = (t) => { const a = Math.floor(t * 7) % 2; mats.red.emissiveIntensity = a ? 14 : 0.3; mats.blue.emissiveIntensity = a ? 0.3 : 16; };
export const setLights = (n) => { if (made.taxi) made.taxi.emissiveIntensity = 0.15 + n * 1.6; night.head.value = 0.25 + n * 6; night.tail.value = 0.2 + n * 2.2; for (const [m, k] of glowing) m.emissiveIntensity = k === 'brake' ? 7 : night[k].value * 1.4; };
const paint = (c) => { if (!paints.has(c)) paints.set(c, new THREE.MeshPhysicalMaterial({ color: c, metalness: 0.3, roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.03, side: THREE.DoubleSide })); return paints.get(c); };

function driver(t) { return once('man' + t.model, () => { // sürücü: şüşədən görünür
  const P = [], dv = (g, c, r = 0.7) => P.push(finish(g, c, 0, r)), [sx, hy, dz] = t.head, [wy, wz] = t.hand, SK = 0xd9a07a, CL = 0x23252b;
  dv(ball(0.082, 0.112, 0.098, sx, hy, dz, 40, 30), SK, 0.55); dv(new THREE.SphereGeometry(0.1, 36, 20, 0, Math.PI * 2, 0, 1.75).scale(0.95, 1.12, 1.06).rotateX(-0.4).translate(sx, hy + 0.018, dz - 0.008), 0x17120f, 0.8); dv(ball(0.013, 0.024, 0.02, sx, hy - 0.012, dz + 0.1, 16, 12), SK, 0.55);
  for (const e of [1, -1]) { dv(ball(0.014, 0.009, 0.008, sx + e * 0.034, hy + 0.018, dz + 0.087, 14, 10), 0xf7f5f0, 0.2); dv(ball(0.007, 0.008, 0.005, sx + e * 0.034, hy + 0.018, dz + 0.094, 12, 10), 0x1a100a, 0.1); dv(ball(0.013, 0.027, 0.02, sx + e * 0.084, hy, dz - 0.005, 14, 12), SK, 0.55);
    const hand = [sx + e * 0.15, wy, wz]; dv(tube([[sx + e * 0.18, hy - 0.24, dz - 0.02], [sx + e * 0.25, Math.min(wy, hy - 0.38), (dz + wz) / 2 - 0.03], hand], 0.042, 24, 18), CL, 0.85); dv(ball(0.036, 0.042, 0.045, ...hand, 18, 14), SK, 0.55); }
  dv(tube([[sx, hy - 0.17, dz - 0.02], [sx, hy - 0.06, dz]], 0.047, 8, 20), SK, 0.55); dv(ball(0.2, 0.13, 0.11, sx, hy - 0.27, dz - 0.03, 32, 20), CL, 0.85); dv(ball(0.17, 0.22, 0.12, sx, hy - 0.42, dz - 0.03, 32, 20), CL, 0.85); return merge(P); }); }

export function wheelSpots(id) { const t = TYPES[id]; return [[1, 0], [-1, 0], [1, 1], [-1, 1]].map(([s, a]) => ({ x: s * t.track[a], y: t.r - RIDE, z: t.axle[a], front: a === 0 })); }
export function buildCar(id, color) {
  const t = TYPES[id], S = store[t.model], group = new THREE.Group(), shell = new THREE.Group(), wheels = [], tails = [], no = Math.floor(Math.random() * PLATES.length); shell.position.y = -RIDE; group.add(shell); let brake = false, level = -1, driving = false;
  const mesh = (to, g, m, cast) => { const o = new THREE.Mesh(g, m); o.castShadow = !!cast; o.receiveShadow = true; to.add(o); return o; }, lamp = (o) => { const x = S.tex[o.userData.tex]; o.material = x ? (brake ? x.brake : x.on) : brake ? mats.brake : mats.tail; };
  const part = (to, p, l) => { const o = mesh(to, p.geo, p.tex ? S.tex[p.tex].on : p.role === 'paint' ? paint(color) : p.role === 'glass' ? (l === 2 ? mats.clear : mats.glass) : mats[p.role], p.role === 'paint' || to.userData.wheel); if (p.role === 'tail') { o.userData.tex = p.tex; tails.push(o); lamp(o); } };
  const body = [], extra = new THREE.Group(); shell.add(extra); // nömrə və nişan orta məsafədən görünür
  mesh(extra, S.d.plateF, plate(no)); mesh(extra, S.d.plateR, plate(no)); mesh(extra, S.d.badgeF, badge()); mesh(extra, S.d.badgeR, badge());
  const T = S.top, mid = (t.cab[1] + t.cab[2]) / 2;
  if (t.police) { for (const s of 'LR') { mesh(shell, S.d['stripe' + s], mats.stripe); mesh(shell, S.d['text' + s], decal('police', 'POLİS', '#ffffff')); } mesh(shell, S.d.textH, decal('policeDark', 'POLİS', '#1746b8')); mesh(shell, new THREE.BoxGeometry(1.2, 0.05, 0.22).translate(0, T + 0.045, mid), mats.glass); for (const s of [1, -1]) mesh(shell, new THREE.CapsuleGeometry(0.06, 0.44, 10, 28).rotateZ(Math.PI / 2).translate(s * 0.31, T + 0.12, mid), s > 0 ? mats.red : mats.blue); }
  if (t.sign) { mesh(shell, new THREE.CapsuleGeometry(0.09, 0.42, 10, 32).rotateZ(Math.PI / 2).scale(1, 1, 0.8).translate(0, T + 0.1, mid), mats.sign); for (const s of [1, -1]) mesh(shell, new THREE.PlaneGeometry(0.42, 0.105).rotateY(s > 0 ? 0 : Math.PI).translate(0, T + 0.1, mid + s * 0.075), decal('taxi', 'TAKSİ', '#1b1b1b', '#ffcf3f')); }
  const man = mesh(shell, driver(t), mats.parts), sets = wheelSpots(id).map((s) => { const w = new THREE.Group(); w.position.set(s.x, s.y, s.z); group.add(w); wheels.push(w); return []; }); man.visible = false;
  const setDetail = (l) => { if (l === level) return; level = l;
    if (!body[l]) { body[l] = new THREE.Group(); shell.add(body[l]); for (const p of S.b[l]) part(body[l], p, l); sets.forEach((q, i) => { q[l] = new THREE.Group(); q[l].userData.wheel = true; q[l].scale.x = i % 2 ? -1 : 1; wheels[i].add(q[l]); for (const p of S.w[l]) part(q[l], p, l); }); }
    body.forEach((g, i) => (g.visible = i === l)); for (const q of sets) q.forEach((g, i) => (g.visible = i === l)); extra.visible = l > 0; man.visible = driving && l === 2; };
  setDetail(1);
  return { group, wheels, type: id, color, setDetail, setDriver: (on) => { if (on !== driving) { driving = on; man.visible = on && level === 2; } }, setBrake: (on) => { if (on !== brake) { brake = on; tails.forEach(lamp); } } };
}
