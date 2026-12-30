// 3-cü fəsil, "Alov": şəhər simulyasiya imiş. Kimin üsyankar olduğunu yoxlayır, üsyankarı müalicəyə alırlar. Aras müalicəyə keçəndə koddakı açıq onu oyadır; bayırda isə maşınların idarə etdiyi dünya var.
import * as THREE from 'three';
import { U, grade } from './gfx.js';
import { height } from './world.js';
import { Soul, person } from './people.js';
import { Lab, LAB } from './lab.js';
import { Outside, OUT } from './outside.js';
import { chapter4, leaveLow } from './story4.js';
import { setStage } from './story.js';
const V = THREE.Vector3, at = (x, y, z) => new V(LAB + x, y, z), ease = (t) => t * t * (3 - 2 * t), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

// Kapsulların qeydləri: hamı eyni sınaq üçün buradadır
export const FILES = {
  301: ['Sınaqda: direktor', 'Yoxlanılan: odu pula satanda nə edir.', 'Davranış: pulunu verdi, evinə getdi.', 'Nəticə: üsyankar deyil. Evə buraxılsın.'],
  302: ['Sınaqda: çörəkçi', 'Yoxlanılan: odu pula satanda nə edir.', 'Davranış: borc götürdü, susdu.', 'Nəticə: üsyankar deyil. Evə buraxılsın.'],
  303: ['Simulyasiya nədir', 'Günəşin sönməsi, bahalı od və Ocaq Evi yalnız bu proqramda var.', 'Məqsəd: kimin üsyankar olduğunu əvvəlcədən bilmək.', 'Subyekt yatdığını bilmir.'],
  305: ['Müalicə', 'Simulyasiyada qalxan adam oyadılmır, birbaşa müalicəyə keçirilir.', 'Müalicədən sonra heç vaxt etiraz etmir.', 'Bu ay müalicə olunan: 38 nəfər.'],
  331: ['Sınaqda: qoca', 'Davranış: qonşularını Ocaq Evinə qarşı danışmağa çağırdı.', 'Nəticə: üsyankar. Müalicəyə göndərilsin.'],
  332: ['Sınaqda: qadın', 'Davranış: evində gizli od saxladı, qonşu ilə bölüşdü.', 'Nəticə: üsyankar. Müalicəyə göndərilsin.'],
  333: ['Sınaqda: qarovul', 'Davranış: əmri icra etdi.', 'Nəticə: üsyankar deyil. Xidmətə götürülsün.'],
  336: ['Xəta hesabatı: 417', 'Müalicəyə keçid zamanı kodda açıq yarandı.', 'Müalicə başlamadı. Yuxu dayandı, subyekt oyandı.', 'Açığın səbəbi: məlum deyil.'],
};
const FOLK = { 301: 9, 302: 11, 303: 8, 305: 7, 331: 10, 332: 1, 333: 5 };

function buildLab(G) {
  const L = (G.lab = new Lab(G.scene)), crew = (G.crew = []), add = (who, o) => { const s = new Soul(G.scene, person(who), o); s.root.visible = false; crew.push(s); return s; }; for (const w of L.walls) G.world.wall(...w);
  G.doc = add(4, { kind: 'doctor', color: 0xffffff }); G.aide = add(3, { kind: 'doctor', color: 0xffffff });
  for (const p of L.pods) if (FOLK[p.n] !== undefined) { const s = add(FOLK[p.n], { kind: 'gown', color: 0x9fb2bb }), h = s.body.height / 2, a = p.a; s.root.rotation.set(-Math.PI / 2, a, 0, 'YXZ'); s.pos.set(LAB + p.x + Math.sin(a) * h, p.y + 0.12, p.z + Math.cos(a) * h); s.bed = p; } // baş çöl divara
}
export function labTick(G, dt) { // hər kadr: işıq, kapsullar, yatanlar
  const L = G.lab, z = G.camera.position.z; L.update(G.time, dt); L.see(z); G.warmth = 1; G.sun.intensity = 0; G.hemi.intensity = 1.5; const on = L.lights.filter((l) => z >= l.z0 && z <= l.z1).slice(0, 5);
  for (let i = 0; i < 6; i++) { const l = G.lights[i], o = on[i]; if (o) { l.position.set(LAB + o.p[0], o.p[1], o.p[2]); l.color.set(o.c); l.base = o.k * (G.labPower ?? 1); } else l.base = 0; }
  if (G.n % 15 === 0) for (const s of G.crew) { const D = s.root.position.distanceTo(G.camera.position); if (s.bed) s.root.visible = D < 16 && L.hall.visible; s.setDetail(D < 3 ? 2 : D < 8 ? 1 : 0); } for (const s of G.crew) if (s.root.visible) s.step(dt);
}
const bar = (on) => { document.getElementById('heat').style.visibility = on ? '' : 'hidden'; }; // istilik göstəricisi yalnız simulyasiyada var
export function enterLab(G) {
  bar(false);
  const W = G.world; G.inLab = true; G.labPower = 1; W.street.visible = W.vista.visible = false; G.fires.list.length = 0; for (const p of G.cast) p.root.visible = false; for (const s of G.crew) s.root.visible = !!s.bed; G.lab.root.visible = true; G.lab.door(0); G.lab.lid(0); W.boxes.push(G.lab.doorWall); G.sky.visible = false; G.wagon.visible = false;
  U.snow.value = U.fall.value = 0; U.fog.value.set(0x9aa6aa); U.dens.value = 0.008; U.glowK.value = 0; G.scene.environmentIntensity = 0.3; grade('lab'); Object.assign(G.snd.level, { wind: 0, pad: 0.06, fire: 0 }); G.combat.reset(); G.warmth = 1; G.embers = 0;
}
export function leaveLab(G) { leaveLow(G); if (G.out) G.out.root.visible = G.outOn = false; if (G.crew) { for (const s of G.crew) s.root.visible = false; } G.sky.visible = true; G.scene.environmentIntensity = 0.55; bar(true); if (!G.inLab) return; G.inLab = G.fp = false; G.lab.root.visible = false; for (const s of G.crew) s.root.visible = false; const i = G.world.boxes.indexOf(G.lab.doorWall); if (i >= 0) G.world.boxes.splice(i, 1); }

export function* chapter3(G, keep) {
  const { world: W, snd, fires: F, combat: C } = G, A = G.aras; setStage(G); G.elay.root.visible = false; W.blanket.scale.y = 0.3; W.heat.stove.value = 0; G.stoveFire.size = 0; for (const p of G.guards) p.root.visible = false; const h = W.hearth; [[0, 0, 2.3], [-0.25, 0.18, 1.5], [0.24, 0.1, 1.3]].forEach(([x, z, s]) => F.add(h.x + x, h.y, h.z + z, s, 0.8)); W.heat.hearth.value = 1.3; G.hearthLit = true; U.melt.array[0].set(h.x, 0, h.z, 10.5); snd.level.wind = 0.7; snd.level.pad = 0.2;
  G.poor.forEach((p, i) => { const a = i * 1.02 + 2.2; p.root.visible = true; p.put(Math.sin(a) * 2.5, 0, -63 + Math.cos(a) * 2.5).face(h.x, h.z); p.pos.y = height(p.pos.x, p.pos.z); p.warm = true; });
  C.owned = [true, true, true]; C.cur = 0; C.mag = 5; C.on = true; G.embers = 6; G.warmth = 1; A.put(1.5, 0, -60.4, Math.PI); G.retry = () => chapter3(G, true);
  if (!keep) { G.mode('cine'); G.black = 1; G.title('KÖZ', '3-cü fəsil: Alov'); yield 3.6; G.title(); yield 0.6; grade('street'); G.fade(0, 1.6); G.talk([[0.5, 'Qoca', 'Darvaza qıfıllı deyil, bilirsən?', 2.6], [3.4, 'Aras', 'Nə vaxtdan?', 1.8], [5.5, 'Qoca', 'Yeddi ildir. Heç kim itələməyib.', 3.4]]); yield* G.shot(9.4, new V(3.6, 1.5, -58.6), new V(3.0, 1.6, -58.9), new V(0.6, 1.3, -63), new V(-0.3, 2.2, -80), 44); }
  G.mode('play'); G.yaw = 0; G.snapCam = true; G.fade(0, 1); G.goal('Ocaq Evinin darvazasına get'); for (const [i, k, x, z] of [[0, 'guard', -1.5, -79], [1, 'guard', 1.5, -79.5], [2, 'shooter', 0, -82]]) C.spawn(G.guards[i], k, x, z, { a: 0 });
  yield () => A.pos.z < -68; G.talk([[0, 'Qarovul', 'Vətəndaş, qəbul saatı bitib.', 2.4], [2.8, 'Aras', 'Bilirəm.', 1.6]]); for (const f of [...C.alive]) C.wake(f); G.goal('Darvazaya çat'); yield () => !C.alive.length; snd.level.pad = 0.3; G.goal('Darvazanı itələ'); yield* G.act(() => ({ x: 0, z: -86 }), 2.8, 'İtələ');
  // od deyilmiş
  G.retry = null; G.mode('cine'); G.goal(); G.hud.clear(); C.on = false; snd.clang(1); A.put(0, 0, -84.6, Math.PI); snd.level.wind = 0.15; G.talk([[1.2, 'Aras', 'İsti deyil.', 2], [4.4, 'Aras', 'Bu od deyil. Lampadır.', 2.6]]); yield* G.shot(8, new V(1.5, 1.7, -81.4), new V(0.7, 1.65, -83.2), new V(0, 1.7, -86), new V(0, 2.6, -88), 46, (t) => { W.heat.house.value = 1 + ease(t) * 2.4; snd.level.wind = 0.15 * (1 - t); });
  G.black = 1; U.fade.value = 0; snd.empty(); snd.level.pad = 0; yield 1.6; snd.beep(); yield 1.1; snd.beep(); yield 1.1; W.heat.house.value = 1; yield* lab(G);
}

export function* lab(G) {
  yield* G.load('lab', buildLab); const L = G.lab, A = G.aras, snd = G.snd, D = G.doc, K = G.aide; setStage(G); enterLab(G); G.mode('cine'); A.root.visible = false; L.show(['SUBYEKT 417', 'NƏTİCƏ: ÜSYANKAR', 'MÜALİCƏYƏ KEÇİD', 'XƏTA: SUBYEKT OYANDI']);
  D.root.visible = K.root.visible = false; const eye = at(-1.6, 1.12, -0.62); snd.beep(); G.fade(0, 3.2); // 1. Tavan
  G.talk([[2.4, 'Köməkçi', 'Həkim, dörd yüz on yeddi oyandı!', 2.6], [5.6, 'Həkim', 'Ola bilməz. O, müalicəyə keçməli idi.', 3.2]]); yield* G.shot(9.4, eye, eye.clone().add(new V(0, 0.05, 0)), at(-1.55, 3.1, -0.42), at(-1.3, 3.0, 0.1), 58);
  D.root.visible = K.root.visible = true; D.put(LAB - 0.15, 0, 0.75).face(LAB - 1.6, -0.6); K.put(LAB + 0.75, 0, 1.55).face(LAB - 1.6, -0.4); D.play('idle', 0); K.play('idle', 0);
  G.talk([[0.4, 'Köməkçi', 'Simulyasiyada xəta olub. Kodda açıq var.', 3.2]]); yield* G.shot(4.4, at(-1.7, 1.2, -0.7), at(-1.7, 1.35, -0.7), at(-0.6, 1.5, 1.0), at(-0.35, 1.6, 0.9), 50);
  const n = yield* G.choose(['Mən haradayam?', 'Hansı simulyasiya?']); G.say('Aras', ['Mən haradayam?', 'Hansı simulyasiya?'][n], 2.2); yield 2.4;
  G.talk([[0, 'Həkim', 'Laboratoriyadasan. Sönən günəş, satılan od, Ocaq Evi... Heç biri olmayıb.', 5], [5.6, 'Aras', 'Bəs qardaşım?', 1.8], [7.8, 'Həkim', 'O da proqramın bir hissəsi idi.', 2.8]]); yield* G.shot(11, at(-1.7, 1.45, -0.6), at(-1.6, 1.5, -0.5), at(-0.3, 1.62, 0.75), at(-0.2, 1.62, 0.75), 38);
  G.talk([[0.4, 'Aras', 'Bunu niyə etmisiniz?', 2], [2.9, 'Həkim', 'Bu, sınaqdır. Üsyankarları axtarır. Odu əlindən alırıq, baxırıq kim dözür, kim qalxır.', 6], [9.4, 'Aras', 'Mən qalxdım.', 1.8], [11.8, 'Həkim', 'Hə. Sən üsyankar çıxdın. Üsyankarları burada əvvəlcədən tapıb müalicəyə alırıq.', 4.6]]); yield* G.shot(17, at(1.9, 1.7, -1.1), at(1.4, 1.65, -1.3), at(-0.6, 1.35, 0.6), at(-0.4, 1.45, 0.9), 46);
  G.talk([[0.3, 'Köməkçi', 'O isə müalicəyə keçəndə oyandı. Belə şey heç vaxt olmayıb.', 4], [4.9, 'Həkim', 'Açığı tapıb bağlayın. Sonra onu yenidən yatırdın.', 3.6], [9, 'Həkim', 'O vaxta qədər buradan çıxma.', 2.6]]); yield* G.shot(12.4, at(-1.6, 1.55, -0.5), at(-1.45, 1.6, -0.4), at(-0.25, 1.62, 0.75), at(0.2, 1.6, 1.1), 42);
  // palata
  G.fade(1, 0.7); yield 1.2; D.root.visible = K.root.visible = false; A.put(LAB - 0.4, 0, 0.6, 0); A.root.visible = false; G.fp = true; G.yaw = Math.PI; G.pitch = 0; G.mode('play'); G.fade(0, 1.2); G.goal('Qapını aç'); yield* G.act(() => ({ x: LAB, z: 3.2 }), 1.7, 'Aç');
  G.goal(); G.world.boxes.splice(G.world.boxes.indexOf(L.doorWall), 1); snd.noise(0.9, 700, 0.25); for (let t = 0; t < 1; t += G.dt * 0.9) { L.door(ease(clamp(t))); yield 0; } L.door(1); G.goal('Kapsullara bax və çıxışı tap'); G.talk([[1.5, 'Aras', 'Nə qədər adam var burada.', 3]]);
  // qeydlər: istənilən qədər oxumaq olar
  const files = L.pods.filter((p) => FILES[p.n]), read = new Set(), heard = new Set(), said = { 331: 'Bu, meydandakı qocadır.', 332: 'Küçədəki qadın. O da buradadır.', 333: 'Qarovul da.' }; G.log.read = 0;
  for (;;) { const x = A.pos.x - LAB, z = A.pos.z; if (z > 35.2) break; let p = null; for (const f of files) { const d = Math.hypot(f.x * 0.56 - x, f.z - z); if (d < 1.5 && (!p || d < p.d)) p = { n: f.n, d }; }
    if (p && said[p.n] && !heard.has(p.n)) { heard.add(p.n); G.say('Aras', said[p.n], 2.6); }
    G.label(p ? `${p.n}-in qeydini oxu` : ''); if (p && G.use) { G.label(''); yield* G.note(`Subyekt ${p.n}`, FILES[p.n]); read.add(p.n); G.log.read = read.size; } yield 0; }
  // çıxış
  G.label(''); snd.alarm(); G.goal('Çıxış qapısına get'); G.talk([[0, 'Aras', 'Hamısı eyni sınaqdadır. Aralarında üsyankar axtarırlar.', 4.4], [5, 'Səsucaldan', 'Subyekt 417 palatada deyil. Çıxışları bağlayın.', 3.6]]); yield* G.act(() => ({ x: LAB + clamp(A.pos.x - LAB, -4, 4), z: 39.4 }), 1.4, 'Qapını aç');
  G.mode('cine'); G.goal(); G.lines = null; G.say('', ''); snd.clang(1); snd.noise(1.4, 500, 0.3); G.fade(1, 0.6); yield 1.8; yield* outside(G);
}

export function* outside(G) { // bayır
  yield* G.load('out', () => { G.out = new Outside(G.scene); }); leaveLab(G); setStage(G); const { world: W, snd } = G, o = (x, y, z) => new V(OUT + x, y, z), A = G.aras, line = [...G.poor, ...(G.crew ?? [])]; W.street.visible = W.vista.visible = false; G.fires.list.length = 0; for (const p of G.cast) p.root.visible = false; G.out.root.visible = G.outOn = true; G.sky.visible = false; U.snow.value = U.fall.value = 0; U.fog.value.set(0x0b2026); U.dens.value = 0.0032; U.glowK.value = 0; G.scene.environmentIntensity = 0.05; grade('lab'); snd.level.wind = 0.5; snd.level.pad = 0.7;
  const tone = () => { G.sun.color.set(0x8fdcff); G.sun.intensity = 0.5; G.hemi.intensity = 0.8; G.light(0, o(0, 2.4, 7), 0xe8f4ff, 26); G.light(1, o(-3.4, 2.5, -6), 0x58d6ff, 14); G.light(2, o(3.4, 2.5, -14), 0x58d6ff, 14); }, march = (dt) => line.forEach((p, i) => { p.pos.z -= dt * 1.15; if (p.pos.z < -60) p.pos.z += 56; }); G.sunDir = new V(-0.3, 0.6, -0.5).normalize();
  line.forEach((p, i) => { p.warm = false; p.root.visible = true; p.root.rotation.set(0, Math.PI, 0); p.put(OUT + (i % 2 ? 1.5 : -1.5), 0, -5 - Math.floor(i / 2) * 7, Math.PI); p.play('walk', 0); p.setDetail(1); p.action.time = 0.2; }); snd.boom(); G.fade(0, 2.4);
  G.talk([[2.6, 'Aras', 'Bu... hansı dünyadır?', 3], [7.4, 'Səsucaldan', 'Sakit olun. Hər şey qaydasındadır.', 3.4]]); yield* G.shot(12, o(0, 1.66, 5.6), o(0, 1.7, 2.6), o(0, 2.2, -20), o(0, 14, -60), 60, (t, s, dt) => { tone(); march(dt); });
  A.root.visible = true; A.put(OUT, 0, 0.4, Math.PI); A.play('idle', 0); G.talk([[1, 'Səsucaldan', 'Subyekt 417 simulyasiyadan çıxıb. Tapın və müalicəyə qaytarın.', 4.4], [7.4, 'Aras', 'Deməli, əsl dünya da belədir.', 3]]); yield* G.shot(14, o(1.0, 1.8, 2.9), o(2.2, 3.3, 6.7), o(-0.2, 1.5, -4), o(0, 5, -60), 54, (t, s, dt) => { tone(); march(dt); });
  // hamı eyni anda dayanıb ona dönür
  snd.empty(); snd.level.pad = 0.1; line.forEach((p, i) => { p.put(OUT + (i % 2 ? 1 : -1) * (0.9 + (i % 3) * 0.6), 0, -4.6 - Math.floor(i / 2) * 1.7).face(A.pos.x, A.pos.z); p.play('idle', 0); }); G.talk([[1.4, 'Yoldan keçənlər', 'Sakit ol, 417.', 2.6], [5, 'Aras', 'Yox.', 1.4]]); yield* G.shot(7, o(0, 1.7, -0.6), o(0, 1.68, -1.5), o(0, 1.6, -9), o(0, 1.6, -9), 40, tone);
  snd.noise(1.8, 400, 0.35); G.fade(1, 0.4); yield 1.6; for (const p of line) p.name = ''; yield* chapter4(G);
}
