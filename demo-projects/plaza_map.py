from PIL import Image, ImageDraw
from pathlib import Path
# 25 pixels per metre, 40 by 28 m including a 0.4 m margin.
for name,xs in [('Plaza-Shops',[10,205,400,600,795,990]),('Plaza-Offices',[10,150,290,430,570,710,850,990])]:
 im=Image.new('RGB',(1000,700),'white')
 d=ImageDraw.Draw(im)
 for x in xs:
  d.line((x,10,x,280),fill='black',width=7)
  d.line((x,420,x,690),fill='black',width=7)
 for x in [10,990]:d.line((x,10,x,690),fill='black',width=7)
 for y in [10,280,420,690]:d.line((10,y,990,y),fill='black',width=7)
 im.save(Path(__file__).parent/(name+'.png'))
