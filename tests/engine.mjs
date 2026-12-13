// Run with Node.js 24+ from any directory. Replaces the local benchmark evidence.
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import os from 'node:os'
import {options,measure,clashes,metrics,topology} from '../app/engine.js'
import {demo} from '../app/demos.js'

const checks=[]
function check(name,fn){ fn(); checks.push(name) }
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,x+' != '+y)
const block=(x,y,z,w,h,d,id='box')=>({id,x,y,z,w,h,d,kind:'beam'})
const run=(pts,id='P',system='water')=>({id,system,radius:.05,locked:false,pts})
const project=(pts=[[1,2,5],[9,2,5]])=>({...demo(0),w:10,d:10,walls:[],rooms:[],blocks:[],routes:[run(pts)]})
const as=(p,c)=>({...p,routes:[{...p.routes[0],pts:c.pts},...p.routes.slice(1)]})
check('3D distance, collinear compression and one bend',()=>{
  const p=project([[1,1,1],[2.5,1,3],[4,1,5],[4,2,5]])
  assert.deepEqual(metrics(p),{length:6,bends:1,material:1880,labour:600,cost:2480,carbon:null})
})
check('Factors are optional and measured per metre',()=>{
  const p=project();p.carbon.water=1.25
  near(metrics(p).carbon,10)
  p.routes.push(run([[2,1,3],[3,1,3]],'D','data'))
  assert.equal(metrics(p).carbon,null)
})
check('Missing price is not a zero',()=>{
  const p=project();delete p.rates.water
  assert.ok(Number.isNaN(metrics(p).cost))
  assert.ok(options(p,'P').every(c=>Number.isFinite(c.score)))
})
check('AABB false positive rejected at a diagonal corner',()=>{
  const p=project([[1,2,1],[9,2,9]])
  p.blocks=[block(1,1,6,2,2,2)]
  assert.equal(clashes(p).length,0)
})
check('Thin object on a long diagonal',()=>{
  const p=project([[1,2,1],[9,2,9]])
  p.blocks=[block(5,1,5,.001,2,.001)]
  near(clashes(p)[0].point[0],5.0005)
})
check('Distance to a rounded corner of the swept volume',()=>{
  const p=project()
  p.blocks=[block(3,2.09,5.09,2,.3,.3)]
  near(clashes(p)[0].gap,Math.hypot(.09,.09)-.05)
  p.blocks[0].z=5.1
  assert.equal(clashes(p).length,0)
})
check('Clearance, exact configured gap, direct hit',()=>{
  const p=project()
  p.blocks=[block(3,2.1,4,1,.3,2)]
  assert.equal(clashes(p)[0].type,'Clearance')
  p.blocks[0].y=2.13
  assert.equal(clashes(p).length,0)
  p.blocks[0].y=1.8
  assert.equal(clashes(p)[0].type,'Hard clash')
})
check('One clash per crossed pair, including cable overhead',()=>{
  const p=project()
  p.routes.push(run([[5,2,1],[5,2,8]],'E','electrical'))
  assert.equal(clashes(p).length,1)
  near(clashes(p)[0].point[0],5)
  for(const q of p.routes[1].pts)q[1]=2.2
  assert.equal(clashes(p).length,0)
  near(measure(p,p.routes[1]).length,7)
})
check('Same-system tee is a junction; extra source constitutes second component',()=>{
  const p=project([[1,2,5],[5,2,5],[9,2,5]])
  p.routes.push(run([[5,2,5],[5,2,8]],'B'),run([[2,2,2],[2,2,3]],'C'))
  assert.equal(clashes(p).length,0)
  assert.deepEqual(topology(p,'water'),{nodes:6,edges:4,junctions:1,terminals:5,components:2})
  assert.ok(options(p,'P').every(c=>c.pts.some(q=>q.join()==='5,2,5')))
})
check('Coincident routes clash',()=>{
  const p=project()
  p.routes.push({...p.routes[0],id:'B'})
  assert.equal(clashes(p).length,1)
})
check('Double back is invalid',()=>{
  assert.equal(clashes(project([[1,2,1],[4,2,1],[2,2,1]]))[0].type,'Overlap')
})
check('Permitted vs blocked diagonal wall',()=>{
  const p=project()
  p.walls=[{id:'W',kind:'wall',x:2,z:2,X:8,Z:8,t:.12,solid:false}]
  assert.equal(clashes(p).length,0)
  p.walls[0].solid=true
  near(clashes(p)[0].point[0],5)
})
check('Invalid elevations and disconnected endpoints',()=>{
  assert.equal(clashes(project([[1,2,1],[9,3.1,5]]))[0].type,'Bounds')
  assert.equal(clashes(project([]))[0].type,'Connectivity')
  assert.equal(clashes(project([[1,2,1]]))[0].type,'Connectivity')
})
check('Drain grade and impossible fall',()=>{
  const p=project()
  p.routes[0].system='drain'
  assert.equal(clashes(p)[0].type,'Slope')
  assert.deepEqual(options(p,'P'),[])
  p.routes[0].pts[1][1]=1.8
  assert.equal(clashes(p).length,0)
  assert.ok(options(p,'P').length>0)
  for(const c of options(p,'P'))assert.equal(clashes(as(p,c)).length,0)
})
check('Locked route and trapped endpoint',()=>{
  const p=project()
  p.routes[0].locked=true
  assert.deepEqual(options(p,'P'),[])
  p.routes[0].locked=false
  p.blocks=[block(.9,1,4,1,2,2)]
  assert.deepEqual(options(p,'P'),[])
})
check('Vertical bypass of full-width beam',()=>{
  const p=project()
  p.blocks=[block(4,1.8,0,1,1.2,10)]
  const c=options(p,'P')[0]
  assert.ok(c.pts.some(q=>q[1]<1.8))
  assert.equal(clashes(as(p,c)).length,0)
})
check('A* through opposing baffles',()=>{
  const p=project()
  p.blocks=[block(3,0,0,1,3,7),block(6,0,3,1,3,7,'other')]
  const c=options(p,'P')[0]
  assert.ok(c.pts.some(q=>q[2]>7)&&c.pts.some(q=>q[2]<3))
  assert.equal(clashes(as(p,c)).length,0)
})
check('Impassable solid barrier',()=>{
  const p=project()
  p.blocks=[block(4,0,0,1,3,10)]
  assert.deepEqual(options(p,'P'),[])
})
check('Deliberate review: baseline may already be shortest',()=>{
  const p=project()
  assert.ok(options(p,'P').every(c=>c.length>8))
})
check('Alternative paths distinct, sorted, bounded and sensitive to priorities',()=>{
  const p=demo(0), before=JSON.stringify(p)
  const cs=options(p,'P1',[1,0,0,0]), ds=options(p,'P1',[0,0,0,1])
  assert.equal(new Set(cs.map(c=>JSON.stringify(c.pts))).size,3)
  assert.ok(cs[0].length<ds[0].length)
  assert.ok(cs[0].pareto)
  for(let i=0;i<cs.length;i++){
    const c=cs[i]
    assert.ok(c.score>=0&&c.score<=1&&(!i||cs[i-1].score<=c.score))
    assert.deepEqual(c.pts[0],p.routes[0].pts[0])
    assert.deepEqual(c.pts.at(-1),p.routes[0].pts.at(-1))
  }
  assert.equal(before,JSON.stringify(p))
})
check('Judge adds a new column on a corrected run',()=>{
  const p=demo(0)
  p.routes[0].pts=options(p,'P1')[0].pts
  assert.equal(clashes(p).length,0)
  let [a,b]=p.routes[0].pts.slice().sort((a,b)=>Math.abs(a[0]-3)-Math.abs(b[0]-3))
  for(let i=1;i<p.routes[0].pts.length;i++){
    const pts=p.routes[0].pts
    if(Math.abs(pts[i][0]-pts[i-1][0])>4){a=pts[i-1];b=pts[i]}
  }
  p.blocks.push(block((a[0]+b[0])/2-.2,0,(a[2]+b[2])/2-.2,.4,3,.4))
  assert.equal(clashes(p).length,1)
  const cs=options(p,'P1')
  assert.ok(cs.length)
  for(const c of cs)assert.equal(clashes(as(p,c)).length,0)
})
check('Seeded property test: segment vs box against 100 independent scalar minimizations',()=>{
  let seed=71551
  const next=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296)
  const point=()=>[.1+9.8*next(),.1+2.8*next(),.1+9.8*next()]
  let collisions=0
  for(let i=0;i<100;i++){
    const a=point(),b=point(),p=project([a,b])
    const lo=[next()*8,next()*2,next()*8],size=[2,1,2]
    p.blocks=[block(...lo,...size)]
    const distance=t=>Math.hypot(...a.map((x,k)=>{
      const m=x*(1-t)+b[k]*t
      return Math.max(0,lo[k]-m,m-lo[k]-size[k])
    }))
    let L=0,R=1
    for(let j=0;j<80;j++){
      const u=L+(R-L)/3,v=R-(R-L)/3
      if(distance(u)<distance(v))R=v
      else L=u
    }
    const gap=distance((L+R)/2)-p.routes[0].radius
    const hits=clashes(p)
    assert.equal(hits.length,Number(gap<p.clear))
    if(hits.length){near(hits[0].gap,gap);collisions++}
  }
  assert.ok(collisions>0&&collisions<100)
})
const summary=p=>{
  const hits=clashes(p)
  return {...metrics(p),clashes:hits.length,clearRuns:p.routes.filter(r=>!hits.some(h=>h.route===r.id||h.other===r.id)).length}
}
function trial(p){
  const before=summary(p),start=performance.now(),changes=[]
  for(const r of p.routes){
    if(!clashes(p).some(h=>h.route===r.id))continue
    const cs=options(p,r.id)
    if(!cs.length){changes.push([r.id,r.locked?'locked':'no candidate']);continue}
    for(const c of cs){
      const trial={...p,routes:p.routes.map(x=>x===r?{...r,pts:c.pts}:x)}
      assert.ok(!clashes(trial).some(h=>h.route===r.id||h.other===r.id))
    }
    r.pts=cs[0].pts
    changes.push([r.id,cs.length])
  }
  const after=summary(p),ms=performance.now()-start
  return {project:p.name,before,after,changes,ms}
}
const results=[0,1,2].map(i=>{
  const times=Array.from({length:11},()=>trial(demo(i)))
  return times.sort((a,b)=>a.ms-b.ms)[5]
})
assert.deepEqual(results.map(x=>x.after.clashes),[0,0,2])
const evidence={runtime:process.version,platform:os.platform(),cpu:os.cpus()[0].model,
 method:'Median of 11 trials in milliseconds. Sequential demo conflict correction, including validation of all returned options. No rendering.',checks,results}
writeFileSync(new URL('../evidence/bench.json',import.meta.url),JSON.stringify(evidence,null,2))
console.log(checks.length+' checks passed + 3 benchmark scenarios')
console.table(results.map(r=>({project:r.project,ms:r.ms,clashes:r.before.clashes,remaining:r.after.clashes,changePKR:r.after.cost-r.before.cost})))
