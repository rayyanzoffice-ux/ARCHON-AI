// Split only collinear intervals. A projected crossing never creates a junction.
const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
const key = (p) => p.map((x) => Math.round(x * 1e5)).join(",");
export const ports = {
  water: "Cold supply",
  hot: "Hot supply",
  drain: "Waste outlet",
  storm: "Storm outlet",
  air: "Air supply",
  fire: "Fire main",
  electrical: "Main board",
  data: "Main rack",
};
export const reverseFlow = (k) => k === "drain" || k === "storm";
const cable = (k) => k === "data" || k === "electrical";
export function traceNetwork(routes, c, roots) {
  const lines = new Map(),
    edges = [],
    nodes = new Map(),
    feeders = new Map();
  const node = (k, p) => {
    const id = k + ":" + key(p);
    if (!nodes.has(id))
      nodes.set(id, { id, xyz: p, system: k, next: new Set(), adj: new Set() });
    return nodes.get(id);
  };
  for (const r of routes) {
    const k = r.system,
      level = r.floor + 1,
      terminal = "L" + level + " / " + r.room + " / " + r.kind;
    const dist = k === "electrical" ? "DB-" + level : "Rack-" + level;
    const root = ports[k];
    const supply = cable(k) && r.room !== "CORE" ? dist : root;
    r.from = reverseFlow(k) ? terminal : supply;
    r.to = reverseFlow(k) ? root : r.room === "CORE" ? dist : terminal;
    r.responsibility = c.ports?.[k] ? "User-placed" : "Assumed";
    r.unique = 0;
    r.allocated = 0;
    if (r.room === "CORE") feeders.set(k + level, r);
    for (let i = 1; i < r.pts.length; i++) {
      const a = r.pts[i - 1],
        b = r.pts[i],
        d = b.map((v, j) => v - a[j]),
        length = Math.hypot(...d);
      if (length < 1e-7) continue;
      const sign = d.find((v) => Math.abs(v) > 1e-8) < 0 ? -1 : 1;
      const v = d.map((x) => (x / length) * sign),
        u = dot(a, v),
        w = dot(b, v),
        o = a.map((x, j) => x - u * v[j]);
      const id = k + ":" + key([...v, ...o]);
      if (!lines.has(id)) lines.set(id, { k, v, o, events: [] });
      lines
        .get(id)
        .events.push(
          [Math.min(u, w), 1, r, sign],
          [Math.max(u, w), -1, r, sign],
        );
    }
  }
  for (const { k, v, o, events } of lines.values()) {
    const active = new Map();
    let last,
      share = 0,
      forward = 0;
    const xyz = (t) => o.map((x, j) => x + v[j] * t);
    for (const [t, op, r, sign] of events.sort(
      (a, b) => a[0] - b[0] || a[1] - b[1],
    )) {
      const n = active.size,
        L = t - last;
      if (n && L > 1e-7) {
        const a = node(k, xyz(last)),
          b = node(k, xyz(t));
        a.adj.add(b);
        b.adj.add(a);
        if (reverseFlow(k) ? forward < n : forward) a.next.add(b);
        if (reverseFlow(k) ? forward : forward < n) b.next.add(a);
        const first = active.keys().next().value;
        if (n === 1) first.unique += L;
        share += L / n;
        edges.push({
          id: "S" + (edges.length + 1),
          system: k,
          a: forward ? a : b,
          b: forward ? b : a,
          length: L,
          count: n,
          users: ["water", "hot", "drain", "storm"].includes(k)
            ? [...active.keys()]
            : undefined,
          owner: first.id,
          opposed: forward > 0 && forward < n,
        });
      }
      if (op === 1) active.set(r, share);
      else {
        r.allocated += share - active.get(r);
        active.delete(r);
      }
      if (sign > 0) forward += op;
      last = t;
    }
  }
  const seen = new Set(),
    todo = [];
  for (const [k, [x, z]] of Object.entries(roots))
    todo.push(node(k, [x, 0.025, z]));
  while (todo.length) {
    const n = todo.pop();
    if (seen.has(n)) continue;
    seen.add(n);
    for (const next of n.next) todo.push(next);
  }
  for (const r of routes) {
    const k = r.system,
      isCable = cable(k);
    const feeder =
      isCable && r.room !== "CORE" ? feeders.get(k + (r.floor + 1)) : null;
    r.upstream = feeder?.id || "";
    const ok =
      seen.has(node(k, r.endpoint)) &&
      (!isCable ||
        r.room === "CORE" ||
        (feeder && key(feeder.endpoint) === key(r.pts[0])));
    r.connected = !!ok;
    if (!ok)
      r.issue = [r.issue, "Disconnected from service port"]
        .filter(Boolean)
        .join(" · ");
    r.billLength = isCable
      ? r.length * (k === "electrical" ? c.conductors : 1)
      : r.allocated;
    r.materialCost = r.billLength * c.rates[k];
  }
  return { edges, nodes: [...nodes.values()], roots };
}
