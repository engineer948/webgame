import { Core } from './core/Core.js';
import modules from './modules/index.js';
const $ = (id) => document.getElementById(id), core = new Core();
modules.forEach((m) => core.use(m));
// Ən sonda: kamera, kadr və bir kadrlıq düymələrin sıfırlanması
core.use({ id: 'frame', requires: modules.map((m) => m.id), init() {}, update(dt) { core.get('camera').late(dt); core.get('render').draw(); core.get('input').endFrame(); } });
const NAMES = { city: 'Bakı qurulur', vehicles: 'Maşınlar gətirilir', player: 'Personaj hazırlanır', traffic: 'Tıxac yaradılır' };
try {
  await core.init((p, id) => { $('bar').style.width = p * 100 + '%'; if (NAMES[id]) $('status').textContent = NAMES[id]; });
  $('status').textContent = 'Hazırdır'; $('play').disabled = false; core.start();
  $('play').onclick = () => { $('menu').hidden = true; document.body.classList.add('playing'); core.get('input').setActive(true); core.emit('start'); core.emit('toast', core.get('render').mobile ? 'Qırmızı maşına min' : 'Qırmızı maşına yaxınlaş və F bas'); };
} catch (e) { console.error(e); $('status').textContent = 'Oyun açılmadı: ' + e.message; }
window.core = core; // konsoldan və testlərdən baxmaq üçün
