from pathlib import Path
from playwright.sync_api import sync_playwright
import os,json
root=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/tmp/chromium'),args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 t=b.new_page(viewport={'width':1440,'height':960},offline=True)
 errors=[]
 t.on("pageerror",lambda e: errors.append(str(e)))
 t.on("console",lambda e:print(e.text[:240],flush=True) if e.type=='error' else None)
 t.on("dialog",lambda d:d.accept())
 t.goto((root/'portable/ARCHON.html').as_uri())
 for ext in ['png','pdf']:
  t.locator('[data-a="import"]').first.click()
  t.locator('#file').set_input_files(root/f'demo-projects/Arcade.{ext}')
  t.wait_for_selector('#width',timeout=45000)
  assert t.input_value('#width')=='18'
  assert sorted(t.locator('.findings select').evaluate_all('(ns)=>ns.map(n=>n.value)'))==sorted(['shop','office','kitchen','bath','stairs','window','door','Light','Column','Switch','Light','Socket','Data port','Basin','Basin','WC','Shower'])
  print(ext,t.locator('#width').input_value(),t.locator('.findings select').evaluate_all('(ns)=>ns.map(n=>n.value)'),errors,flush=True)
  t.screenshot(path=root/f'evidence/scan-{ext}.png')
  t.click('[data-a="resize"]')
  t.locator('[data-a="Model"]').first.click()
  t.wait_for_timeout(500)
  t.screenshot(path=root/f'evidence/arcade-{ext}.png')
 assert not errors,errors
 with t.expect_download() as d:t.locator('[data-a="save"]').first.click()
 project=json.loads(d.value.path().read_text())['p']
 assert project['w']==18 and len(project['blocks'])==1
 assert sum(len(r['anchors']) for r in project['rooms'])==9
 (root/'evidence'/'import-model.json').write_text(d.value.path().read_text())
 t.click('[data-a=plazaMap]')
 t.wait_for_selector('#plbottom')
 t.click('[data-p=compare]')
 print('Core comparison',t.inner_text('#plmodal'),flush=True)
 if t.locator('[data-p="core/0"]').count():t.click('[data-p="core/0"]')
 else:t.click('[data-p=cancel]')
 with t.expect_download() as d:t.click('[data-p=save]')
 d.value.save_as(root/'evidence'/'import-coordination.json')
 t.screenshot(path=root/'evidence'/'arcade-routes.png')
 t.click('[data-p=export]')
 with t.expect_download(timeout=60000) as dl:t.click('[data-p="download/xlsx"]')
 dl.value.save_as(root/'evidence'/'Arcade.xlsx')
 import openpyxl
 wb=openpyxl.load_workbook(root/'evidence'/'Arcade.xlsx',read_only=True)
 rows=list(wb['Endpoints'].values)[1:]
 actual=[row for row in rows if row[-1]=='Drawing']
 assert len(actual)==16,len(actual)
 assert len(rows)==18 and [row[10] for row in rows if row[10]!='No flag']==['Missing switch']
 for mark in project['marks']:
  if mark['kind']=='Column':continue
  assert any(row[1]==1 and row[4].startswith(mark['kind']) and abs(row[6]-mark['x'])<.001 and abs(row[8]-mark['z'])<.001 for row in actual),mark
 print('PASS',len(rows),'routes',len(actual),'drawing connections',sum(row[10]!='No flag' for row in rows),'review flags')
 t.click('[data-p=exit]')
 t.click('[data-a=arcade]');assert '72 paths' in t.inner_text('#plbottom');t.click('[data-p=exit]')
 t.click('[data-a=settings]');t.select_option('#roofType','Terrace');t.click('[data-a=set]');t.click('[data-a=facade]');t.wait_for_timeout(400);t.screenshot(path=root/'evidence'/'terrace.png')
 t.click('[data-a=settings]');t.select_option('#roofType','Gable');t.click('[data-a=set]');t.wait_for_timeout(350);t.screenshot(path=root/'evidence'/'gable.png')
 t.click('[data-a=assistant]');t.fill('#query','top view');t.press('#query','Enter')
 assert not errors,errors
