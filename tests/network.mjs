import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {traceNetwork} from "../app/network.js";
import {buildPlaza,defaults,sample,names} from "../app/plaza.js";
const {plan}=JSON.parse(readFileSync(new URL("../demo-projects/Arcade-plaza.json",import.meta.url)));
const c=defaults(plan);
assert.equal(c.floors,1);
assert.equal(c.scope,"marked");
const empty={...plan,rooms:plan.rooms.map(r=>({...r,anchors:[]}))};
assert.equal(buildPlaza(empty,defaults(empty)).routes.length,0);
const model=buildPlaza(plan,c);
assert.equal(model.routes.length,18);
assert.equal(model.routes.filter(r=>r.issue).length,1);
const unlinked=model.routes.find(r=>r.issue);
assert.match(unlinked.issue,/Missing switch/);
const pin={kind:"Switch",u:.45,v:.72,level:0,room:unlinked.room,id:1};
const patched=buildPlaza(plan,{...c,pins:[pin]});
assert.equal(patched.routes.length,19);
assert.equal(patched.routes.find(x=>x.id===unlinked.id).links.length,1);
for(const m of [model,patched,buildPlaza(sample(),defaults(sample()))]){
 assert(m.routes.every(r=>r.connected&&r.from&&r.to&&r.basis&&r.reason));
 for(const k of Object.keys(names)){
 const physical=m.network.edges.filter(e=>e.system===k).reduce((s,e)=>s+e.length,0);
 const allocated=m.routes.filter(e=>e.system===k).reduce((s,e)=>s+e.allocated,0);
 assert(Math.abs(physical-m.totals[k].shared)<1e-5,k);
 assert(Math.abs(physical-allocated)<1e-5,k);
 }
 assert(Math.abs(m.routes.reduce((s,r)=>s+r.materialCost,0)-m.cost)<1e-4);
}
const unconnected={id:"broken",system:"water",room:"A",kind:"Tap",floor:0,pts:[[2,0,0],[2,0,5]],endpoint:[2,0,5]};
traceNetwork([unconnected],c,{water:[1,1]});
assert(!unconnected.connected);
assert.match(unconnected.issue,/Disconnected/);
const moved=buildPlaza(plan,{...c,ports:{water:{x:2,z:3}}});
assert(moved.routes.filter(r=>r.system==="water").every(r=>r.pts[0][0]===2&&r.pts[0][2]===3));
assert.throws(()=>buildPlaza(plan,{...c,ports:{water:{x:-1,z:3}}}));
console.log("PASS no fabricated devices, traced feeds, allocation, independent ports, controls and disconnected outlet");
