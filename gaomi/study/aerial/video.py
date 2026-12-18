import re,subprocess,concurrent.futures,imageio_ffmpeg as ff
from pathlib import Path
from PIL import Image,ImageDraw
def video(tag):
 root=Path('study/aerial');url='https://gmxq.qust.edu.cn'+re.search(r'vurl="(.+?mp4\?e=\.mp4)"',(root/(tag+'.htm')).read_text(encoding='utf8'))[1]
 p=root/(tag+'.mp4')
 if not p.exists():
  subprocess.run(['curl.exe','-fsSL','--retry','1','--max-time','175',url,'-o',str(p)],check=True)
 print(tag,p.stat().st_size,flush=True)
 interval=1 if tag=='run' else 3
 subprocess.run([ff.get_ffmpeg_exe(),'-loglevel','error','-threads','4','-skip_frame','nokey','-i',str(p),'-an','-vf',f'fps=1/{interval},scale=288:162','-q:v','4','-y',str(root/(tag+'%03d.jpg'))],check=True)
 a=sorted(root.glob(tag+'???.jpg'))
 for i in range(0,len(a),40):
  sheet=Image.new('RGB',(1440,180*((min(40,len(a)-i)+4)//5)))
  for k,f in enumerate(a[i:i+40]):
   x=k%5*288;y=k//5*180;sheet.paste(Image.open(f),(x,y));ImageDraw.Draw(sheet).text((x+1,y+162),str((k+i)*interval))
  sheet.save(root/(tag+'-sheet'+str(i)+'.jpg'),quality=90)
 print(tag,len(a),flush=True)
with concurrent.futures.ThreadPoolExecutor(2) as pool:list(pool.map(video,['run','movie']))
