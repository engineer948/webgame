// KÖZ döyüş HUD-u. Hər üsul ucuzdur: DOM yalnız dəyişəndə yenilənir.
const clamp = (v) => Math.min(1, Math.max(0, +v || 0));
export class Hud {
  constructor() {
    const $ = (id) => document.getElementById(id);
    this.el = Object.fromEntries(['hud', 'weapon', 'aim', 'hit', 'boss', 'alert', 'prompt', 'vig'].map((id) => [id, $(id)]));
    this.was = {}; this.run = {};
  }
  once(key, value) { if (this.was[key] === value) return false; this.was[key] = value; return true; }
  flash(key, el, frames, ms) { this.run[key]?.cancel(); this.run[key] = el.animate(frames, { duration: ms, easing: 'ease-out' }); }
  // index: 1, 2, 3 (klaviş rəqəmi). owned: rəqəmlər [1, 3] və ya [true, false, true]
  weapon({ index = 0, name = '', ammo = '', embers = 0, owned = [] } = {}) {
    const list = [...owned], has = [1, 2, 3].map((n, i) => (typeof list[0] === 'boolean' ? !!list[i] : list.includes(n)));
    if (!this.once('weapon', [index, name, ammo, embers, ...has].join('|'))) return;
    const w = this.el.weapon; w.hidden = !has.includes(true);
    w.querySelector('b').textContent = name; w.querySelector('.ammo').textContent = ammo; w.querySelector('.coals').textContent = `Köz ${embers}`;
    w.querySelectorAll('li').forEach((li, i) => { li.classList.toggle('has', has[i]); li.classList.toggle('on', has[i] && index === i + 1); });
  }
  // spread: 0 (dəqiq) .. 1 (dağınıq)
  aim(on, spread = 0) {
    if (this.once('aim', !!on)) this.el.aim.hidden = !on;
    const g = Math.round(4 + clamp(spread) * 18); if (on && this.once('spread', g)) this.el.aim.style.setProperty('--g', `${g}px`);
  }
  hit(kill = false) { const h = this.el.hit; h.classList.toggle('kill', !!kill); this.flash('hit', h, [{ opacity: 1 }, { opacity: 1, offset: 0.5 }, { opacity: 0 }], kill ? 420 : 220); }
  boss(name, k = 1) {
    const b = this.el.boss, on = !!name;
    if (this.once('boss', name || '')) { b.hidden = !on; this.el.hud.classList.toggle('boss', on); b.querySelector('span').textContent = name || ''; }
    const v = Math.round(clamp(k) * 500) / 500; if (on && this.once('health', v)) b.style.setProperty('--k', v);
  }
  // Gizlilik: qövs ortadan kənarlara dolur, küldən közə
  alert(k) {
    const v = Math.round(clamp(k) * 100) / 100; if (!this.once('alert', v)) return;
    const a = this.el.alert, f = a.querySelector('.fill'); a.toggleAttribute('hidden', !v); a.style.setProperty('--k', v);
    f.style.strokeDasharray = `${v * 100} 100`; f.style.strokeDashoffset = `${-(1 - v) * 50}`;
  }
  // 6 saniyəyə özü itir; eyni mətn görünərkən vaxt təzələnmir
  prompt(text = '') {
    if (!this.once('prompt', text)) return;
    clearTimeout(this.timer); const p = this.el.prompt; p.textContent = text; p.hidden = !text;
    if (text) this.timer = setTimeout(() => this.prompt(''), 6000);
  }
  hurt() { this.flash('hurt', this.el.vig, [{ opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 0 }], 600); }
  clear() {
    this.aim(false); this.boss(); this.alert(0); this.prompt('');
    this.el.weapon.hidden = true; delete this.was.weapon;
    for (const a of Object.values(this.run)) a.cancel();
  }
}
