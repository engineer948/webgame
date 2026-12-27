import { LEVELS } from './render.js';
const $ = (id) => document.getElementById(id);
export default {
  id: 'hud',
  requires: ['player', 'city', 'sky', 'input'],
  init(core) {
    this.core = core; this.g = $('map').getContext('2d'); this.big = false; let timer;
    core.on('toast', (t) => { $('toast').textContent = t; $('toast').classList.add('on'); clearTimeout(timer); timer = setTimeout(() => $('toast').classList.remove('on'), 2600); });
    $('mute').onclick = (e) => { if (core.has('audio')) e.currentTarget.textContent = core.get('audio').toggle() ? 'Səs: yox' : 'Səs: var'; e.currentTarget.blur(); };
    const r = core.get('render'), q = $('quality'), label = () => (q.textContent = 'Qrafika: ' + LEVELS[r.level]); label(); core.on('quality', label); $('backend').textContent = r.backend; q.onclick = () => { r.setLevel((r.level + 1) % 3); q.blur(); }; this.slow = 0; this.fps = 60;
    return this;
  },
  // Kadr sürəti uzun müddət aşağı düşərsə, qrafikanı özü azaldır
  watch(dt) {
    this.fps += (1 / Math.max(dt, 0.001) - this.fps) * 0.03; this.slow = this.fps < 28 && !document.hidden ? this.slow + dt : 0; const r = this.core.get('render');
    if (this.slow > 5 && r.level > 0 && localStorage.getItem('quality') === null) { this.slow = 0; this.fps = 60; r.setLevel(r.level - 1, false); this.core.emit('toast', 'Kompüter yükləndi: qrafika azaldıldı'); }
  },
  update(dt) {
    if (document.body.classList.contains('playing')) this.watch(dt);
    const p = this.core.get('player'), h = this.core.get('sky').hour, v = p.vehicle;
    if (this.core.get('input').pressed('map')) { this.big = !this.big; document.body.classList.toggle('bigmap', this.big); $('map').width = $('map').height = this.big ? 900 : 340; }
    $('clock').textContent = `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;
    $('speed').hidden = !v; if (v) $('kmh').textContent = Math.round(Math.abs(v.speed) * 3.6), $('gear').textContent = v.speed < -0.5 ? 'R' : v.gear;
    const t = !v && p.target(); $('hint').hidden = !t; if (t) $('hint').textContent = 'F: maşına min';
    const g = this.g, s = g.canvas.width, m = this.core.get('city').map, zoom = this.big ? 0.42 : 0.62; // px/metr
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#2f6f86'; g.fillRect(0, 0, s, s); g.translate(s / 2, s / 2); g.scale(zoom, zoom); g.translate(-p.pos.x, -p.pos.z);
    g.drawImage(m.canvas, m.x0, m.z0, m.canvas.width / m.k, m.canvas.height / m.k);
    const dot = (x, z, c, r) => { g.fillStyle = c; g.beginPath(); g.arc(x, z, r / zoom, 0, 7); g.fill(); };
    if (this.core.has('traffic')) for (const c of this.core.get('traffic').cars) dot(c.x, c.z, '#6b7280', 4);
    for (const c of this.core.get('vehicles').list) if (c !== v) dot(c.body.position.x, c.body.position.z, '#1d6fd1', 6);
    g.translate(p.pos.x, p.pos.z); g.rotate(Math.PI - p.heading); g.scale(1 / zoom, 1 / zoom); g.fillStyle = '#d8322a'; g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -14); g.lineTo(9, 10); g.lineTo(0, 5); g.lineTo(-9, 10); g.closePath(); g.stroke(); g.fill();
  },
};
