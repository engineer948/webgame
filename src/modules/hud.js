import { gfx } from '../lib/gfx.js';
const $ = (id) => document.getElementById(id), put = (el, k, v) => { if (el[k] !== v) el[k] = v; }; // DOM yalnız dəyər dəyişəndə yazılır
export default {
  id: 'hud',
  requires: ['player', 'city', 'sky', 'input'],
  init(core) {
    this.core = core; this.g = $('map').getContext('2d'); this.big = false; let timer;
    core.on('toast', (t) => { $('toast').textContent = t; $('toast').classList.add('on'); clearTimeout(timer); timer = setTimeout(() => $('toast').classList.remove('on'), 2600); });
    $('mute').onclick = (e) => { if (core.has('audio')) e.currentTarget.textContent = core.get('audio').toggle() ? 'Səs: yox' : 'Səs: var'; e.currentTarget.blur(); };
    $('backend').textContent = core.get('render').backend; this.drawn = 0; this.frames = 0; this.since = performance.now();
    return this;
  },
  update(dt) {
    const now = performance.now(); this.frames++;
    if (now - this.since >= 500) { put($('fps'), 'textContent', Math.round((this.frames * 1000) / (now - this.since)) + ' FPS'); this.frames = 0; this.since = now; }
    put($('fps'), 'hidden', !gfx.fps);
    const p = this.core.get('player'), h = this.core.get('sky').hour, v = p.vehicle;
    if (this.core.get('input').pressed('map')) { this.big = !this.big; document.body.classList.toggle('bigmap', this.big); $('map').width = $('map').height = this.big ? 900 : 340; this.drawn = 0; }
    put($('clock'), 'textContent', `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`);
    put($('speed'), 'hidden', !v); if (v) put($('kmh'), 'textContent', String(Math.round(Math.abs(v.speed) * 3.6))), put($('gear'), 'textContent', String(v.speed < -0.5 ? 'R' : v.gear));
    const t = !v && p.target(); const race = this.core.has('race') && this.core.get('race'), text = t ? 'F: maşına min' : (race && race.hint) || (this.core.has('weapons') && this.core.get('weapons').hint) || (this.core.has('garage') && this.core.get('garage').hint) || (this.core.has('places') && this.core.get('places').hint); put($('hint'), 'hidden', !text); if (text) put($('hint'), 'textContent', text);
    if (now - this.drawn < (this.big ? 33 : 100)) return; this.drawn = now; // xəritə hər kadrda çəkilmir
    const g = this.g, s = g.canvas.width, m = this.core.get('city').map, zoom = this.big ? 0.42 : 0.62; // px/metr
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#2f6f86'; g.fillRect(0, 0, s, s); g.translate(s / 2, s / 2); g.scale(zoom, zoom); g.translate(-p.pos.x, -p.pos.z);
    g.drawImage(m.canvas, m.x0, m.z0, m.canvas.width / m.k, m.canvas.height / m.k);
    const dot = (x, z, c, r) => { g.fillStyle = c; g.beginPath(); g.arc(x, z, r / zoom, 0, 7); g.fill(); };
    const job = this.core.has('taxi') && this.core.get('taxi'), way = (race && race.path) || (job && job.path);
    if (way) { g.strokeStyle = race && race.path ? '#ff7a1a' : '#e0a800'; g.lineWidth = 6 / zoom; g.lineJoin = g.lineCap = 'round'; g.beginPath(); way.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z))); g.stroke(); }
    if (this.core.has('traffic')) for (const c of this.core.get('traffic').cars) dot(c.x, c.z, '#6b7280', 4);
    for (const c of this.core.get('vehicles').list) if (c !== v) dot(c.body.position.x, c.body.position.z, c.cop ? (Math.floor(this.core.time * 4) % 2 ? '#e0202a' : '#1d50ff') : c.keep && !c.mine ? '#8a2be2' : '#1d6fd1', c.cop ? 7 : 6);
    for (const r of this.core.get('city').ramps) dot(r.x, r.z, '#c9791f', 4);
    const marks = [...(race && race.marker ? [{ x: race.marker.x, z: race.marker.z, c: '#ff7a1a' }] : []), ...(job ? job.markers : []), ...(this.core.has('garage') ? this.core.get('garage').markers : [])], spots = this.core.has('places') ? this.core.get('places').markers : [], type = (t, x, z, px, c) => { g.save(); g.translate(x, z); g.scale(1 / zoom, 1 / zoom); g.font = `800 ${px}px "Saira Extra Condensed"`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 5; g.strokeStyle = '#14110e'; if (c) g.strokeText(t, 0, 0); g.fillStyle = '#fff'; g.fillText(t, 0, 1); g.restore(); };
    for (const o of spots) { if (o.soft && !this.big) continue; dot(o.x, o.z, '#fff', 12); dot(o.x, o.z, o.c, 10.5); type(o.mark, o.x, o.z, 19); if (this.big) type(o.label, o.x, o.z - 24 / zoom, 24, true); } if (this.core.has('police')) for (const c of this.core.get('police').men) if (!c.dead) dot(c.x, c.z, '#1d50ff', 4);
    for (const m of marks) { if (m.soft && !this.big) continue; const lim = (s / 2 - 16) / zoom, dx = m.x - p.pos.x, dz = m.z - p.pos.z, q = Math.min(1, lim / Math.max(Math.abs(dx), Math.abs(dz), 1)); dot(p.pos.x + dx * q, p.pos.z + dz * q, '#fff', 13); dot(p.pos.x + dx * q, p.pos.z + dz * q, m.c, 10); }
    g.translate(p.pos.x, p.pos.z); g.rotate(Math.PI - p.heading); g.scale(1 / zoom, 1 / zoom); g.fillStyle = '#d8322a'; g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -14); g.lineTo(9, 10); g.lineTo(0, 5); g.lineTo(-9, 10); g.closePath(); g.stroke(); g.fill();
  },
};
