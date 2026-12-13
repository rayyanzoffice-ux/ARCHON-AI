from pathlib import Path
import os,json
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/tmp/chromium'),args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 t=b.new_page(offline=True,viewport={'width':1500,'height':1050})
 errors=[]
 t.on('pageerror',lambda e:errors.append(str(e)))
 t.goto((root/'portable/ARCHON.html').as_uri())
 t.click('[data-a=import]')
 t.locator('#file').set_input_files(root/'demo-projects/Arcade.pdf')
 t.fill('#spanM','10',timeout=60000)
 t.click('#pickSpan')
 for x in [3,9]:
  pt=t.evaluate("""x=>{const s=document.querySelector('#sheet svg');const p=new DOMPoint(x,3).matrixTransform(s.getScreenCTM());return [p.x,p.y]}""",x)
  t.mouse.click(*pt)
 print(t.inner_text('#spanNote'),t.inner_text('#size0'),flush=True)
 assert abs(float(t.input_value('#width'))-20)<.05
 assert t.is_visible('#widthCheck')
 t.click('#restoreScale')
 assert float(t.input_value('#width'))==18 and not t.is_visible('#widthCheck')
 t.fill('#spanM','9')
 t.click('#pickSpan')
 for x in [3,9]:
  pt=t.evaluate("""x=>{const s=document.querySelector('#sheet svg');const p=new DOMPoint(x,3).matrixTransform(s.getScreenCTM());return [p.x,p.y]}""",x)
  t.mouse.click(*pt)
 assert not t.is_visible('#widthCheck')
 t.screenshot(path=root/'evidence'/'Survey.png')
 t.click('[data-a=resize]')
 with t.expect_download() as f:t.locator('[data-a=save]').first.click()
 p=json.loads(f.value.path().read_text())['p']
 assert abs(p['w']-18)<.05 and p['calibration']['metres']==9
 t.click('[data-a=plazaMap]')
 t.locator('#pllist button').last.click()
 assert 'All outlets operating' in t.inner_text('#plright')
 t.click('[data-p=study]')
 t.fill('#plinbranchArea','0.02')
 t.click('#plmodal button[type=submit]')
 t.click('[data-p=study]')
 assert 'Combined drop exceeds budget' in t.inner_text('#plmodal')
 assert not errors,errors
 print('PASS review, persisted scale and drop scenario')
