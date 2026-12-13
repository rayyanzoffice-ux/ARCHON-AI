import { measure, topology } from "./engine.js";
// Simplified what-if calculations. No default demands or material properties.
export function performanceStudy(p, inputs) {
  const systems = ["water", "electrical", "air", "data", "drain"];
  const lines = [];
  for (const k of systems) {
    const runs = p.routes.filter((r) => r.system === k);
    if (!runs.length) continue;
    const graph = topology(p, k);
    lines.push([k + " · connected groups", String(graph.components)]);
    const load = inputs.watts;
    if (k === "electrical" && load > 0)
      lines.push([
        "Electrical demand",
        ((load * runs.length) / 1000).toFixed(2) + " kW",
      ]);
    for (const r of runs) {
      const length = measure(p, r).length;
      if (
        k === "water" &&
        inputs.flow > 0 &&
        inputs.friction > 0 &&
        inputs.bore > 0
      ) {
        const diameter = inputs.bore / 1000;
        const speed = inputs.flow / 60000 / ((Math.PI * diameter ** 2) / 4);
        const dp =
          (inputs.friction * (length / diameter) * 1000 * speed ** 2) / 2;
        lines.push([
          r.id + " · friction loss",
          (dp / 1000).toFixed(3) + " kPa",
        ]);
      }
      if (k === "air" && inputs.airflow > 0)
        lines.push([
          r.id + " · air velocity",
          (inputs.airflow / 3600 / (Math.PI * r.radius ** 2)).toFixed(2) +
            " m/s",
        ]);
      if (k === "data")
        lines.push([r.id + " · cable", length.toFixed(2) + " m"]);
      if (k === "drain") {
        let fall = Infinity;
        for (let i = 1; i < r.pts.length; i++) {
          const a = r.pts[i - 1],
            b = r.pts[i],
            d = Math.hypot(a[0] - b[0], a[2] - b[2]);
          if (d > 1e-6) fall = Math.min(fall, (a[1] - b[1]) / d);
        }
        lines.push([
          r.id + " · least fall",
          Number.isFinite(fall) ? (fall * 100).toFixed(2) + "%" : "Vertical",
        ]);
      }
    }
  }
  return lines;
}
