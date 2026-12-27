// WebGPU render (Vulkan / DirectX 12 / Metal). WebGPU yoxdursa, three.js özü WebGL2-yə keçir.
import * as THREE from 'three';
import { pass, mrt, output, normalView, metalness, roughness, directionToColor, colorToDirection, sample, vec2, vec3, vec4, float, uniform, smoothstep, mix, max, min, pow, dot, luminance, screenUV, renderOutput, getViewPosition, convertToTexture, step, fract, sin, Fn, Loop, If, uv } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { ssr } from 'three/addons/tsl/display/SSRNode.js';
import { dof } from 'three/addons/tsl/display/DepthOfFieldNode.js';
import { anamorphic } from 'three/addons/tsl/display/AnamorphicNode.js';
import { smaa } from 'three/addons/tsl/display/SMAANode.js';
export const LEVELS = ['Aşağı', 'Orta', 'Yüksək', 'Ultra'];
export default {
  id: 'render',
  async init(core) {
    const force = new URLSearchParams(location.search).has('webgl');
    const renderer = new THREE.WebGPURenderer({ antialias: false, powerPreference: 'high-performance', forceWebGL: force });
    await renderer.init();
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    document.getElementById('game').append(renderer.domElement);
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, 0.4, 5200), post = new THREE.PostProcessing(renderer); post.outputColorTransform = false;
    this.glow = uniform(0.3); const proj = uniform(camera.projectionMatrixInverse), U = { sun: uniform(new THREE.Vector2()), shaft: uniform(0), shaftC: uniform(new THREE.Color()), speed: uniform(0), t: uniform(0), focus: uniform(6), range: uniform(5), night: uniform(0) }; let cine = false; const saved = localStorage.getItem('quality'); let level = saved === null ? 2 : Number(saved);
    let last = null;
    const build = () => {
      const hi = level >= 2, ultra = level === 3, p = pass(scene, camera);
      // Format bütün səviyyələrdə eynidir: hazır pipeline-lar səviyyə dəyişəndə də yararlı qalır
      p.setMRT(mrt({ output, normal: directionToColor(normalView), mr: vec2(metalness, roughness) }));
      for (const n of ['normal', 'mr']) p.getTexture(n).type = THREE.UnsignedByteType;
      let c = p.getTextureNode('output');
      if (level > 0) {
        const depth = p.getTextureNode('depth'), nt = p.getTextureNode('normal'), normal = sample((uv) => colorToDirection(nt.sample(uv))), mr = p.getTextureNode('mr');
        const g = ao(depth, normal, camera); g.radius.value = 0.9; g.samples.value = ultra ? 16 : hi ? 12 : 8; g.resolutionScale = 0.5; g.scale.value = 1.1; g.distanceExponent.value = 1.4;
        const lit = c.rgb.mul(mix(float(1), g.getTextureNode().r, 0.8));
        if (hi) { // küçənin, maşının və şüşənin üstündə real əkslər
          const shine = smoothstep(0.62, 0.06, mr.g).mul(max(mr.r, 0.8)), r = ssr(c, depth, normal, shine, mr.g, camera);
          r.maxDistance.value = 70; r.thickness.value = 0.5; r.quality.value = ultra ? 0.65 : 0.4; r.opacity.value = 1; r.resolutionScale = ultra ? 1 : 0.5;
          // Fresnel: üzbəüz az, sürüşən baxışda güclü əks; metal həmişə güclüdür
          const v = getViewPosition(screenUV, depth, proj).normalize(), f = pow(float(1).sub(dot(normal, v.negate()).clamp(0, 1)), 4), k = mix(f.mul(0.82).add(0.16), float(0.85), smoothstep(0.1, 0.7, mr.r)); c = vec4(mix(lit, r.rgb, r.a.clamp(0, 1).mul(k)), 1);
        } else c = vec4(lit, 1);
      }
      if (level > 0) { // günəş şüaları: ekranda günəşə tərəf açıq səma nə qədərdirsə, o qədər işıq
        const d = p.getTextureNode('depth'); c = vec4(c.rgb.add(Fn(() => { const uv0 = screenUV, dir = U.sun.sub(uv0), j = fract(sin(dot(uv0, vec2(12.9898, 78.233))).mul(43758.5453)), sum = float(0).toVar(); If(U.shaft.greaterThan(0.002), () => { Loop(hi ? 20 : 12, ({ i }) => { const q = uv0.add(dir.mul(float(i).add(j).div(hi ? 20 : 12))); sum.addAssign(step(0.99999, d.sample(q).r).mul(step(0, q.x)).mul(step(q.x, 1))); }); }); return U.shaftC.mul(sum.div(hi ? 20 : 12)).mul(U.shaft).mul(smoothstep(1.1, 0, dir.length())); })()), 1); }
      if (cine) c = dof(c, p.getViewZNode(), U.focus, U.range, 2.2);
      c = vec4(min(c.rgb, vec3(48)), 1); // sonsuz parlaq piksel parıltı hesabında qara ləkəyə çevrilməsin
      const src = hi ? convertToTexture(c) : c, b = bloom(src, 0.3, 0.6, 1); b.strength = this.glow; let o = src.add(b);
      if (hi) { const a = anamorphic(src, 3.5, 2.5, 40); a.resolutionScale = 0.25; o = o.add(a.mul(vec3(0.45, 0.7, 1.15)).mul(U.night.mul(0.05))); } // fənər və faralarda üfüqi kino zolağı
      o = renderOutput(o); post.outputNode = level === 0 ? this.grade(o, U) : this.lens(smaa(this.grade(o, U)), U); post.needsUpdate = true; last?.dispose(); last = p;
    };
    const spot = new THREE.Vector3(), api = { frame(sky, speed, dist) { // hər kadr: günəşin ekrandakı yeri, sürət, fokus
      spot.copy(camera.position).addScaledVector(sky.sun, 1000).project(camera); const front = spot.z < 1 && Math.abs(spot.x) < 1.6 && Math.abs(spot.y) < 1.6; U.sun.value.set(spot.x * 0.5 + 0.5, 0.5 - spot.y * 0.5); const low = 1 - Math.min(1, Math.max(0, sky.sun.y - 0.1) / 0.75);
      U.shaft.value = front ? (1 - sky.night) * (0.06 + low * 0.2) * (1 - sky.rain * 0.9) : 0; U.shaftC.value.copy(sky.sunColor); U.speed.value += (speed - U.speed.value) * 0.12; U.t.value = (U.t.value + 0.017) % 10; U.focus.value = dist; U.range.value = Math.max(2.5, dist * 1.3); U.night.value = sky.night; } };
    const resize = () => {
      renderer.setPixelRatio(Math.min(devicePixelRatio, [1, 1, 1.5, 2][level])); renderer.setSize(innerWidth, innerHeight);
      camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    };
    addEventListener('resize', resize); resize(); build();
    this.api = { renderer, scene, camera, backend: renderer.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL2', glow: this.glow, draw: () => post.render(), frame: api.frame, get cine() { return cine; }, set cine(v) { if (v !== cine) { cine = v; build(); } },
      get level() { return level; },
      setLevel(n, keep = true) { level = Math.max(0, Math.min(3, n)); if (keep) localStorage.setItem('quality', level); resize(); build(); core.emit('quality', level); } };
    return this.api;
  },
  // Rəng korreksiyası: S-əyri, soyuq kölgə, isti işıq, vinyetka, film dənəsi
  grade(o, U) {
    const x = o.rgb.clamp(0, 1), s = mix(x, x.mul(x).mul(float(3).sub(x.mul(2))), 0.2), l = luminance(s), t = s.mul(mix(vec3(0.93, 1.0, 1.08), vec3(1.05, 1.0, 0.94), smoothstep(0.05, 0.7, l))), v = smoothstep(1.02, 0.32, screenUV.sub(0.5).length()).mul(0.2).add(0.82), n = fract(sin(dot(screenUV.add(U.t), vec2(127.1, 311.7))).mul(43758.5453)).sub(0.5).mul(0.022);
    return vec4(mix(vec3(luminance(t)), t, 1.1).mul(v).add(n), 1);
  },
  // Obyektiv: kənarlarda sürətlə artan radial bulanma və azacıq rəng ayrılması
  lens(node, U) {
    const tx = convertToTexture(node); return Fn(() => { const p = screenUV, d = p.sub(vec2(0.5, 0.52)), r = dot(d, d), k = r.mul(U.speed).mul(0.16), j = fract(sin(dot(p, vec2(12.9898, 78.233))).mul(43758.5453)), col = vec3(0).toVar(), ca = r.mul(0.0035); Loop(6, ({ i }) => { const q = p.sub(d.mul(k).mul(float(i).add(j).div(6))); col.addAssign(vec3(tx.sample(q.sub(d.mul(ca))).r, tx.sample(q).g, tx.sample(q.add(d.mul(ca))).b)); }); return vec4(col.div(6), 1); })();
  },
};
