"""Çatışmayan binaları əlavə edir: Overture Maps (ODbL: OpenStreetMap, Microsoft ML Buildings) -> assets/map/baku.json
İşə salmaq: python3 tools/overture.py binalar.parquet   (pyarrow, shapely, numpy)
Parquet: Overture 'buildings/building' mövzusundan bbox 49.815,40.335,49.880,40.385 kəsiyi. İkinci dəfə işə salanda köhnə əlavələr silinib yenidən qurulur."""
import json, math, statistics, sys
import numpy as np, pyarrow.parquet as pq, shapely
from shapely.geometry import LineString, Polygon
from shapely.strtree import STRtree
FIRST = 5000000000  # əlavə olunan binaların nömrələri buradan başlayır
P = 'assets/map/baku.json'; d = json.load(open(P)); d['buildings'] = [b for b in d['buildings'] if b[0] < FIRST]
la, lo = d['origin']['lat'], d['origin']['lon']; KX, KZ = 111320 * math.cos(math.radians(la)), 110574
pts = lambda f: [(f[i] / 10, f[i + 1] / 10) for i in range(0, len(f), 2)]
M = json.load(open('assets/map/landmarks.json')); ten = lambda f: pts([v * 10 for v in f])
own = shapely.union_all([Polygon(ten(M['filarm'])), LineString([M['maiden']['c'], M['maiden']['end']]).buffer(4), shapely.Point(M['maiden']['c']).buffer(9)])  # öz modeli var, köhnə qutu lazım deyil
d['buildings'] = [b for b in d['buildings'] if (lambda g: g.intersection(own).area < .3 * g.area)(Polygon(pts(b[4][0])).buffer(0))]
ours = [Polygon(pts(b[4][0])).buffer(0) for b in d['buildings']]; hs = [b[1] / 10 for b in d['buildings']]; T = STRtree(ours)
DRIVE = {'tertiary', 'primary', 'trunk_link', 'trunk', 'residential', 'service', 'secondary', 'primary_link', 'unclassified', 'living_street', 'secondary_link', 'tertiary_link'}
roads = [LineString(pts(r[2])).buffer(r[1] / 20 + (1.2 if d['roadClasses'][r[0]] in DRIVE else 0), cap_style=2) for r in d['roads']]; R = STRtree(roads)
wall = shapely.union_all([LineString(ten(M['wall'])).buffer(9), Polygon(ten(M['filarm'])).buffer(8), LineString([M['maiden']['c'], M['maiden']['end']]).buffer(16)])  # məşhur binaların yeri
land = shapely.union_all([Polygon(pts(p[0])).buffer(0) for p in d['land']]); area = shapely.box(-1459, -1648, 3138, 3107)
n = skip = 0; new = []; kinds = d['kinds']; Q = None
for r in pq.read_table(sys.argv[1]).to_pylist():
    g = shapely.transform(shapely.from_wkb(r['geometry']), lambda a: np.column_stack(((a[:, 0] - lo) * KX, -(a[:, 1] - la) * KZ)))
    for g in (g.geoms if g.geom_type == 'MultiPolygon' else [g]):
        c = g.centroid
        if g.area < 25 or not area.contains(c) or not land.contains(c) or r.get('subtype') == 'transportation': continue
        if any(ours[i].intersection(g).area > .02 * g.area for i in T.query(g)): continue
        g = g.simplify(.5)
        for i in R.query(g):  # küçəyə çıxan künc kəsilir
            if roads[i].intersects(g): g = g.difference(roads[i])
        if g.geom_type == 'MultiPolygon': g = max(g.geoms, key=lambda q: q.area)
        if g.geom_type != 'Polygon' or g.area < 25 or g.buffer(-1.6).is_empty or g.intersects(wall): skip += 1; continue
        g = g.simplify(.4); near = [hs[i] for i in T.query(g.buffer(70))]
        h = r['height'] or (r['num_floors'] or 0) * 3.3
        if not h:  # hündürlük yazılmayıb: sahəyə və qonşulara görə
            m = statistics.median(near) if near else 6.6; h = 3.3 * max(1, round(min(m, 16.5) / 3.3 * min(1, .45 + g.area / 500))); h = min(h, 6.6) if g.area < 110 else h
        ring = [round(v * 10) for p in list(g.exterior.coords)[:-1] for v in p]
        if len(ring) < 6: continue
        new.append([FIRST + n, round(h * 10), 0, 0, [ring], 5]); n += 1
d['buildings'] += new; json.dump(d, open(P, 'w'), separators=(',', ':'), ensure_ascii=False); print('əlavə', n, 'atıldı', skip, 'cəmi', len(d['buildings']))
