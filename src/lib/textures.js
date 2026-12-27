// Kodla çəkilən teksturalar (foto teksturalar assets/tex-dədir). Hündürlük şəklindən normal xəritə çıxarılır.
import * as THREE from 'three';
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d', { willReadFrequently: true }), w, h); return c; };
export const tex = (c, srgb = true) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
export function normalFrom(c, strength = 2) {
  const w = c.width, h = c.height, s = c.getContext('2d').getImageData(0, 0, w, h).data, H = (x, y) => s[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  return tex(canvas(w, h, (g) => { const o = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (H(x - 1, y) - H(x + 1, y)) * strength, dy = (H(x, y + 1) - H(x, y - 1)) * strength, l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
    o.data[i] = (dx / l * 0.5 + 0.5) * 255; o.data[i + 1] = (dy / l * 0.5 + 0.5) * 255; o.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; o.data[i + 3] = 255; } g.putImageData(o, 0, 0); }), false);
}

export function water() { return normalFrom(canvas(512, 512, (g, w) => { const o = g.createImageData(w, w); const k = Array.from({ length: 22 }, () => [Math.round((rnd() - 0.5) * 22), Math.round((rnd() - 0.5) * 22), rnd() * 7]); for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { let v = 0; for (const [a, b, p] of k) v += Math.sin(((a * x + b * y) / w) * Math.PI * 2 + p) / (1 + Math.hypot(a, b) * 0.12); const c = 128 + v * 14, i = (y * w + x) * 4; o.data[i] = o.data[i + 1] = o.data[i + 2] = c; o.data[i + 3] = 255; } g.putImageData(o, 0, 0); }), 5); }
// Budaq: nazik çubuqların üstündə xırda yarpaqlar, aralarından səma görünür
export function leaves() { return tex(canvas(512, 512, (g) => { for (let b = 0; b < 17; b++) { let x = 256 + (rnd() - 0.5) * 60, y = 256 + (rnd() - 0.5) * 60, a = (b / 17) * 6.283 + rnd() * 0.5; const n = 13 + Math.floor(rnd() * 5), v = 125 + rnd() * 70; for (let i = 0; i < n; i++) { const X = x + Math.cos(a) * 15, Y = y + Math.sin(a) * 15; g.strokeStyle = '#4a3b26'; g.lineWidth = 3 - i * 0.14; g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke(); x = X; y = Y; a += (rnd() - 0.5) * 0.45; if (Math.hypot(x - 256, y - 256) > 232) break;
  for (const s of [1, -1]) { const k = v + (rnd() - 0.5) * 46, l = 13 + rnd() * 9; g.save(); g.translate(x, y); g.rotate(a + s * (0.7 + rnd() * 0.7)); g.fillStyle = `rgb(${k * 0.78},${k},${k * 0.45})`; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.5, -l * 0.42, l * 1.5, 0); g.quadraticCurveTo(l * 0.5, l * 0.42, 0, 0); g.fill(); g.strokeStyle = 'rgba(225,235,170,.28)'; g.lineWidth = 1; g.beginPath(); g.moveTo(1, 0); g.lineTo(l * 1.3, 0); g.stroke(); g.restore(); } } } })); }
