// Klaviatura və siçan hərəkət adlarına çevrilir; digər modullar düymələri bilmir.
const KEYS = {
  KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right', ShiftLeft: 'sprint', ShiftRight: 'sprint', Space: 'jump',
  KeyF: 'use', KeyE: 'use', KeyH: 'horn', KeyR: 'reset', KeyV: 'view', KeyN: 'time', KeyM: 'map', KeyT: 'taxi', KeyB: 'buy', KeyU: 'tune', KeyG: 'call', KeyC: 'look', KeyY: 'rain', KeyK: 'cine',
};
export default {
  id: 'input',
  requires: ['render'],
  init(core) {
    const { renderer } = core.get('render');
    const el = renderer.domElement, held = new Set(), just = new Set();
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

    this.just = just;
    return {
      setActive(v) { active = v; held.clear(); just.clear(); },
      move() {
        const x = held.has('right') - held.has('left'), y = held.has('up') - held.has('down');
        return { x: Math.max(-1, Math.min(1, x)), y: Math.max(-1, Math.min(1, y)) };
      },
      down: (a) => held.has(a),
      pressed: (a) => just.has(a),
      takeLook() { const l = { x: look.x, y: look.y, zoom }; look.x = look.y = zoom = 0; return l; },
      endFrame: () => just.clear(),
    };
  },
};
