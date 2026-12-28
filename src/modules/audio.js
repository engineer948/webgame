// Motor səsi: vendor/engine-sound-worklet.js (MIT, (c) 2021-2022 Antonio-R1), fayl yox, sintez.
// Qalan səslər də kodla yaradılır, ona görə səs faylı və lisenziya problemi yoxdur.
const ENGINE = { cylinders: 4, intakeWaveguideLength: 100, exhaustWaveguideLength: 100, extractorWaveguideLength: 100, intakeOpenReflectionFactor: 0.01, intakeClosedReflectionFactor: 0.95,
  exhaustOpenReflectionFactor: 0.01, exhaustClosedReflectionFactor: 0.95, ignitionTime: 0.016, straightPipeWaveguideLength: 128, straightPipeReflectionFactor: 0.01, mufflerElementsLength: [10, 15, 20, 25], action: 0.1, outletWaveguideLength: 5, outletReflectionFactor: 0.01 };
export default {
  id: 'audio', optional: true,
  requires: ['player', 'input', 'sky', 'vehicles'],
  init(core) {
    this.core = core; this.ctx = null; this.muted = false;
    core.on('start', () => this.boot().catch((e) => console.warn('Səs açılmadı', e)));
    core.on('crash', ({ vehicle, force }) => { const p = core.get('player').pos, d = Math.hypot(vehicle.body.position.x - p.x, vehicle.body.position.z - p.z); this.noise(0.35, 900, Math.min(0.7, force * 0.05) / (1 + d * 0.1)); this.tone(70, 0.2, 0.3 / (1 + d * 0.1), 'sine'); });
    core.on('money', (n) => { if (n > 0) { this.tone(880, 0.08, 0.06, 'triangle'); setTimeout(() => this.tone(1320, 0.14, 0.06, 'triangle'), 80); } }); core.on('count', (n) => this.tone(n ? 440 : 880, n ? 0.18 : 0.5, 0.12, 'triangle')); core.on('splash', () => this.noise(0.9, 1800, 0.35));
    core.on('honk', (c) => { const p = core.get('player').pos; this.horn(0.16 / (1 + Math.hypot(c.x - p.x, c.z - p.z) * 0.06)); });
    core.on('shot', (s) => { const p = core.get('player').pos, d = Math.hypot(s.x - p.x, s.z - p.z), g = 1 / (1 + d * 0.045), big = s.spec.pel ? 1.5 : s.spec.two ? 1.05 : 0.85; this.noise(0.07, 7000, 0.5 * g * big); this.noise(0.32 * big, 1300, 0.42 * g * big); this.tone(95, 0.09, 0.4 * g * big, 'sine'); });
    core.on('click', () => this.noise(0.03, 3500, 0.18)); core.on('reload', () => { this.noise(0.04, 2600, 0.25); setTimeout(() => this.noise(0.05, 1800, 0.3), 420); setTimeout(() => this.noise(0.04, 3400, 0.3), 850); }); core.on('swing', () => this.noise(0.12, 700, 0.2)); core.on('hit', () => this.tone(1400, 0.03, 0.05, 'triangle')); core.on('hurt', (n) => this.noise(0.12, 420, Math.min(0.6, 0.25 + n * 0.01)));
    core.on('enter', () => this.noise(0.09, 500, 0.4)); core.on('exit', () => this.noise(0.09, 500, 0.4));
    return { toggle: () => { this.muted = !this.muted; if (this.out) this.out.gain.value = this.muted ? 0 : 0.8; return this.muted; } };
  },
  async boot() {
    if (this.ctx) return; const ctx = (this.ctx = new AudioContext()); ctx.resume();
    this.out = ctx.createGain(); this.out.gain.value = this.muted ? 0 : 0.8; this.out.connect(ctx.destination);
    this.buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const b = this.buf.getChannelData(0); for (let i = 0; i < b.length; i++) b[i] = Math.random() * 2 - 1;
    const loop = (type, f, g) => { const s = ctx.createBufferSource(), q = ctx.createBiquadFilter(), v = ctx.createGain(); s.buffer = this.buf; s.loop = true; q.type = type; q.frequency.value = f; v.gain.value = g; s.connect(q).connect(v).connect(this.out); s.start(); return { q, v }; };
    const ro = ctx.createOscillator(), rs = ctx.createOscillator(), rq = ctx.createBiquadFilter(), rv = ctx.createGain(); ro.type = 'sawtooth'; rs.type = 'square'; rq.type = 'lowpass'; rq.frequency.value = 900; rv.gain.value = 0; ro.connect(rq); rs.connect(rq); rq.connect(rv).connect(this.out); ro.start(); rs.start(); this.rival = { ro, rs, rq, rv }; const so = ctx.createOscillator(), sq = ctx.createBiquadFilter(), sv = ctx.createGain(); so.type = 'sawtooth'; sq.type = 'bandpass'; sq.frequency.value = 1100; sq.Q.value = 0.7; sv.gain.value = 0; so.connect(sq).connect(sv).connect(this.out); so.start(); this.siren = { so, sv }; // ən yaxın rəqibin motoru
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
    let near = null, nd = 90; for (const o of this.core.get('vehicles').list) if (o.ai && o !== v) { const d = Math.hypot(o.body.position.x - p.pos.x, o.body.position.z - p.pos.z); if (d < nd) { nd = d; near = o; } }
    const rv = this.rival; rv.rv.gain.setTargetAtTime(near ? 0.09 / (1 + nd * 0.09) : 0, t, 0.1); if (near) { rv.ro.frequency.setTargetAtTime(near.rpm / 32, t, 0.05); rv.rs.frequency.setTargetAtTime(near.rpm / 63, t, 0.05); rv.rq.frequency.setTargetAtTime(350 + near.rpm * 0.22, t, 0.05); }
    const cop = this.core.has('police') && this.core.get('police'), wail = cop && cop.near && cop.nd < 220; this.siren.sv.gain.setTargetAtTime(wail ? 0.11 / (1 + cop.nd * 0.035) : 0, t, 0.15); if (wail) this.siren.so.frequency.setTargetAtTime(780 + 330 * Math.sin(this.core.time * (cop.stars > 2 ? 9 : 2.6)), t, 0.03);
    if (!this.engine) return; this.engine.parameters.get('rpm').setTargetAtTime(v ? v.rpm : 0, t, 0.04); this.engine.parameters.get('throttle').setTargetAtTime(v ? Math.abs(v.control.throttle) : 0, t, 0.05); this.vol.gain.setTargetAtTime(v ? 0.35 + Math.abs(v.control.throttle) * 0.3 : 0, t, 0.08);
  },
};
