from PIL import Image,ImageDraw
import concurrent.futures,subprocess
from pathlib import Path
def get(coord):
 x,y=coord
 f='study/s%d_%d.jpg'%coord
 if not Path(f).exists():subprocess.run(['curl.exe','-fsSL','--retry','1','--max-time','25','https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/18/%d/%d'%(102631+y,218267+x),'-o',f])
 try:return x,y,Image.open(f)
 except:return x,y,None
sheet=Image.new('RGB',(2048,2048))
for x,y,a in concurrent.futures.ThreadPoolExecutor(5).map(get,[(x,y) for x in range(8) for y in range(6)]):
 if a:sheet.paste(a,(x*256,y*256))
 else:print(x,y,'no data')
sheet.save('study/south.jpg',quality=96)
sheet.resize((1200,1200)).save('study/southern.jpg',quality=92)


