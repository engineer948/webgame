import { Core } from './core/Core.js';
import modules from './modules/index.js';
import { warm } from './lib/warm.js';
const $ = (id) => document.getElementById(id), core = new Core();
modules.forEach((m) => core.use(m));
// Ən sonda: kamera, kadr və bir kadrlıq düymələrin sıfırlanması
core.use({ id: 'frame', requires: modules.map((m) => m.id), init() {}, update(dt) { if (core.has('weapons')) core.get('weapons').pose(); core.get('camera').late(dt); core.get('render').draw(); core.get('input').endFrame(); } });
await Promise.all(['700', '800'].map((w) => document.fonts.load(`${w} 40px "Saira Extra Condensed"`, 'Əşığ').catch(() => {}))); // lövhələr bu şriftlə çəkilir
const NAMES = { city: 'Bakı qurulur', landmarks: 'Qız Qalası tikilir', vehicles: 'Maşınlar gətirilir', player: 'Personaj hazırlanır', traffic: 'Tıxac yaradılır' };
try {
  await core.init((p, id) => { $('bar').style.width = p * 100 + '%'; if (NAMES[id]) $('status').textContent = NAMES[id]; });
  $('status').textContent = 'Qrafika hazırlanır'; await new Promise((r) => setTimeout(r, 30)); if (!location.search.includes('cold')) await warm(core).catch((e) => console.warn('Hazırlıq alınmadı', e));
  $('status').textContent = 'Hazırdır'; $('play').disabled = false; $('make').disabled = !core.has('creator'); core.start();
  $('menu').classList.add('ready'); $('help').onclick = (e) => { const k = $('keys'); k.hidden = !k.hidden; e.currentTarget.setAttribute('aria-expanded', !k.hidden); };
  $('play').onclick = () => { $('menu').hidden = true; document.body.classList.add('playing'); core.get('input').setActive(true); core.emit('start'); core.emit('toast', 'Qırmızı maşına yaxınlaş və F bas'); };
} catch (e) { console.error(e); $('status').textContent = 'Oyun açılmadı: ' + e.message; }
window.core = core; // konsoldan və testlərdən baxmaq üçün
