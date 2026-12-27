"""Relyefi yaradır: Terrain Tiles (AWS Open Data, terrarium PNG) -> assets/map/terrain.json
İşə salmaq: python3 tools/terrain.py   (numpy və Pillow lazımdır)"""
import io, json, math, urllib.request
import numpy as np
from PIL import Image, ImageDraw
STEP, X0, Z0, NX, NZ, ZOOM, SEA = 25, -2400, -3400, 273, 305, 13, -27.0
city = json.load(open('assets/map/baku.json'))
lat0, lon0 = city['origin']['lat'], city['origin']['lon']
KX, KZ = 111320 * math.cos(math.radians(lat0)), 110574 * 1.0
xs, zs = X0 + np.arange(NX) * STEP, Z0 + np.arange(NZ) * STEP
def pix(lat, lon):
    n = 256 * 2 ** ZOOM; r = math.radians(lat)
    return (lon + 180) / 360 * n, (1 - math.asinh(math.tan(r)) / math.pi) / 2 * n
cache = {}
def tile(tx, ty):
    if (tx, ty) not in cache:
        raw = urllib.request.urlopen(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{ZOOM}/{tx}/{ty}.png').read()
        a = np.asarray(Image.open(io.BytesIO(raw)).convert('RGB')).astype(float)
        cache[tx, ty] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
    return cache[tx, ty]
h = np.zeros((NZ, NX))
for j, z in enumerate(zs):
    for i, x in enumerate(xs):
        px, py = pix(lat0 - z / KZ, lon0 + x / KX); h[j, i] = tile(int(px // 256), int(py // 256))[int(py) % 256, int(px) % 256]
def blur(a, sigma):
    r = int(sigma * 3 + 1); k = np.exp(-np.arange(-r, r + 1) ** 2 / (2 * sigma ** 2)); k /= k.sum()
    for ax in (0, 1): a = np.apply_along_axis(lambda v: np.convolve(np.pad(v, r, 'edge'), k, 'valid'), ax, a)
    return a
h = np.maximum(0, blur(h, 2.4) - SEA)  # binaların və ölçmə səs-küyünün izini silir
im = Image.new('L', (NX * 4, NZ * 4)); dr = ImageDraw.Draw(im)
for poly in city['land']:
    f = poly[0]; dr.polygon([((f[i] / 10 - X0) / STEP * 4 + 2, (f[i + 1] / 10 - Z0) / STEP * 4 + 2) for i in range(0, len(f), 2)], fill=255)
land = np.asarray(im.resize((NX, NZ), Image.BOX)).astype(float) / 255
near = blur((land > .99).astype(float), 1.6); fade = np.clip((near - .6) / .4, 0, 1); fade[land < .99] = 0
edge = np.minimum.outer(np.minimum(np.arange(NZ), NZ - 1 - np.arange(NZ)), np.minimum(np.arange(NX), NX - 1 - np.arange(NX))) / 14
h = h * fade * fade * (3 - 2 * fade) * np.clip(edge, 0, 1)
h[h < .15] = 0
json.dump({'x0': X0, 'z0': Z0, 'step': STEP, 'nx': NX, 'nz': NZ, 'scale': .05, 'h': np.round(h * 20).astype(int).ravel().tolist()}, open('assets/map/terrain.json', 'w'), separators=(',', ':'))
gx, gz = np.gradient(h, STEP); s = np.hypot(gx, gz)
print('maks', h.max(), 'maks yoxuş', s.max(), 'orta', s[h > 0].mean(), 'qüllələr', h[int((670 - Z0) / STEP), int((-900 - X0) / STEP)])
