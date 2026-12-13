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
 def act(k): t.locator('[data-p="'+k+'"]').first.click()
 click('plaza');shot('plaza')
 print(t.locator('#plbottom').inner_text())
 assert '1,784' in t.locator('#plbottom').inner_text()
 for ext in ('xlsx','pdf','csv'):
  act('export')
  with t.expect_download(timeout=60000) as dl:act('download/'+ext)
  dl.value.save_as(root/('evidence/Plaza.'+ext))
 act('layer/electrical');t.select_option('#plfloor','1');act('sheetmode');act('top');shot('power')
 t.locator('#pllist button').nth(1).click();shot('endpoint')
 act('move');t.fill('#plx','4.7');t.locator('#plmodal button[type=submit]').click()
 act('zones');t.select_option('#plzone','A1');t.fill('#pln1','18');t.locator('#plmodal button[type=submit]').click()
 act('setup');t.fill('#plfloors','6');t.locator('#plmodal button[type=submit]').click()
 print(t.locator('#plbottom').inner_text())
 with t.expect_download() as dl:act('save')
 project=dl.value.path()
 data=json.loads(project.read_text());assert data['config']['floors']==6 and data['config']['edits']['1-A1'][1]==18 and len(data['config']['changes'])==1
 act('exit');click('import');t.locator('#file').set_input_files(root/'demo-projects/Study-12m.png')
 t.fill('#width','13.0125');click('resizePlaza');shot('plazaMap')
 assert 'Study-12m' in t.locator('#plbadge').inner_text()
 act("exit");click("Model");click("plaza");t.select_option("#plsource","demo");act("plate");t.select_option("#pllevel","1");t.locator("#plsheet").set_input_files(root/"demo-projects/Plaza-Offices.png");t.wait_for_selector("#plmodal",state="hidden");assert t.locator("#plfloor").input_value()=="1";shot("custom-level")
 act('load');t.locator('#plopen').set_input_files({'name':'test.json','mimeType':'application/json','buffer':project.read_bytes()})
 t.wait_for_function("document.querySelector('#plleft').innerText.includes('6 ×')")
 assert not errors,errors
 print('PASS export, device edits, levels, map, save and restore')
 b.close()
