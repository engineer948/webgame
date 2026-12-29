// KÖZ səsləri: külək, od, addım, uğultu. Hamısı sintezdir. Danışan səs brauzerin özündəndir: az, yoxdursa tr; o da yoxdursa altyazı.
export class Sound {
  constructor() { this.level = { wind: 0, fire: 0, pad: 0 }; this.muted = false; }
  boot() {
    if (this.c) return; const c = (this.c = new AudioContext()); c.resume(); this.out = c.createGain(); this.out.gain.value = 0.9; this.out.connect(c.destination); const b = (this.buf = c.createBuffer(1, c.sampleRate * 4, c.sampleRate)), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const loop = (type, f, q, rate = 1) => { const s = c.createBufferSource(), k = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; s.loop = true; s.playbackRate.value = rate; k.type = type; k.frequency.value = f; k.Q.value = q; g.gain.value = 0; s.connect(k).connect(g).connect(this.out); s.start(); return { f: k.frequency, g: g.gain }; };
    this.wind = loop('bandpass', 380, 1.6); this.low = loop('lowpass', 150, 0.5, 0.7); this.fire = loop('lowpass', 520, 0.4, 0.8); const p = (this.pad = c.createGain()), k = c.createBiquadFilter(); k.type = 'lowpass'; k.frequency.value = 420; p.gain.value = 0; p.connect(k).connect(this.out); for (const [f, g] of [[55, 0.5], [82.4, 0.3], [110.3, 0.22], [130.8, 0.16], [164.6, 0.09]]) for (const e of [-0.35, 0.35]) { const o = c.createOscillator(), v = c.createGain(); o.type = 'sawtooth'; o.frequency.value = f + e * (f / 110); v.gain.value = g * 0.2; o.connect(v).connect(p); o.start(); }
  }
  noise(t, f, g, type = 'lowpass') { if (!this.c) return; const c = this.c, s = c.createBufferSource(), q = c.createBiquadFilter(), v = c.createGain(); s.buffer = this.buf; q.type = type; q.frequency.value = f; v.gain.setValueAtTime(g, c.currentTime); v.gain.exponentialRampToValueAtTime(0.0005, c.currentTime + t); s.connect(q).connect(v).connect(this.out); s.start(0, Math.random() * 3); s.stop(c.currentTime + t); }
  tone(f, t, g, type = 'sine', to = f) { if (!this.c) return; const c = this.c, o = c.createOscillator(), v = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, c.currentTime); o.frequency.exponentialRampToValueAtTime(to, c.currentTime + t); v.gain.setValueAtTime(0, c.currentTime); v.gain.linearRampToValueAtTime(g, c.currentTime + 0.01); v.gain.exponentialRampToValueAtTime(0.0005, c.currentTime + t); o.connect(v).connect(this.out); o.start(); o.stop(c.currentTime + t); }
  step() { this.noise(0.13, 1900 + Math.random() * 900, 0.1, 'bandpass'); this.noise(0.08, 500, 0.12); }
  boom() { this.tone(70, 3.2, 0.6, 'sine', 28); this.noise(2.4, 240, 0.5); }
  ignite() { this.noise(1.4, 900, 0.55); this.tone(110, 1.6, 0.3, 'triangle', 220); }
  beep() { this.tone(1480, 0.13, 0.035); }
  // Döyüş səsləri: boot() olmayıbsa hamısı susur. k gücdür (1 = adi)
  later(ms, f) { if (this.c) setTimeout(f, ms); }
  swing(k = 1) { this.noise(0.11, 650, 0.16 * k, 'bandpass'); this.later(45, () => this.noise(0.14, 1500 + Math.random() * 500, 0.2 * k, 'bandpass')); }
  clang(k = 1) { const d = 0.96 + Math.random() * 0.08; this.noise(0.05, 3200, 0.3 * k, 'highpass'); for (const [f, t, g] of [[412, 0.5, 0.11], [1097, 0.38, 0.08], [1873, 0.24, 0.05], [2941, 0.14, 0.035]]) this.tone(f * d, t, g * k, 'triangle', f * d * 0.99); }
  thud(k = 1) { this.tone(105, 0.17, 0.5 * k, 'sine', 45); this.noise(0.13, 420, 0.4 * k); this.noise(0.07, 1100, 0.08 * k, 'bandpass'); } // qalın parçada zərbə
  block() { this.clang(0.6); this.thud(0.55); }
  parry() { this.noise(0.04, 4500, 0.3, 'highpass'); for (const [f, t, g] of [[1244, 1.1, 0.1], [1866, 0.9, 0.08], [2794, 0.7, 0.05], [3951, 0.45, 0.03]]) this.tone(f, t, g); this.tone(622, 0.25, 0.08, 'triangle'); }
  throwEmber() { this.swing(0.8); this.noise(0.4, 900, 0.14, 'bandpass'); for (const ms of [60, 130, 210]) this.later(ms, () => this.noise(0.03, 2800 + Math.random() * 2500, 0.16, 'bandpass')); }
  burst() { this.tone(95, 0.7, 0.5, 'sine', 30); this.noise(0.8, 1300, 0.55); this.noise(0.18, 2600, 0.25, 'bandpass'); for (let i = 1; i < 9; i++) this.later(i * 55 + Math.random() * 40, () => this.noise(0.03 + Math.random() * 0.05, 2000 + Math.random() * 3500, 0.2 * (1 - i / 10), 'bandpass')); }
  steam(k = 1) { this.tone(160, 0.3, 0.45 * k, 'triangle', 38); this.noise(0.22, 900, 0.6 * k); this.noise(0.75, 2600, 0.24 * k, 'highpass'); }
  reload() { const click = (f, g) => { this.noise(0.04, f, g, 'bandpass'); this.tone(f / 3, 0.05, g * 0.2, 'square'); }; click(1900, 0.3); this.later(260, () => click(1200, 0.35)); this.later(380, () => this.noise(0.3, 3200, 0.07, 'highpass')); this.later(680, () => click(2600, 0.4)); }
  empty() { this.noise(0.025, 2400, 0.25, 'bandpass'); this.tone(320, 0.05, 0.05, 'square', 240); }
  hurt() { this.thud(0.9); this.tone(150, 0.3, 0.14, 'sawtooth', 62); }
  dodge() { this.noise(0.24, 950, 0.2, 'bandpass'); this.noise(0.18, 420, 0.2); this.later(150, () => this.step()); }
  telegraph() { this.tone(196, 0.36, 0.14, 'triangle', 174); this.tone(277, 0.3, 0.07, 'triangle', 262); this.noise(0.06, 1400, 0.07, 'bandpass'); }
  die() { this.tone(120, 1.3, 0.3, 'triangle', 36); this.noise(1.1, 260, 0.3); this.later(420, () => this.thud(0.8)); }
  pickup() { for (const ms of [0, 50, 110, 190]) this.later(ms, () => this.noise(0.035, 1800 + Math.random() * 2200, 0.13, 'bandpass')); this.noise(0.5, 700, 0.12); this.tone(294, 0.6, 0.09, 'sine', 392); }
  alarm() { const hit = () => { this.noise(0.04, 2500, 0.2, 'highpass'); for (const [f, t, g] of [[311, 1.5, 0.17], [622, 1.1, 0.09], [746, 0.9, 0.08], [933, 0.7, 0.05], [1570, 0.35, 0.04]]) this.tone(f, t, g); }; hit(); this.later(480, hit); } // dəmir zəng, iki zərbə
  slam() { this.tone(62, 1.1, 0.75, 'sine', 24); this.noise(0.9, 300, 0.6); this.noise(0.14, 1700, 0.2, 'bandpass'); this.clang(0.5); }
  heal() { this.noise(0.9, 650, 0.16); for (const [ms, f] of [[0, 220], [130, 277], [260, 330]]) this.later(ms, () => this.tone(f, 0.8, 0.08, 'sine', f * 1.01)); for (const ms of [90, 240, 400]) this.later(ms, () => this.noise(0.03, 2600 + Math.random() * 2000, 0.08, 'bandpass')); }
  update(t, near, cold) { if (!this.c) return; const n = this.c.currentTime, L = this.level, gust = 0.6 + 0.4 * Math.sin(t * 0.37) * Math.sin(t * 0.23 + 1); this.wind.g.setTargetAtTime(L.wind * 0.2 * gust, n, 0.4); this.wind.f.setTargetAtTime(330 + gust * 260, n, 0.5); this.low.g.setTargetAtTime(L.wind * 0.3, n, 0.4); this.fire.g.setTargetAtTime((L.fire + near) * 0.22, n, 0.2); this.pad.gain.setTargetAtTime(L.pad * 0.5, n, 1.5); if ((L.fire + near) > 0.05 && Math.random() < 0.12) this.noise(0.03 + Math.random() * 0.04, 2500 + Math.random() * 3000, 0.16 * Math.min(1, L.fire + near), 'bandpass'); if (cold > 0.5 && t - (this.hb ?? 0) > 1.15 - cold * 0.35) { this.hb = t; this.tone(58, 0.18, 0.5 * cold, 'sine', 42); setTimeout(() => this.tone(52, 0.2, 0.35 * cold, 'sine', 38), 190); } }
  speak(text) { const s = globalThis.speechSynthesis; if (!s || this.muted) return; const v = s.getVoices(), w = v.find((x) => /^az/i.test(x.lang)) ?? v.find((x) => /^tr/i.test(x.lang)); if (!w) return; const u = new SpeechSynthesisUtterance(/^tr/i.test(w.lang) ? text.replace(/ə/g, 'e').replace(/Ə/g, 'E').replace(/x/g, 'h').replace(/q/g, 'k') : text); u.voice = w; u.lang = w.lang; u.rate = 0.88; u.pitch = 0.75; s.speak(u); }
  hush() { globalThis.speechSynthesis?.cancel(); }
  mute() { this.muted = !this.muted; if (this.out) this.out.gain.value = this.muted ? 0 : 0.9; if (this.muted) this.hush(); return this.muted; }
}
