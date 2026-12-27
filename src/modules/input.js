// Klaviatura, siçan və toxunma eyni formaya salınır; digər modullar cihazı bilmir.
const KEYS = {
  KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right', ShiftLeft: 'sprint', ShiftRight: 'sprint', Space: 'jump',
  KeyF: 'use', KeyE: 'use', KeyH: 'horn', KeyR: 'reset', KeyV: 'view', KeyN: 'time', KeyM: 'map',
};
export default {
  id: 'input',
  requires: ['render'],
  init(core) {
    const { renderer, mobile } = core.get('render');
    const el = renderer.domElement, held = new Set(), just = new Set(), stick = { x: 0, y: 0 };
    const look = { x: 0, y: 0 };
    let zoom = 0, active = false;
    const press = (a) => { if (!active) return; if (!held.has(a)) just.add(a); held.add(a); };
    const release = (a) => held.delete(a);
    addEventListener('keydown', (e) => {
      if (!KEYS[e.code] || e.ctrlKey || e.metaKey) return;
      if (active) e.preventDefault();
      if (!e.repeat) press(KEYS[e.code]);
    });
    addEventListener('keyup', (e) => KEYS[e.code] && release(KEYS[e.code]));
    addEventListener('blur', () => held.clear());

    let drag = null;
    el.addEventListener('pointerdown', (e) => {
      if (!active) return;
      if (e.pointerType === 'mouse') { el.requestPointerLock?.()?.catch?.(() => {}); }
      if (drag === null) { drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; }
    });
    addEventListener('pointermove', (e) => {
      if (document.pointerLockElement === el) { look.x += e.movementX; look.y += e.movementY; return; }
      if (drag?.id !== e.pointerId) return;
      look.x += (e.clientX - drag.x) * 1.6; look.y += (e.clientY - drag.y) * 1.6;
      drag.x = e.clientX; drag.y = e.clientY;
    });
    const end = (e) => { if (drag?.id === e.pointerId) drag = null; };
    addEventListener('pointerup', end); addEventListener('pointercancel', end);
    el.addEventListener('wheel', (e) => { e.preventDefault(); zoom += Math.sign(e.deltaY); }, { passive: false });
    el.addEventListener('contextmenu', (e) => e.preventDefault());

    if (mobile) {
      document.body.classList.add('touch');
      const joy = nipplejs.create({ zone: document.getElementById('stick'), mode: 'static',
        position: { left: '50%', top: '50%' }, color: '#ffffff', size: 116 });
      joy.on('move', (_, d) => { stick.x = d.vector.x; stick.y = d.vector.y; });
      joy.on('end', () => { stick.x = stick.y = 0; });
      document.querySelectorAll('#buttons [data-act]').forEach((b) => {
        b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); press(b.dataset.act); });
        for (const n of ['pointerup', 'pointercancel']) b.addEventListener(n, () => release(b.dataset.act));
      });
    }
    this.just = just;
    return {
      setActive(v) { active = v; held.clear(); just.clear(); },
      move() {
        const x = held.has('right') - held.has('left') + stick.x, y = held.has('up') - held.has('down') + stick.y;
        return { x: Math.max(-1, Math.min(1, x)), y: Math.max(-1, Math.min(1, y)) };
      },
      down: (a) => held.has(a) || (a === 'sprint' && Math.hypot(stick.x, stick.y) > 0.92),
      pressed: (a) => just.has(a),
      takeLook() { const l = { x: look.x, y: look.y, zoom }; look.x = look.y = zoom = 0; return l; },
      endFrame: () => just.clear(),
    };
  },
};
