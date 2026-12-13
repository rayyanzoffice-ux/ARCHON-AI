"""Construct a 12 × 10 m closed partition study, 80 px/metre."""
from PIL import Image, ImageDraw
from pathlib import Path
img = Image.new('RGB',(1041,881),'white')
draw=ImageDraw.Draw(img)
for seg in [(0,0,12,0),(0,0,0,10),(12,0,12,10),(0,10,12,10),(8.5,0,8.5,10),(8.5,5,12,5),(5,0,5,2.5),(5,2.5,8.5,2.5),(5,4,8,4),(5,4,5,7.5),(8,4,8,7.5),(5,7.5,8,7.5)]:
 x,z,X,Z = [int(40+a*80) for a in seg]
 draw.rectangle([x-6,z-6,X+6,Z+6],fill='#1F2524')
img.save(Path(__file__).with_name('Study-12m.png'))
