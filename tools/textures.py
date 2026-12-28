"""Poly Haven (CC0) divar teksturalarını oyunun formatına yığır.
python3 tools/textures.py <jpg qovluğu> ad=asset_id ...        rəng + normal/parlaqlıq + relyef
python3 tools/textures.py <jpg qovluğu> ad=asset_id:h ...      yalnız relyef
_d rəng (orta parlaqlığı 160), _n normal xy + parlaqlıq b, _h hündürlük r + kölgə (AO) g. Fayllar: <asset>_<Diffuse|nor_gl|Rough|AO|Displacement>_2k.jpg"""
import sys, numpy as np
from PIL import Image
src = sys.argv[1]; load = lambda a, k, m: np.asarray(Image.open(f'{src}/{a}_{k}_2k.jpg').convert(m).resize((1024, 1024), Image.LANCZOS)).astype(float)
save = lambda a, f, q: Image.fromarray(np.clip(a, 0, 255).astype('uint8')).save(f'assets/tex/{f}.webp', quality=q, method=6)
for arg in sys.argv[2:]:
    name, a = arg.split('='); only = a.endswith(':h'); a = a.removesuffix(':h')
    h = load(a, 'Displacement', 'L'); lo, hi = np.percentile(h, [1, 99]); h = np.clip((h - lo) / max(hi - lo, 1), 0, 1) * 255; ao = load(a, 'AO', 'L'); save(np.dstack([h, ao, h * 0]), name + '_h', 86)
    if only: continue
    d = load(a, 'Diffuse', 'RGB'); m = d.mean((0, 1)); d = d * (160 / m) ** .75 * (160 / m.mean()) ** .25; save(d * 160 / d.mean(), name + '_d', 84)
    n = load(a, 'nor_gl', 'RGB'); n[..., 2] = load(a, 'Rough', 'L'); save(n, name + '_n', 86); print(name, d.mean((0, 1)).round())
