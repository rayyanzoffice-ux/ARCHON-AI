import {
  sample,
  defaults,
  buildPlaza,
  unionLength,
  zone,
  names,
} from "../app/plaza.js";
import assert from "node:assert/strict";
const plan = sample(),
  c = defaults(plan);
console.time("four floors");
const r = buildPlaza(plan, c);
console.timeEnd("four floors");
const flagged = r.routes.filter((o) => o.issue);
console.log("Paths", r.routes.length, "Flagged", flagged.length);
assert.equal(r.routes.length, 1784);
assert.equal(new Set(r.routes.map((o) => o.id)).size, r.routes.length);
assert.equal(Object.keys(names).length, 8);
assert.equal(
  r.totals.electrical.quantity,
  r.totals.electrical.length * c.conductors,
);
assert(r.totals.water.shared < r.totals.water.length);
assert.equal(
  unionLength([
    {
      pts: [
        [0, 1, 0],
        [3, 1, 0],
      ],
    },
    {
      pts: [
        [5, 1, 0],
        [1, 1, 0],
      ],
    },
  ]),
  5,
);
assert.equal(
  unionLength([
    {
      pts: [
        [0, 0, 0],
        [0, 1, 0],
      ],
    },
    {
      pts: [
        [0, 3, 0],
        [0, 0, 0],
      ],
    },
  ]),
  3,
);
for (const run of r.routes) {
  assert(run.pts.length >= 2);
  assert(run.length > 0);
  if (["drain", "storm"].includes(run.system))
    for (let i = 1; i < run.pts.length; i++) {
      const a = run.pts[i - 1],
        b = run.pts[i];
      assert(
        a[1] - b[1] + 1e-6 >= c.slope * Math.hypot(a[0] - b[0], a[2] - b[2]),
      );
    }
}
let cfg = structuredClone(c);
cfg.edits["1-A1"] = zone(plan, c, plan.rooms[0], 1).qty.slice();
cfg.edits["1-A1"][1] += 4;
let added = buildPlaza(plan, cfg);
assert.equal(added.routes.length, r.routes.length + 4);
assert.deepEqual(
  added.routes.filter((x) => x.floor === 0),
  r.routes.filter((x) => x.floor === 0),
);
const target = r.routes.find((o) => o.kind === "Socket 1");
cfg.changes[target.id] = { x: 8, y: 0.4, z: 11 };
const blocked = buildPlaza(plan, cfg).routes.find((o) => o.id === target.id);
assert.match(blocked.issue, /Obstruction/);
cfg.plates[1] = { ...plan, rooms: plan.rooms.slice(0, 3) };
let alt = buildPlaza(plan, cfg);
assert(
  alt.routes.filter((o) => o.floor === 1).length <
    r.routes.filter((o) => o.floor === 1).length,
);
assert.throws(() => buildPlaza({ ...plan, unscaled: true }, c));
console.log(
  "PASS coverage, IDs, conductor multiplication, shared segments, slope, per-level overrides, blocked point, different plate, unscaled rejection",
);
console.log(JSON.stringify(r.totals));
