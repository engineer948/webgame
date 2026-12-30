// KÖZ adamları: Bakı oyunundakı MakeHuman bədənləri, üstündə kodla biçilmiş qış bürüncəyi, başlıq və maska.
import * as THREE from 'three';
import { Human, person } from '../src/lib/human.js';
import { reachHand } from '../src/lib/hold.js';
import { outfit, fabric, hotMaterial, headOnly } from './outfit.js';
const V = THREE.Vector3, FOLK = ['coat', 'shawl', 'cape']; let folk = 0; const BALL = new THREE.Sphere(new V(0, 0.95, 0), 1.45); // kameradan kənarda qalan adam çəkilmir
const INDOOR = { doctor: [0xffffff, 0.66], gown: [0xb2bec7, 0.42] }; // içəri paltarı: öz rəngi və parlaqlığı
const shade = (hex, lum) => { const c = new THREE.Color(hex), l = c.r * 0.3 + c.g * 0.59 + c.b * 0.11; return c.lerp(new THREE.Color(l, l, l), -0.15).multiplyScalar(lum / Math.max(l, 1e-4)); }; // parlaqlığı ortaya gətirir ki, paltar qara ləkə olmasın
function fit(body, bones, ref) { // paltar ölçü bədəninə biçilib: hər sümük üçün boy nisbəti ilə köçürülür
  const s = body.height / ref.height; return new THREE.Skeleton(bones, ref.bones.map(([, , p]) => new THREE.Matrix4().makeScale(s, s, s).multiply(new THREE.Matrix4().makeTranslation(-p[0], -p[1], -p[2]))));
}
export class Soul extends Human {
  // kind: 'hero' | 'shawl' | 'cape' | 'coat' | 'guard' | 'doctor' (ağ xalat) | 'gown' (xəstə köynəyi); verilməsə özü seçir
  constructor(scene, who, { kind = null, color = INDOOR[kind]?.[0] ?? 0x2b2622, long = false, mask = false } = {}) {
    super(scene, who); const ref = person(0); this.kind = kind ??= mask ? 'guard' : this.body === ref ? 'hero' : FOLK[folk++ % 3]; this.long = long; this.cut = outfit(kind, ref); this.wrap = fit(this.body, this.bones, ref);
    const add = (geo, mat) => { const c = new THREE.SkinnedMesh(geo, mat); c.bind(this.wrap, new THREE.Matrix4()); c.boundingSphere = BALL; this.root.add(c); return c; }; this.mesh.frustumCulled = true; this.mesh.boundingSphere = BALL;
    this.cloak = add(this.cut.geos[0], fabric()); this.cloak.castShadow = this.cloak.receiveShadow = true; this.cloak.userData.tint = shade(color, INDOOR[kind]?.[1] ?? (mask ? 0.115 : 0.175)); this.head = this.bones[this.body.bones.findIndex((b) => b[0] === 'Head')];
    if (mask) { this.eyes = { value: 1 }; this.hot = add(this.cut.hot[0], hotMaterial()); this.hot.userData.heat = this.eyes; } // Ocaq Evinin adamları: üz yox, dəmir lövhə və köz kimi yarıq
    this.level = -1; this.setDetail(2); this.play('idle', 0); this.pos = this.root.position; this.arms = 0; this.to = new V(); this.dir = new V(0, 0, 1); this.mixer.update(Math.random() * 6);
  }
  // 0 yaxın, 1 orta, 2 uzaq
  setLod(l) { this.lodSet = true; this.detail(l); }
  setDetail(l) { if (!this.lodSet) this.detail(2 - l); } // köhnə çağırış: 2 yaxın … 0 uzaq; setLod işlədiləndən sonra susur
  detail(l) { if (l === this.lod || !this.cut) return; this.lod = l; this.level = 2 - l; this.mesh.geometry = headOnly(this.body, this.kind)[2 - l]; this.mesh.castShadow = l < 2; this.cloak.geometry = this.cut.geos[l]; if (this.hot) this.hot.geometry = this.cut.hot[l]; }
  dispose() { this.wrap.dispose(); super.dispose(); }
  face(x, z) { this.root.rotation.y = Math.atan2(x - this.pos.x, z - this.pos.z); return this; }
  put(x, y, z, a = 0) { this.pos.set(x, y, z); this.root.rotation.y = a; return this; }
  walkTo(x, z, dt, speed = 1.35) { const dx = x - this.pos.x, dz = z - this.pos.z, d = Math.hypot(dx, dz); if (d < 0.08) { this.play('idle', 0.3); return true; } const s = Math.min(d, speed * dt); this.pos.x += (dx / d) * s; this.pos.z += (dz / d) * s; this.root.rotation.y = Math.atan2(dx, dz); this.play(speed > 2 ? 'run' : 'walk', 0.25); return false; }
  step(dt) { this.mixer.update(dt); if (this.warm) for (const [s, e] of [['Left', 1], ['Right', -1]]) reachHand(this, s, this.to.set(e * 0.13, this.body.height * 0.66 + Math.sin(performance.now() * 0.001 + this.pos.x) * 0.01, 0.42), this.dir); // əllərini oda tutur
    this.pose?.(dt); if (this.carry) reachHand(this, 'Right', this.to.set(-0.2, this.body.height * 0.63, 0.36), this.dir); }
}
export { person };
