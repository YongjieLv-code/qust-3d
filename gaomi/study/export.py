from read import *
data={}
for k,w in ways.items():
 t=tags(w)
 if not k.startswith('142964') and not t.get('highway') in ['secondary','tertiary'] and t.get('amenity')!='parking':continue
 p=pts(w)
 if len(p)<2:continue
 key=int(k)-1429640000 if k.startswith('142964') else int(k)
 if t.get('highway') in ['secondary','tertiary'] and key!=264776715 and key!=510655182 and key!=510655861:continue
 typ=next((t[key] for key in ['building','highway','natural','landuse','leisure','barrier','amenity','place'] if key in t),'other')
 data[key]=dict(kind=typ,name=t.get('name',''),h=int(t.get('building:levels',0)),p=p)
data[4081].update(kind='university',name='10号楼',h=6)
data[4077]['name']='惠众餐厅'
data[3982]['name']='思源餐厅'
# Project the statue with the same origin and scale as the surrounding M1 courtyard.
data[13141951124]=dict(kind='sculpture',name='孔子圣像',h=0,p=[nodes['13141951124']])
def area(p):return abs(sum(x*Z-X*z for (x,z),(X,Z) in zip(p,p[1:]))/2)
print(len(data),len([v for v in data.values() if v['h']]),area(data[3981]['p']),area(data[4092]['p']))
print([(k,v['kind'],v['name'])for k,v in data.items()if k>10000 or v['kind']=='other'])
open('plan.json','w',encoding='utf8').write(json.dumps(data,ensure_ascii=False,separators=(',',':')))
