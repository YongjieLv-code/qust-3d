import xml.etree.ElementTree as ET,math,json,sys
from pathlib import Path
sys.stdout.reconfigure(encoding='utf-8')
r=ET.parse(Path(__file__).parent/'study/local.osm').getroot()
def tags(w):return {n.get('k'):n.get('v') for n in w.findall('tag')}
def project(n): return [round(90020*(float(n.get('lon'))-120.47425),1),round(111000*(36.121-float(n.get('lat'))),1)]
nodes={n.get('id'):project(n) for n in r.findall('node')}
ways={int(w.get('id')):(tags(w),[nodes[n.get('ref')] for n in w.findall('nd')]) for w in r.findall('way')}
def dimensions(p):
 xs,zs=list(zip(*p))
 return [round(k) for k in ((max(xs)+min(xs))/2,(max(zs)+min(zs))/2,max(xs)-min(xs),max(zs)-min(zs))]

# Keep the campus, not the buildings of the adjacent Qingdao University.
out={}
def add(k,kind,name='',h=0,**kwargs):
 t,p=ways[k]
 out[str(k)]=dict(kind=kind,name=name,h=h,p=p,**kwargs)
add(372416289,'boundary','青岛科技大学（崂山校区）')
for k,kind in [(382382344,'football'),(382449317,'grounds'),(382449326,'basketball'),(409019605,'tennis'),(382382351,'grass'),(382449324,'plaza'),(409019031,'parking'),(979757691,'grass'),(413620528,'pingpong'),(548814302,'wood')]:
 add(k,kind,ways[k][0].get('name',''))
for k in (316347960,1285563720,320175379,1285563718,113192907,1049166711,270535791,1049166710):
 add(k,'outer',ways[k][0]['name'])
for k,(t,p) in ways.items():
 if 'highway' not in t or k in (372421464,1546654484,970561812,970561813,970561816,972192795):continue
 x,z,w,d=dimensions(p)
 if not(-545<x<535 and -500<z<500):continue
 h=t['highway']
 if h in ['unclassified','living_street','service','steps','footway','path']:
  add(k,'service' if h in ['unclassified','living_street','service'] else 'footway',w=10.4 if h=='unclassified' else 6 if h in ['living_street','service'] else 14 if k==372421478 else 3 if h=='steps' else 2.4,steps=h=='steps')

for k,kind,name,h in [(382449323,'library','图书馆',4),(382382356,'ring','明德楼',6),(382382352,'hall','弘毅楼',5),(409017814,'food','北苑餐厅',3),(409018546,'food','南苑餐厅',3),(413618103,'food','颐海苑',3),(683558766,'arts','',4),(683558773,'study','数理与信息教学区',5),(683558774,'study','',5),(683558775,'study','',6)]:
 add(k,kind,name,h)
for k in range(683558767,683558771):add(k,'study','',5)
for k in [388618523,388618524,388618525,*range(413620433,413620446),409017563,682709340,682711376,683558771,683558772]:
 t,p=ways[k]
 name=t.get('name','').replace('青岛科技大学','').replace('号楼北区','号楼北翼').replace('号楼南区','号楼南翼')
 add(k,'dorm',name,6)
base=Path(__file__).parent
(base/'plan.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':')),encoding='utf8')
print('Plan:',len(out),'geometries;',sum(o['h']>0 for o in out.values()),'building outlines')
from PIL import Image
# Terrarium elevations, z13, bilinearly sampled every 20 metres.
img=Image.open(base/'study/elevation.png')
def alt(i,j):
 r,g,b=img.getpixel((i,j))[:3]
 return r*256+g+b/256-32768
def read(x,z):
 u=.45848888888849615*256+x/15.437-.5
 v=.4754237300276145*256+z/15.437-.5
 i,j=math.floor(u),math.floor(v)
 return round(sum(alt(i+a,j+b)*(1-abs(u-i-a))*(1-abs(v-j-b)) for a in (0,1) for b in (0,1)),1)
(base/'terrain.json').write_text(json.dumps([[read(x,z) for x in range(-1200,1201,20)] for z in range(-1200,1201,20)],separators=(',',':')),encoding='utf8')
