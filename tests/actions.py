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

 click('Systems');click('batch');click('batchOK')
 assert '9,740' in t.locator('footer').inner_text()
 click('network');assert 'junctions' in t.locator('dialog').inner_text();click('close')
 click('undo');click('assistant');t.fill('#query','optimize water');t.press('#query','Enter');click('apply')
 click('cost');t.fill('#ratewater','400');click('rates');assert '10,420' in t.locator('footer').inner_text()
 click('pick:P1');click('lock');assert t.locator('[data-a=lock]').inner_text()=='Unlock'
 click('Model');click('walk');t.keyboard.press('w');click('reset')
 click('settings');t.fill('#height','3.2');click('set')
 click('projects');click('demo:2');click('Systems');click('batch');click('batchOK')
 assert '2 open issues' in t.locator('#right').inner_text()
 click('projects');click('demo:1');click('Systems');click('batch');click('batchOK')
 assert '0 open issues' in t.locator('#right').inner_text()
 assert not errors,errors
 print('PASS batch, topology, assistant, pricing, locking, camera, settings, challenge and local design')
 b.close()
