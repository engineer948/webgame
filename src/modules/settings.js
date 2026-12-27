// Qrafika ayarları ekranı: hazır dəstlər və hər ayar üçün ayrıca ‹ › düymələri. O açır, Esc bağlayır.
import { OPTIONS, PRESETS, gfx, on, set, preset, current } from '../lib/gfx.js';
const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
export default {
  id: 'settings', optional: true,
  requires: ['render', 'input', 'hud'],
  init(core) {
    const body = document.body, q = document.getElementById('quality'), menu = document.getElementById('settingsBtn');
    const note = make('span', { className: 'note' }), tabs = PRESETS.map((name, n) => make('button', { type: 'button', textContent: name, onclick: () => preset(n) }));
    const rows = Object.entries(OPTIONS).map(([k, [name, names]]) => {
      const val = make('b'), arrow = (d, t, what) => { const b = make('button', { type: 'button', textContent: t, onclick: () => set(k, Math.max(0, Math.min(names.length - 1, gfx[k] + d))) }); b.setAttribute('aria-label', `${name}: ${what}`); return b; };
      const down = arrow(-1, '‹', 'azalt'), up = arrow(1, '›', 'artır'); val.setAttribute('aria-live', 'polite');
      return { k, names, val, down, up, el: make('div', { className: 'row' }, make('span', { textContent: name }), down, val, up) };
    });
    const shut = make('button', { type: 'button', className: 'main', textContent: 'Bağla' });
    const panel = make('div', { id: 'settings', hidden: true }, make('h2', { textContent: 'Qrafika' }), make('div', { className: 'tabs' }, ...tabs), note, make('div', { className: 'rows' }, ...rows.map((r) => r.el)), shut);
    panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Qrafika ayarları'); body.append(panel);
    const sync = () => {
      const c = current(); tabs.forEach((b, n) => { b.classList.toggle('on', n === c); b.setAttribute('aria-pressed', n === c); }); note.textContent = c < 0 ? 'Öz ayarların' : '';
      for (const r of rows) { const v = gfx[r.k]; r.val.textContent = r.names[v]; r.down.setAttribute('aria-disabled', v === 0); r.up.setAttribute('aria-disabled', v === r.names.length - 1); }
    };
    on(Object.keys(OPTIONS), sync, true);
    let back = null;
    const open = () => { if (!panel.hidden || body.classList.contains('making')) return; back = document.activeElement; sync(); panel.hidden = false; document.exitPointerLock?.(); core.get('input').setActive(false); (tabs[current()] ?? tabs[0]).focus(); };
    const close = () => { if (panel.hidden) return; panel.hidden = true; if (body.classList.contains('playing')) { core.get('input').setActive(true); document.activeElement?.blur(); } else back?.focus(); };
    shut.onclick = close; q.onclick = () => { q.blur(); open(); }; if (menu) { menu.onclick = open; menu.disabled = false; }
    addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if (e.code === 'Escape') close(); else if (e.code === 'KeyO' && !/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) panel.hidden ? open() : close();
    });
    return { open, close };
  },
};
