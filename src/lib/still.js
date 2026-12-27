// Tərpənməyən obyektlər. three.js hər kadr hər obyektin bütün ədədlərini yenidən yoxlayıb videokarta göndərir;
// şəhərin binaları, yolları, ağacları üçün bu artıqdır. Burada onlar yalnız dəyişəndə (və bir neçə saniyədə bir) yenilənir.
import { renderGroup } from 'three/tsl';
export const shared = (u) => u.setGroup(renderGroup);  // hamıya ortaq ədəd: vaxt, yağış, gecə; kadrda bir dəfə göndərilir
export const still = (o) => { o.updateMatrix(); o.updateMatrixWorld(true); o.matrixAutoUpdate = o.matrixWorldAutoUpdate = false; o.static = true; o.stamp = 0; if (o.isInstancedMesh && o.instanceMatrix.count <= 1000) o.instanceMatrix.count = 1001; return o; }; // 1000-dən azda three.js hər say üçün ayrıca şeyder qurur
export function watchStill(renderer) {
  const N = renderer._nodes, all = N.needsRefresh.bind(N), lead = new WeakMap(), seen = new WeakMap(); let epoch = 0;
  N.needsRefresh = (r) => {
    const o = r.object; if (!o.static) return all(r); const m = r.getMonitor(), f = N.nodeFrame;
    if (lead.get(m) !== f.renderId) { lead.set(m, f.renderId); seen.set(r, epoch + o.stamp); return true; } // hər materialdan biri ortaq ədədləri yeniləyir
    if (seen.get(r) !== epoch + o.stamp) { seen.set(r, epoch + o.stamp); return true; } return (f.frameId + o.id * 7) % 97 === 0;
  };
  return () => { epoch += 1e6; };
}
