import assert from 'node:assert/strict'
import {demo} from '../app/demos.js'
import {design,suggest} from '../app/design.js'
import {clashes,topology} from '../app/engine.js'
import {performanceStudy} from '../app/performance.js'
for(let i=0;i<3;i++){
 const p=demo(i);p.routes=[]
 const initial=structuredClone(p)
 const {routes,meta}=design(p)
 assert.deepEqual(p,initial)
 p.routes=routes
 assert.equal(clashes(p).length,0)
 assert.equal(new Set(routes.map(r=>r.system)).size,5)
 for(let system of Object.keys(p.rates))assert.equal(topology(p,system).components,1)
 assert.equal(meta.missing.length>0,i===2)
 routes[0].locked=true
 const regenerated=design(p,'South')
 assert.deepEqual(regenerated.routes.filter(r=>r.system===routes[0].system),routes.filter(r=>r.system===routes[0].system))
 console.log(p.name,routes.length,'connected runs, unserved:',meta.missing)
}
const q=demo(0)
assert.throws(()=>design({...q,unscaled:true}))
assert.throws(()=>design({...q,rooms:[]}))
assert.deepEqual(suggest(q),q.rooms)
let a=performanceStudy(q,{watts:1000,bore:20,friction:.02,flow:6})
assert(a.some(([k,v])=>v==='1.00 kW'))
assert(a.some(([k,v])=>v==='0.496 kPa'))
console.log('Preservation, calibration and scenario checks passed')
