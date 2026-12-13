import { sample, defaults, buildPlaza, zone } from "../app/plaza.js";
import { gaps } from "../app/study.js";
import assert from "node:assert/strict";
const p = sample(),
  c = defaults(p),
  r = buildPlaza(p, c),
  s = r.study;
assert.equal(s.circuits.length, 280);
assert.equal(s.controls.length, 368);
assert.equal(s.watts, 196368);
assert.equal(
  s.watts,
  r.routes.reduce((v, x) => v + (x.w || 0), 0),
);
const idx = new Map(r.routes.map((x) => [x.id, x]));
for (const [a, b] of s.controls) {
  let sw = idx.get(a),
    lamp = idx.get(b);
  assert.equal(sw.floor, lamp.floor);
  assert.equal(sw.room, lamp.room);
  assert.equal(sw.circuit, lamp.circuit);
  assert.equal(lamp.links[0], a);
  assert(sw.links.includes(b));
}
assert.equal(s.water.length, 152);
assert.equal(s.drains.length, 148);
assert(s.water.every((x) => x.hydro.residual > 0));
assert(
  s.drains.every(
    (x) => x.gravity.minSlope === null || x.gravity.minSlope >= c.slope - 1e-6,
  ),
);
const q = zone(p, c, p.rooms[0], 0).qty;
q[2] = 0;
c.edits["0-A1"] = q;
c.study = { pressure: 40, limit: 500 };
const bad = buildPlaza(p, c);
for (const problem of [
  "Missing switch",
  "No residual pressure",
  "Branch above target",
])
  assert(bad.routes.some((x) => x.issue.includes(problem)));
assert(bad.study.water[0].hydro.residual < s.water[0].hydro.residual);
assert.throws(() => buildPlaza(p, { ...c, study: { volts: 0 } }));
assert.deepEqual(
  gaps({
    walls: [
      { x: 0, X: 3, z: 1, Z: 1 },
      { x: 4, X: 7, z: 1, Z: 1 },
    ],
  }),
  [{ x: 3.5, z: 1, width: 1 }],
);
console.log(
  "PASS circuits, controls, pressure, slope, missing switches, target load, gaps, invalid voltage",
);
