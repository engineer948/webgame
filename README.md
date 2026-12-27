# Bakı: Açıq Dünya

Brauzerdə işləyən açıq mənbəli Bakı oyunu: real küçələr və yoxuşlar, istənilən maşına minmək, drift və gecə küçə yarışları.

## Gecə yarışı
Hava qaralanda (tez gəlsin deyə N bas) yarışçılar real bir dayanacağa yığışır, xəritədə narıncı nöqtə görünür. Yanaş, H ilə siqnal ver: hamı şəhərin o biri dayanacağına yarışır. Trafik açıqdır, yolu özün seçirsən, istədiyin vaxt çıxa bilərsən. Rəqiblər oyunçu ilə eyni fizika və drift modeli ilə sürür.

## Qrafika
WebGPU ilə işləyir: Linux-da Vulkan, Windows-da DirectX 12, Mac-da Metal. WebGPU olmayan brauzerdə özü WebGL2-yə keçir (`?webgl` ilə məcburi seçilir). Əkslər (SSR), kölgəli künclər (GTAO), işıq saçma (bloom) və 3 pilləli kölgə var. Yuxarıdakı düymə ilə Yüksək / Orta / Aşağı seçilir. Oyun kompüter üçündür, telefon dəstəyi yoxdur.

## İşə salmaq
Quraşdırma yoxdur: `python3 -m http.server`, sonra `http://localhost:8000`.

GitHub Pages: Settings → Pages → Deploy from a branch → `main` / `(root)`.

## Quruluş
- `src/core/Core.js`: modulları asılılığa görə düzür, hadisələri ötürür, dövrü işlədir. Oyun haqqında heç nə bilmir.
- `src/modules/`: hər mexanika bir fayl. Siyahı `index.js`-dədir.
- `src/lib/carModel.js`: maşın modelləri, `TYPES`-a sətir əlavə etməklə yeni maşın yaranır.
- `src/lib/`: `textures.js` (fasad, asfalt, yarpaq), `shape.js` (hamar səthlər), `human.js` (adamlar). Hamısı kodla yaranır.
- `src/modules/race.js`: yarış və rəqiblərin sürüşü. `src/modules/detail.js`: yaxın plan detalları və LOD (maşın və adamların 3 səviyyəsi var).
- `assets/map/`: xəritə və relyef. `vendor/`: dəyişdirilməmiş kitabxanalar.

## Yeni modul
```js
export default {
  id: 'polis', optional: true, requires: ['player', 'vehicles'],
  init(core) { core.on('crash', ({ vehicle, force }) => { /* ... */ }); return this; },
  fixed(dt) {}, update(dt) {},
};
```
Sonra `src/modules/index.js` siyahısına yaz. `optional: true` olan modul xəta versə, oyun onsuz davam edir.

Hadisələr: `start`, `enter`, `exit`, `crash`, `drift`, `honk`, `splash`, `toast`, `quality`, `race`, `count`.

Lisenziya: GPL-3.0. Üçüncü tərəf hissələri: [CREDITS.md](CREDITS.md).
