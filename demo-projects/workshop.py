from reportlab.pdfgen.canvas import Canvas
from pathlib import Path
import fitz
root=Path(__file__).parent
c=Canvas(str(root/'Arcade.pdf'),pagesize=(1200,800),invariant=1)
def label(x,y,s,n=19):
 c.setFont('Helvetica-Bold',n);c.drawCentredString(x,800-y,s)
def wall(x,y,X,Y):
 c.setLineWidth(10);c.line(x,800-y,X,800-Y)
label(600,40,'SHEET WIDTH 18 M',22)
for l in [(60,80,240,80),(360,80,1140,80),(1140,80,1140,740),(1140,740,60,740),(60,740,60,80),(60,420,1140,420),(580,80,580,210),(580,278,580,420),(420,420,420,740),(770,420,770,740)]:wall(*l)
for x,y,s in [(305,245,'SHOP'),(870,240,'OFFICE'),(220,580,'KITCHEN'),(600,580,'BATH'),(945,580,'STAIRS')]:label(x,y,s,25)
for x,y,s in [(150,490,'SINK'),(520,500,'BASIN'),(680,500,'WC'),(610,673,'SHOWER'),(220,345,'SOCKET'),(480,155,'SWITCH'),(805,335,'DATA'),(690,155,'LIGHT')]: label(x,y,s)
c.rect(965,800-340,26,26,fill=1,stroke=0)
c.setLineWidth(3);c.circle(160,640,16)
for i in [-1,1]:c.line(149,640+i*11,171,640-i*11)
c.save()
doc=fitz.open(root/'Arcade.pdf');doc[0].get_pixmap().save(root/'Arcade.png')
