// Motor səsi: vendor/engine-sound-worklet.js (MIT, (c) 2021-2022 Antonio-R1), fayl yox, sintez.
// Qalan səslər də kodla yaradılır, ona görə səs faylı və lisenziya problemi yoxdur.
const ENGINE = { cylinders: 4, intakeWaveguideLength: 100, exhaustWaveguideLength: 100, extractorWaveguideLength: 100, intakeOpenReflectionFactor: 0.01, intakeClosedReflectionFactor: 0.95,
  exhaustOpenReflectionFactor: 0.01, exhaustClosedReflectionFactor: 0.95, ignitionTime: 0.016, straightPipeWaveguideLength: 128, straightPipeReflectionFactor: 0.01, mufflerElementsLength: [10, 15, 20, 25], action: 0.1, outletWaveguideLength: 5, outletReflectionFactor: 0.01 };
export default {
  id: 'audio', optional: true,
  requires: ['player', 'input', 'sky'],
  init(core) {
    this.core = core; this.ctx = null; this.muted = false;
    core.on('start', () => this.boot().catch((e) => console.warn('Səs açılmadı', e)));
    core.on('crash', ({ vehicle, force }) => { const p = core.get('player').pos, d = Math.hypot(vehicle.body.position.x - p.x, vehicle.body.position.z - p.z); this.noise(0.35, 900, Math.min(0.7, force * 0.05) / (1 + d * 0.1)); this.tone(70, 0.2, 0.3 / (1 + d * 0.1), 'sine'); });
    core.on('splash', () => this.noise(0.9, 1800, 0.35));
    core.on('honk', (c) => { const p = core.get('player').pos; this.horn(0.16 / (1 + Math.hypot(c.x - p.x, c.z - p.z) * 0.06)); });
    core.on('enter', () => this.noise(0.09, 500, 0.4)); core.on('exit', () => this.noise(0.09, 500, 0.4));
    return { toggle: () => { this.muted = !this.muted; if (this.out) this.out.gain.value = this.muted ? 0 : 0.8; return this.muted; } };
  },
  async boot() {
    if (this.ctx) return; const ctx = (this.ctx = new AudioContext()); ctx.resume();
    this.out = ctx.createGain(); this.out.gain.value = this.muted ? 0 : 0.8; this.out.connect(ctx.destination);
    this.buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const b = this.buf.getChannelData(0); for (let i = 0; i < b.length; i++) b[i] = Math.random() * 2 - 1;
    const loop = (type, f, g) => { const s = ctx.createBufferSource(), q = ctx.createBiquadFilter(), v = ctx.createGain(); s.buffer = this.buf; s.loop = true; q.type = type; q.frequency.value = f; v.gain.value = g; s.connect(q).connect(v).connect(this.out); s.start(); return { q, v }; };
    this.wind = loop('lowpass', 260, 0.05); this.skid = loop('bandpass', 1500, 0); // Bakı küləyi və təkər sürüşməsi
    await ctx.audioWorklet.addModule('vendor/engine-sound-worklet.js');
    this.engine = new AudioWorkletNode(ctx, 'engine-sound-processor', { numberOfInputs: 0, numberOfOutputs: 3, outputChannelCount: [1, 1, 1], processorOptions: ENGINE });
    this.vol = ctx.createGain(); this.vol.gain.value = 0; const lim = ctx.createDynamicsCompressor();
    [0.12, 0.35, 0.3].forEach((g, i) => { const n = ctx.createGain(); n.gain.value = g; this.engine.connect(n, i); n.connect(this.vol); }); this.vol.connect(lim).connect(this.out);
  },
  noise(t, f, g) { if (!this.out) return; const c = this.ctx, s = c.createBufferSource(), q = c.createBiquadFilter(), v = c.createGain(); s.buffer = this.buf; q.type = 'lowpass'; q.frequency.value = f; v.gain.setValueAtTime(g, c.currentTime); v.gain.exponentialRampToValueAtTime(0.001, c.currentTime + t); s.connect(q).connect(v).connect(this.out); s.start(0, Math.random()); s.stop(c.currentTime + t); },
  tone(f, t, g, type) { if (!this.out) return; const c = this.ctx, o = c.createOscillator(), v = c.createGain(); o.type = type; o.frequency.value = f; v.gain.setValueAtTime(g, c.currentTime); v.gain.setValueAtTime(g, c.currentTime + t * 0.8); v.gain.linearRampToValueAtTime(0, c.currentTime + t); o.connect(v).connect(this.out); o.start(); o.stop(c.currentTime + t); },
  horn(g) { this.tone(420, 0.4, g, 'square'); this.tone(525, 0.4, g * 0.8, 'square'); },
  update() {
    const p = this.core.get('player'), v = p.vehicle; if (this.core.get('input').pressed('horn') && v) this.horn(0.1);
    if (!this.out) return; const t = this.ctx.currentTime;
    this.wind.v.gain.setTargetAtTime(0.04 + (v ? Math.min(0.14, Math.abs(v.speed) * 0.004) : 0), t, 0.2);
    const slide = v ? Math.max(0, ...v.ray.wheelInfos.map((w) => (w.isInContact ? 1 - w.skidInfo : 0))) : 0; this.skid.v.gain.setTargetAtTime(v && Math.abs(v.speed) > 4 && (v.drift || slide > 0.25) ? 0.14 : 0, t, 0.05);
    if (!this.engine) return; this.engine.parameters.get('rpm').setTargetAtTime(v ? v.rpm : 0, t, 0.04); this.engine.parameters.get('throttle').setTargetAtTime(v ? Math.abs(v.control.throttle) : 0, t, 0.05); this.vol.gain.setTargetAtTime(v ? 0.35 + Math.abs(v.control.throttle) * 0.3 : 0, t, 0.08);
  },
};
