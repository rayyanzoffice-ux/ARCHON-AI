from playwright.sync_api import sync_playwright
from pathlib import Path
import time,os
root=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/tmp/chromium'),args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 wh=dict(width=1440,height=900)
 c=b.new_context(viewport=wh,offline=True,record_video_dir='/tmp/movie',record_video_size=wh)
 t=c.new_page();t.set_default_timeout(12000)
 t.goto((root/'portable/ARCHON.html').as_uri())
 t.evaluate("""()=>{let a=document.createElement('div');a.style='position:fixed;pointer-events:none;height:22px;width:22px;background:#006d6355;border:2px solid white;box-shadow:0 0 0 1px #006d63;border-radius:50%;z-index:200';document.body.append(a);document.addEventListener('mousemove',e=>{a.style.top=e.clientY-11+'px';a.style.left=e.clientX-11+'px'})}""")
 start=time.time()
 def wait(s):
  print(s,time.time()-start,flush=True)
  t.wait_for_timeout(max(100,1000*(start+s-time.time())))
 def click(a):
  loc=t.locator('[data-a="'+a+'"]').first
  loc.scroll_into_view_if_needed()
  r=loc.bounding_box();t.mouse.move(r['x']+r['width']/2,r['y']+r['height']/2,steps=6);t.wait_for_timeout(240);loc.click()
 wait(4);click('import');t.locator('#file').set_input_files(root/'demo-projects/Study-12m.png')
 wait(9);t.fill('#width','13.0125');wait(12);click('resize')
 wait(18);t.locator('#drawing line').first.evaluate("e=>e.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:520,clientY:124}))")
 wait(24)
 if t.locator('dialog').is_visible():click('close')
 wait(27);click('Model');wait(33);click('top');wait(38)
 click('projects');wait(42);click('demo:0');wait(48)
 t.mouse.move(814,466);t.mouse.down();t.mouse.move(696,466,steps=14);t.mouse.up()
 wait(54);click('reset');wait(59);click('Systems')
 wait(69);click('focus');wait(76);click('reset');wait(81);click('options')
 wait(87);click('preview:1');wait(92);click('preview:2');wait(97);click('preview:0');wait(102);click('apply')
 wait(107);click('Review');wait(119);click('Systems');wait(123);click('addBlock')
 wait(128)
 for u,v in [(3.1,1.25),(3.7,2.15)]:
  q=t.evaluate('([x,y])=>{let v=new DOMPoint(x,y).matrixTransform(document.querySelector("#drawing").getScreenCTM());return [v.x,v.y]}',[u,v])
  t.mouse.move(*q,steps=8);t.wait_for_timeout(500);t.mouse.click(*q)
 wait(135);click('Systems');wait(142);click('options');wait(149);click('apply');wait(153);click('cost')
 wait(160);click('close');click('Review');wait(165);click('export');wait(169)
 with t.expect_download() as dl:click('download:pdf')
 dl.value.save_as(root/'evidence/Live-session.pdf')
 wait(180);c.close();t.video.save_as('/tmp/demo.webm');b.close()
