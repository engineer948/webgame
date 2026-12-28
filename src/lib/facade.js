// Fasad: divar metrlə ölçülür, pəncərələr divarın uzunluğuna bərabər bölünür. Şüşə divarın içinə girir,
// arxasında otaq, pərdə və işıq var. Hamısı şeyderdə hesablanır, ona görə uzaq binalar da dərinliyini saxlayır.
import * as THREE from 'three';
import { attribute, uniform, uv, texture, positionWorld, normalWorldGeometry, cameraPosition, cameraViewMatrix, vec2, vec3, vec4, float, floor, fract, sin, dot, abs, max, min, mix, step, smoothstep, length, fwidth, sqrt, mx_noise_float, mrt, dFdx, dFdy } from 'three/tsl';
import { canvas, tex } from './textures.js';
import { shared } from './still.js';

// 0 köhnə Bakı əhəngdaşı, 1 sovet paneli, 2 şüşə qüllə, 3 məhəllə evi, 4 yeni tikili. Ölçülər metrlədir.
export const KIND = [
  { fh: 4.0, bay: 3.3, w: 1.2, h: 2.2, y: 0.95, rev: 0.26, top: 1.1 }, { fh: 2.95, bay: 3.3, w: 1.55, h: 1.5, y: 0.85, rev: 0.14, top: 0.7 }, { fh: 3.7, bay: 1.55, w: 1.47, h: 2.4, y: 0.9, rev: 0.05, top: 0.2 },
  { fh: 3.3, bay: 3.1, w: 1.15, h: 1.55, y: 1.0, rev: 0.2, top: 0.3 }, { fh: 3.15, bay: 3.6, w: 2.1, h: 2.25, y: 0.4, rev: 0.22, top: 0.9 },
];
export const shopLayout = (L, H, seed) => { const n = L < 2.4 ? 0 : Math.max(1, Math.round(L / 5.2)); return { n, bw: n ? L / n : L, fh: H, floors: n ? 1 : 0, door: -1, variant: seed }; };
export const SHOP_H = 4.4, ARCH = 0.95; // tağın radiusu pəncərə eninə nisbətdə
export function layout(kind, L, H, seed, door = true) {
  const k = KIND[kind], n = L < (kind === 2 ? 0.5 : k.w + 0.5) ? 0 : Math.max(1, Math.round((L - (kind === 2 ? 0 : 0.7)) / k.bay)), floors = n && H > 2.7 ? Math.max(1, Math.round((H - k.top) / k.fh)) : 0, fh = floors ? (H - k.top) / floors : H;
  const ok = fh > k.y + k.h + 0.05; return { n: ok ? n : 0, bw: n ? L / n : L, fh, floors: ok ? floors : 0, door: door && ok && kind !== 2 && L > 7 ? Math.floor(n * (0.3 + seed * 0.4)) : -1, variant: seed * 7.13 % 1 };
}
const hash = (a, b, c) => fract(sin(a.mul(127.1).add(b.mul(311.7)).add(c.mul(74.7))).mul(43758.5453));
const steady = (s) => floor(s.mul(2048).add(0.5)).div(2048); // piksellər arasında yuvarlaqlaşma təsadüfi ədədi dəyişməsin
const sdBox = (p, c, h) => { const q = abs(p.sub(c)).sub(h); return length(max(q, 0)).add(min(max(q.x, q.y), 0)); };

export const U = { night: shared(uniform(0)), sun: null };
const photo = {}; let loader = null; // assets/tex: real daş, suvaq, beton fotoları
export function material(name) { if (photo[name]) return photo[name]; loader ??= new THREE.TextureLoader(); const get = (s, srgb) => { const t = loader.load(`assets/tex/${name}_${s}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 12; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }; return (photo[name] = { map: get('d', true), nor: get('n', false) }); } // n: xy normal, b parlaqlıq

export function relief(name) { const k = name + '_h'; if (photo[k]) return photo[k]; loader ??= new THREE.TextureLoader(); const t = loader.load(`assets/tex/${k}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return (photo[k] = t); } // r hündürlük, g künclərin kölgəsi
// Hər tikili növünün iki divarı var, bina nömrəsinə görə seçilir: [tekstura, ölçü (m), relyefin dərinliyi (m)]
const SKIN = [[['stone', 3, 0.035], ['kubik', 2, 0.05]], [['concrete', 4, 0.02], ['block', 2.2, 0.045]], [['concrete', 4, 0], ['concrete', 4, 0]], [['plaster', 3.4, 0.02], ['worn', 2.6, 0.03]], [['cladding', 3, 0.01], ['facing', 2.4, 0.03]]];

// Otaq: şüşənin arxasına baxış şüası salınır, divar, tavan, döşəmə hesablanır
function room(g, r, half, lo, hi, depth, id) {
  const tx = step(0, r.x).mul(2).sub(1).mul(half).sub(g.x).div(r.x.add(step(0, r.x).sub(0.5).mul(0.002))), ty = mix(float(lo), float(hi), step(0, r.y)).sub(g.y).div(r.y.add(step(0, r.y).sub(0.5).mul(0.002))), tz = float(depth), t = min(min(tx, ty), tz), h = vec3(g.add(r.mul(t)), t);
  const side = step(tx, min(ty, tz)), flat = step(ty, min(tx, tz)), warm = mix(vec3(0.78, 0.7, 0.58), vec3(0.6, 0.66, 0.68), id), wall = warm.mul(mix(float(0.75), float(1), id)), c = mix(mix(wall, wall.mul(0.8), side), mix(vec3(0.36, 0.24, 0.15), vec3(0.9), step(0, r.y)), flat);
  return { c, h, t, back: float(1).sub(max(side, flat)), side, flat };
}
function frame() { // hər piksel üçün baxış şüası və günəş, divarın öz koordinatlarında
  const N = normalWorldGeometry, T = vec3(N.z, 0, N.x.negate()), V = positionWorld.sub(cameraPosition), P = uv(), into = max(dot(V, N).negate(), 0.02), r = vec2(dot(V, T), V.y).div(into), aa = max(fwidth(P.x).add(fwidth(P.y)).mul(0.7), 0.002), s = U.sun, sn = dot(s, N), sunR = vec2(dot(s, T), s.y).div(max(sn, 0.08));
  return { N, T, P, r, aa, sunR, lit: step(0.001, sn), cov: (d) => float(0.5).sub(d.div(aa)).clamp(0, 1), line: (d, w) => float(w).sub(abs(d)).div(aa).add(0.5).clamp(0, 1).mul(min(float(w * 2).div(aa), 1)) };
}
const finish = (m, f, { color, rough, glass, emissive, n }) => {
  m.colorNode = vec4(color, 1); m.roughnessNode = rough; m.metalnessNode = float(0); m.iorNode = mix(float(1.45), float(m.userData.ior ?? 1.95), glass); m.emissiveNode = emissive.mul(U.night);
  m.mrtNode = mrt({ mr: vec2(0, 1) }); // düz divarda ekran əksi öz-özünə dəyib küy salır, şüşə göyü və şəhəri mühitdən əks etdirir
  m.normalNode = cameraViewMatrix.mul(vec4(f.N.add(f.T.mul(n.x)).add(vec3(0, n.y, 0)), 0)).xyz.normalize(); return m;
};

export function facadeMaterial(kind, sun, alt = 0) {
  U.sun = sun; const K = KIND[kind], f = frame(), { P, r, aa, cov, line } = f, A = attribute('fa', 'vec4'), B = attribute('fb', 'vec4'), bw = A.x, fh = A.y, floors = A.z, L = A.w, seed = steady(B.x), H = B.y, va = B.w;
  const cell = floor(P.x.div(bw)), fl = floor(P.y.div(fh)), l = vec2(P.x.sub(cell.add(0.5).mul(bw)), P.y.sub(fl.mul(fh))), id = hash(cell, fl, seed.mul(91)), id2 = hash(fl.add(3.3), cell, seed.mul(53)), col = hash(cell, float(7), seed.mul(17));
  const live = step(0, P.y).mul(step(fl, floors.sub(0.5))), door = step(abs(cell.sub(B.z)), 0.4).mul(step(fl, 0.5)).mul(live);
  // Lociya: panel evlərdə bəzi sütunlar boydan-boya eyvandır
  const log = kind === 1 ? step(0.52, col).mul(float(1).sub(door)).mul(step(0.5, fl)) : float(0);
  const w = mix(mix(float(K.w), bw.sub(0.5), log), float(1.5), door), h = mix(mix(kind === 2 ? fh.sub(0.93) : float(K.h), fh.sub(0.42), log), min(fh.sub(0.55), 2.75), door), y0 = mix(mix(float(K.y), float(0.12), log), float(0.02), door), half = vec2(w, h).mul(0.5), mid = vec2(0, y0.add(half.y)), arched = kind === 0 ? step(0.45, va) : float(0), R = w.mul(ARCH), top = y0.add(h);
  const sd = (p) => { const b = sdBox(p, mid, half); return arched === 0 || kind !== 0 ? b : mix(b, max(b, length(p.sub(vec2(0, top.sub(R)))).sub(R)), arched); };
  const d0 = sd(l), open = cov(d0).mul(live), rev = mix(mix(float(K.rev), float(0.07), log), float(0.3), door), g = l.add(r.mul(rev)), dg = sd(g), onGlass = cov(dg), shade = mix(float(1), cov(sd(g.add(f.sunR.mul(rev)))).mul(0.62).add(0.38), f.lit);

  // Çərçivə və şüşə
  const gy = g.y.sub(y0).div(h), fw = kind === 2 ? 0.03 : 0.055, vbar = kind === 1 ? mix(line(g.x.sub(w.mul(0.17)), 0.035), max(line(fract(g.x.div(w).add(0.5).mul(4)).sub(0.5).abs().sub(0.5).mul(w).div(4), 0.03), 0), log) : kind === 2 ? float(0) : line(g.x, 0.035), hbar = kind === 0 ? line(gy.sub(0.68).mul(h), 0.035) : kind === 1 ? line(gy.sub(0.7).mul(h), 0.02).mul(step(w.mul(0.17), g.x)).mul(float(1).sub(log)) : float(0);
  const bar = max(max(cov(dg.negate().sub(fw)), vbar), hbar), pvc = vec3(0.82, 0.83, 0.82), wood = kind === 0 ? mix(vec3(0.16, 0.1, 0.065), vec3(0.72, 0.69, 0.62), step(0.5, fract(seed.mul(13)))) : mix(pvc, vec3(0.25, 0.14, 0.08), step(0.72, id2)), trimC = kind === 2 || kind === 4 ? vec3(0.09, 0.095, 0.1) : wood;
  const depth = kind === 2 ? 7 : 4.2, rm = room(g, r, bw.mul(0.5), 0.02, fh.sub(0.15), depth, id2);
  const furn = rm.back.mul(step(rm.h.y, id.mul(1.1).add(0.6))).mul(step(abs(rm.h.x.sub(id.sub(0.5))), 0.8)), pic = rm.back.mul(step(abs(rm.h.y.sub(1.7)), 0.3)).mul(step(abs(rm.h.x.add(id2.sub(0.5))), 0.35));
  let inside = mix(mix(rm.c, vec3(0.2, 0.13, 0.09), furn), mix(vec3(0.5, 0.2, 0.12), vec3(0.15, 0.3, 0.42), id), pic.mul(0.7));
  const lamp = float(1).div(rm.t.mul(0.12).add(1)), on = step(kind === 2 ? 0.55 : 0.6, hash(cell.mul(1.7), fl.mul(2.3), seed.mul(29)));
  // Pərdə: bir hissəsi tül, bir hissəsi yanlara yığılıb, bir hissəsi yarıya qədər enib
  const c = g.add(r.mul(0.12)), fold = sin(c.x.mul(38).add(sin(c.y.mul(1.7)).mul(1.3)).add(id.mul(20))).mul(0.5).add(0.5), drape = step(w.mul(id2.mul(0.24).add(0.16)), abs(c.x)).mul(step(0.35, id)), tulle = step(0.62, id).mul(0.72), blind = step(id, 0.16).mul(step(y0.add(h.mul(id2.mul(0.7).add(0.1))), c.y)), dcol = mix(mix(vec3(0.75, 0.7, 0.6), vec3(0.45, 0.18, 0.14), step(0.55, id2)), vec3(0.3, 0.38, 0.33), step(0.8, id2)).mul(fold.mul(0.4).add(0.6)), slats = vec3(0.7, 0.69, 0.65).mul(smoothstep(0.1, 0.5, abs(fract(c.y.mul(22)).sub(0.5))).mul(0.35).add(0.65));
  const curt = kind === 2 ? blind : max(max(drape, tulle.mul(fold.mul(0.3).add(0.7))), blind), ccol = mix(mix(vec3(0.82, 0.8, 0.75).mul(fold.mul(0.25).add(0.75)), dcol, drape), slats, blind);
  const seen = mix(inside.mul(lamp).mul(0.16), ccol.mul(0.62), curt), glow = mix(inside.mul(lamp), ccol.mul(0.55), curt).mul(mix(vec3(1.5, 0.86, 0.42), vec3(1.1, 1.05, 0.95), step(0.7, id))).mul(on).mul(id2.mul(0.5).add(0.6));

  // Divar: foto tekstura, daş sırası, ləkələr, su izləri
  const move = vec2(seed.mul(7.7), seed.mul(3.1)), rr = r.clamp(-2.5, 2.5), tint = attribute('color', 'vec3');
  // Relyef: baxış şüası divarın dərinliyinə enir (parallaks), daşlar bir-birinə kölgə salır
  const skin = ([n, sc, D]) => {
    const t = material(n), a = P.div(sc).add(move); if (!D) return { ph: texture(t.map, a).rgb.mul(2.78), nm: texture(t.nor, a), ao: float(1) };
    const H = relief(n), near = smoothstep(70, 25, positionWorld.sub(cameraPosition).length()), dv = rr.mul(D / sc).mul(near), h1 = texture(H, a).r.oneMinus(), q1 = a.add(dv.mul(h1.mul(0.6))), h2 = texture(H, q1).r.oneMinus(), q = a.add(dv.mul(h2.add(h1).mul(0.5))), e = texture(H, q).grad(dFdx(a), dFdy(a)), sh = texture(H, q.sub(f.sunR.clamp(-2, 2).mul(D * 0.7 / sc))).r.sub(e.r).sub(0.12).mul(2.2).clamp(0, 0.45).mul(near).mul(f.lit);
    return { ph: mix(vec3(1.0), texture(t.map, q).grad(dFdx(a), dFdy(a)).rgb.mul(n === 'kubik' || n === 'worn' ? 3.05 : 2.78), n === 'kubik' ? 0.72 : n === 'worn' ? 0.8 : 1), nm: texture(t.nor, q).grad(dFdx(a), dFdy(a)), ao: e.g.mul(0.5).add(0.5).mul(sh.oneMinus()) };
  };
  const { ph, nm, ao: cave } = skin(SKIN[kind][alt]);
  let wall = tint.mul(ph.mul(0.82).clamp(0, 1.35)).mul(cave), bump = nm.xy.mul(2).sub(1).mul(vec2(1, -1)).mul(kind === 2 ? 0 : 1.15);
  const belowSill = smoothstep(1.5, 0, y0.sub(l.y)).mul(step(l.y, y0)).mul(smoothstep(w.mul(0.62), w.mul(0.42), abs(l.x))), streak = smoothstep(0.05, 0.75, mx_noise_float(vec2(P.x.mul(3.1).add(seed.mul(99)), P.y.mul(0.13)))), patch = mx_noise_float(P.mul(0.23).add(seed.mul(41))), age = kind === 4 ? 0.35 : 1;
  const dirt = belowSill.mul(streak).mul(0.42).add(smoothstep(1.4, 0, P.y).mul(0.26)).add(smoothstep(2.2, 0, H.sub(P.y)).mul(streak).mul(0.36)).add(smoothstep(0, 0.6, patch).mul(0.16)).mul(age);
  let trimMask = float(0), joint = float(0);
  if (kind === 0) { // aşağı mərtəbə iri yonma daş, pəncərə haşiyəsi, kəmər
    const ch = fh.div(10), cy = P.y.div(ch.mul(2)), by = min(fract(cy), fract(cy).oneMinus()).mul(ch).mul(2), rust = step(P.y, fh); joint = cov(by.sub(0.02)).mul(rust).mul(0.55);
    bump = bump.add(vec2(0, step(fract(cy), 0.5).mul(-2).add(1).mul(smoothstep(0.07, 0.02, by))).mul(rust).mul(0.8));
    trimMask = max(cov(d0.sub(0.17)), cov(abs(l.y.sub(0.16)).sub(0.16)).mul(step(0.5, fl))).mul(live);
  } else if (kind === 1) { const ex = min(l.x.add(bw.mul(0.5)), bw.mul(0.5).sub(l.x)), e = min(ex, min(l.y, fh.sub(l.y))); joint = line(e, 0.016).mul(0.6); wall = wall.mul(hash(cell, fl, seed.add(5)).mul(0.13).add(0.92)); } else if (kind === 4) { const cx = P.x.div(1.2), cy = P.y.div(fh.div(5)), e = min(min(fract(cx), fract(cx).oneMinus()).mul(1.2), min(fract(cy), fract(cy).oneMinus()).mul(fh.div(5))); joint = line(e, 0.006).mul(0.6); wall = wall.mul(hash(floor(cx), floor(cy), seed).mul(0.12).add(0.93)); wall = mix(wall, vec3(0.13, 0.12, 0.115).mul(ph), step(0.55, col).mul(step(abs(l.x), w.mul(0.5).add(0.35))).mul(live)); } else if (kind === 3) { trimMask = cov(d0.sub(0.11)).mul(live); wall = mix(wall, vec3(0.42, 0.4, 0.37).mul(ph), cov(P.y.sub(0.55))); wall = mix(wall, vec3(0.62, 0.52, 0.38).mul(ph), smoothstep(0.34, 0.42, patch.add(streak.mul(0.12))).mul(0.8)); } // tökülmüş suvaq
  else { const sp = step(l.y, K.y - 0.03); wall = mix(vec3(0.1, 0.105, 0.11), tint.mul(0.1), sp); }
  const contact = smoothstep(0.35, 0, d0).mul(float(1).sub(open)).mul(live).mul(smoothstep(0, -0.4, l.y.sub(y0))).mul(0.22);
  wall = mix(wall, wall.mul(1.16).add(0.03), trimMask).mul(joint.oneMinus()).mul(dirt.oneMinus().max(0.25)).mul(contact.oneMinus());
  // Qapı: taxta, panellər, yuxarıda şüşə
  const dp = vec2(abs(g.x).sub(w.mul(0.25)), g.y), pan = max(line(sdBox(dp, vec2(0, 0.62), vec2(0.23, 0.38)), 0.02), line(sdBox(dp, vec2(0, 1.6), vec2(0.23, 0.42)), 0.02)), leaf = mix(mix(vec3(0.17, 0.075, 0.035), vec3(0.06, 0.12, 0.1), step(0.5, va)), vec3(0.12, 0.13, 0.14), step(0.8, va)).mul(pan.mul(0.55).oneMinus()).mul(line(g.x, 0.012).mul(0.7).oneMinus()), fan = step(2.12, g.y).mul(door);
  const wood2 = mix(leaf, trimC, fan.mul(bar)), solid = max(bar, door.mul(fan.oneMinus())), pane = open.mul(onGlass).mul(solid.oneMinus());
  // Lociyanın məhəccəri: hər sakin özünə görə bağlayıb
  const para = log.mul(step(l.y, 1.12)).mul(open), pc = mix(mix(wall.mul(0.94), vec3(0.42, 0.52, 0.56), step(0.6, id)), vec3(0.62, 0.55, 0.4), step(0.84, id)).mul(smoothstep(0.1, 0.4, abs(fract(P.x.mul(7)).sub(0.5))).mul(0.18).add(0.82)), bare = log.mul(step(id2, 0.3));
  const jamb = wall.mul(0.82).mul(mix(float(0.55), float(1), smoothstep(-0.02, 0.2, dg.negate().add(rev)))), hole = mix(jamb, mix(seen, mix(trimC, wood2, door), solid.mul(bare.oneMinus())), onGlass).mul(shade);
  const color = mix(mix(wall, hole, open), pc, para).clamp(0.004, 0.95), glass = pane.mul(para.oneMinus()).mul(bare.oneMinus()), wob = vec2(id.sub(0.5), id2.sub(0.5)).mul(kind === 2 ? 0.02 : 0.045).add(mx_noise_float(P.mul(1.4)).mul(0.012));
  // Bakı gecəsi: fasad aşağıdan isti projektorlarla işıqlanır
  const ed = bw.mul(0.5).sub(abs(l.x)), hy = max(P.y, 0), beam = ed.div(hy.mul(0.13).add(0.22)), flood = kind === 0 || kind === 4 ? wall.mul(vec3(1, 0.66, 0.33)).mul(beam.mul(beam).negate().exp().mul(1.5).add(0.22)).mul(hy.div(-7).exp()).mul(open.oneMinus()).mul(step(0.3, va)).mul(step(2, A.w)) : vec3(0);
  const spandrel = kind === 2 ? step(l.y, K.y - 0.03).mul(live) : float(0), gl = max(glass, spandrel), m = new THREE.MeshPhysicalNodeMaterial({ side: THREE.DoubleSide }); m.userData.ior = kind === 2 ? 2.6 : 2.0;
  return finish(m, f, { color, glass: gl, rough: mix(mix(nm.z.mul(0.35).add(0.6), float(0.5), open.mul(0.6)), float(0.045), gl), emissive: glow.mul(glass).mul(kind === 2 ? 0.55 : 0.8).add(flood), n: mix(bump.mul(open.oneMinus()), wob, gl) });
}

const SIGNS = [['Çörək', 0], ['Aptek', 5], ['Kabab evi', 1], ['Optika', 2], ['Bərbər', 3], ['Qızıl', 4], ['Meyvə tərəvəz', 5], ['Notarius', 2], ['Şirniyyat', 1], ['Mobil təmir', 6], ['Ət dükanı', 0], ['Çay evi', 4], ['Kitab', 3], ['Dərzi', 6], ['Gül', 5], ['Dönər', 0], ['Valyuta', 2], ['Ayaqqabı', 3], ['Ev əşyaları', 6], ['Gözəllik salonu', 4], ['Market 24', 5], ['Diş klinikası', 2], ['Piti', 1], ['Avtohissə', 6], ['Tikiş', 4], ['Lombard', 0], ['Foto', 3], ['Quru təmizləmə', 2], ['Balıq', 6], ['Dondurma', 1], ['Saat ustası', 3], ['Qutab', 0]];
const LOOK = [ // lövhə növləri: işıqlı qutu, taxta üstündə hərf, tünd fonda neon
  ['#8e1f1b', '#fff4e2', '800 78px "Saira Extra Condensed",sans-serif'], ['#3a2417', '#f0c987', 'italic 600 74px Georgia,serif'], ['#eef0ee', '#1c3f73', '700 70px Arial,sans-serif'], ['#17191b', '#f3f0e8', '500 72px Georgia,serif'],
  ['#1d1916', '#d9b25f', '400 76px "Times New Roman",serif'], ['#1c5a3a', '#ffffff', '800 80px "Saira Extra Condensed",sans-serif'], ['#e3c02c', '#1a1a1a', '800 80px "Saira Extra Condensed",sans-serif'],
];
function signAtlas() {
  const S = canvas(2048, 2048, (g) => { SIGNS.forEach(([name, k], i) => { const x = (i % 4) * 512, y = (i >> 2) * 256, [bg, fg, font] = LOOK[k]; g.save(); g.beginPath(); g.rect(x, y, 512, 128); g.clip(); g.fillStyle = bg; g.fillRect(x, y, 512, 128); const q = g.createLinearGradient(0, y, 0, y + 128); q.addColorStop(0, '#ffffff22'); q.addColorStop(1, '#00000033'); g.fillStyle = q; g.fillRect(x, y, 512, 128); g.fillStyle = fg; g.font = font; g.textAlign = i % 3 ? 'center' : 'left'; g.textBaseline = 'middle'; const t = k % 2 ? name : name.toLocaleUpperCase('az'), m = Math.min(1, 460 / g.measureText(t).width); g.translate(x + (i % 3 ? 256 : 28), y + 68); g.scale(m, 1); g.fillText(t, 0, 0); g.restore();
      g.fillStyle = '#4b3a2a'; const Y = y + 128; g.fillStyle = ['#6d5f4c', '#8c8a84', '#5b4636', '#77706a'][i % 4]; g.fillRect(x, Y, 512, 128); for (let s = 0; s < 4; s++) { g.fillStyle = '#2c231b'; g.fillRect(x, Y + 30 + s * 30, 512, 4); let u = 4; while (u < 500) { const w = 5 + ((u * 7 + s * 13 + i * 5) % 15), h = 10 + ((u * 3 + s * 7 + i) % 14); g.fillStyle = `hsl(${(i * 71 + s * 9 + ((u * 7) % 60)) % 360},${6 + ((u * 3) % 26)}%,${24 + ((u * 5) % 44)}%)`; g.fillRect(x + u, Y + 30 + s * 30 - h, w, h); u += w + 2 + ((u * 11) % 9 === 0 ? 14 : 0); } } }); });
  const t = tex(S); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
}
export function shopMaterial(sun) { // birinci mərtəbə: vitrin, içəridə rəflər, lövhə, jalüz
  U.sun = sun; const f = frame(), { P, r, aa, cov, line } = f, A = attribute('fa', 'vec4'), B = attribute('fb', 'vec4'), bw = A.x, seed = steady(B.x), cell = floor(P.x.div(bw)), l = vec2(P.x.sub(cell.add(0.5).mul(bw)), P.y), id = hash(cell, float(1), seed.mul(91)), id2 = hash(cell, float(9), seed.mul(37)), n = floor(fract(cell.mul(11).add(floor(seed.mul(997))).div(32)).mul(32).add(0.5)), at = signAtlas();
  const w = bw.sub(0.7), h = 2.75, live = step(2.2, A.w), mid = vec2(0, h / 2 + 0.12), sd = (p) => sdBox(p, mid, vec2(w.mul(0.5), h / 2)), open = cov(sd(l)).mul(live), rev = 0.32, g = l.add(r.mul(rev)), dg = sd(g), on = cov(dg), side = step(0.5, id2).mul(2).sub(1), dx = g.x.mul(side).sub(w.mul(0.5).sub(0.62)), dr = step(abs(dx), 0.52), low = step(g.y, 0.62).mul(dr.oneMinus());
  const bar = max(max(cov(dg.negate().sub(0.06)), line(abs(dx).sub(0.52), 0.035)), max(line(g.y.sub(2.25), 0.03), line(g.x.add(side.mul(0.52)), 0.025))), rm = room(g, r, bw.mul(0.5).sub(0.1), 0, 3.1, 4.5, id2), su = vec2(fract(n.div(4)).mul(4), floor(n.div(4))), pick = (u, v, o) => texture(at, vec2(su.x.add(u.clamp(0.01, 0.99)).div(4), float(1).sub(su.y.mul(2).add(o).add(float(1).sub(v.clamp(0.02, 0.98))).div(16)))).rgb;
  const shelf = pick(rm.h.x.div(bw).add(0.5), rm.h.y.div(2.6), 1), shelfS = pick(rm.h.z.div(4.5), rm.h.y.div(2.6), 1), inside = mix(mix(rm.c, shelf, rm.back.mul(step(rm.h.y, 2.6))), shelfS, rm.side.mul(step(rm.h.y, 2.6))), lamp = float(1).div(rm.t.mul(0.1).add(1));
  const shut = step(id, 0.14), slat = smoothstep(0.05, 0.4, abs(fract(g.y.mul(9)).sub(0.5))).mul(0.3).add(0.7), metal = mix(vec3(0.42, 0.44, 0.44), vec3(0.24, 0.29, 0.33), id2).mul(slat), frameC = mix(vec3(0.075), vec3(0.55, 0.55, 0.53), step(0.65, id2)), shade = mix(float(1), cov(sd(g.add(f.sunR.mul(rev)))).mul(0.62).add(0.38), f.lit);
  const body = mix(mix(inside.mul(lamp).mul(0.3), frameC, max(bar, low)), metal, shut), sw = min(w, 4.3), sg = sdBox(l, vec2(0, 3.42), vec2(sw.mul(0.5), 0.36)), sign = cov(sg).mul(live).mul(step(0.09, id2)), sc = pick(l.x.div(sw).add(0.5), l.y.sub(3.06).div(0.72), 0);
  const tx = material('stone'), q = P.div(3.2).add(seed.mul(7.7)), ph = texture(tx.map, q).rgb.mul(2.78), nm = texture(tx.nor, q), streak = smoothstep(0.05, 0.75, mx_noise_float(vec2(P.x.mul(3.1), P.y.mul(0.2)))), wall = mix(attribute('color', 'vec3').mul(ph).mul(0.78), vec3(0.2, 0.19, 0.18).mul(ph), max(step(0.6, fract(seed.mul(31))), cov(P.y.sub(0.45)).mul(0.6))).mul(smoothstep(1, 0, P.y).mul(0.3).add(streak.mul(0.14)).oneMinus()).mul(smoothstep(0.3, 0, max(sg, 0)).mul(step(l.y, 3.06)).mul(0.35).oneMinus());
  const color = mix(mix(wall, mix(wall.mul(0.7), body, on).mul(shade), open), sc, sign).clamp(0.004, 0.95), glass = open.mul(on).mul(max(bar, max(low, shut)).oneMinus()), open24 = step(0.28, fract(id.mul(17))), m = new THREE.MeshPhysicalNodeMaterial({ side: THREE.DoubleSide }); m.userData.ior = 1.75;
  const emissive = mix(inside.mul(lamp).mul(vec3(1.25, 1.05, 0.8)).mul(glass).mul(open24), sc.mul(1.1), sign.mul(step(0.3, id2))).add(wall.mul(vec3(1, 0.76, 0.48)).mul(max(sg, 0).mul(-1.3).exp()).mul(0.4).mul(open24).mul(live).mul(sign.oneMinus()).mul(open.oneMinus()));
  return finish(m, f, { color, glass, rough: mix(mix(nm.z.mul(0.35).add(0.6), float(0.42), max(sign, open)), float(0.04), glass), emissive, n: mix(nm.xy.mul(2).sub(1).mul(vec2(1, -1)).mul(open.oneMinus()).mul(sign.oneMinus()).mul(0.8), vec2(id.sub(0.5), 0).mul(0.02), glass) });
}
