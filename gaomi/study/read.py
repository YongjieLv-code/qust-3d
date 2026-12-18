import xml.etree.ElementTree as ET
import json,math
root=ET.parse('study/local.osm').getroot()
tags=lambda x: {t.get('k'):t.get('v') for t in x.findall('tag')}
nodes={p.get('id'):[round((float(p.get('lon'))-119.74956)*89750-68,1),round((36.34604-float(p.get('lat')))*111100-127,1)] for p in root.findall('node')}
ways={p.get('id'):p for p in root.findall('way')}
def pts(w):return [nodes[n.get('ref')] for n in w.findall('nd')]
def bounds(P):
 x,z=zip(*P)
 return [round(v,1) for v in [(max(x)+min(x))/2,(max(z)+min(z))/2,max(x)-min(x),max(z)-min(z)]]
if __name__=='__main__':
 for k,w in ways.items():
  t=tags(w);p=pts(w)
  if set(t)&{'building','sport','water','amenity','barrier'} or t.get('name'):print(k[-4:],t.get('name','-'),t.get('building',t.get('amenity',t.get('sport',''))),t.get('building:levels','-'),len(p),bounds(p))
 for w in root.findall('relation'):print(tags(w),[(m.get('ref'),m.get('role')) for m in w.findall('member')][:8])
