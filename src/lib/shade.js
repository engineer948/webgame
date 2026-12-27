// Yalnız kölgə salan obyekt: 1-ci təbəqədədir, kamera onu görmür, kölgə kameraları görür.
import * as THREE from 'three';
import { still } from './still.js';
const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
export function shade(geos, fixed = true) {
  let n = 0, m = 0; for (const g of geos) { n += g.attributes.position.count; m += g.index?.count ?? g.attributes.position.count; }
  const P = new Float32Array(n * 3), I = new Uint32Array(m); let v = 0, k = 0;
  for (const g of geos) { const a = g.attributes.position, x = g.index; P.set(a.array, v * 3); for (let i = 0, c = x?.count ?? a.count; i < c; i++) I[k++] = (x ? x.getX(i) : i) + v; v += a.count; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere();
  const o = new THREE.Mesh(g, mat); o.castShadow = true; o.layers.set(1); return fixed ? still(o) : o;
}
