import glob
from PIL import Image,ImageDraw
files=sorted(glob.glob('shots/scene*.jpg')+glob.glob('shots/night.jpg')+glob.glob('shots/portrait.jpg'))
s=Image.new('RGB',(1350,285*((len(files)+2)//3)))
for i,p in enumerate(files):
 a=Image.open(p);a.thumbnail((450,265));x=i%3*450;y=i//3*285;s.paste(a,(x,y));ImageDraw.Draw(s).text((x,y+265),p)
s.save('study/compare.jpg',quality=87)
