from pathlib import Path
from functools import lru_cache
import json
from math import asinh,tan,radians,pi,floor
from PIL import Image
base=Path(__file__).resolve().parent
source=base/'study/references/elevation'
LON,LAT=120.47425,36.121
MX,MZ=90020,111000
def xy(x,z,n):
 lon=LON+x/MX
 lat=LAT-z/MZ
 return ((lon+180)/360*(2**n)*256-.5,(1-asinh(tan(radians(lat)))/pi)*(2**(n-1))*256-.5)
@lru_cache(maxsize=40)
def pix(n,tx,ty):
 file=source/f'{n}-{tx}-{ty}.png'
 return Image.open(file).convert('RGB').load()
def value(n,i,j):
 r,g,b=pix(n,i//256,j//256)[i%256,j%256]
 return r*256+g+b/256-32768
def sample(x,z,n):
 u,v=xy(x,z,n)
 i,j=floor(u),floor(v)
 return round(sum(value(n,i+a,j+b)*(1-abs(u-i-a))*(1-abs(v-j-b)) for a in [0,1] for b in [0,1]),1)
def region(n,step,l,t,r,b):return {'x':l,'z':t,'step':step,'rows':[[sample(x,z,n) for x in range(l,r+1,step)] for z in range(t,b+1,step)]}
wide=region(12,30,-5040,-5040,5040,4590)
near=region(15,10,-690,-690,690,690)
print('Near size',len(near['rows']),len(near['rows'][0]))
print('Wide size',len(wide['rows']),len(wide['rows'][0]))
print('Axis')
for x in range(238,530,16):print(x,[sample(x,z,15) for z in [76,104,119,134,163]])
data={'wide':wide,'near':near}
(base/'elevation.json').write_text(json.dumps(data,separators=(',',':')),encoding='utf-8')
