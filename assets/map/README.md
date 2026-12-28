# Xəritə datası

`baku.json`: © OpenStreetMap contributors, [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Mənbə üçün `CREDITS.md`-yə bax.

Koordinatlar `origin` nöqtəsindən desimetrlədir (`precision: 10`): x şərqə, z cənuba.

- `buildings`: `[osm id, hündürlük, alt hündürlük, növ, [xarici halqa, deşiklər...], mənbə]`
- `roads`: `[sinif, en, [x, z, ...], birtərəfli?]`
- `areas`: `[0 dəniz | 1 su | 2 yaşıllıq | 3 meydan, halqalar]`
- `land`: quru poliqonları

`landmarks.json`: məşhur binaların konturları (metrlə, eyni başlanğıc nöqtəsi), ODbL 1.0. Modellər `src/modules/landmarks.js` kodu ilə qurulur, hazır model istifadə olunmur.
