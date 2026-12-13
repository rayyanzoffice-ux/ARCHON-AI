import assert from "node:assert/strict";
import { calibratedWidth, classifyGap } from "../app/survey.js";
import { readFileSync } from "node:fs";
import { buildPlaza, defaults } from "../app/plaza.js";
import { traceNetwork } from "../app/network.js";
import { demand } from "../app/demand.js";
import { scenario } from "../app/study.js";
const close = (a, b) => assert(Math.abs(a - b) < 1e-7, a + " vs " + b);
close(calibratedWidth(12, { x: 1, y: 1 }, { x: 4, y: 5 }, 7.5), 18);
assert.throws(() => calibratedWidth(12, { x: 1, y: 1 }, { x: 1, y: 1 }, 1));
const ink = new Uint8Array(10000);
const gap = { line: [15, 15, 75, 15, 5], kind: "window" };
const check = () => classifyGap(gap, ink, 100, 100);
assert.match(check().basis, /Position/);
for (let i = 0; i <= 60; i++) ink[15 + (15 + i) * 100] = 1;
for (let i = 0; i <= 157; i++)
  ink[
    15 +
      Math.round(60 * Math.cos(i / 100)) +
      (15 + Math.round(60 * Math.sin(i / 100))) * 100
  ] = 1;
assert.equal(check().kind, "door");
ink.fill(0);
gap.kind = "door";
for (const y of [13, 17]) ink.fill(1, 100 * y + 15, 100 * y + 75);
assert.equal(check().kind, "window");
// Two endpoints share the first 5 metres of a horizontal line.
const water = [5, 10].map((x) => ({
  id: "w" + x,
  system: "water",
  floor: 0,
  length: x,
  endpoint: [x, 0.025, 0],
  pts: [
    [0, 0.025, 0],
    [x, 0.025, 0],
  ],
  hydro: { rise: 0 },
}));
const network = traceNetwork(water, { rates: { water: 1 } }, { water: [0, 0] });
demand(
  { a: scenario({}), water, drains: [], panels: [], circuits: [] },
  network,
  water,
);
const v = 0.00015 / (Math.PI * 0.01 ** 2);
const loss = (((0.025 * 5) / 0.02) * v * v) / 2;
close(water[0].demand.loss, 4 * loss);
close(water[1].demand.residual, 300 - 5 * loss);
const { plan } = JSON.parse(
  readFileSync(new URL("../demo-projects/Arcade-plaza.json", import.meta.url)),
);
const config = defaults(plan);
const model = buildPlaza(plan, config);
const updated = buildPlaza(plan, {
  ...config,
  study: { feederArea: 32, branchArea: 5, drainBore: 50 },
});
for (const r of model.routes) {
  const q = updated.routes.find((x) => x.id === r.id);
  if (r.power) close(r.power.pct, 2 * q.power.pct);
  if (r.gravity) close(q.demand.speed, 4 * r.demand.speed);
  if (r.hydro) assert(r.demand.residual <= r.hydro.residual + 1e-7);
}
assert.throws(() => buildPlaza(plan, { ...config, study: { branchArea: 0 } }));
console.log(
  "PASS calibrated scale, both symbols, shared water, voltage drop, drains and invalid inputs",
);
