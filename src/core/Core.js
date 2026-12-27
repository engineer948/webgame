// Bütün modulları birləşdirən nüvə. Core oyun haqqında heç nə bilmir:
// yalnız modulları düzgün ardıcıllıqla qurur, hadisələri ötürür və dövrü işlədir.
//
// Modul = { id, requires?: [id], optional?: bool, init(core), fixed?(dt), update?(dt) }
// init() nə qaytarsa, başqa modullar onu core.get(id) ilə alır.
export class Core {
  constructor({ step = 1 / 60 } = {}) {
    this.step = step;
    this.time = 0;
    this.running = false;
    this.modules = new Map();
    this.apis = new Map();
    this.order = [];
    this.handlers = new Map();
  }

  use(module) {
    if (!module?.id) throw new Error('Modulun id-si yoxdur');
    if (this.modules.has(module.id)) throw new Error(`Modul təkrarlanır: ${module.id}`);
    this.modules.set(module.id, module);
    return this;
  }

  has(id) { return this.apis.has(id); }

  get(id) {
    if (!this.apis.has(id)) throw new Error(`Modul hazır deyil: ${id}`);
    return this.apis.get(id);
  }

  on(event, fn) {
    if (!this.handlers.has(event)) this.handlers.set(event, new Set());
    this.handlers.get(event).add(fn);
    return () => this.handlers.get(event).delete(fn);
  }

  emit(event, data) { this.handlers.get(event)?.forEach((fn) => fn(data)); }

  // Asılılıqlara görə sıralayır; dövrə və ya çatışmayan modul varsa, xəta verir.
  resolve() {
    const out = [], state = new Map();
    const visit = (id, from) => {
      const m = this.modules.get(id);
      if (!m) throw new Error(`"${from}" modulu tapılmayan "${id}" modulunu istəyir`);
      if (state.get(id) === 'done') return;
      if (state.get(id) === 'open') throw new Error(`Dairəvi asılılıq: ${from} → ${id}`);
      state.set(id, 'open');
      (m.requires ?? []).forEach((r) => visit(r, id));
      state.set(id, 'done');
      out.push(m);
    };
    for (const id of this.modules.keys()) visit(id, 'core');
    return out;
  }

  async init(onProgress = () => {}) {
    const list = this.resolve();
    for (const [i, m] of list.entries()) {
      onProgress(i / list.length, m.id);
      try {
        const missing = (m.requires ?? []).find((r) => !this.apis.has(r));
        if (missing) throw new Error(`"${missing}" işləmir`);
        this.apis.set(m.id, (await m.init(this)) ?? {});
        this.order.push(m);
      } catch (e) {
        if (!m.optional) throw new Error(`${m.id}: ${e.message}`, { cause: e });
        console.warn(`Əlavə modul söndürüldü: ${m.id}`, e);
      }
    }
    onProgress(1, '');
  }

  tick(dt) {
    this.acc = Math.min((this.acc ?? 0) + dt, this.step * 5);
    while (this.acc >= this.step) {
      for (const m of this.order) m.fixed?.(this.step, this);
      this.acc -= this.step;
    }
    this.time += dt;
    for (const m of this.order) m.update?.(dt, this);
  }

  start() {
    this.running = true;
    let last = performance.now();
    const frame = (now) => {
      if (!this.running) return;
      this.tick(Math.max(0, Math.min((now - last) / 1000, 0.1)));
      last = now;
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  stop() { this.running = false; }
}
