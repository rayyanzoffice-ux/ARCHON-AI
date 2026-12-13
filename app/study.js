// Illustrative scenarios only. No jurisdictional design values or compliance tests.
export const inputs = {
  volts: ["Supply V", 230, 1, 1000],
  branchArea: ["Branch copper mm²", 2.5, 0.01, 2000],
  feederArea: ["Feeder copper mm²", 16, 0.01, 2000],
  drainBore: ["Drain bore mm", 100, 1, 1000],
  limit: ["Branch target W", 1800, 1, 100000],
  light: ["Light W", 15, 1, 5000],
  socket: ["Socket W", 180, 1, 10000],
  ac: ["AC W", 1500, 1, 50000],
  appliance: ["Appliance W", 1200, 1, 50000],
  detector: ["Detector W", 3, 1, 500],
  drop: ["Total drop budget %", 3, 0.1, 20],
  pressure: ["Inlet kPa", 300, 0, 2000],
  flow: ["Water L/s per outlet", 0.15, 0.001, 10],
  bore: ["Water bore mm", 20, 1, 500],
  friction: ["Darcy factor", 0.025, 0.001, 0.2],
  waste: ["Waste L/s per outlet", 0.6, 0.001, 100],
  rainFlow: ["Roof L/s per drain", 2, 0.001, 500],
  speed: ["Drain velocity m/s", 0.8, 0.01, 10],
  wastePct: ["Material allowance %", 5, 0, 100],
};
export function scenario(c) {
  return Object.fromEntries(
    Object.entries(inputs).map(([k, [name, d, min, max]]) => {
      const v = c.study?.[k] ?? d;
      if (!Number.isFinite(v) || v < min || v > max)
        throw Error("Check " + name);
      return [k, v];
    }),
  );
}
const dist = (a, b) =>
  Math.hypot(...a.endpoint.map((x, i) => x - b.endpoint[i]));
const sum = (list, key) => list.reduce((s, x) => s + x[key], 0);
const note = (r, t) => {
  r.issue = [r.issue, t].filter(Boolean).join(" · ");
};
export function study(routes, c, cost) {
  const a = scenario(c),
    circuits = [],
    controls = [],
    water = [],
    drains = [],
    groups = new Map();
  const panels = routes
    .filter((x) => x.kind === "Panel feeder")
    .map((r) => ({ id: r.circuit, floor: r.floor, w: 0, count: 0 }));
  for (const r of routes) {
    if (r.system === "electrical" && r.kind !== "Panel feeder") {
      const key = JSON.stringify([r.floor, r.room]);
      if (!groups.has(key)) groups.set(key, []);
      r.type = r.kind.split(" ")[0].toLowerCase();
      r.w = a[r.type] ?? 0;
      groups.get(key).push(r);
    }
    if (["water", "hot"].includes(r.system)) {
      const rise = r.endpoint[1] - r.pts[0][1],
        d = a.bore / 1000;
      const speed = (4 * a.flow) / 1000 / (Math.PI * d * d);
      const loss = (((a.friction * r.length) / d) * speed ** 2) / 2;
      const residual = a.pressure - 9.81 * rise - loss;
      r.hydro = { rise, speed, loss, residual };
      if (residual <= 0) note(r, "No residual pressure");
      water.push(r);
    }
    if (["drain", "storm"].includes(r.system)) {
      let minSlope = Infinity,
        horizontal = 0;
      for (let i = 1; i < r.pts.length; i++) {
        const [x, y, z] = r.pts[i - 1],
          [X, Y, Z] = r.pts[i],
          run = Math.hypot(x - X, z - Z);
        if (y < Y - 1e-6) note(r, "Reverse fall");
        if (run > 1e-6) minSlope = Math.min(minSlope, (y - Y) / run);
        horizontal += run;
      }
      const flow = r.system === "storm" ? a.rainFlow : a.waste;
      const diameter =
        1000 * Math.sqrt((4 * flow) / 1000 / (Math.PI * a.speed));
      if (minSlope + 1e-6 < c.slope) note(r, "Below target fall");
      r.gravity = {
        horizontal,
        minSlope: Number.isFinite(minSlope) ? minSlope : null,
        flow,
        diameter,
        fall: r.pts[0][1] - r.pts.at(-1)[1],
      };
      drains.push(r);
    }
  }
  for (const points of groups.values()) {
    const panel = panels.find((x) => x.floor === points[0].floor);
    let seq = 0;
    function branch(items) {
      const w = sum(items, "w"),
        amps = w / a.volts,
        longest = Math.max(...items.map((x) => x.length));
      const id = panel.id + "-" + points[0].room + "-B" + ++seq;
      // Equivalent copper area for a single resistive load at the furthest point.
      const area = (2 * 0.0175 * longest * amps) / ((a.volts * a.drop) / 100);
      panel.w += w;
      panel.count++;
      for (const r of items) {
        r.circuit = id;
        r.amps = amps;
        r.area = area;
        if (w > a.limit) note(r, "Branch above target");
      }
      circuits.push({ id, panel: panel.id, w, amps, longest, area, items });
    }
    const switches = points.filter((x) => x.type === "switch"),
      lights = points.filter((x) => x.type === "light");
    for (const sw of switches) sw.links = [];
    // Prefer nearby lamps, balancing groups so each switch can control a lamp.
    for (const lamp of lights) {
      if (!switches.length) {
        note(lamp, "Missing switch");
        branch([lamp]);
        continue;
      }
      const score = (s) => s.links.length * 10000 + dist(s, lamp);
      const sw = switches.reduce((b, s) => (score(s) < score(b) ? s : b));
      sw.links.push(lamp.id);
      lamp.links = [sw.id];
      controls.push([sw.id, lamp.id]);
    }
    const index = new Map(lights.map((x) => [x.id, x]));
    for (const sw of switches) {
      if (!sw.links.length) note(sw, "Unused switch");
      branch([sw, ...sw.links.map((id) => index.get(id))]);
    }
    for (const type of ["socket", "ac", "appliance", "detector"]) {
      let items = [],
        total = 0;
      for (const x of points.filter((x) => x.type === type)) {
        if (
          items.length &&
          (total + x.w > a.limit || type === "ac" || type === "appliance")
        ) {
          branch(items);
          items = [];
          total = 0;
        }
        items.push(x);
        total += x.w;
      }
      if (items.length) branch(items);
    }
  }
  return {
    a,
    panels,
    circuits,
    controls,
    water,
    drains,
    watts: sum(panels, "w"),
    budget: cost * (1 + a.wastePct / 100),
  };
}

// Only suggest gaps between aligned strokes. A gap alone cannot identify a door.
export function gaps(plate) {
  const out = [];
  for (const axis of ["x", "z"]) {
    const cross = axis === "x" ? "z" : "x";
    const lines = plate.walls
      .filter((w) => Math.abs(w[cross] - w[cross.toUpperCase()]) < 0.02)
      .map((w) => ({
        lo: Math.min(w[axis], w[axis.toUpperCase()]),
        hi: Math.max(w[axis], w[axis.toUpperCase()]),
        line: w[cross],
      }))
      .sort((a, b) => a.lo - b.lo);
    for (const l of lines) {
      const next = lines.find(
        (b) => b.lo > l.lo && Math.abs(b.line - l.line) < 0.05,
      );
      if (!next || next.lo - l.hi < 0.6 || next.lo - l.hi > 3.5) continue;
      if (
        lines.some(
          (b) =>
            b.lo <= l.lo && b.hi > l.hi && Math.abs(b.line - l.line) < 0.05,
        )
      )
        continue;
      out.push({
        [axis]: (l.hi + next.lo) / 2,
        [cross]: l.line,
        width: next.lo - l.hi,
      });
    }
  }
  return out;
}
