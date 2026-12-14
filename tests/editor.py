"""Offline integration test for route editing and save/restore."""
from pathlib import Path
import os,json
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv("CHROMIUM","/tmp/chromium"),args=["--no-sandbox","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
 t=b.new_page(offline=True,viewport={"width":1440,"height":940})
 t.set_default_timeout(12000)
 errors=[]
 t.on("pageerror",lambda e:(print(e,flush=True),errors.append(str(e))))
 t.goto((root/"portable/ARCHON.html").as_uri())
 def act(k):t.locator('[data-p="'+k+'"]').first.click()
 def point(x,z):
  a=t.evaluate("""([x,z])=>{const s=document.querySelector('#draft svg');return Object.values(new DOMPoint(+s.dataset.x+s.dataset.scale*x,+s.dataset.z+s.dataset.scale*z).matrixTransform(s.getScreenCTM()).toJSON()).slice(0,2)}""",[x,z])
  t.mouse.click(*a)
 t.click('[data-a=arcade]')
 t.select_option('#plsource','maze')
 assert 'A* detour' in t.inner_text('#plright'),t.inner_text('#plright')
 act('draft')
 t.click('#xPath')
 assert "Obstruction" in t.inner_text('#delta')
 t.click('#optimize')
 assert 'Preview · Automatic' in t.inner_text('#delta')
 t.screenshot(path=root/'evidence'/'Detour.png')
 t.click('#measure');point(1,2);point(4,6)
 assert '5.000' in t.inner_text('#coords'),t.inner_text('#coords')
 t.click('#plus');t.click('#resetZoom')
 t.click('#addBend'); t.click('#zPath')
 point(5,9); point(3,4)
 print(t.inner_text('#delta'),flush=True)
 assert 'Obstruction' not in t.inner_text('#delta')
 t.click('#draft [data-index="0"]');point(5,9.2)
 t.click('#plmodal button[type=submit]')
 assert 'Manual · 2' in t.inner_text('#plright')
 act('freeze')
 assert 'Unlock route' in t.inner_text('#plright')
 with t.expect_download() as d:act('save')
 file=d.value.path()
 data=json.loads(file.read_text())
 ref=next(iter(data['config']['routing'].values()))
 assert ref['locked'] and ref['points'][0]==[5,9.2]
 t.locator('#plopen').set_input_files(file)
 t.wait_for_function("document.querySelector('#plsource').value==='saved'")
 t.locator('#pllist button').first.click()
 assert 'Unlock route' in t.inner_text('#plright')
 act('freeze');act('draft');t.click('#autoPath');t.click('#plmodal button[type=submit]')
 assert 'A* detour' in t.inner_text('#plright')
 act('undo');t.locator('#pllist button').first.click()
 assert 'Manual · 2' in t.inner_text('#plright')
 assert not errors,errors
 print("PASS detour, alternatives, ruler, zoom, waypoints, locks, re-open and undo")
