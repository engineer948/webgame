// Memarlıq hissələri: məşhur binalar bunlardan yığılır. Hər modul həqiqi həndəsədir:
// divarda kəsilmiş boşluq, dərin çərçivə, daş haşiyə, sütun, karniz, sürahi.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const TAU = Math.PI * 2, C = new THREE.Color();

// Hər şey eyni formata gətirilir: position, normal, uv (metrlə), color
export function norm(g, color) {
  g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
  const n = g.attributes.position.count; if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  if (color !== undefined || !g.attributes.color) { C.set(color ?? 0xffffff); const a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = C.r; a[i * 3 + 1] = C.g; a[i * 3 + 2] = C.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
  return g;
}
export const join = (l) => mergeGeometries(l.filter(Boolean).map((g) => norm(g)));
export const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z); // y: alt səth
export const lathe = (pts, n = 32, a0 = 0, a1 = TAU) => { const g = new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(Math.max(0.0001, p[0]), p[1])), n, a0, a1), r = Math.max(...pts.map((p) => p[0])), u = g.attributes.uv, y0 = pts[0][1]; let k = 0; for (let i = 0; i <= n; i++) { let v = 0; for (let j = 0; j < pts.length; j++, k++) { if (j) v += Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]); u.setXY(k, (i / n) * (a1 - a0) * r, y0 + v); } } return g; };
export const extrude = (s, depth, bevel = 0.02, seg = 10) => new THREE.ExtrudeGeometry(s, { depth, curveSegments: seg, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1 });
// Profil (z çölə, y yuxarı) x boyu w metr çəkilir
export const bar = (pts, w) => { const s = new THREE.Shape(); pts.forEach(([z, y], i) => (i ? s.lineTo(z, y) : s.moveTo(z, y))); return new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(w / 2, 0, 0); };

export const area = (r) => { let a = 0; for (let k = 0; k < r.length; k++) { const p = r[k], q = r[(k + 1) % r.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
export const ccw = (r) => (area(r) > 0 ? [...r].reverse() : r); // hər tərəfin çöl normalı (-dz, dx)
export function offset(ring, d) { // künclər bucaq altında birləşir
  const n = ring.length; return ring.map((p, i) => {
    const a = ring[(i + n - 1) % n], b = ring[(i + 1) % n], l1 = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1, l2 = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1, n1 = [-(p[1] - a[1]) / l1, (p[0] - a[0]) / l1], n2 = [-(b[1] - p[1]) / l2, (b[0] - p[0]) / l2], k = d / Math.max(0.35, 1 + n1[0] * n2[0] + n1[1] * n2[1]);
    return [p[0] + (n1[0] + n2[0]) * k, p[1] + (n1[1] + n2[1]) * k];
  });
}
// Bina boyunca profil: karniz, kəmər, sokl. prof = [[çıxıntı, y], ...] aşağıdan yuxarı
export function mould(ring, prof, color, smooth = false) {
  const p = [], nr = [], uv = [], R = prof.map(([d]) => offset(ring, d)), n = ring.length;
  for (let j = 0; j < prof.length - 1; j++) { const dy = prof[j + 1][1] - prof[j][1], dd = prof[j + 1][0] - prof[j][0], q = Math.hypot(dy, dd) || 1; let run = 0;
    for (let i = 0; i < n; i++) { const k = (i + 1) % n, A = R[j][i], B = R[j][k], D = R[j + 1][k], E = R[j + 1][i], l = Math.hypot(ring[k][0] - ring[i][0], ring[k][1] - ring[i][1]); if (l < 0.01) continue;
      const nx = -(ring[k][1] - ring[i][1]) / l, nz = (ring[k][0] - ring[i][0]) / l, N = [nx * dy / q, -dd / q, nz * dy / q], y0 = prof[j][1], y1 = prof[j + 1][1];
      for (const [v, y, u] of [[A, y0, 0], [B, y0, l], [D, y1, l], [A, y0, 0], [D, y1, l], [E, y1, 0]]) { p.push(v[0], y, v[1]); nr.push(...N); uv.push(run + u, y); } run += l; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nr, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); if (smooth) g.computeVertexNormals(); return norm(g, color);
}
export function cap(ring, y, color) { // düz dam
  const v = ring.map(([x, z]) => new THREE.Vector2(x, z)), t = THREE.ShapeUtils.triangulateShape(v, []), p = [], n = []; for (const [a, b, c] of t) { const A = v[a], B = v[b], D = v[c], up = (B.y - A.y) * (D.x - A.x) - (B.x - A.x) * (D.y - A.y) > 0; for (const q of up ? [A, B, D] : [A, D, B]) { p.push(q.x, y, q.y); n.push(0, 1, 0); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); return norm(g, color);
}
export function smoothRing(ring, n) { const c = new THREE.CatmullRomCurve3(ring.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'centripetal'); return c.getSpacedPoints(n).slice(0, n).map((p) => [p.x, p.z]); }

// Boşluğun konturu: 0 düz, 1 yarımdairə tağ, 2 sivri tağ. e: hər tərəfdən genişlənmə
export function opening(P, w, h, y0, arch, e = 0, seg = 14) {
  const a = w / 2 + e, b = y0 - (e > 0 ? 0 : e); P.moveTo(-a, b); P.lineTo(a, b);
  if (arch === 1) { const s = y0 + h - w / 2; for (let i = 0; i <= seg; i++) { const t = (i / seg) * Math.PI; P.lineTo(Math.cos(t) * a, s + Math.sin(t) * a); } }
  else if (arch === 2) { const R = a * 1.5, s = y0 + h - Math.sqrt((w * 0.75) ** 2 - (w * 0.25) ** 2), m = Math.acos((R - a) / R), k = Math.ceil(seg / 2); for (let i = 0; i <= k; i++) { const t = (i / k) * m; P.lineTo(a - R + Math.cos(t) * R, s + Math.sin(t) * R); } for (let i = k - 1; i >= 0; i--) { const t = (i / k) * m; P.lineTo(R - a - Math.cos(t) * R, s + Math.sin(t) * R); } }
  else { P.lineTo(a, y0 + h + e); P.lineTo(-a, y0 + h + e); }
  P.closePath(); return P;
}
function reveal(w, h, y0, arch, depth) { // boşluğun daxili yanları
  const q = opening(new THREE.Path(), w, h, y0, arch).getPoints(), p = [], n = [], u = []; for (let i = 0; i < q.length - 1; i++) { const a = q[i], b = q[i + 1], l = a.distanceTo(b); if (l < 1e-4) continue; const nx = -(b.y - a.y) / l, ny = (b.x - a.x) / l; for (const [v, z] of [[a, 0], [b, -depth], [b, 0], [a, 0], [a, -depth], [b, -depth]]) { p.push(v.x, v.y, z); n.push(nx, ny, 0); u.push(z, v.y); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); return g;
}
export const baluster = (h = 0.8, n = 12) => lathe([[0.08, 0], [0.08, 0.06], [0.05, 0.08], [0.045, 0.14], [0.085, 0.3], [0.08, 0.38], [0.045, 0.56], [0.04, 0.66], [0.07, 0.7], [0.08, 0.72], [0.08, 0.8]].map(([r, y]) => [r, (y / 0.8) * h]), n);
export function column(h, r, n = 24, order = 1) { // baza, bir az daralan gövdə, kapitel
  const g = [box(r * 2.9, r * 0.5, r * 2.9), lathe([[r * 1.4, r * 0.5], [r * 1.45, r * 0.7], [r * 1.35, r * 0.9], [r * 1.12, r * 1], [r * 1.2, r * 1.25], [r * 1.02, r * 1.45], [r, r * 1.6], [r * 0.98, h * 0.4], [r * 0.84, h - r * 2.2], [r * 0.95, h - r * 2.1], [r * 0.86, h - r * 1.95], [r * 0.9, h - r * 1.6], [r * 1.35, h - r * 0.7], [r * 1.35, h - r * 0.5]], n), box(r * 3, r * 0.5, r * 3, 0, h - r * 0.5, 0)];
  if (order && n > 12) for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, s = new THREE.Shape(); s.moveTo(-0.3 * r, 0); s.quadraticCurveTo(-0.42 * r, 0.8 * r, 0, 1.25 * r); s.quadraticCurveTo(0.42 * r, 0.8 * r, 0.3 * r, 0); g.push(extrude(s, r * 0.1, r * 0.04, 6).rotateX(0.28).translate(0, h - r * 1.9, r * 0.86).rotateY(a)); }
  return join(g);
}

// Divar modulu: w x h panel, içində boşluq. Nəticə materiala görə bölünür.
// o: {w,h, ow,oh,oy, arch, depth, trim, wall, wood, sill, hood, key, col (yanda yarımsütun), loggia, muntin, rose}; hi: tam detal
export function bay(o, hi = true) {
  const { w, h, ow, oh, oy, arch = 0, depth = 0.45, wall, trim, wood = 0x2a211b, loggia = false } = o, stone = [], dark = [], glass = [], seg = hi ? 16 : 6, z = (c, g) => stone.push(norm(g, c));
  const f = new THREE.Shape(); f.moveTo(-w / 2, 0); f.lineTo(w / 2, 0); f.lineTo(w / 2, h); f.lineTo(-w / 2, h); f.closePath(); f.holes.push(opening(new THREE.Path(), ow, oh, oy, arch, 0, seg)); z(wall, new THREE.ShapeGeometry(f)); z(wall, reveal(ow, oh, oy, arch, depth));
  const pane = opening(new THREE.Shape(), ow, oh, oy, arch, 0, seg); (loggia ? dark : glass).push(norm(new THREE.ShapeGeometry(pane).translate(0, 0, -depth), loggia ? 0x1a1613 : 0xffffff));
  const rib = (x, y, a, b, d = 0.05) => dark.push(norm(box(a, b, d, x, y, -depth + d / 2 + 0.01), wood)), top = oy + oh - (arch === 1 ? ow / 2 : arch === 2 ? ow * 0.707 : 0);
  if (!loggia) { rib(0, oy, 0.07, oh - 0.02); rib(0, oy + (top - oy) * (arch ? 0.98 : 0.68), ow, 0.07); if (hi) { const r = opening(new THREE.Shape(), ow, oh, oy, arch, 0, seg); r.holes.push(opening(new THREE.Path(), ow - 0.16, oh - 0.12, oy + 0.08, arch, 0, seg)); dark.push(norm(extrude(r, 0.06, 0, seg).translate(0, 0, -depth + 0.01), wood)); const m = o.muntin ?? 2; for (let i = 1; i <= m; i++) rib(0, oy + ((top - oy) * 0.68 * i) / (m + 1), ow, 0.035, 0.035); rib(-ow / 4, oy, 0.035, top - oy, 0.035); rib(ow / 4, oy, 0.035, top - oy, 0.035); if (arch) for (let i = 1; i < 6; i++) { const t = (i / 6) * Math.PI, l = ow / 2 - 0.05; dark.push(norm(box(0.03, l, 0.035).rotateZ(t - Math.PI / 2).translate(0, top, -depth + 0.03), wood)); } } }
  if (trim !== undefined) {
    const t = o.tw ?? 0.2, r = opening(new THREE.Shape(), ow, oh, oy, arch, t, seg); r.holes.push(opening(new THREE.Path(), ow, oh, oy, arch, 0, seg)); z(trim, extrude(r, hi ? 0.07 : 0.09, hi ? 0.02 : 0, seg));
    if (hi && o.rope) { const c = opening(new THREE.Path(), ow, oh, oy, arch, t + 0.05, 24).getSpacedPoints(46).filter((p) => p.y > oy + 0.05); for (const p of c) z(trim, new THREE.SphereGeometry(0.062, 6, 4).translate(p.x, p.y, 0.08)); }
    if (hi && o.sill !== 0) z(trim, bar([[0, 0], [0.12, 0], [0.2, 0.05], [0.22, 0.09], [0.22, 0.14], [0, 0.18]], ow + t * 2 + 0.2).translate(0, oy - 0.16, 0));
    if (hi && o.key) { const k = new THREE.Shape(); k.moveTo(-0.1, 0); k.lineTo(0.1, 0); k.lineTo(0.17, 0.5); k.lineTo(-0.17, 0.5); z(trim, extrude(k, 0.16, 0.02).translate(0, oy + oh - 0.06, 0)); }
    if (o.hood) { const H = oy + oh + t + 0.12; z(trim, bar([[0, 0], [0.1, 0], [0.14, 0.06], [0.3, 0.12], [0.34, 0.2], [0.34, 0.26], [0, 0.3]], ow + t * 2 + 0.4).translate(0, H, 0)); if (hi) { for (const s of [-1, 1]) z(trim, bar([[0, 0], [0.05, 0.02], [0.2, 0.3], [0.2, 0.36], [0, 0.36]], 0.14).translate(s * (ow / 2 + t), H - 0.34, 0)); if (o.hood === 2) { const p = new THREE.Shape(), a = ow / 2 + t + 0.2; p.moveTo(-a, 0); p.lineTo(a, 0); p.lineTo(0, a * 0.42); z(trim, extrude(p, 0.22, 0.03).translate(0, H + 0.28, 0)); } } }
  }
  if (o.col) { const r = o.col, a = hi ? 12 : 6, q = column(o.ch ?? h, r, a); for (const s of [-1, 1]) z(o.cc ?? trim, q.clone().translate(s * w / 2, 0, o.cz ?? 0.02)); }
  if (o.rose && hi) { const y = o.rose, r = 0.42; z(trim, new THREE.TorusGeometry(r, 0.07, 6, 24).translate(0, y, 0.03)); for (let i = 0; i < 4; i++) z(trim, new THREE.TorusGeometry(r * 0.42, 0.04, 4, 14).translate(Math.cos((i / 4) * TAU) * r * 0.45, y + Math.sin((i / 4) * TAU) * r * 0.45, 0.03)); }
  if (o.rail && hi) { for (let i = 0; i < Math.floor(ow / 0.26); i++) z(trim, baluster(0.75, 8).translate(-ow / 2 + 0.13 + i * (ow / Math.floor(ow / 0.26)), oy + 0.05, o.rz ?? -0.15)); z(trim, bar([[-0.13, 0], [0.13, 0], [0.16, 0.05], [0.13, 0.12], [-0.13, 0.12]], ow).translate(0, oy + 0.8, o.rz ?? -0.15)); }
  return { stone: join(stone), dark: dark.length ? join(dark) : null, glass: glass.length ? join(glass) : null };
}
