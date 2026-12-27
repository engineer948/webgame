// Bütün teksturalar kodla çəkilir. Hündürlük şəklindən normal xəritə çıxarılır.
import * as THREE from 'three';
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d', { willReadFrequently: true }), w, h); return c; };
export const tex = (c, srgb = true) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
const sharp = (w, h, draw) => canvas(w * 2, h * 2, (g) => { g.scale(2, 2); draw(g, w, h); });
export function normalFrom(c, strength = 2) {
  const w = c.width, h = c.height, s = c.getContext('2d').getImageData(0, 0, w, h).data, H = (x, y) => s[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  return tex(canvas(w, h, (g) => { const o = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (H(x - 1, y) - H(x + 1, y)) * strength, dy = (H(x, y + 1) - H(x, y - 1)) * strength, l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
    o.data[i] = (dx / l * 0.5 + 0.5) * 255; o.data[i + 1] = (dy / l * 0.5 + 0.5) * 255; o.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; o.data[i + 3] = 255; } g.putImageData(o, 0, 0); }), false);
}
const speck = (g, w, h, n, lo, hi, a, size = 3) => { for (let i = 0; i < n; i++) { const v = lo + rnd() * (hi - lo); g.fillStyle = `rgba(${v},${v},${v},${a})`; const s = 1 + rnd() * size; g.fillRect(rnd() * w, rnd() * h, s, s); } };
const blobs = (g, w, h, n, v, a, r) => { for (let i = 0; i < n; i++) { const x = rnd() * w, y = rnd() * h, q = r * (0.4 + rnd()); for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) { const d = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, q); d.addColorStop(0, `rgba(${v},${v},${v},${a})`); d.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = d; g.fillRect(x + ox - q, y + oy - q, q * 2, q * 2); } } };

export function asphalt() {
  const h = canvas(1024, 1024, (g, w) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, w); speck(g, w, w, 90000, 50, 210, 0.5, 2); });
  return { normalMap: normalFrom(h, 0.9), // roughness-də hamar ləkələr: gecə işıq onlarda əks olunur
    map: tex(canvas(1024, 1024, (g, w) => { g.fillStyle = '#6b6b6e'; g.fillRect(0, 0, w, w); blobs(g, w, w, 26, 40, 0.22, 200); blobs(g, w, w, 20, 160, 0.12, 170); speck(g, w, w, 70000, 40, 190, 0.22, 2); g.strokeStyle = 'rgba(20,20,22,.5)'; g.lineWidth = 2; for (let i = 0; i < 6; i++) { let x = rnd() * w, y = rnd() * w; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 14; k++) g.lineTo((x += (rnd() - 0.5) * 60), (y += (rnd() - 0.3) * 50)); g.stroke(); } })),
    roughnessMap: tex(canvas(512, 512, (g, w) => { g.fillStyle = 'rgb(248,248,0)'; g.fillRect(0, 0, w, w); for (let i = 0; i < 40; i++) blobs(g, w, w, 1, 120, 0.3, 130); speck(g, w, w, 9000, 150, 255, 0.2, 2); }), false) };
}
export function paving() {
  const N = 8, tile = (g, w, f) => { const s = w / N; for (let y = 0; y < N; y++) for (let x = -1; x < N; x++) f(x * s + (y % 2 ? s / 2 : 0), y * s, s); };
  const h = canvas(1024, 1024, (g, w) => { g.fillStyle = '#222'; g.fillRect(0, 0, w, w); tile(g, w, (x, y, s) => { const v = 170 + rnd() * 50; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x + 3, y + 3, s - 6, s - 6); }); speck(g, w, w, 30000, 90, 230, 0.2); });
  return { normalMap: normalFrom(h, 1.6), map: tex(canvas(1024, 1024, (g, w) => { g.fillStyle = '#8d8677'; g.fillRect(0, 0, w, w); tile(g, w, (x, y, s) => { const v = 205 + rnd() * 40; g.fillStyle = `rgb(${v},${v - 5},${v - 16})`; g.fillRect(x + 3, y + 3, s - 6, s - 6); }); blobs(g, w, w, 20, 70, 0.12, 160); speck(g, w, w, 26000, 60, 240, 0.12); })) };
}
export function water() { return normalFrom(canvas(512, 512, (g, w) => { const o = g.createImageData(w, w); const k = Array.from({ length: 22 }, () => [Math.round((rnd() - 0.5) * 22), Math.round((rnd() - 0.5) * 22), rnd() * 7]); for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { let v = 0; for (const [a, b, p] of k) v += Math.sin(((a * x + b * y) / w) * Math.PI * 2 + p) / (1 + Math.hypot(a, b) * 0.12); const c = 128 + v * 14, i = (y * w + x) * 4; o.data[i] = o.data[i + 1] = o.data[i + 2] = c; o.data[i + 3] = 255; } g.putImageData(o, 0, 0); }), 5); }
export function leaves() { return tex(canvas(256, 256, (g) => { for (let i = 0; i < 95; i++) { const a = rnd() * 7, r = Math.sqrt(rnd()) * 98, v = 90 + rnd() * 120; g.save(); g.translate(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); g.rotate(rnd() * 7); g.fillStyle = `rgb(${v * 0.72},${v},${v * 0.42})`; g.beginPath(); g.ellipse(0, 0, 17, 8, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(30,50,10,.35)'; g.beginPath(); g.moveTo(-16, 0); g.lineTo(16, 0); g.stroke(); g.restore(); } })); }

// Fasad: 0 klassik daş, 1 yeni bina, 2 şüşə qüllə. Rəng, relyef, parlaqlıq və gecə işıqları birlikdə çəkilir.
export function facade(style) {
  const W = 1024, n = 8, s = W / n, lit = Array.from({ length: n * n }, () => rnd()), tone = Array.from({ length: n * n }, () => rnd());
  const each = (f) => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) f(x * s, y * s, y * n + x); };
  const win = style === 0 ? [34, 22, 60, 82] : style === 1 ? [14, 26, 100, 70] : [3, 3, 122, 104];
  const arch = (g, x, y, w, h) => { g.beginPath(); if (style === 0) { g.moveTo(x, y + h); g.lineTo(x, y + 18); g.quadraticCurveTo(x + w / 2, y - 12, x + w, y + 18); g.lineTo(x + w, y + h); g.closePath(); } else g.rect(x, y, w, h); g.fill(); };
  const layer = (wall, frame, glass, bar, extra, make = sharp) => make(W, W, (g) => {
    g.fillStyle = wall; g.fillRect(0, 0, W, W); extra?.(g);
    each((x, y, i) => { const [a, b, w, h] = win; g.fillStyle = frame; if (style !== 2) arch(g, x + a - 7, y + b - 7, w + 14, h + 12); if (style === 0) g.fillRect(x + a - 14, y + b + h, w + 28, 9); g.fillStyle = typeof glass === 'function' ? glass(i) : glass; arch(g, x + a, y + b, w, h); g.fillStyle = bar; g.fillRect(x + a + w / 2 - 2, y + b, 4, h); if (style === 0) g.fillRect(x + a, y + b + 30, w, 4); });
  });
  const blocks = (v) => (g) => { if (style === 0) for (let r = 0; r < 32; r++) for (let c = 0; c < 16; c++) { const k = v + (rnd() - 0.5) * 26; g.fillStyle = `rgb(${k},${k},${k})`; g.fillRect(c * 64 + (r % 2) * 32 + 1, r * 32 + 1, 62, 30); } if (style === 1) for (let r = 0; r < 8; r++) { g.fillStyle = `rgb(${v - 40},${v - 40},${v - 40})`; g.fillRect(0, r * s + 110, W, 8); } speck(g, W, W, 14000, v - 60, 255, 0.1); };
  const h = layer('#969696', '#d8d8d8', '#303030', '#808080', blocks(150), canvas);
  return {
    map: tex(layer(style === 2 ? '#8b969c' : '#e8e8e8', style === 0 ? '#ffffff' : '#a4a8ab', (i) => ['#38454e', '#2c3a44', '#4a5a63'][Math.floor(tone[i] * 3)], style === 0 ? '#d9d2c4' : '#c4c8ca', style === 2 ? null : blocks(226))),
    normalMap: normalFrom(h, 2.6),
    orm: tex(layer('rgb(255,215,0)', 'rgb(255,190,0)', 'rgb(255,22,205)', 'rgb(255,130,0)'), false),
    emissiveMap: tex(sharp(W, W, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, W, W); each((x, y, i) => { if (lit[i] > 0.42) return; const [a, b, w, hh] = win, q = g.createLinearGradient(0, y + b, 0, y + b + hh), c = style === 2 ? ['#dfeaff', '#fff1d8'][i % 2] : ['#ffc477', '#ffdca4', '#ffae5c', '#e8f0ff'][Math.floor(tone[i] * 4)]; q.addColorStop(0, c); q.addColorStop(1, '#6b4320'); g.fillStyle = q; arch(g, x + a, y + b, w, hh); if (tone[i] > 0.5) { g.fillStyle = 'rgba(60,20,10,.45)'; g.fillRect(x + a, y + b, 14, hh); g.fillRect(x + a + w - 14, y + b, 14, hh); } g.fillStyle = '#000'; g.fillRect(x + a + w / 2 - 2, y + b, 4, hh); }); })),
  };
}
export function shops() { // birinci mərtəbə: vitrinlər və lövhələr
  const W = 2048, H = 256, n = 8, s = W / n, names = ['MARKET', 'ÇAY EVİ', 'APTEK', 'DÖNƏR', 'KİTAB', 'GÜL', 'BƏRBƏR', 'PLOV'], cols = ['#1f7a4d', '#a3352c', '#1b8a5a', '#c9641c', '#274b8c', '#a02f6c', '#20262c', '#8c6a1d'];
  const row = (f) => (g) => { g.imageSmoothingEnabled = true; for (let i = 0; i < n; i++) f(g, i * s, i); };
  const sign = (g, x, i, dim) => { g.fillStyle = cols[i]; g.fillRect(x + 14, 14, s - 28, 50); g.fillStyle = dim ? '#fff' : '#fffbe8'; g.font = '700 34px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(names[i], x + s / 2, 41); };
  const map = sharp(W, H, (g) => { g.fillStyle = '#cfc6b6'; g.fillRect(0, 0, W, H); row((g, x, i) => { g.fillStyle = '#2b2f33'; g.fillRect(x + 14, 74, s - 28, H - 80); g.fillStyle = '#39454c'; g.fillRect(x + 20, 80, 140, H - 100); g.fillStyle = '#46525a'; g.fillRect(x + 168, 80, 62, H - 88); sign(g, x, i, true); })(g); });
  return { map: tex(map), normalMap: normalFrom(canvas(W, H, (g) => { g.fillStyle = '#999'; g.fillRect(0, 0, W, H); row((g, x) => { g.fillStyle = '#ddd'; g.fillRect(x + 12, 12, s - 24, 54); g.fillStyle = '#555'; g.fillRect(x + 14, 74, s - 28, H - 80); g.fillStyle = '#222'; g.fillRect(x + 20, 80, 140, H - 100); g.fillRect(x + 168, 80, 62, H - 88); })(g); }), 2),
    orm: tex(canvas(W, H, (g) => { g.fillStyle = 'rgb(255,200,0)'; g.fillRect(0, 0, W, H); row((g, x) => { g.fillStyle = 'rgb(255,18,170)'; g.fillRect(x + 20, 80, 140, H - 100); g.fillRect(x + 168, 80, 62, H - 88); })(g); }), false),
    emissiveMap: tex(sharp(W, H, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); row((g, x, i) => { sign(g, x, i); if (i === 4 || i === 6) return; const q = g.createLinearGradient(0, 80, 0, H); q.addColorStop(0, '#fff0cf'); q.addColorStop(1, '#8a5a2a'); g.fillStyle = q; g.fillRect(x + 20, 80, 140, H - 100); g.fillRect(x + 168, 80, 62, H - 88); g.fillStyle = 'rgba(40,20,10,.55)'; for (let k = 0; k < 9; k++) g.fillRect(x + 24 + k * 15, 150 + ((k * 37) % 40), 11, 80); })(g); })) };
}
