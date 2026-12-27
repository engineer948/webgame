// Qrafika ayarları: hər şey ayrıca artırılıb azaldılır. Dəyər dəyişəndə on() ilə yazılan funksiyalar çağırılır.
// OPTIONS: açar → [ad, seçimlərin adları, hazır dəstlər üçün qiymətlər: Aşağı, Orta, Yüksək, Ultra]
export const PRESETS = ['Aşağı', 'Orta', 'Yüksək', 'Ultra'], P4 = PRESETS;
export const OPTIONS = {
  res: ['Görüntü dəqiqliyi', ['50%', '67%', '80%', '100%', '125%', '150%'], [2, 3, 3, 4]],
  auto: ['Avtomatik dəqiqlik (60 FPS üçün)', ['Yox', 'Var'], [1, 1, 1, 0]],
  shadow: ['Kölgə', ['Yox', ...P4], [1, 2, 3, 4]],
  reflect: ['Əkslər', ['Yox', 'Orta', 'Yüksək'], [0, 0, 1, 2]],
  ao: ['Künc kölgələri (AO)', ['Yox', 'Orta', 'Yüksək'], [0, 1, 1, 2]],
  light: ['Gecə işıqlarının sayı', ['2', '4', '6', '10'], [0, 1, 2, 3]],
  bloom: ['İşıq parıltısı', ['Yox', 'Var', 'Kino zolağı ilə'], [1, 1, 1, 2]],
  rays: ['Günəş şüaları', ['Yox', 'Var'], [0, 1, 1, 1]],
  lens: ['Sürət bulanması', ['Yox', 'Var'], [0, 0, 1, 1]],
  aa: ['Kənarların hamarlığı', ['Yox', 'Var'], [0, 1, 1, 1]],
  view: ['Görmə məsafəsi', P4, [0, 1, 2, 3]],
  detail: ['Bina detalları', ['Yox', 'Orta', 'Yüksək', 'Ultra'], [0, 1, 2, 3]],
  model: ['Maşın və adam modeli', ['Orta', 'Yüksək', 'Ultra'], [0, 1, 1, 2]],
  grass: ['Ot', ['Yox', 'Seyrək', 'Sıx'], [0, 1, 2, 2]],
  cars: ['Maşınların sayı', ['Az', 'Orta', 'Çox'], [0, 1, 2, 2]],
  people: ['Adamların sayı', ['Az', 'Orta', 'Çox'], [0, 1, 2, 2]],
  rain: ['Yağış damcıları', ['Az', 'Orta', 'Çox'], [0, 1, 2, 2]],
  fps: ['FPS göstəricisi', ['Yox', 'Var'], [0, 0, 0, 0]],
};
const subs = [], store = globalThis.localStorage, read = () => { try { return JSON.parse(store?.getItem('gfx') ?? '{}') ?? {}; } catch { return {}; } };
const old = store?.getItem('quality'), start = Math.max(0, Math.min(3, old === null || old === undefined ? 2 : Number(old) || 0)), of = (n) => Object.fromEntries(Object.entries(OPTIONS).map(([k, o]) => [k, o[2][n]]));
export const gfx = of(start); { const s = read(); for (const k in OPTIONS) if (Number.isInteger(s[k]) && s[k] >= 0 && s[k] < OPTIONS[k][1].length) gfx[k] = s[k]; }
export const on = (keys, f, now = false) => { subs.push([keys, f]); if (now) f(); };           // on(['cars'], () => …, true)
const save = () => { try { store?.setItem('gfx', JSON.stringify(gfx)); } catch { /* yaddaş bağlıdır */ } }, tell = (ch) => { save(); for (const [k, f] of subs) if (k.some((x) => ch.includes(x))) f(); };
export const set = (k, v) => { if (gfx[k] !== v) { gfx[k] = v; tell([k]); } };
export const preset = (n) => { const w = of(n), ch = Object.keys(w).filter((k) => k !== 'fps' && gfx[k] !== w[k]); for (const k of ch) gfx[k] = w[k]; tell(ch); };
export const current = () => PRESETS.findIndex((_, n) => { const w = of(n); return Object.keys(w).every((k) => k === 'fps' || w[k] === gfx[k]); }); // -1: öz ayarları
