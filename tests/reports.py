"""Exercise browser download and independent parsers. Run from the repository root."""
import fitz,openpyxl,csv,subprocess,tempfile,os
from pathlib import Path
from playwright.sync_api import sync_playwright
from shutil import which
with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    dest=Path(tmp)
    subprocess.run(['npx','--no-install','esbuild','--bundle','--outfile='+str(dest/'check.js')],input="""
    import {report} from './app/reports.js'
    import {demo} from './app/demos.js'
    import {metrics,clashes,options} from './app/engine.js'
    import * as V from './app/view.js'
    import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
    window.reopen=async data=> {
      const model=await new GLTFLoader().parseAsync(Uint8Array.from(atob(data), c=>c.charCodeAt(0)).buffer,'')
      let meshes=0
      model.scene.traverse(node=>{if(node.isMesh)meshes++})
      return meshes
    }
    window.run=async ([type,i])=>{
      let p=demo(i),base=demo(i)
      if(i===0){
        const r=p.routes[0]
        r.pts=options(p,r.id)[0].pts
        if(clashes(p).length>=clashes(base).length)throw Error('Expected a corrected design')
      }
      if(!document.querySelector('canvas')){
        const c=document.createElement('canvas')
        c.style.cssText='width:1024px;height:530px'
        document.body.append(c)
        V.init(c,p,()=>{})
        V.refresh(p,{arch:true,structure:true,systems:true,layers:Object.fromEntries(Object.keys(p.rates).map(k=>[k,true])),furnished:true,xray:true,issues:clashes(p)})
      }
      await report(type,p,base,type==='pdf'?V.snap():null,V.getGroup())
      return [metrics(p).cost,p.routes.length,clashes(p).length]
    }
    """,text=True,check=True)
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM') or which('chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
    for i in range(3):
      page=browser.new_page()
      page.context.set_offline(True)
      page.add_script_tag(path=str(dest/'check.js'))
      for ext in ['xlsx','csv','pdf','glb']:
        with page.expect_download() as event:
            cost,n,conflicts=page.evaluate('param=>run(param)',[ext,i])
        path=dest/('sample'+str(i)+'.'+ext)
        event.value.save_as(path)
        if ext=='xlsx':
            book=openpyxl.load_workbook(path,data_only=True)
            assert book['Issues'].max_row==conflicts+1
            if i==0:assert book['Summary']['D4'].value<0
            assert abs(sum(r[8] for r in list(book['Materials'].values)[1:])-cost)<1e-6
            assert openpyxl.load_workbook(path)['Materials']['I2'].data_type=='f'
        if ext=='pdf':
            f=fitz.open(path)
            assert len(f)>=3 and 'Building services' in f[0].get_text() and f[0].get_images()
            assert len(f[1].get_drawings())>0
            if i==0:f[0].get_pixmap().save(str(dest/'preview.png'))
        if ext=='csv':
            assert len(list(csv.reader(path.open(encoding='utf-8-sig'))))==n+1
        if ext=='glb':
            import base64
            assert page.evaluate('data=>reopen(data)',base64.b64encode(path.read_bytes()).decode())>0
        if i==0 and ext in ['pdf','xlsx'] and os.environ.get('KEEP_REPORTS'):
            Path('evidence/House07.'+ext).write_bytes(path.read_bytes())
        print('PASS',i,ext,path.stat().st_size,'bytes')
      page.close()
    browser.close()
