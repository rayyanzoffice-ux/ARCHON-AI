"""Offline integration checks. Requires Python Playwright, Pillow, ReportLab and Chromium."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import json, tempfile, subprocess, os
from reportlab.pdfgen import canvas
from PIL import Image, ImageDraw, ImageFilter
root=Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as folder, sync_playwright() as pw:
    out=Path(folder)
    tool=next(p/'node_modules/.bin/esbuild' for p in (root,root.parent) if (p/'node_modules/.bin/esbuild').exists())
    subprocess.run([tool,root/'app/import.js','--bundle','--format=iife','--global-name=reader',f'--outfile={out}/reader.js','--minify'],check=True)
    (out/'test.html').write_text('<input type=file><script src="reader.js"></script>')
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox'])
    page=browser.new_page()
    page.context.set_offline(True)
    page.on('pageerror',lambda e: print('Error:',e))
    page.goto((out/'test.html').as_uri())
    c=canvas.Canvas(str(out/'plan.pdf'),pagesize=(600,450))
    c.setLineWidth(8); c.rect(30,30,540,390); c.line(300,30,300,420);c.showPage();c.showPage();c.save()
    (out/'plan.svg').write_text('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="450"><path fill="none" stroke="black" stroke-width="8" d="M30 30H570V420H30Z M300 30V420"/></svg>')
    (out/'plan.dxf').write_text('0\nSECTION\n2\nENTITIES\n0\nLWPOLYLINE\n70\n1\n10\n0\n20\n0\n10\n6\n20\n0\n10\n6\n20\n4\n10\n0\n20\n4\n0\nLINE\n10\n3\n20\n0\n11\n3\n21\n4\n0\nENDSEC\n0\nEOF\n')
    im=Image.new('RGB',(600,450),'white');im.save(out/'empty.png')
    draw=ImageDraw.Draw(im);draw.rectangle((30,30,570,420),outline='black',width=8);draw.line((300,30,300,420),fill='black',width=8);im.save(out/'plan.jpg')
    im.filter(ImageFilter.GaussianBlur(1.6)).save(out/'plan-blur.png')
    (out/'bad.pdf').write_bytes(b'not a pdf file')
    (out/'bad.dxf').write_text('0\nEOF\n')
    (out/'bad.png').write_bytes(b'no image')
    (out/'bad.ifc').write_bytes(b'IFC')
    results={}
    for f in [root/'demo-projects/Study-12m.png',*(out/('plan.'+ext) for ext in ('jpg','svg','dxf','pdf')),out/'plan-blur.png',out/'empty.png',out/'bad.png',out/'bad.ifc',out/'bad.pdf',out/'bad.dxf']:
        page.locator('input').set_input_files(f)
        res=page.evaluate("""async()=>{try{let {walls,rooms,notes}=await reader.recognize(document.querySelector('input').files[0]);return {openings:walls.filter(w=>w.opening).length,walls:walls.length,rooms:rooms.length,notes,first:walls[0]}}catch(e){return {error:e.message}}}""")
        print(f.name,res)
        results[f.name]=res
    browser.close()
    for name,res in results.items():
        if name.startswith('bad'): assert 'error' in res
        elif name.startswith('empty'): assert res['walls']==0
        elif name.startswith('plan'): assert (res['walls'],res['rooms'])==(5,2)
        else:
            assert (res['walls']-res['openings'],res['rooms'])==(12,5) and res['openings']==1
            first=res['first']
            assert abs((first['X']-first['x'])*13.0125/12-12)<.001
            assert abs(first['t']*13.0125/12-13/80)<.001
    (root/'evidence/import.json').write_text(json.dumps(results,indent=2))
