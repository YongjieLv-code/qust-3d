from pathlib import Path
from functools import lru_cache
import json, urllib.request
from math import asinh, tan, radians, pi, floor
from PIL import Image

base = Path(__file__).resolve().parent
source = base / 'study/references/elevation'
source.mkdir(parents=True, exist_ok=True)
LON, LAT = 120.38393, 36.14936
MX, MZ = 89980, 111000

def xy(x, z, n):
 lon = LON + x / MX
 lat = LAT - z / MZ
 return ((lon + 180) / 360 * (2 ** n) * 256 - .5, (1 - asinh(tan(radians(lat))) / pi) * (2 ** (n - 1)) * 256 - .5)

for n, l, t, r, b in [(12, -5040, -5040, 5040, 4590), (15, -690, -690, 690, 690)]:
 u0, v0 = xy(l, t, n)
 u1, v1 = xy(r, b, n)
 for tx in range(floor(u0) // 256, (floor(u1) + 1) // 256 + 1):
  for ty in range(floor(v0) // 256, (floor(v1) + 1) // 256 + 1):
   file = source / f'{n}-{tx}-{ty}.png'
   if not file.exists():
    urllib.request.urlretrieve(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{n}/{tx}/{ty}.png', file)

@lru_cache(maxsize=40)
def pix(n, tx, ty):
 return Image.open(source / f'{n}-{tx}-{ty}.png').convert('RGB').load()

def value(n, i, j):
 r, g, b = pix(n, i // 256, j // 256)[i % 256, j % 256]
 return r * 256 + g + b / 256 - 32768

def sample(x, z, n):
 u, v = xy(x, z, n)
 i, j = floor(u), floor(v)
 return round(sum(value(n, i + a, j + c) * (1 - abs(u - i - a)) * (1 - abs(v - j - c)) for a in [0, 1] for c in [0, 1]), 1)

def region(n, step, l, t, r, b):
 return {'x': l, 'z': t, 'step': step, 'rows': [[sample(x, z, n) for x in range(l, r + 1, step)] for z in range(t, b + 1, step)]}

wide = region(12, 30, -5040, -5040, 5040, 4590)
near = region(15, 10, -690, -690, 690, 690)
(base / 'elevation.json').write_text(json.dumps({'wide': wide, 'near': near}, separators=(',', ':')), encoding='utf-8')
vals = [v for row in near['rows'] for v in row]
print('Near size', len(near['rows']), len(near['rows'][0]), 'center:', sample(0, 0, 15), 'min:', min(vals), 'max:', max(vals))
