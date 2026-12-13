// ARCHON coordination kernel. Coordinates [x, elevation, z] in metres.
const eps = 1e-7,
  axes = [0, 1, 2],
  clamp = (x, l = 0, h = 1) => Math.min(h, Math.max(l, x));
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a) => Math.sqrt(dot(a, a)),
  dist = (a, b) => len(sub(a, b));
const lerp = (a, b, t) => a.map((x, i) => x + t * (b[i] - x));
const pairs = (pts) => pts.slice(1).map((q, i) => [pts[i], q]);
const straight = (u, v) => dot(u, v) >= (1 - 1e-10) * len(u) * len(v);
function simplify(path) {
  const out = [];
  for (const q of path) {
    if (out.length && dist(q, out.at(-1)) < eps) continue;
    if (
      out.length > 1 &&
      straight(sub(out.at(-1), out.at(-2)), sub(q, out.at(-1)))
    )
      out.pop();
    out.push(q);
  }
  return out;
}

export function measure(p, r) {
  const pts = simplify(r.pts),
    length = pairs(pts).reduce((s, [a, b]) => s + dist(a, b), 0);
  const bends = Math.max(0, pts.length - 2),
    rate = p.rates?.[r.system],
    factor = p.carbon?.[r.system];
  const material = Number.isFinite(rate)
    ? length * rate + bends * p.fitting
    : NaN;
  const labour = p.labour * length;
  return {
    length,
    bends,
    material,
    labour,
    cost: material + labour,
    carbon: Number.isFinite(factor) && factor >= 0 ? length * factor : null,
  };
}
export function metrics(p) {
  const sum = {
    length: 0,
    bends: 0,
    material: 0,
    labour: 0,
    cost: 0,
    carbon: 0,
  };
  for (const r of p.routes) {
    const m = measure(p, r);
    for (const k in sum)
      sum[k] = sum[k] == null || m[k] == null ? null : sum[k] + m[k];
  }
  return sum;
}

// Connectivity is explicit: same system and a shared vertex, not a crossing.
export function topology(p, system) {
  const nodes = new Map();
  let edges = 0;
  function node(q) {
    const key = q.map((x) => x.toFixed(7)).join("|");
    if (!nodes.has(key)) nodes.set(key, new Set());
    return key;
  }
  for (const r of p.routes)
    if (r.system === system) {
      const path = r.pts.map(node);
      for (const [u, v] of pairs(path)) {
        if (u === v || nodes.get(u).has(v)) continue;
        nodes.get(u).add(v);
        nodes.get(v).add(u);
        edges++;
      }
    }
  const visited = new Set();
  let components = 0,
    junctions = 0,
    terminals = 0;
  for (const [id, neighbors] of nodes) {
    if (neighbors.size >= 3) junctions++;
    if (neighbors.size === 1) terminals++;
    if (visited.has(id)) continue;
    components++;
    const stack = [id];
    while (stack.length) {
      const key = stack.pop();
      if (visited.has(key)) continue;
      visited.add(key);
      for (const x of nodes.get(key)) stack.push(x);
    }
  }
  return { components, junctions, nodes: nodes.size, edges, terminals };
}

// Minimise the squared distance to a box on each interval between face crossings.
// Distances are quadratic there, so only interval endpoints and the vertex matter.
function boxDistance(a, b, lo, hi) {
  const d = sub(b, a),
    cuts = [0, 1];
  for (const k of axes)
    if (Math.abs(d[k]) > eps) {
      for (const x of [lo[k], hi[k]]) {
        const t = (x - a[k]) / d[k];
        if (t > 0 && t < 1) cuts.push(t);
      }
    }
  cuts.sort((l, r) => l - r);
  let best = Infinity,
    tBest = 0;
  for (let j = 1; j < cuts.length; j++) {
    const l = cuts[j - 1],
      r = cuts[j],
      mid = (l + r) / 2;
    let A = 0,
      B = 0;
    for (const k of axes) {
      const x = a[k] + d[k] * mid,
        face = clamp(x, lo[k], hi[k]);
      if (x !== face) {
        A += d[k] * d[k];
        B += d[k] * (a[k] - face);
      }
    }
    const t = A ? clamp(-B / A, l, r) : mid;
    let ds = 0;
    for (const k of axes) {
      const x = a[k] + t * d[k];
      ds += (x - clamp(x, lo[k], hi[k])) ** 2;
    }
    if (ds < best || (ds === best && r > l && !A)) {
      best = ds;
      tBest = t;
    }
  }
  return [Math.sqrt(best), tBest];
}

// Closest points of two finite segments, handling parallel and degenerate cases.
function lineDistance(a, b, c, d) {
  const u = sub(b, a),
    v = sub(d, c),
    w = sub(a, c);
  const A = dot(u, u),
    B = dot(u, v),
    C = dot(v, v),
    D = dot(u, w),
    E = dot(v, w),
    det = A * C - B * B;
  let t = det > 1e-14 ? clamp((B * E - C * D) / det) : 0;
  let s = C ? clamp((B * t + E) / C) : 0;
  t = A ? clamp((B * s - D) / A) : 0;
  return [dist(lerp(a, b, t), lerp(c, d, s)), t];
}
function scene(p, r) {
  const obs = p.blocks.map((o) => ({
    id: o.id,
    kind: o.kind,
    lo: [o.x, o.y, o.z],
    hi: [o.x + o.w, o.y + o.h, o.z + o.d],
  }));
  for (const w of p.walls)
    if (w.solid) {
      const dx = w.X - w.x,
        dz = w.Z - w.z,
        L = Math.hypot(dx, dz),
        t = w.t / 2;
      if (!L) continue;
      const local = (q) => [
        ((q[0] - w.x) * dx + (q[2] - w.z) * dz) / L,
        q[1],
        ((q[2] - w.z) * dx - (q[0] - w.x) * dz) / L,
      ];
      obs.push({
        id: w.id,
        kind: w.kind,
        local,
        L,
        t,
        lo: [Math.min(w.x, w.X) - t, 0, Math.min(w.z, w.Z) - t],
        hi: [Math.max(w.x, w.X) + t, p.h, Math.max(w.z, w.Z) + t],
      });
    }
  for (const s of p.routes)
    if (s.id !== r.id)
      for (const [c, d] of pairs(s.pts)) {
        obs.push({
          id: s.id,
          kind: s.system,
          c,
          d,
          radius: s.radius,
          same: r.system === s.system,
          lo: c.map((x, k) => Math.min(x, d[k]) - s.radius),
          hi: c.map((x, k) => Math.max(x, d[k]) + s.radius),
        });
      }
  return obs;
}
function collide(a, b, o, r, p) {
  const pad = r.radius + p.clear;
  for (const k of axes)
    if (
      Math.max(a[k], b[k]) + pad < o.lo[k] ||
      Math.min(a[k], b[k]) - pad > o.hi[k]
    )
      return;
  if (o.same) {
    // Shared vertices represent intentional tees or branches unless the runs overlap.
    for (const [v, w] of [
      [a, b],
      [b, a],
    ])
      for (const [c, d] of [
        [o.c, o.d],
        [o.d, o.c],
      ]) {
        if (dist(v, c) < eps && !straight(sub(w, v), sub(d, c))) return;
      }
  }
  const [distance, t] = o.c
    ? lineDistance(a, b, o.c, o.d)
    : o.local
      ? boxDistance(o.local(a), o.local(b), [0, 0, -o.t], [o.L, p.h, o.t])
      : boxDistance(a, b, o.lo, o.hi);
  const gap = distance - r.radius - (o.radius || 0);
  if (gap <= eps || gap < p.clear - eps) return { gap, point: lerp(a, b, t) };
}
const inside = (p, r, q) =>
  [p.w, p.h, p.d].every(
    (v, i) => q[i] >= r.radius - eps && q[i] <= v - r.radius + eps,
  );
const badSlope = (p, r, a, b) =>
  r.system === "drain" &&
  a[1] - b[1] + eps < Math.hypot(b[0] - a[0], b[2] - a[2]) * p.slope;
function issues(p, r, obs) {
  const out = new Map();
  function add(other, point, type, detail, gap = 0) {
    const key = JSON.stringify([
      type === "Hard clash" || type === "Clearance" ? "geometry" : type,
      other,
    ]);
    if (out.has(key) && out.get(key).gap <= gap) return;
    out.set(key, { route: r.id, other, point, type, detail, gap });
  }
  if (r.pts.length < 2 || dist(r.pts[0], r.pts.at(-1)) < eps)
    add(
      "Endpoints",
      r.pts[0] || [0, 0, 0],
      "Connectivity",
      "Set distinct source and destination points.",
    );
  for (const q of r.pts)
    if (!inside(p, r, q))
      add(
        "Envelope",
        q,
        "Bounds",
        "Keep the complete section inside the model envelope.",
      );
  const runs = pairs(r.pts);
  for (let i = 0; i < runs.length; i++) {
    const [a, b] = runs[i];
    if (i && straight(sub(r.pts[i - 1], a), sub(b, a)))
      add("Self", a, "Overlap", "The route doubles back on itself.");
    for (let j = 0; j < i - 1; j++) {
      const [c, d] = runs[j];
      const [distance, t] = lineDistance(a, b, c, d);
      if (distance < 2 * r.radius - eps)
        add(
          "Self",
          lerp(a, b, t),
          "Overlap",
          "Non-adjacent runs overlap. Move a bend.",
        );
    }
    if (dist(a, b) < eps)
      add("Vertices", a, "Connectivity", "Remove a repeated vertex.");
    if (badSlope(p, r, a, b))
      add(
        "Gradient",
        lerp(a, b, 0.5),
        "Slope",
        "Increase the downstream fall to at least " +
          (100 * p.slope).toFixed(2) +
          "%.",
      );
    for (const o of obs) {
      const hit = collide(a, b, o, r, p);
      if (!hit) continue;
      const { gap, point } = hit;
      add(
        o.id,
        point,
        gap <= eps ? "Hard clash" : "Clearance",
        gap <= eps
          ? r.system +
              " intersects " +
              o.kind +
              " " +
              o.id +
              ". Reroute around the obstruction."
          : "Gap " +
              Math.round(gap * 1000) +
              " mm to " +
              o.id +
              " is below " +
              Math.round(p.clear * 1000) +
              " mm.",
        gap,
      );
    }
  }
  return [...out.values()];
}
export function clashes(p) {
  const seen = new Set(),
    out = [];
  for (const r of [...p.routes].sort(
    (a, b) => Number(!!a.locked) - Number(!!b.locked),
  )) {
    for (const hit of issues(p, r, scene(p, r))) {
      const key = JSON.stringify([hit.type, ...[hit.route, hit.other].sort()]);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ ...hit, id: "C-" + String(out.length + 1).padStart(2, "0") });
    }
  }
  return out;
}

// Candidate coordinates at obstacle faces, inside the room envelope and along the
// original geometry. Keep grid bounded on highly annotated plans.
function lattice(p, r, obs, a, b) {
  return [p.w, p.h, p.d].map((span, k) => {
    const grid = [a[k], b[k]],
      margin = r.radius + p.clear + 0.025;
    const add = (x) => {
      if (
        x >= r.radius &&
        x <= span - r.radius &&
        grid.every((v) => Math.abs(v - x) > 0.005)
      )
        grid.push(x);
    };
    add((a[k] + b[k]) / 2);
    const edges = obs.flatMap((o) => [o.lo[k] - margin, o.hi[k] + margin]);
    const near = (x) => Math.abs(x - a[k]) + Math.abs(x - b[k]);
    add(r.radius + 0.025);
    add(span - r.radius - 0.025);
    for (const x of edges.sort((x, y) => near(x) - near(y))) {
      if (grid.length >= (k === 1 ? 12 : 24)) break;
      add(x);
    }
    for (const q of r.pts) if (grid.length < 25) add(q[k]);
    for (const off of [0.55, -0.55, 1.25, -1.25]) add(a[k] + off);
    return [...new Set(grid)].sort((x, y) => x - y);
  });
}

class Queue {
  data = [];
  put(x) {
    const h = this.data;
    let i = h.length;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (h[parent].f <= x.f) break;
      h[i] = h[parent];
      i = parent;
    }
    h[i] = x;
  }
  take() {
    const h = this.data,
      top = h[0],
      tail = h.pop();
    if (!h.length) return top;
    let i = 0;
    while (2 * i + 1 < h.length) {
      let c = 2 * i + 1;
      if (c + 1 < h.length && h[c + 1].f < h[c].f) c++;
      if (tail.f <= h[c].f) break;
      h[i] = h[c];
      i = c;
    }
    h[i] = tail;
    return top;
  }
}

// A* over the Cartesian product. The last axis is part of the state because a
// bend incurs a cost. Repeated searches discourage traversing the same edges.
function search(grid, a, b, p, r, obs, penalty, cache, bend) {
  const queue = new Queue(),
    costs = new Map();
  const manhattan = (q) =>
    Math.abs(q[0] - b[0]) + Math.abs(q[1] - b[1]) + Math.abs(q[2] - b[2]);
  const start = grid.map((g, k) => g.indexOf(a[k]));
  const code = (q) => (q[0] * grid[1].length + q[1]) * grid[2].length + q[2];
  const target = code(grid.map((g, k) => g.indexOf(b[k])));
  queue.put({ id: code(start), idx: start, q: a, f: 0, g: 0, k: -1 });
  while (queue.data.length) {
    const cur = queue.take();
    if (cur.g > costs.get(cur.state)) continue;
    if (cur.id === target) {
      const path = [];
      for (let n = cur; n; n = n.prev) {
        path.push(n.q);
        if (n.prev) penalty.add(n.edge);
      }
      return path.reverse();
    }
    for (const k of axes)
      for (const sign of [1, -1]) {
        const idx = cur.idx.slice();
        idx[k] += sign;
        if (idx[k] < 0 || idx[k] >= grid[k].length) continue;
        const id = code(idx),
          state = id * 3 + k;
        const edge = Math.min(cur.id, id) * 3 + k;
        const q = cur.q.slice();
        q[k] = grid[k][idx[k]];
        const g =
          cur.g +
          Math.abs(q[k] - cur.q[k]) * (penalty.has(edge) ? 3 : 1) +
          (cur.k >= 0 && cur.k !== k ? bend : 0);
        if (costs.has(state) && costs.get(state) <= g + eps) continue;
        if (!cache.has(edge))
          cache.set(
            edge,
            obs.some((o) => collide(cur.q, q, o, r, p)),
          );
        if (cache.get(edge)) continue;
        costs.set(state, g);
        queue.put({
          q,
          g,
          f: g + manhattan(q),
          idx,
          k,
          state,
          id,
          edge,
          prev: cur,
        });
      }
  }
}

const permutations = [
  [0, 1, 2],
  [0, 2, 1],
  [1, 0, 2],
  [1, 2, 0],
  [2, 0, 1],
  [2, 1, 0],
];
function dogleg(a, b, order, offset) {
  const path = [a];
  for (const k of order) {
    const q = path.at(-1).slice();
    q[k] = path.length === 1 && offset != null ? offset : b[k];
    path.push(q);
  }
  path.push(b);
  return simplify(path);
}
function drainPath(pts, a, b) {
  const flat = simplify(pts.map((q) => [q[0], 0, q[2]]));
  if (flat.length < 2) return [a, b];
  const lengths = [0];
  for (const [u, v] of pairs(flat)) lengths.push(lengths.at(-1) + dist(u, v));
  return flat.map(([x, _, z], i) =>
    i === 0
      ? a
      : i === flat.length - 1
        ? b
        : [x, a[1] + ((b[1] - a[1]) * lengths[i]) / lengths.at(-1), z],
  );
}
function deviation(path, original) {
  // Symmetric mean distance of segment midpoints from the opposite polyline.
  function mean(xs, ys) {
    const edges = pairs(ys);
    return (
      pairs(xs).reduce((sum, [a, b]) => {
        const q = lerp(a, b, 0.5);
        let best = Infinity;
        for (const [u, v] of edges)
          best = Math.min(best, lineDistance(q, q, u, v)[0]);
        return sum + best;
      }, 0) /
      (xs.length - 1)
    );
  }
  return (mean(path, original) + mean(original, path)) / 2;
}
function rank(list, weights) {
  const fields = ["length", "cost", "bends", "change"];
  const ranges = fields.map((key) => {
    const values = list.map((x) => x[key]);
    return [Math.min(...values), Math.max(...values)];
  });
  const w = ranges.map(([min, max], i) =>
    Number.isFinite(max - min) && max - min > eps
      ? Math.max(0, +weights[i] || 0)
      : 0,
  );
  const total = w.reduce((s, v) => s + v, 0) || 1;
  for (const item of list) {
    const terms = fields.map((key, i) => {
      const [min, max] = ranges[i];
      return w[i] ? (((item[key] - min) / (max - min)) * w[i]) / total : 0;
    });
    item.score = +terms.reduce((s, v) => s + v, 0).toFixed(10);
    item.pareto = !list.some(
      (other) =>
        fields.every(
          (k) => !Number.isFinite(item[k]) || other[k] <= item[k] + eps,
        ) && fields.some((k) => other[k] < item[k] - eps),
    );
  }
  list.sort(
    (a, b) =>
      a.score - b.score ||
      Number(b.pareto) - Number(a.pareto) ||
      a.bends - b.bends ||
      a.length - b.length,
  );
}
export function options(p, routeID, weights = [25, 25, 25, 25]) {
  const r = p.routes.find((v) => v.id === routeID);
  if (!r || r.locked || r.pts.length < 2) return [];
  const a = r.pts[0],
    b = r.pts.at(-1);
  if (
    dist(a, b) < eps ||
    !inside(p, r, a) ||
    !inside(p, r, b) ||
    badSlope(p, r, a, b)
  )
    return [];
  const obs = scene(p, r);
  if (
    obs.some(
      (o) => !o.same && (collide(a, a, o, r, p) || collide(b, b, o, r, p)),
    )
  )
    return [];
  const anchors = r.pts
    .slice(1, -1)
    .filter((q) =>
      obs.some((o) => o.same && (dist(o.c, q) < eps || dist(o.d, q) < eps)),
    );
  const grid = lattice(p, r, obs, a, b),
    candidates = [],
    seen = new Set();
  const key = (pts) =>
    pts.map((q) => q.map((x) => x.toFixed(5)).join(",")).join("|");
  seen.add(key(simplify(r.pts)));
  function accept(path) {
    const pts = r.system === "drain" ? drainPath(path, a, b) : simplify(path);
    if (anchors.some((q) => !pts.some((v) => dist(q, v) < eps))) return;
    const hash = key(pts);
    if (seen.has(hash)) return;
    seen.add(hash);
    const test = { ...r, pts };
    if (issues(p, test, obs).length) return;
    candidates.push({
      pts,
      ...measure(p, test),
      change: deviation(pts, r.pts),
    });
  }
  for (const order of permutations) {
    accept(dogleg(a, b, order));
    for (const offset of grid[order[0]]) accept(dogleg(a, b, order, offset));
  }
  if (candidates.length < 3 && r.system !== "drain") {
    const penalty = new Set(),
      cache = new Map();
    for (let run = 0; run < 5; run++) {
      const path = search(
        grid,
        a,
        b,
        p,
        r,
        obs,
        penalty,
        cache,
        run === 1 ? 0.02 : 0.35,
      );
      if (!path) break;
      accept(path);
      if (candidates.length >= 3) break;
    }
  }
  rank(candidates, weights);
  // Prefer visibly distinct choices over millimetre variants of the best path.
  const out = [];
  for (const c of candidates) {
    if (out.every((x) => deviation(x.pts, c.pts) > 0.08)) out.push(c);
    if (out.length === 3) break;
  }
  return out;
}
export { lineDistance, boxDistance };
