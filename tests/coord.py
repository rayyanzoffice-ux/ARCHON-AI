from pathlib import Path
from playwright.sync_api import sync_playwright
import os,openpyxl,xml.etree.ElementTree as xml,json
root=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv("CHROMIUM","/tmp/chromium"),args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 t=b.new_page(offline=True, viewport={'width':1440,'height':920})
 t.set_default_timeout(15000)
 errors=[]
 t.on('pageerror',lambda e:(print(str(e),flush=True),errors.append(str(e))))
 t.goto((root/'portable/ARCHON.html').as_uri())
 def act(k):t.locator('[data-p="'+k+'"]').first.click()
 def shot(k):t.screenshot(path=root/'evidence'/('coord-'+k+'.png'))
 t.click('[data-a=arcade]')
 t.wait_for_selector('#plsheetView svg');shot("water")
 print(t.inner_text("#plbottom"),flush=True)
 t.locator('#pllist button').last.click()
 assert "FROM" in t.inner_text('#plright');shot("detail")
 act('isolate')
 with t.expect_download() as d:act('svg')
 d.value.save_as(root/'evidence'/'Trace.svg')
 assert xml.parse(d.value.path()).getroot().get('data-scale')
 act('clear');act('port');t.fill('#plportX','7.2')
 t.click('#plmodal button[type=submit]');assert 'Review port' in t.inner_text('#plmodal');t.click('#plmodal button[type=submit]')
 assert 'Placed' in t.inner_text('#plright')
 act('undo');assert 'Assumed' in t.inner_text('#plright')
 act('layer/drain');shot('drain')
 act("layer/electrical")
 t.select_option('#pladdPoint','Switch')
 pos=t.evaluate('''()=>{let s=document.querySelector('#plsheetView svg');let v=new DOMPoint(+s.dataset.x+10*s.dataset.scale,+s.dataset.z+3*s.dataset.scale).matrixTransform(s.getScreenCTM());return [v.x,v.y]}''')
 t.mouse.click(*pos)
 assert '4 → 3' in t.inner_text('#plmodal')
 shot('preview')
 t.click('#plmodal button[type=submit]')
 assert "73 paths" in t.inner_text('#plbottom')
 assert "Linked controls" in t.inner_text('#plright')
 shot("switch")
 act('removePoint');t.click('#plmodal button[type=submit]')
 assert "72 paths" in t.inner_text('#plbottom')
 act('layer/drain')

 act('sheetmode');shot('model')
 act("layer/electrical");act("issues");shot('issues')
 act("issues");t.select_option("#plfloor","0");act("sheetmode");act("layer/water")
 with t.expect_download() as dr:act("svg")
 dr.value.save_as(root/"evidence"/"Cold-water.svg")
 act('export')
 with t.expect_download() as dl:act('download/xlsx')
 dl.value.save_as(root/'evidence'/'Coordination.xlsx')
 wb=openpyxl.load_workbook(root/'evidence'/'Coordination.xlsx',read_only=True)
 assert len(list(wb['Endpoints'].values))==73 and len(list(wb['Review'].values))==5
 assert 'Segments' in wb.sheetnames and 'Ports' in wb.sheetnames
 assert not errors,errors
 print('PASS isolated SVG, port changes, undo and export')
