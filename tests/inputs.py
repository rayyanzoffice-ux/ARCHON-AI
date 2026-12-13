"""Exercise optional controls without using a physical camera or microphone."""
from pathlib import Path
import fitz,os
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/tmp/chromium'),args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
 t=b.new_page(offline=True,viewport={'width':1440,'height':900});errors=[]
 t.on('pageerror',lambda e:errors.append(str(e)))
 t.goto((root/'portable/ARCHON.html').as_uri())
 t.click('[data-a=assistant]');t.click('#motion')
 t.wait_for_selector('#motionStop',timeout=9000);t.click('#motionStop')
 assert not t.locator('#motionStop').count()
 print('PASS simulated camera start and stop',flush=True)
 doc=fitz.open();doc.new_page(width=600,height=400);doc.insert_pdf(fitz.open(root/'demo-projects/Arcade.pdf'))
 t.click('[data-a=import]');t.locator('#file').set_input_files({'name':'stack.pdf','mimeType':'application/pdf','buffer':doc.tobytes()})
 t.select_option('#sheetPage','2');t.wait_for_selector('#mark9');assert t.input_value('#width')=='18'
 t.select_option('#mark0','Ignore');t.select_option('#addType','Socket')
 t.locator('#sheet svg rect').first.click(position={'x':80,'y':65})
 assert t.locator('#mark10').input_value()=='Socket'
 t.click('[data-a=resizePlaza]');t.wait_for_selector('#plbottom')
 assert not errors,errors
 print('PASS PDF page, reject, add fixture, generate plaza')
