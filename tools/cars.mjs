// Açıq lisenziyalı maşın modellərini oyun formatına çevirir: loqolar silinir, hissələr rola görə yığılır,
// 3 detal səviyyəsi, nömrə, nişan və polis yazısı üçün kuzova oturan lövhələr hazırlanır.
// İşlətmək: node tools/cars.mjs <mənbə qovluğu> <çıxış qovluğu> [ad]
// Paketlər: @gltf-transform/core|extensions|functions, meshoptimizer, sharp
import { NodeIO, Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt, textureCompress, prune, dedup } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
const [, , SRC, OUT, ONLY] = process.argv;

// role: paint | parts | glass | head | tail | null (atılır); "inside" yalnız yaxın səviyyədə; tex: toxuması saxlanan materiallar
const crumple = (r, hubs, lift = 0) => ({ up: r, lift, r, hubs, wheel: /^tire_RL$/, skip: /^tire_/, caliper: true });
const CARS = {
  tuner: { file: 'sedan', ...crumple(0.312, [0.74, 1.354, 0.74, -1.236], 0.17), tex: /lights|underbody|interior|tire/, inside: /interior/, plate: [0.33, 0.66], badge: [0.6, 0.86], role: (m, n, c) => (m === 'paint' ? 'paint' : m === 'plate' ? null : m === 'glass' ? 'glass' : m === 'lights' ? (c[2] > 1.4 ? 'head' : c[2] < -1.4 ? 'tail' : 'parts') : 'parts') },
  classic: { file: 'offroad', ...crumple(0.39, [0.784, 1.429, 0.784, -1.191], 0.1), tex: /lights|underbody|trim|interior|tire/, inside: /interior/, plate: [0.52, 0.55], badge: [1.0, 1.0], role: (m, n, c) => (m === 'paint' ? 'paint' : m === 'plate' ? null : m === 'glass' ? 'glass' : m === 'lights' ? (c[2] > 0 ? 'head' : 'tail') : 'parts') },
  super: { file: 'supercar', ...crumple(0.357, [0.801, 1.217, 0.908, -1.415], 0.1), tex: /tire/, plate: [0.3, 0.58], badge: [0.45, 0.72], green: true, role: (m, n) => (m === 'glass' ? 'glass' : /^light_F/.test(n) ? 'head' : /^light_R/.test(n) ? 'tail' : 'paint') },
  sedan: { file: 'hero_v2', ...crumple(0.3436, [0.817, 1.575, 0.817, -1.3405]), tex: /interior|honeycomb|tire/, inside: /interior/, plate: [0.42, 0.78], badge: [0.76, 1.03], police: true, role: (m) => (m === 'paint' ? 'paint' : m === 'bay' ? null : m === 'glass' ? 'glass' : /lens_head|lens_tail/.test(m) ? 'lens' : /lamp_core|lens_led/.test(m) ? 'head' : m === 'lamp_tail' ? 'tail' : 'parts') },
  hatch: { file: 'ford-focus-sedan', turn: true, wheel: /^wheel\.002/, skip: /^wheel|^Plane/, tex: /^$/, inside: /^(Salon|interior)/, insideNode: /^(Salon|dno_(Salon|int))/, plate: [0.5, 0.88], badge: [0.71, 1.03], size: 0.17, cut: (c) => c[2] > 1.98 && Math.abs(c[0]) < 0.11 && c[1] > 0.62 && c[1] < 0.8, drop: /^Object\.001_Salon|^detal_black/, lens: 0.92, role: (m, n) => (m === 'primary' ? 'paint' : m === 'glass' || m === 'material' ? 'glass' : /right rear light|zad far\.1/.test(n) || m === 'zad_far.1' ? 'tail' : m === 'right_front_light' && /pered far/.test(n) ? 'head' : 'parts') },
  suv: { file: 'american-pickup-truck', len: 5.45, wheelMat: /^TYRE/, tex: /^$/, inside: /^(SEAT|staring|interior)/, plate: [0.62, 0.72], badge: [1.08, 1.12], lens: 1.1, role: (m) => (/^CARPAINT/.test(m) ? 'paint' : /^engine/.test(m) ? null : /^BACKHEADLIGHT_GLASS/.test(m) ? 'lens' : /^GLASS/.test(m) ? 'glass' : /^FRONT_HEAD/.test(m) ? 'head' : /^BACK_HEAD/.test(m) ? 'tail' : 'parts') },
  coupe: { file: 'CarConcept', wheel: /^WheelRearL/, skip: /^Wheel/, tex: /^$/, insideNode: /^Interior/, plate: [0.27, 0.32], badge: [0.6, 0.72], drop: /License|Emblem/, role: (m) => (/^Paint 1/.test(m) ? 'paint' : m === 'Glass' ? 'glass' : m === 'Headlight' ? 'head' : /Brakelight|Signallight/.test(m) ? 'tail' : 'parts') },
};
const LEVELS = [{ body: 4200, wheel: 260, err: 0.05 }, { body: 26000, wheel: 1700, err: 0.012 }, { body: 230000, wheel: 26000, err: 0.0012 }];

await MeshoptDecoder.ready; await MeshoptEncoder.ready; await MeshoptSimplifier.ready; MeshoptSimplifier.useExperimentalFeatures = true;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
const images = new Map(); async function pixels(t) { if (!t) return null; if (!images.has(t)) { const { data, info } = await sharp(t.getImage()).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); images.set(t, { data, w: info.width, h: info.height }); } return images.get(t); }
const pick = (im, u, v) => { const x = Math.min(im.w - 1, Math.floor((u - Math.floor(u)) * im.w)), y = Math.min(im.h - 1, Math.floor((v - Math.floor(v)) * im.h)), i = (y * im.w + x) * 4; return [im.data[i] / 255, im.data[i + 1] / 255, im.data[i + 2] / 255]; };

// Üçbucaq yığını: hər təpə 13 ədəd (p3 n3 uv2 rgb3 mr2)
class Bag { constructor() { this.v = []; } tri(a, b, c) { this.v.push(...a, ...b, ...c); } get n() { return this.v.length / 39; } }
function index(bag) { // eyni təpələri birləşdir
  const map = new Map(), out = [], idx = new Uint32Array(bag.v.length / 13); for (let i = 0; i < idx.length; i++) { const s = bag.v.slice(i * 13, i * 13 + 13), k = s.map((x, j) => Math.round(x * (j < 3 ? 2e4 : j < 6 ? 60 : j < 8 ? 4096 : 40))).join(); let e = map.get(k); if (e === undefined) { e = map.size; map.set(k, e); out.push(...s); } idx[i] = e; } return { v: new Float32Array(out), idx };
}
function reduce({ v, idx }, target, err) { if (idx.length / 3 <= target) return { v, idx }; const at = new Float32Array(v.length); at.set(v.subarray(3)); const [r] = MeshoptSimplifier.simplifyWithAttributes(idx, v, 13, at, 13, [0.6, 0.6, 0.6, 0, 0, 0.5, 0.5, 0.5], null, Math.floor(target) * 3, err, ['Prune']); if (r.length / 3 <= target * 1.6 || err < 0.01) return { v, idx: r }; const [q] = MeshoptSimplifier.simplifySloppy(idx, v, 13, null, Math.floor(target * 1.2) * 3, 0.05); return { v, idx: q.length ? q : r }; }
function compact({ v, idx }) { const [remap, n] = MeshoptSimplifier.compactMesh(idx.slice()), out = new Float32Array(n * 13), id = new Uint32Array(idx.length); for (let i = 0; i < remap.length; i++) if (remap[i] !== 0xffffffff) out.set(v.subarray(i * 13, i * 13 + 13), remap[i] * 13); for (let i = 0; i < idx.length; i++) id[i] = remap[idx[i]]; return { v: out, idx: id }; }

for (const [id, C] of Object.entries(CARS)) {
  if (ONLY && ONLY !== id) continue;
  const doc = await io.read(`${SRC}/${C.file}.glb`), root = doc.getRoot(), P = [];
  const mul = (a, b) => { const o = []; for (let c = 0; c < 4; c++) for (let q = 0; q < 4; q++) o.push(a[q] * b[c * 4] + a[q + 4] * b[c * 4 + 1] + a[q + 8] * b[c * 4 + 2] + a[q + 12] * b[c * 4 + 3]); return o; };
  for (const node of root.listNodes()) {
    const mesh = node.getMesh(); if (!mesh) continue; const skin = node.getSkin(), M = skin ? [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] : node.getWorldMatrix(), name = node.getName();
    for (const p of mesh.listPrimitives()) {
      const mat = p.getMaterial(), mn = mat?.getName() ?? '', po = p.getAttribute('POSITION'), no = p.getAttribute('NORMAL'), uv = p.getAttribute('TEXCOORD_0'), ix = p.getIndices(), n = po.getCount(), v = new Float32Array(n * 13), e = [];
      const map = await pixels(mat?.getBaseColorTexture()), mr = await pixels(mat?.getMetallicRoughnessTexture()), f = mat?.getBaseColorFactor() ?? [1, 1, 1, 1], ro = mat?.getRoughnessFactor() ?? 1, me = mat?.getMetallicFactor() ?? 0, det = Math.sign(M[0] * (M[5] * M[10] - M[6] * M[9]) - M[4] * (M[1] * M[10] - M[2] * M[9]) + M[8] * (M[1] * M[6] - M[2] * M[5]));
      const co = [1, 2, 0].map((a, i) => 0) && ((x, y, z) => { const a = [M[0], M[1], M[2]], b = [M[4], M[5], M[6]], c = [M[8], M[9], M[10]], bc = cross(b, c), ca = cross(c, a), ab = cross(a, b); return unit([bc[0] * x + ca[0] * y + ab[0] * z, bc[1] * x + ca[1] * y + ab[1] * z, bc[2] * x + ca[2] * y + ab[2] * z].map((q) => q * det)); });
      const bones = skin?.listJoints().map((j, k) => mul(j.getWorldMatrix(), skin.getInverseBindMatrices().getElement(k, []))), J = p.getAttribute('JOINTS_0'), W = p.getAttribute('WEIGHTS_0');
      const bend = (i, q, w) => { const j = J.getElement(i, []), k = W.getElement(i, []), o = [0, 0, 0]; for (let t = 0; t < 4; t++) if (k[t]) { const m = bones[j[t]]; for (let a = 0; a < 3; a++) o[a] += k[t] * (m[a] * q[0] + m[a + 4] * q[1] + m[a + 8] * q[2] + m[a + 12] * w); } return o; };
      for (let i = 0; i < n; i++) {
        const [x, y, z] = bones ? bend(i, po.getElement(i, e), 1) : po.getElement(i, e), o = i * 13; v[o] = M[0] * x + M[4] * y + M[8] * z + M[12]; v[o + 1] = M[1] * x + M[5] * y + M[9] * z + M[13]; v[o + 2] = M[2] * x + M[6] * y + M[10] * z + M[14];
        if (no) { const q = bones ? bend(i, no.getElement(i, []), 0) : no.getElement(i, []); v.set(co(...q), o + 3); } let u = 0, w = 0; if (uv) [u, w] = uv.getElement(i, []); v[o + 6] = u; v[o + 7] = w;
        const c = map ? pick(map, u, w).map((q, k) => lin(q) * f[k]) : f.slice(0, 3), m = mr ? pick(mr, u, w) : [1, 1, 1]; v.set([...c, me * m[2], Math.max(0.06, ro * m[1])], o + 8);
      }
      P.push({ name, mat, mn, v, idx: ix ? Uint32Array.from(ix.getArray()) : Uint32Array.from({ length: n }, (_, i) => i), flip: det < 0, map, tint: await pixels(mat?.getExtension('KHR_materials_specular')?.getSpecularColorTexture()) });
    }
  }
  // ortaq koordinat: burun +Z, sol +X, yer y = 0, metr
  const use = P.filter((p) => !/^Plane/.test(p.name)), B = (l) => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const p of l) for (const i of p.idx) for (let k = 0; k < 3; k++) { const q = p.v[i * 13 + k]; lo[k] = Math.min(lo[k], q); hi[k] = Math.max(hi[k], q); } return { lo, hi, c: lo.map((q, k) => (q + hi[k]) / 2) }; };
  const isWheel = (p) => (C.wheelMat ? C.wheelMat.test(p.mn) : C.skip.test(p.name)); let b = B(use); const sc = C.len ? C.len / (b.hi[2] - b.lo[2]) : 1, sg = C.turn ? -1 : 1;
  const low = C.up ? -C.up : B(use.filter(isWheel)).lo[1]; for (const p of use) for (let o = 0; o < p.v.length; o += 13) { p.v[o] *= sc * sg; p.v[o + 1] = (p.v[o + 1] - low) * sc; p.v[o + 2] *= sc * sg; p.v[o + 3] *= sg; p.v[o + 5] *= sg; }
  let wheel, hubs, r; if (C.hubs) { wheel = use.filter((p) => C.wheel.test(p.name)); for (const p of wheel) for (let o = 1; o < p.v.length; o += 13) p.v[o] -= C.up; r = C.r; hubs = C.hubs; }
  else { const all = use.filter(isWheel), at = (sx, sz) => all.filter((p) => { const c = B([p]).c; return c[0] * sx > 0 && c[2] * sz > 0; }); wheel = at(1, -1); const w = B(wheel), f = B(at(1, 1)); r = (w.hi[1] - w.lo[1]) / 2; hubs = [w.c[0], C.wheel ? (B(at(1, 1)).c[2]) : f.c[2], w.c[0], w.c[2]]; for (const p of wheel) for (let o = 0; o < p.v.length; o += 13) { p.v[o] -= w.c[0]; p.v[o + 1] -= w.c[1]; p.v[o + 2] -= w.c[2]; } }
  const body = use.filter((p) => !isWheel(p) && !(C.drop?.test(p.name)) && !/^caliper_/.test(p.name)); if (C.caliper) for (const p of use.filter((q) => /^caliper_/.test(q.name))) { const s = /L$/.test(p.name) ? 1 : -1, k = /_F/.test(p.name) ? 0 : 2; for (let o = 0; o < p.v.length; o += 13) { p.v[o] += s * hubs[k]; p.v[o + 2] += hubs[k + 1]; } body.push(p); }
  if (C.lift) for (const p of body) if (!/^caliper_/.test(p.name)) for (let o = 1; o < p.v.length; o += 13) p.v[o] += C.lift;
  // rollar üzrə yığ
  const bags = {}, put = (key, a, b2, c) => (bags[key] ??= new Bag()).tri(a, b2, c), solid = [];
  const gather = (list, pre) => { for (const p of list) for (let i = 0; i < p.idx.length; i += 3) {
    let t = [p.idx[i], p.idx[i + 1], p.idx[i + 2]]; if (p.flip) t = [t[0], t[2], t[1]]; const q = t.map((k) => p.v.subarray(k * 13, k * 13 + 13)), c = [0, 1, 2].map((k) => (q[0][k] + q[1][k] + q[2][k]) / 3); if (q.some((s) => Number.isNaN(s[0]))) continue;
    let role = pre === 'w' ? 'parts' : /^caliper/.test(p.name) ? 'parts' : C.role(p.mn, p.name, c); if (!role || (pre === 'b' && role !== 'paint' && C.cut?.(c))) continue; if (role === 'glass' && C.lens && c[1] < C.lens) role = 'lens';
    if (C.green && pre !== 'w' && (role === 'paint' || /head|tail/.test(role))) { const u = (q[0][6] + q[1][6] + q[2][6]) / 3, w = (q[0][7] + q[1][7] + q[2][7]) / 3, g = pick(p.map, u, w), k = p.tint ? pick(p.tint, u, w) : g; if (Math.max(...g) < 0.25 && k[1] > k[0] * 1.35 && k[1] > k[2] * 1.35 && k[1] > 0.12) role = 'paint'; else if (g[1] > g[0] * 1.35 && g[1] > g[2] * 1.35 && g[1] > 0.12) role = 'paint'; else if (role === 'paint') role = 'parts'; else { role = Math.max(...g) > 0.3 ? role : 'parts'; } }
    const inside = role === 'parts' && ((C.inside?.test(p.mn)) || (C.insideNode?.test(p.name))), tex = C.tex.test(p.mn) && !(C.green && role !== 'parts') && /parts|head|tail/.test(role) ? p.mn.replace(/\.\d+$/, '') : '';
    put([pre, role, tex, inside ? 'in' : ''].join('|'), ...q); if (pre === 'b' && !inside) solid.push(q[0].slice(0, 3), q[1].slice(0, 3), q[2].slice(0, 3));
  } }; gather(body, 'b'); gather(wheel, 'w');

  // kuzova oturan lövhələr: şüa ilə səthə proyeksiya
  const cast = (o, d) => { let best = 1e9; for (let i = 0; i < solid.length; i += 3) { const a = solid[i], e1 = sub(solid[i + 1], a), e2 = sub(solid[i + 2], a), h = cross(d, e2), det = dot(e1, h); if (Math.abs(det) < 1e-12) continue; const s = sub(o, a), u = dot(s, h) / det; if (u < 0 || u > 1) continue; const q = cross(s, e1), w = dot(d, q) / det; if (w < 0 || u + w > 1) continue; const t = dot(e2, q) / det; if (t > 0 && t < best) best = t; } return best; };
  const patch = (mid, d, upv, w, h, nu, nv, off, flat) => { const ri = cross(d, upv), G = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const a = (i / nu - 0.5) * w + 0.0007, c = (j / nv - 0.5) * h, o = mid.map((m, k) => m + ri[k] * a + upv[k] * c - d[k] * 4); G.push([o, cast(o, d)]); } const ok = G.map((g) => g[1]).filter((t) => t < 1e8).sort((x, y) => x - y), md = ok[ok.length >> 1] ?? 4, mn = ok[0] ?? 4;
    const pos = G.map(([o, t]) => { const D = (flat ? mn : Math.abs(t - md) > 0.35 ? md : t) - off; return o.map((q, k) => q + d[k] * D); }), n = d.map((q) => -q), V = pos.map((p, i) => [...p, ...n, (i % (nu + 1)) / nu, Math.floor(i / (nu + 1)) / nv, 1, 1, 1, 0, 0.4]), bag = new Bag(); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, q = a + 1, e = a + nu + 1; bag.tri(V[a], V[q], V[e + 1]); bag.tri(V[a], V[e + 1], V[e]); }
    if (!flat) for (let i = 0; i < bag.v.length; i += 39) { const a = bag.v.slice(i, i + 3), q = bag.v.slice(i + 13, i + 16), e = bag.v.slice(i + 26, i + 29), m = unit(cross(sub(q, a), sub(e, a))); for (let k = 0; k < 3; k++) for (let z = 0; z < 3; z++) bag.v[i + k * 13 + 3 + z] = m[z]; } return bag; };
  const bb = B(body), F = [0, 0, -1], R = [0, 0, 1], U = [0, 1, 0], decals = { plateF: patch([0, C.plate[0], 0], F, U, 0.5, 0.108, 4, 2, 0.012, true), plateR: patch([0, C.plate[1], 0], R, U, 0.5, 0.108, 4, 2, 0.012, true), badgeF: patch([0, C.badge[0], 0], F, U, C.size ?? 0.13, C.size ?? 0.13, 6, 6, 0.012, true), badgeR: patch([0, C.badge[1], 0], R, U, C.size ?? 0.13, C.size ?? 0.13, 6, 6, 0.012, true) };
  if (C.police) for (const s of [1, -1]) { const d = [-s, 0, 0]; decals[s > 0 ? 'stripeL' : 'stripeR'] = patch([0, 0.62, (hubs[1] + hubs[3]) / 2], d, U, hubs[1] - hubs[3] - 0.86, 0.2, 40, 4, 0.006); decals[s > 0 ? 'textL' : 'textR'] = patch([0, 0.62, (hubs[1] + hubs[3]) / 2], d, U, 0.76, 0.19, 24, 4, 0.01); }
  if (C.police) decals.textH = patch([0, 0, 1.55], [0, -1, 0], [0, 0, -1], 1.1, 0.28, 24, 8, 0.008);
  const top = 4 - cast([0.017, 4, (hubs[1] + hubs[3]) / 2 - 0.15], [0, -1, 0]);

  // yaz
  const out = new Document(), buf = out.createBuffer(), scene = out.createScene(), mats = {}, tris = []; out.createExtension(ALL_EXTENSIONS.find((q) => q.EXTENSION_NAME === 'EXT_texture_webp')).setRequired(true);
  const texture = async (t, srgb) => { if (!t) return null; const im = sharp(t.getImage()).resize(1024, 1024, { fit: 'inside', withoutEnlargement: true }); return out.createTexture().setMimeType('image/webp').setImage(await im.webp({ quality: 86 }).toBuffer()); };
  const material = async (role, tex) => { const k = role + '|' + tex; if (mats[k]) return mats[k]; const m = (mats[k] = out.createMaterial(k)); if (tex) { const s = root.listMaterials().find((q) => q.getName().replace(/\.\d+$/, '') === tex); m.setBaseColorTexture(await texture(s.getBaseColorTexture())).setBaseColorFactor(s.getBaseColorFactor()).setMetallicRoughnessTexture(await texture(s.getMetallicRoughnessTexture())).setNormalTexture(await texture(s.getNormalTexture())).setRoughnessFactor(s.getRoughnessFactor()).setMetallicFactor(s.getMetallicFactor()).setAlphaMode(s.getAlphaMode() === 'MASK' ? 'MASK' : 'OPAQUE'); } return m; };
  const prim = async (g, role, tex) => { const n = g.v.length / 13, get = (o, k) => { const a = new Float32Array(n * k); for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) a[i * k + j] = g.v[i * 13 + o + j]; return a; }, acc = (a, t) => out.createAccessor().setType(t).setArray(a).setBuffer(buf); const p = out.createPrimitive().setIndices(acc(n > 65535 ? g.idx : Uint16Array.from(g.idx), 'SCALAR')).setAttribute('POSITION', acc(get(0, 3), 'VEC3')).setAttribute('NORMAL', acc(get(3, 3), 'VEC3')).setMaterial(await material(role, tex)); if (tex || role === 'decal') p.setAttribute('TEXCOORD_0', acc(get(6, 2), 'VEC2')); else if (/parts|head|tail/.test(role)) { p.setAttribute('COLOR_0', acc(get(8, 3), 'VEC3')); p.setAttribute('TEXCOORD_0', acc(get(11, 2), 'VEC2')); } return p; };
  for (const pre of ['b', 'w']) for (let l = 0; l < 3; l++) {
    const groups = {}; for (const [k, bag] of Object.entries(bags)) { const [q, role, tex, inside] = k.split('|'); if (q !== pre || (l < 2 && (inside || role === 'lens'))) continue; const key = l === 2 ? role + '|' + tex : role + '|'; (groups[key] ??= []).push(bag); }
    const L = Object.entries(groups).map(([k, bs]) => { const all = new Bag(); for (const q of bs) all.v = all.v.concat(q.v); return [k, all]; }), sum = L.reduce((a, [, q]) => a + q.n, 0), cap = LEVELS[l][pre === 'b' ? 'body' : 'wheel'], mesh = out.createMesh(pre + l); let count = 0;
    for (const [k, bag] of L) { const [role, tex] = k.split('|'), want = Math.max(l === 2 ? 1500 : l ? 160 : 40, bag.n * Math.min(1, cap / sum) * (role === 'paint' ? 1.25 : 0.95)), g = compact(reduce(index(bag), sum <= cap ? 1e9 : want, LEVELS[l].err)); count += g.idx.length / 3; if (g.idx.length) mesh.addPrimitive(await prim(g, role, tex)); }
    scene.addChild(out.createNode(pre + l).setMesh(mesh)); tris.push(Math.round(count));
  }
  for (const [k, bag] of Object.entries(decals)) scene.addChild(out.createNode('d' + k).setMesh(out.createMesh(k).addPrimitive(await prim(compact(index(bag)), 'decal', ''))));
  const info = { hubs: hubs.map((q) => +q.toFixed(3)), r: +r.toFixed(3), l: +(bb.hi[2] - bb.lo[2]).toFixed(2), w: +(bb.hi[0] - bb.lo[0]).toFixed(2), z0: +bb.lo[2].toFixed(2), z1: +bb.hi[2].toFixed(2), top: +top.toFixed(3) }; out.getRoot().getAsset().extras = { ...info, author: root.getAsset().extras?.author }; scene.setExtras(info);
  await out.transform(prune({ keepAttributes: true, keepLeaves: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14, quantizeColor: 8, quantizeTexcoord: 13 })); const bin = await io.writeBinary(out); (await import('node:fs')).writeFileSync(`${OUT}/${id}.glb`, bin); console.log(id, JSON.stringify(info), 'b', tris.slice(0, 3).join('/'), 'w', tris.slice(3).join('/'), (bin.length / 1e6).toFixed(2) + 'MB', Object.keys(bags).join(' '));
}
