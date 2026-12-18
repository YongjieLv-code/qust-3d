import re,subprocess,concurrent.futures
from pathlib import Path
from urllib.parse import urljoin
from PIL import Image, ImageDraw
root=Path('study/aerial')
home='https://gmxq.qust.edu.cn/'
def get(url,f):
 if not f.exists():subprocess.run(['curl.exe','-fsSL','--max-time','24',url,'-o',str(f)])
 return f
links=['info/1064/11758.htm','info/1076/11355.htm','info/1076/11130.htm','info/1064/10717.htm','info/1121/11176.htm','info/1064/11541.htm','info/1064/9818.htm']
links=['info/1064/8849.htm','info/1082/4377.htm','info/1082/4703.htm','info/1082/4705.htm','info/1082/4708.htm','info/1082/4710.htm','info/1082/4711.htm']
for n in []:
 f=get(home+'xqxw/%d.htm'%n,root/('%d.htm'%n))
 for path,t in re.findall(r'href="([^"]*info/\d+/\d+\.htm)"[^>]*>([^<]+)',f.read_text(encoding='utf8')):
  if any(s in t for s in ['迎新','2026级新生','调研暑期','秋季招聘会','军训','开学典礼']):links.append(path.replace('../',''))
def page(url):
 k=url.split('/')[-1][:-4]
 p=get(home+url,root/(k+'.htm'))
 if not p.exists():return []
 images=list(dict.fromkeys(re.findall(r'<img[^>]+?src="([^"]+?\.(?:jpg|png|jpeg|JPG))(?:\?[^"]*)?"',p.read_text(encoding='utf8'))))
 print(url,len(images),flush=True)
 return [(k+'_'+str(i),urljoin(home+url,f)) for i,f in enumerate(images) if '__local' in f][:7]
def sample(info):
 name,url=info;f=get(url,root/(name+'.jpg'))
 try:
  a=Image.open(f);a.draft('RGB',(360,224));a.thumbnail((340,210));return name,a
 except:return name,None
with concurrent.futures.ThreadPoolExecutor(5)as pool:
 items=sum(pool.map(page,list(dict.fromkeys(links))),[])
 if not items:quit()
 board=Image.new('RGB',(1360,233*((len(items)+3)//4)))
 for i,(name,a)in enumerate(pool.map(sample,items)):
  x=i%4*340;y=i//4*233
  if a:board.paste(a,(x,y))
  ImageDraw.Draw(board).text((x+5,y+211),name)
 board.save(root/'sheet.jpg',quality=89)

