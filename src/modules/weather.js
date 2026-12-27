// Hava: arabir yağış başlayır, yollar islanır, sonra yavaş-yavaş quruyur. Y düyməsi yağışı özün açıb-bağlamaq üçündür.
import * as THREE from 'three';
import { attribute, uniform, positionLocal, cameraPosition, vec3, vec2, vec4, float, mod, mrt, smoothstep } from 'three/tsl';
import { wet, rainTime, rainNow } from '../lib/wet.js';
import { gfx, on } from '../lib/gfx.js';
const DROPS = 5200, BOX = [46, 26, 46];
export default {
  id: 'weather', optional: true,
  requires: ['render', 'sky', 'input'],
  init(core) {
    this.core = core; this.rain = 0; this.want = 0; this.left = 150 + Math.random() * 200; this.wet = 0.55; wet.value = this.wet; const { scene } = core.get('render'); // oyun yağışdan sonra başlayır: küçə hələ yaşdır
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const s = new Float32Array(DROPS * 4); for (let i = 0; i < s.length; i++) s[i] = Math.random(); g.setAttribute('seed', new THREE.InstancedBufferAttribute(s, 4)); on(['rain'], () => (g.instanceCount = [1500, 3000, DROPS][gfx.rain]), true);
    this.t = uniform(0); this.k = uniform(0); this.side = uniform(new THREE.Vector2(1, 0)); const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }), q = attribute('seed', 'vec4'), B = vec3(...BOX), fall = vec3(q.x.mul(B.x).add(this.t.mul(1.6)), q.y.mul(B.y).sub(this.t.mul(q.w.mul(5).add(17))), q.z.mul(B.z)), c = mod(fall.sub(cameraPosition).add(B.mul(0.5)), B).sub(B.mul(0.5)).add(cameraPosition);
    const w = positionLocal.x.mul(0.0055), h = positionLocal.y.mul(q.w.mul(0.45).add(0.5)); m.positionNode = c.add(vec3(this.side.x.mul(w).sub(h.mul(0.07)), h, this.side.y.mul(w))); m.colorNode = vec4(vec3(0.62, 0.68, 0.76).mul(core.modules.get('sky').lit ?? float(1)), smoothstep(0, 1, positionLocal.y).mul(0.32).mul(this.k)); m.mrtNode = mrt({ normal: vec4(0), mr: vec2(0) });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 9; scene.add(this.mesh); this.d = new THREE.Vector3(); return this;
  },
  update(dt) {
    const input = this.core.get('input'), sky = this.core.get('sky'); if (input.pressed('rain')) { this.want = this.want ? 0 : 1; this.left = this.want ? 160 : 400; this.core.emit('toast', this.want ? 'Yağış başlayır' : 'Yağış kəsir'); }
    if ((this.left -= dt) < 0) { this.want = this.want ? 0 : 1; this.left = this.want ? 60 + Math.random() * 90 : 260 + Math.random() * 400; }
    this.rain += Math.sign(this.want - this.rain) * Math.min(Math.abs(this.want - this.rain), dt * 0.22); this.wet = Math.max(0, Math.min(1, this.wet + (this.rain > 0.1 ? dt * 0.06 * this.rain : -dt * 0.0011))); wet.value = this.wet; rainNow.value = this.rain; sky.rain = this.rain;
    this.mesh.visible = this.rain > 0.02; this.t.value += dt; rainTime.value += dt; this.k.value = this.rain; const cam = this.core.get('render').camera; cam.getWorldDirection(this.d); const l = Math.hypot(this.d.x, this.d.z) || 1; this.side.value.set(-this.d.z / l, this.d.x / l);
  },
};
