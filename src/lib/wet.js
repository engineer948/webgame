// Yaş səth: yağışda asfalt tündləşir və parıldayır, çala yerlərdə gölməçə yığılır və güzgü kimi əks etdirir.
import * as THREE from 'three';
import { uniform, texture, positionWorld, normalWorldGeometry, materialRoughness, materialColor, materialNormal, cameraViewMatrix, smoothstep, mix, vec2, vec3, vec4, float, sin } from 'three/tsl';
import { shared } from './still.js';
export const wet = shared(uniform(0)), rainTime = shared(uniform(0)), rainNow = shared(uniform(0));
let map = null;
function puddles() { // təkrarlanan yumşaq səs-küy: harada su yığılır (r) və damcı halqaları üçün təsadüfi ədəd (g)
  const N = 256, d = new Uint8Array(N * N * 4), grid = (n) => { const g = Array.from({ length: n * n }, () => Math.random()), s = (t) => t * t * (3 - 2 * t); return (x, y) => { const u = (x / N) * n, v = (y / N) * n, i = Math.floor(u), j = Math.floor(v), a = s(u - i), b = s(v - j), q = (p, r) => g[((r + n) % n) * n + ((p + n) % n)]; return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; }; }, o = [grid(5), grid(11), grid(27), grid(64)];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = (y * N + x) * 4, v = o[0](x, y) * 0.48 + o[1](x, y) * 0.3 + o[2](x, y) * 0.16 + o[3](x, y) * 0.06; d[k] = v * 255; d[k + 1] = Math.random() * 255; d[k + 3] = 255; }
  const t = new THREE.DataTexture(d, N, N); Object.assign(t, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, needsUpdate: true }); return t;
}
export function soak(m, { pool = 1, dark = 0.5, film = 0.17 } = {}) {
  map ??= puddles(); const p = positionWorld.xz, flat = smoothstep(0.93, 0.995, normalWorldGeometry.y), n = texture(map, p.div(41)).r, deep = smoothstep(mix(float(0.7), float(0.45), wet), mix(float(0.76), float(0.53), wet), n).mul(flat).mul(smoothstep(0.02, 0.3, wet)).mul(pool), damp = wet.mul(flat.mul(0.7).add(0.3));
  const base = m.colorNode ?? materialColor, wave = vec2(sin(p.x.mul(9).add(p.y.mul(5)).add(rainTime.mul(7))), sin(p.y.mul(11).sub(p.x.mul(4)).add(rainTime.mul(8)))).mul(0.006).mul(rainNow), up = cameraViewMatrix.mul(vec4(vec3(wave.x, 1, wave.y), 0)).xyz.normalize();
  m.colorNode = vec4(base.rgb.mul(mix(float(1), float(1 - dark), damp)).mul(mix(float(1), float(0.55), deep)), 1); m.roughnessNode = mix(mix(m.roughnessNode ?? materialRoughness, float(film), damp.mul(0.86)), float(0.035), deep); m.normalNode = mix(m.normalNode ?? materialNormal, up, deep).normalize(); return m;
}
