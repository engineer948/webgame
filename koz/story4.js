// 4-cü fəsil, "Açıq": Aras körpünün altına düşür, ovçu dronlardan gizlənir və onu oyadan açığı başqa şeylərdə də görməyə başlayır.
import * as THREE from 'three';
import { Lower, LOW } from './lower.js';
import { Drones } from './drone.js';
import { Gap } from './gap.js';
import { setStage } from './story.js';
import { U, grade } from './gfx.js';
const V = THREE.Vector3, o = (x, y, z) => new V(LOW + x, y, z), HP = 4;
function build(G) { const L = (G.low = new Lower(G.scene)); for (const w of L.walls) G.world.wall(...w); G.drones = new Drones(G.scene, 5); G.gap = new Gap(G); G.lowBoxes = [...L.walls]; }
export function leaveLow(G) { if (!G.low) return; G.low.root.visible = G.inLow = G.gap.on = false; G.gap.clear(); G.gap.reset(); G.drones.clear(); G.onGap = null; const b = G.world.boxes, i = b.indexOf(G.low.gateWall); if (i >= 0) b.splice(i, 1); G.lowBoxes.length = G.low.walls.length; G.died = ''; }
export function lowTick(G, dt) { // hər kadr: işıq, dronlar, zərbələr
  const L = G.low, z = G.camera.position.z, A = G.aras; L.update(G.time, dt); L.see(z); G.warmth = 1; G.sun.intensity = 0.25; G.sun.color.set(0x8fdcff); G.hemi.intensity = 0.7; let n = 0; for (const l of L.lights) if (n < 6 && z >= l.z0 && z <= l.z1) { const q = G.lights[n++]; q.position.set(LOW + l.p[0], l.p[1], l.p[2]); q.color.set(l.c); q.base = l.k; } for (; n < 6; n++) G.lights[n].base = 0;
  const play = G.modeName === 'play' && !G.dead, s = G.look4; s.target.x = A.pos.x; s.target.y = A.pos.y; s.target.z = A.pos.z; s.hidden = !play || G.gap.hidden; s.sneak = !!G.sneak; s.noise = play && G.moving > 3 ? 5 : 0; const r = G.drones.update(G.time, dt, s); if (!play) return;
  if (r.seen > 0.5 && !G.told4) { G.told4 = true; G.say('Aras', 'Məni gördü.', 1.8); } if (r.hits) { G.hp -= r.hits; G.snd.boom(); G.flash = 0.35; if (G.hp <= 0) { G.gap.on = false; G.die(); return; } G.hud.prompt(`${G.hp} zərbə də dözərsən`); } if (G.hp < HP && !r.alarm && (G.heal4 += dt) > 5) { G.hp++; G.heal4 = 0; } else if (r.alarm) G.heal4 = 0;
  if (G.flash > 0) { G.flash -= dt; U.cold.value = Math.max(U.cold.value, G.flash * 2.4); }
}
function enter(G) {
  setStage(G); const { world: W, snd } = G, L = G.low; G.inLow = true; L.root.visible = true; L.gate(0); W.boxes.push(L.gateWall); G.lowBoxes.push(L.gateWall); W.street.visible = W.vista.visible = false; G.sky.visible = false; G.wagon.visible = false; G.fires.list.length = 0; for (const p of G.cast) p.root.visible = false; U.snow.value = U.fall.value = 0; U.fog.value.set(0x0a181d); U.dens.value = 0.012; U.glowK.value = 0; G.scene.environmentIntensity = 0.12; grade('lab'); Object.assign(snd.level, { wind: 0.25, pad: 0.5, fire: 0 }); G.combat.reset(); G.combat.on = false; G.embers = 0; G.warmth = 1; G.hp = HP; G.heal4 = 0; G.sneak = false; G.look4 = { target: { x: 0, y: 0, z: 0 }, hidden: true, sneak: false, noise: 0, boxes: G.lowBoxes }; document.getElementById('heat').style.visibility = 'hidden';
  G.died = 'Səni müalicəyə qaytardılar'; const D = G.drones, P = (p) => p.map(([x, z]) => [LOW + x, z]); D.onEvent = (n) => { if (n === 'spot') snd.alarm(); else if (n === 'charge') snd.beep(); else if (n === 'pulse') snd.noise(0.25, 1800, 0.25); else if (n === 'freeze' || n === 'break') snd.clang(0.6); };
  const way = [1, 2, 3, 4].map((i) => L.patrol[i]); way.forEach((p, i) => D.set(i, { path: P(p), y: 2.7 })); const S = L.seams.map((s) => ({ ...s, x: s.x + LOW, kind: s.kind === 'drone-dock' ? 'drone' : s.kind, dock: s.kind === 'drone-dock', sec: s.kind === 'door' ? undefined : 25, label: { door: s.id === 'qapı-3' ? 'Darvazanı aç' : 'İçəridə gizlən', 'drone-dock': 'Dronu öz tərəfinə keçir', camera: 'Kameranı kor et', light: 'İşığı söndür' }[s.kind] })); D.list.forEach((d, i) => { if (i < way.length) S.push({ id: 'drone' + i, n: i, kind: 'drone', x: 0, y: 2, z: 0, ry: 0, follow: () => d.pos, sec: 14, label: 'Dronu dondur' }); });
  G.gap.reset(); G.gap.set(S); G.gap.onFull = () => { G.say('Səsucaldan', 'Xəta 417 tapıldı. Bütün dronlar ora.', 3.4); snd.alarm(); D.list.forEach((d, i) => { if (D.alive(i) && !d.friend) D.hit(i, 0); }); };
  G.onGap = (s) => { snd.empty(); G.log.gaps = (G.log.gaps ?? 0) + 1; if (s.kind === 'door') { if (s.id === 'qapı-3') G.gate4 = true; else G.gap.veil(3); } else if (s.n !== undefined) D.freeze(s.n, 9); else if (s.dock) { let b = -1, m = 1e9; D.list.forEach((d, i) => { const q = Math.hypot(d.pos.x - s.x, d.pos.z - s.z); if (D.alive(i) && q < m) { m = q; b = i; } }); if (b >= 0) D.turn(b, 12); } else G.gap.veil(s.kind === 'camera' ? 7 : 5); };
}
export function* chapter4(G, keep) {
  yield* G.load('low', build); enter(G); const { snd } = G, L = G.low, A = G.aras; G.gate4 = false; G.retry = () => chapter4(G, true); G.mode('cine'); A.root.visible = true; A.put(LOW, 0, keep && G.far4 ? -46 : -4, Math.PI); A.play('idle', 0); G.black = 1;
  if (!keep) { G.told4 = G.far4 = false; snd.boom(); G.fade(0, 2.2); G.talk([[1, 'Aras', 'Diriyəm. Deməli, bu, yuxu deyil.', 3], [6, 'Səsucaldan', 'Subyekt 417 aşağı qata düşüb. Ovçu dronlar, işə başlayın.', 4]]); yield* G.shot(10.6, o(2.2, 0.7, -8.5), o(1.2, 1.6, -7), o(0, 1.3, -4), o(0, 1.5, -4), 48); } else G.fade(0, 1);
  G.yaw = 0; G.pitch = 0.1; G.mode('play'); G.gap.on = true; G.goal('Bağlı darvazaya çat'); G.hud.prompt('C ilə əyil, dronların işığına düşmə'); let told = false, shown = false;
  while (!G.gate4) {
    const z = A.pos.z; if (z < -14 && !told && !keep) { told = true; G.talk([[0, 'Aras', 'Divar çatlayıb. İçindən köz işığı gəlir.', 3.2], [4, 'Aras', 'Bunu məndən başqa görən var?', 2.6]]); }
    if (z < -49) G.far4 = true; if (z < -74 && !shown) { shown = true; G.goal('Darvazanın sol tərəfindəki açığı tap: Q saxla, E bas'); } yield 0;
  }
  // darvaza
  G.goal(); snd.clang(1); snd.noise(1.6, 300, 0.4); G.lowBoxes.splice(G.lowBoxes.indexOf(L.gateWall), 1); G.world.boxes.splice(G.world.boxes.indexOf(L.gateWall), 1); for (let t = 0; t < 1; t += G.dt / 1.5) { L.gate(t); yield 0; } L.gate(1); G.goal('Tunelə gir');
  const P = G.poor, at = { x: 0.3, z: -98 }; [[-0.6, 1], [0.9, 1.3], [-1.2, -0.9], [-0.5, -2], [0.7, -2.3], [1.6, -2.4]].forEach(([x, z], i) => { const p = P[i]; p.root.visible = true; p.put(LOW + at.x + x, 0, at.z + z).face(LOW + 0.9, -98); p.play('idle', 0); p.warm = i > 1; }); G.fires.add(LOW + 0.9, 0.72, -98, 0.8, 0.8);
  while (A.pos.z > -90) yield 0; snd.clang(1); G.gap.on = false; G.drones.clear(); for (let t = 1; t > 0; t -= G.dt / 0.8) { L.gate(t); yield 0; } L.gate(0); G.world.boxes.push(L.gateWall); G.mode('cine'); G.goal(); G.retry = null;
  const Q = P[0], N = P[1], c = (x, y, z) => o(at.x + x, y, at.z + z); A.put(LOW + at.x, 0, at.z + 3.6, Math.PI); A.play('idle', 0); Q.face(A.pos.x, A.pos.z); N.face(A.pos.x, A.pos.z); Q.warm = N.warm = false; Q.play('idle', 0); N.play('idle', 0); snd.level.pad = 0.3; snd.level.fire = 0.5;
  G.talk([[0.6, 'Qoca', 'Gəldi. Dedim axı, gələcək.', 2.8], [4, 'Aras', 'Sən meydandakı qocasan. Sən yuxuda idin.', 3.4], [8, 'Qoca', 'İdim. Sən mənə od verdin, pul istəmədin. Dünən gecə mən də oyandım.', 5]]); yield* G.shot(13.6, c(1.5, 1.7, 5.4), c(1.0, 1.62, 4.3), c(-0.5, 1.45, 1), c(-0.6, 1.5, 1), 42);
  G.talk([[0.4, 'Nigar', 'Hamımız. Kimə kömək etmisənsə, onda da açıq yaranıb.', 4], [5, 'Aras', 'Deməli, seçilmiş mən deyiləm.', 2.8], [8.4, 'Nigar', 'Seçilmiş yoxdur. Bu, yoluxur.', 3]]); yield* G.shot(12, c(-0.7, 1.6, 3.6), c(-0.2, 1.6, 3.2), c(0.8, 1.55, 1.5), c(0.8, 1.55, 1.5), 36);
  const k = yield* G.choose(['Bəs dronlar niyə bura girmir?', 'İndi nə edirik?']); if (k === 0) { G.talk([[0, 'Aras', 'Bəs dronlar niyə bura girmir?', 2.6], [3.2, 'Nigar', 'Bilmirəm. Heç vaxt girməyiblər.', 3]]); yield* G.shot(6.8, c(-0.2, 1.6, 3.2), c(0, 1.6, 3), c(0.8, 1.55, 1.5), c(0.8, 1.55, 1.5), 34); G.log.doubt = true; } else { G.say('Aras', 'İndi nə edirik?', 2); yield 2.4; }
  G.talk([[0.3, 'Nigar', 'Sənin kimi oyananların hamısını bir yerə yığıram. Ardımca gəl.', 4.4], [6.2, 'Səsucaldan', 'Müşahidə davam edir.', 3]]); yield* G.shot(11, c(1.4, 1.5, 4.8), c(0.6, 3.6, 9), c(0, 1.2, 0), c(0, 1.0, -2), 46);
  G.fade(1, 2); yield 2.4; G.title('KÖZ', 'Dördüncü fəslin sonu. Ardı gələcək'); snd.level.pad = 0.2; yield 6; G.done();
}
