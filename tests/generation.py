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
 click('import');t.locator('#file').set_input_files(root/'demo-projects/Study-12m.png')
 t.fill('#width','13.0125');click('resizeDesign');shot('confirm')
 click('runDesign');shot('coverage')
 print(t.locator('dialog').inner_text())
 click('close');shot('generated')
 click('study');t.fill('#watts','300');t.fill('#bore','25');t.fill('#flow','8');t.fill('#friction','0.024');t.fill('#airflow','95');click('solve');assert '1.50 kW' in t.locator('dialog').inner_text();click('close')
 def save():
  with t.expect_download() as dl:click('save')
  return json.loads(dl.value.path().read_text())
 pre=save()
 assert len(set(r['system'] for r in pre['p']['routes']))==5
 assert not pre['p']['layout']['missing']
 click('Model');click('photo');t.locator('#file').set_input_files(os.getenv('REFERENCE',str(root/'portable/Example-reference.jpg')))
 t.wait_for_selector('#tone0');click('applyPhoto');shot('finish')
 click('facade');shot('facade')
 post=save()
 for key in ['rooms','walls','routes','blocks','w','d','h']:assert post['p'][key]==pre['p'][key]
 assert post['p']['color']!=pre['p']['color']
 click('projects');click('open');t.locator('#file').set_input_files({'name':'reuse.json','mimeType':'application/json','buffer':json.dumps(post).encode()})
 t.wait_for_selector('.ref')
 assert post['p']==save()['p']
 click('export')
 with t.expect_download() as dl:click('download:pdf')
 import fitz
 with fitz.open(dl.value.path(),filetype='pdf') as doc:assert '1.50 kW' in ''.join(page.get_text() for page in doc)
 print('Offline import, auto design, reference finishes, geometry invariance and JSON recovery passed',errors)
 assert not errors
 b.close()
