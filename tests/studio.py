from playwright.sync_api import sync_playwright
from pathlib import Path
import os, json,time
root=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/tmp/chromium'),args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 c=b.new_context(viewport={'width':1440,'height':900},offline=True)
 t=c.new_page()
 errors=[]
 t.on('pageerror',lambda e:errors.append(str(e)))
 t.on('console',lambda e:print(e.text[:180]) if e.type=='error' else None)
 t.on('dialog',lambda d:(print(d.message),d.accept()))
 t.set_default_timeout(20000)
 t.goto((root/'portable/ARCHON.html').as_uri())
 def click(a):
  t.locator('[data-a="'+a+'"]').first.click()
 def shot(name):
  t.wait_for_timeout(350)
  t.screenshot(path=root/f'evidence/{name}.png')
  print(name,t.locator('footer').inner_text(),errors,flush=True)
 shot('model')
 click('Systems');shot('systems')
 click('options');shot('options')
 click('apply');assert '9,740' in t.locator('footer').inner_text()
 click('Review');shot('review')
 click('undo');assert '11,020' in t.locator('footer').inner_text()
 click('redo')
 with t.expect_download() as dl:click('save')
 data=json.loads(dl.value.path().read_text())
 assert len(data['p']['routes'][0]['pts'])==3
 click('Model');click('import');t.locator('#file').set_input_files(root/'demo-projects/Study-12m.png')
 t.fill('#width','13.0125');click('resize')
 assert t.locator('#drawing line').count()>=10
 def draw(kind,a,z,x,y):
  click('tool:'+kind)
  for u,v in [(a,z),(x,y)]:
   q=t.evaluate('([x,y])=>{let v=new DOMPoint(x,y).matrixTransform(document.querySelector("#drawing").getScreenCTM());return [v.x,v.y]}',[u,v])
   t.mouse.click(*q)
 draw('water',1,3,9,3)
 draw('Beam',4,2,4.5,4)
 shot('plan')
 click('Systems');assert t.locator('#mini').count()
 click('options');click('apply');assert '0 open issues' in t.locator('#right').inner_text()
 click('projects');click('open');t.locator('#file').set_input_files({'name':'test.json','mimeType':'application/json','buffer':dl.value.path().read_bytes()})
 t.wait_for_function("document.querySelector('footer').innerText.includes('9,740')")
 for w,h in [(1366,768),(1920,1080),(2560,1440)]:
  t.set_viewport_size({'width':w,'height':h});shot('model'+str(w))
 assert not errors,errors
 print('Offline studio journey passed')
 b.close()
