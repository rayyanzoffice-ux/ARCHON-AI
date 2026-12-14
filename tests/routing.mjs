import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { buildPlaza, defaults } from "../app/plaza.js";
import { via, searchPath } from "../app/pathfinder.js";
import { boxDistance } from "../app/engine.js";
const { plan: p } = JSON.parse(
  readFileSync(new URL("../demo-projects/Arcade-plaza.json", import.meta.url)),
);
const c = defaults(p);
c.floors = 3;
p.blocks.push(
  { id: "A", x: 6, z: 0, w: 0.3, d: 8, h: 3, y: 0, kind: "column" },
  { id: "B", x: 4, z: 5, w: 0.3, d: 6.99, h: 3, y: 0, kind: "column" },
);
const base = buildPlaza(p, c),
  route = base.routes.find((r) => r.system === "water");
assert.match(route.reason, /A\* detour/);
assert(!route.issue && route.connected);
for (const b of p.blocks)
  for (let i = 1; i < route.local.length; i++)
    assert(
      boxDistance(
        route.local[i - 1],
        route.local[i],
        [b.x, 0, b.z],
        [b.x + b.w, c.height, b.z + b.d],
      )[0] >=
        c.clear + 0.023,
    );
const id = route.id;
const cfg = {
  ...c,
  routing: {
    [id]: {
      points: [
        [5, 9],
        [3, 4],
      ],
      firstX: false,
    },
  },
};
const edited = buildPlaza(p, cfg);
const d = edited.routes.find((x) => x.id === id);
assert(!d.issue && d.connected);
assert.notEqual(d.length, route.length);
const upper = (m) =>
  m.routes
    .filter((x) => x.floor > 0)
    .map((x) => [x.id, x.pts, x.issue, x.length]);
assert.deepEqual(upper(edited), upper(base));
cfg.routing[id] = {
  ...cfg.routing[id],
  locked: d.local,
  end: d.local.at(-1),
  anchor: d.anchor,
  height: c.height,
};
const locked = buildPlaza(p, cfg).routes.find((x) => x.id === id);
assert.deepEqual(locked.pts, d.pts);
assert.throws(
  () => buildPlaza(p, { ...cfg, ports: { water: { x: 9, z: 8 } } }),
  /Unlock/,
);
p.blocks.push({
  id: "C",
  kind: "column",
  x: 4.9,
  z: 0,
  y: 0,
  w: 0.2,
  d: p.d,
  h: 3,
});
const blocked = buildPlaza(p, cfg).routes.find((x) => x.id === id);
assert.match(blocked.issue, /Obstruction/);
assert.deepEqual(blocked.pts, d.pts);
assert.match(
  buildPlaza(p, c).routes.find((x) => x.id === id).issue,
  /Obstruction/,
);
assert.throws(() => via([0, 0], [1, 0], [[2, 0]], true));
assert.equal(
  searchPath([1, 1], [2, 2], [5, 5], [], () => false),
  null,
);
console.log(
  "PASS A* barriers, independent clearance, manual edits, floor isolation, locked conflict and no path",
);
