// WebGPU render (Vulkan / DirectX 12 / Metal). WebGPU yoxdursa, three.js özü WebGL2-yə keçir.
import * as THREE from 'three';
import { pass, mrt, output, normalView, metalness, roughness, directionToColor, colorToDirection, sample, vec2, vec3, vec4, float, uniform, smoothstep, mix, max, luminance, screenUV, renderOutput } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { ssr } from 'three/addons/tsl/display/SSRNode.js';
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
    this.glow = uniform(0.3); const saved = localStorage.getItem('quality'); let level = saved === null ? 2 : Number(saved);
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
          const shine = smoothstep(0.62, 0.08, mr.g).mul(max(mr.r, 0.75)), r = ssr(c, depth, normal, shine, mr.g, camera);
          r.maxDistance.value = 45; r.thickness.value = 0.35; r.quality.value = ultra ? 0.6 : 0.35; r.opacity.value = 1; r.resolutionScale = ultra ? 1 : 0.5; c = vec4(mix(lit, r.rgb, r.a.clamp(0, 0.85)), 1);
        } else c = vec4(lit, 1);
      }
      const b = bloom(c, 0.3, 0.55, 1); b.strength = this.glow; let o = c.add(b);
      o = renderOutput(o); const grey = luminance(o.rgb), v = smoothstep(1.05, 0.35, screenUV.sub(0.5).length()).mul(0.22).add(0.78);
      o = vec4(mix(vec3(grey), o.rgb, 1.08).mul(v), 1); post.outputNode = level === 0 ? o : smaa(o); post.needsUpdate = true; last?.dispose(); last = p;
    };
    const resize = () => {
      renderer.setPixelRatio(Math.min(devicePixelRatio, [1, 1, 1.5, 2][level])); renderer.setSize(innerWidth, innerHeight);
      camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    };
    addEventListener('resize', resize); resize(); build();
    this.api = { renderer, scene, camera, backend: renderer.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL2', glow: this.glow, draw: () => post.render(),
      get level() { return level; },
      setLevel(n, keep = true) { level = Math.max(0, Math.min(3, n)); if (keep) localStorage.setItem('quality', level); resize(); build(); core.emit('quality', level); } };
    return this.api;
  },
};
