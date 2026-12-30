# Bakı: Açıq Dünya

Brauzerdə işləyən açıq mənbəli Bakı oyunu: real küçələr və yoxuşlar, istənilən maşına minmək, drift və gecə küçə yarışları.

## Nə etmək olar
- **Polis:** maşın vurmaq, götürmək, küçə yarışı ulduz qazandırır. Gözdən itsən, axtarış soyuyur; yanında polis dayansan, tutulursan və cərimə ödəyirsən.
- **Taksi (T):** istənilən maşınla müştəri daşı. Tez və zərbəsiz aparsan, çaypulu çox olur.
- **Avtosalon:** xəritədə yaşıl nöqtə. B ilə al, U ilə mühərriki gücləndir, G ilə maşınını yanına çağır.
- **Tryuklar:** prospektlərdəki tramplinlər, havada dönüş, drift və trafikə yaxın keçmək pul verir.

## Gecə yarışı
Hava qaralanda (tez gəlsin deyə N bas) yarışçılar real bir dayanacağa yığışır, xəritədə narıncı nöqtə görünür. Yanaş, H ilə siqnal ver: hamı şəhərin o biri dayanacağına yarışır. Trafik açıqdır, yolu özün seçirsən, istədiyin vaxt çıxa bilərsən. Rəqiblər oyunçu ilə eyni fizika və drift modeli ilə sürür.

## Qrafika

Menyuda və ya oyunda `O`: kölgə, əks, işıq, bina detalı, maşın və adam sayı kimi hər şey ayrıca tənzimlənir (`src/lib/gfx.js`). Tərpənməyən obyektlər `src/lib/still.js` ilə işarələnir ki, hər kadr yenidən göndərilməsin; şeyderlər oyun açılanda hazırlanır (`src/lib/warm.js`, `?cold` bunu ötürür).
WebGPU ilə işləyir: Linux-da Vulkan, Windows-da DirectX 12, Mac-da Metal. WebGPU olmayan brauzerdə özü WebGL2-yə keçir (`?webgl` ilə məcburi seçilir). Əkslər (SSR), kölgəli künclər (GTAO), işıq saçma (bloom) və 3 pilləli kölgə var. Yuxarıdakı düymə ilə Ultra / Yüksək / Orta / Aşağı seçilir. Oyun kompüter üçündür, telefon dəstəyi yoxdur.

## İşə salmaq
Quraşdırma yoxdur: `python3 -m http.server`, sonra `http://localhost:8000`.

GitHub Pages: Settings → Pages → Deploy from a branch → `main` / `(root)`.

## Quruluş
- `src/core/Core.js`: modulları asılılığa görə düzür, hadisələri ötürür, dövrü işlədir. Oyun haqqında heç nə bilmir.
- `src/modules/`: hər mexanika bir fayl. Siyahı `index.js`-dədir.
- `src/lib/carModel.js`: maşın modelləri, `TYPES`-a sətir əlavə etməklə yeni maşın yaranır.
- `src/lib/`: `facade.js` (bina tipləri, pəncərələr, vitrinlər), `textures.js` (su, yarpaq), `shape.js` (hamar səthlər), `human.js` (adamlar). Daş, suvaq və asfalt fotoları `assets/tex/`-dədir.
- `src/modules/landmarks.js`: məşhur binalar (Qız Qalası, qala divarları, Hökumət Evi, Alov Qüllələri, İsmailiyyə, Filarmoniya, Xalça Muzeyi, Crescent). Hissələr (`bay`, `column`, `mould`) `src/lib/build.js`-dədir. `tools/overture.py`: çatışmayan binaları xəritəyə əlavə edir.
- `src/lib/parts.js`: adi binaların 3D hissələri (eyvan, sütun, qapaq, giriş, lövhə), hər birinin yaxın və uzaq forması var; `detail.js` yerləşdirir. `tools/textures.py`: divar teksturalarını (rəng, normal, relyef, AO) yığır.
- `src/modules/weapons.js`, `health.js`, `places.js`: silahlar, can, xəritədəki yerlər (dükan, klinika, usta, taksi dayanacağı). Yerlər və polis uydurmadır, real ünvan göstərmir. `src/lib/guns.js` silah modellərini kodla qurur, `src/lib/hold.js` qolları silaha aparır (IK).
- `src/modules/pilot.js`: marşrut tapan və maşın sürən ortaq sürücü (rəqiblər və polis). `race.js`, `police.js`, `taxi.js`, `garage.js`, `stunts.js`, `money.js`: oyun mexanikaları. `src/modules/detail.js`: yaxın plan detalları və LOD (maşın və adamların 3 səviyyəsi var).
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

Hadisələr: `start`, `enter`, `exit`, `crash`, `drift`, `honk`, `splash`, `toast`, `quality`, `race`, `count`, `steal`, `money`, `jump`, `fare`, `busted`, `buy`.

Lisenziya: GPL-3.0. Üçüncü tərəf hissələri: [CREDITS.md](CREDITS.md).

## Maşın modelləri
Modellər açıq lisenziyalıdır (CC BY 4.0), müəlliflər `CREDITS.md`-dədir. `tools/cars.mjs` onları oyun formatına çevirir: marka loqolarını silir, uydurma nişan və nömrə qoyur, 3 detal səviyyəsi yaradır. Yeni maşın üçün oraya bir bənd, `src/lib/carModel.js`-də `TYPES`-a bir sətir əlavə et.

## Personajlar

Adamlar MakeHuman (CC0) ilə qurulur. Menyudakı "Personajını yarat" düyməsi və ya oyunda `C` MakeHuman qurucusunu brauzerin içində açır: cins, yaş (18-dən), əzələ, çəki, boy, bədən ölçüləri, üz forması, saç, geyim. Seçim brauzerdə yadda qalır. `src/lib/makehuman.js` həm oyunda, həm də piyadaları hazırlayan `tools/people.mjs`-də işləyir; datanı `tools/makehuman-data.mjs` toplayır.

`K` kino kameranı, `Y` yağışı açıb-bağlayır.

## İki oyun, bir sayt

- `index.html`: oyun seçimi. `baki.html`: Bakı (kodu `src/`). `koz.html`: KÖZ (kodu `koz/`).
- KÖZ: `gfx.js` render, materiallar, səma, qar, alov; `world.js` küçə, ev, Ocaq Evi, giriş mənzərələri; `people.js` palto və maskalar; `story.js` giriş animasiyası və iki fəsil; `combat.js` silahlar, döyüş, düşmənlərin ağlı; `arms.js` silah modelləri; `hud.js` göstəricilər; `town.js` binalar, `house.js` Ocaq Evi, `things.js` küçə və otaq əşyaları, `outfit.js` geyimlər, `light.js` mühit işığı və daş döşəmə, `story3.js` 3-cü fəsil, `lab.js` laboratoriya, `outside.js` bayırdakı şəhər, `story4.js` 4-cü fəsil, `lower.js` aşağı qat, `drone.js` ovçu dronlar, `gap.js` Arasın gücü; `audio.js` sintez səslər; `main.js` idarə və dövr.
- `src/lib`-dəki bədənlər, IK və memarlıq hissələri ortaqdır. `koz.html?webgl` WebGL2 ilə, `?q=0..3` qrafika səviyyəsi ilə açır.
- KÖZ döyüşü: sol düymə vur/at, sağ düymə qorun/nişan al, boşluq yayın, 1 2 3 silah, R doldur, Q közlə isin, C çömbəl.
- KÖZ render: PBR teksturalar (normal, kələ-kötürlük, hündürlük), güzgü əksi, kölgəli həcm işığı, yalnız işıq saçan səthlərdən bloom, səhnəyə görə rəng korreksiyası, GTAO, SMAA.
