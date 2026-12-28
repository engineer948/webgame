// Oyun başlamazdan əvvəl hər şey bir dəfə çəkilir: şeyderlər və modellər videokarta burada gedir, sürərkən yox.
// Əks halda hər yeni maşın, bina və ya yağış ilk dəfə görünəndə kadr donurdu.
import { TYPES } from './carModel.js';
import { Human, officer } from './human.js';
import { on } from './gfx.js';
const wait = (r) => r.renderer.backend.device?.queue.onSubmittedWorkDone() ?? Promise.resolve();
export async function warm(core) {
  const r = core.get('render'), { scene, camera } = r, cars = [], men = [], back = [], show = (o, k, v) => { back.push([o, k, o[k]]); o[k] = v; };
  for (let i = 0; i < 2; i++) core.tick(1 / 60); // hamı öz yerinə keçsin, kamera qurulsun
  const V = core.get('vehicles'), put = (g) => { g.position.copy(camera.position); g.position.y -= 60; scene.add(g); };
  for (const id of Object.keys(TYPES)) { const c = V.model(id, 0xf4f4f2); for (const l of [0, 1, 2]) c.setDetail(l); c.setDriver(true); put(c.group); cars.push(c); }
  for (let i = 0; i < 14; i++) { const h = new Human(scene, i < 12 ? i : officer(i)); put(h.root); men.push(h); }
  const all = () => scene.traverse((o) => { if (o.isMesh || o.isGroup || o.isSprite) { if (o.isMesh) show(o, 'frustumCulled', false); if (!o.visible) show(o, 'visible', true); } });
  for (const step of [0, 1]) { for (const c of cars) c.setBrake(!!step); for (const h of men) h.setDetail(step + 1); all(); for (const o of core.get('city').props) if (o.shadow) show(o.im, 'castShadow', true); r.refresh(); r.renderer._nodes.nodeFrame.update(); r.draw(); await wait(r); for (const [o, k, v] of back.splice(0).reverse()) o[k] = v; }
  for (const c of cars) c.group.removeFromParent(); for (const h of men) h.root.removeFromParent(); // silinmir: şeyderlər yaddaşda qalsın
  warm.keep ??= [cars, men]; r.refresh();
}
on(['light', 'shadow'], () => { if (globalThis.core?.running) setTimeout(() => globalThis.core.emit('toast', 'Qrafika yenidən qurulur'), 0); });
