// Cüzdan: bütün qazanc və xərc buradan keçir, brauzerdə saxlanılır.
const $ = (id) => document.getElementById(id);
export default {
  id: 'money',
  init(core) {
    this.core = core; this.sum = Number(localStorage.getItem('money') ?? 0) || 0; this.show(0);
    core.on('race', ({ place }) => this.add([0, 400, 180, 80, 0][place] ?? 0, 'yarış')); core.on('drift', ({ points }) => this.add(Math.floor(points / 60), 'drift')); return this;
  },
  add(n, why) { if (!n) return; this.sum = Math.max(0, this.sum + n); localStorage.setItem('money', this.sum); this.show(n, why); this.core.emit('money', n); },
  pay(n, why) { if (this.sum < n) return false; this.add(-n, why); return true; },
  show(n, why) { $('cash').textContent = this.sum.toLocaleString('az') + ' ₼'; if (!n) return; const g = $('gain'); g.textContent = `${n > 0 ? '+' : '−'}${Math.abs(n)} ₼ ${why ?? ''}`; g.className = n > 0 ? 'on' : 'on minus'; clearTimeout(this.t); this.t = setTimeout(() => (g.className = ''), 2200); },
};
