import { searchPath, via } from "./pathfinder.js";
import { demand } from "./demand.js";
import { traceNetwork } from "./network.js";
import { study } from "./study.js";
import { lineDistance, boxDistance } from "./engine.js";
export const names = {
  electrical: "Electrical",
  water: "Cold water",
  hot: "Hot water",
  drain: "Waste",
  air: "Ventilation",
  data: "Data",
  storm: "Rainwater",
  fire: "Fire services",
};
export const colors = {
  electrical: "#ed9208",
  water: "#007ee5",
  hot: "#d05431",
  drain: "#874abf",
  air: "#069e88",
  data: "#495ea7",
  storm: "#488497",
  fire: "#db3362",
};
export const deviceNames = [
  "Lights",
  "Sockets",
  "Switches",
  "AC feeds",
  "Data ports",
  "Basins",
  "WCs",
  "Floor drains",
  "Vents",
  "Sprinklers",
  "Detectors",
  "Appliances",
  "Showers",
];
export const uses = [
  "Shop",
  "Office",
  "Food court",
  "Washroom",
  "Lobby",
  "Storage",
  "Plant",
  "Parking",
  "Void",
];
export function sample() {
  const p = {
    name: "Market Square",
    example: true,
    w: 40,
    d: 28,
    h: 4,
    walls: [],
    rooms: [],
    blocks: [],
    routes: [],
    clear: 0.06,
    slope: 0.01,
  };
  const wall = (x, z, X, Z, kind = "wall") =>
    p.walls.push({
      id: "W" + (p.walls.length + 1),
      x,
      z,
      X,
      Z,
      t: 0.18,
      kind,
      solid: false,
    });
  for (let z of [0, 28]) wall(0, z, 40, z, "glass");
  for (let x of [0, 40]) wall(x, 0, x, 28);
  for (let row of [0, 1])
    for (let i = 0; i < 5; i++) {
      const x = i * 8,
        z = row * 17;
      p.rooms.push({
        id: (row ? "B" : "A") + (i + 1),
        x,
        z,
        w: 8,
        d: 11,
        kind: i === 4 ? "bath" : i === 3 ? "kitchen" : "shop",
      });
      if (i) wall(x, z, x, z + 11);
      const a = row ? 17 : 11;
      wall(x, a, x + 3, a, "glass");
      wall(x + 3, a, x + 5, a, "door");
      wall(x + 5, a, x + 8, a, "glass");
    }
  p.rooms.push({ id: "HALL", x: 0, z: 11, w: 40, d: 6, kind: "lobby" });
  for (let x of [8, 16, 24, 32])
    for (let z of [11, 17])
      p.blocks.push({
        id: "C" + p.blocks.length,
        x: x - 0.2,
        z: z - 0.2,
        y: 0,
        w: 0.4,
        d: 0.4,
        h: 4,
        kind: "column",
      });
  return p;
}
export function defaults(p) {
  const areas = {};
  return {
    floors: p.example ? 4 : 1,
    scope: p.example ? "estimate" : "marked",
    ports: {},
    height: Math.max(3.6, p.h || 4),
    conductors: 3,
    clear: 0.04,
    slope: 0.01,
    shaftX: p.w * 0.47,
    shaftZ: p.d * 0.51,
    rain: p.example ? 4 : 0,
    areas,
    edits: {},
    changes: {},
    plates: {},
    extra: [],
    rates: {
      electrical: 88,
      water: 300,
      hot: 375,
      drain: 475,
      air: 1200,
      data: 145,
      fire: 540,
      storm: 490,
    },
  };
}
export function useOf(r) {
  return (
    {
      bath: "Washroom",
      kitchen: "Food court",
      garage: "Parking",
      lobby: "Lobby",
      garden: "Void",
      bedroom: "Office",
      office: "Office",
      shop: "Shop",
      stairs: "Lobby",
    }[r.kind] || "Shop"
  );
}
export function counts(use, r) {
  const area = r.w * r.d,
    perimeter = 2 * (r.w + r.d),
    n = (a) => Math.max(1, Math.ceil(area / a));
  const wet = use === "Washroom",
    food = use === "Food court",
    open = ["Lobby", "Parking", "Storage"].includes(use),
    office = use === "Office";
  if (use === "Void") return deviceNames.map(() => 0);
  return [
    n(open ? 20 : 12),
    Math.max(
      1,
      Math.ceil(perimeter / (wet ? 14 : open ? 12 : office ? 2.5 : 5)),
    ),
    Math.min(4, n(70)),
    open || wet ? 0 : n(50),
    wet ? 0 : office ? n(9) : open ? 1 : n(42),
    wet ? n(24) : food ? n(35) : use === "Plant" ? 1 : 0,
    wet ? n(20) : 0,
    wet || food || use === "Plant" ? n(40) : 0,
    n(32),
    n(18),
    n(65),
    food ? 4 : use === "Plant" ? 2 : 0,
    0,
  ];
}
const round = (x) => Math.round(x * 1e5) / 1e5;
const len = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
const extent = (a, b, pad = 0) => [
  a.map((x, i) => Math.min(x, b[i]) - pad),
  a.map((x, i) => Math.max(x, b[i]) + pad),
];
const overlaps = (a, b) =>
  a[0].every((v, i) => v <= b[1][i] && a[1][i] >= b[0][i]);
const radius = {
  electrical: 0.016,
  data: 0.012,
  water: 0.023,
  hot: 0.023,
  drain: 0.05,
  air: 0.095,
  storm: 0.065,
  fire: 0.035,
};
const bands = {
  electrical: 0.79,
  data: 0.72,
  water: 0.55,
  hot: 0.61,
  drain: 0.035,
  air: 0.87,
  fire: 0.95,
  storm: 0.035,
};
const low = (k) => k === "drain" || k === "storm";
const services = [
  ["electrical"],
  ["electrical"],
  ["electrical"],
  ["electrical"],
  ["data"],
  ["water", "hot", "drain"],
  ["water", "drain"],
  ["drain"],
  ["air"],
  ["fire"],
  ["electrical"],
  ["electrical"],
  ["water", "hot", "drain"],
];
const labels = [
  "Light",
  "Socket",
  "Switch",
  "AC feed",
  "Data port",
  "Basin",
  "WC",
  "Floor drain",
  "Vent",
  "Sprinkler",
  "Detector",
  "Appliance",
  "Shower",
];
export function zone(p, c, r, f) {
  const key = f + "-" + r.id,
    use = c.areas[key] || c.areas[r.id] || useOf(r);
  const qty = c.scope === "marked" ? deviceNames.map(() => 0) : counts(use, r);
  for (let i = 0; i < labels.length; i++) {
    const count = r.anchors?.filter((a) => a.kind === labels[i]).length;
    if (count && use !== "Void") qty[i] = count;
  }
  return { use, qty: c.edits[key] || c.edits[r.id] || qty };
}
function point(r, i, j, n) {
  const w = r.w,
    d = r.d,
    u = (j + 0.5) / n;
  if (i === 1 || i === 4 || i === 2) {
    const inset = Math.min(0.16, w / 8, d / 8),
      l = w - 2 * inset,
      b = d - 2 * inset;
    const t = ((u + (i === 4 ? 0.052 : i === 2 ? 0.116 : 0)) % 1) * 2 * (l + b);
    return [
      inset + (t < l ? t : t < l + b ? l : t < 2 * l + b ? 2 * l + b - t : 0),
      inset +
        (t < l ? 0 : t < l + b ? t - l : t < 2 * l + b ? b : 2 * (l + b) - t),
    ];
  }
  const rows = { 3: 0.1, 5: 0.22, 6: 0.79, 7: 0.54, 11: 0.89 };
  if (i in rows) return [u * w, rows[i] * d];
  let nx = Math.max(1, Math.ceil(Math.sqrt((n * w) / d))),
    nz = Math.ceil(n / nx);
  return [
    (((j % nx) + ({ 0: 0.35, 8: 0.67, 9: 0.56, 10: 0.21 }[i] || 0.5)) * w) / nx,
    ((Math.floor(j / nx) +
      ({ 0: 0.47, 8: 0.71, 9: 0.26, 10: 0.15 }[i] || 0.5)) *
      d) /
      nz,
  ];
}
export function endpoints(p, c, f) {
  const out = [];
  for (const r of p.rooms) {
    let { qty } = zone(p, c, r, f);
    const manual = (c.pins || []).filter(
      (a) => a.level === f && a.room === r.id,
    );
    qty = qty.map(
      (n, i) => n + manual.filter((m) => m.kind === labels[i]).length,
    );
    qty.forEach((n, i) => {
      for (let j = 0; j < n; j++) {
        if (!Number.isInteger(n) || n < 0 || n > 500)
          throw Error("Use up to 500 of each device in one zone.");
        if (out.length > 12000)
          throw Error("Split large fixture sets into multiple plans.");
        const extra = manual.filter((a) => a.kind === labels[i]);
        const added = extra[j - (n - extra.length)];
        const pin = added || r.anchors?.filter((a) => a.kind === labels[i])[j];
        const [dx, dz] = pin
          ? [pin.u * r.w, pin.v * r.d]
          : point(r, i, j, n - extra.length);
        for (const system of services[i]) {
          const offset =
            system === "hot" ? 0.13 : system === "water" ? -0.13 : 0;
          const y = [
            c.height - 0.14,
            0.36,
            1.2,
            c.height - 0.58,
            0.39,
            0.66,
            0.43,
            0.045,
            c.height - 0.19,
            0.0,
            c.height - 0.1,
            0.54,
            1.05,
          ][i];
          const height =
            system === "fire"
              ? c.height - 0.16
              : system === "drain"
                ? 0.075
                : y;
          out.push({
            room: r.id,
            kind: labels[i] + " " + (j + 1),
            system,
            x: r.x + Math.max(0.04, Math.min(r.w - 0.04, dx + offset)),
            z: r.z + dz,
            y: height,
            group: i,
            marked: !!pin,
            manualId: added?.id,
            basis: added
              ? "Placed on drawing"
              : pin?.basis ||
                (pin
                  ? "Drawing point"
                  : c.edits[f + "-" + r.id] || c.edits[r.id]
                    ? "Entered count · suggested location"
                    : "Area and room-use estimate"),
          });
        }
      }
    });
  }
  if (f === c.floors - 1)
    for (let j = 0; j < c.rain; j++)
      out.push({
        system: "storm",
        room: "ROOF",
        kind: "Roof drain " + (j + 1),
        x: ((0.5 + Math.floor(j / 2)) * p.w) / Math.ceil(c.rain / 2),
        z: j % 2 ? p.d - 0.35 : 0.35,
        y: c.height,
        group: 12,
      });
  return out;
}
// Count the union of collinear intervals, including sloped pipes and risers.
export function unionLength(routes) {
  const lines = new Map();
  for (const r of routes)
    for (let i = 1; i < r.pts.length; i++) {
      let a = r.pts[i - 1],
        b = r.pts[i],
        l = len(a, b);
      if (l < 1e-7) continue;
      let v = b.map((x, k) => (x - a[k]) / l);
      if (v.find((x) => Math.abs(x) > 1e-7) < 0) v = v.map((x) => -x);
      let t = (q) => q.reduce((s, x, k) => s + x * v[k], 0),
        u = t(a),
        w = t(b);
      let key = v
        .concat(a.map((x, k) => x - u * v[k]))
        .map(round)
        .join();
      if (!lines.has(key)) lines.set(key, []);
      lines.get(key).push([Math.min(u, w), Math.max(u, w)]);
    }
  let total = 0;
  for (let arr of lines.values()) {
    let end = -Infinity;
    for (let [a, b] of arr.sort((x, y) => x[0] - y[0])) {
      total += Math.max(0, b - Math.max(a, end));
      end = Math.max(end, b);
    }
  }
  return total;
}
function obstacles(p, c) {
  const boxes = p.blocks.map((o) => ({
    id: o.id,
    box: [
      [o.x, o.y, o.z],
      [o.x + o.w, o.kind === "column" ? c.height : o.y + o.h, o.z + o.d],
    ],
  }));
  for (let o of p.walls)
    if (o.solid) {
      const t = o.t / 2;
      boxes.push({
        id: o.id,
        box: [
          [Math.min(o.x, o.X) - t, 0, Math.min(o.z, o.Z) - t],
          [Math.max(o.x, o.X) + t, c.height, Math.max(o.z, o.Z) + t],
        ],
      });
    }
  return boxes;
}
export function buildPlaza(p, c) {
  if (p.unscaled || !p.rooms.length)
    throw Error("Calibrate the map and draw at least one room first.");
  if (
    !Number.isInteger(c.floors) ||
    c.floors < 1 ||
    c.floors > 30 ||
    c.height < 3 ||
    c.height > 9 ||
    !Number.isFinite(c.height)
  )
    throw Error("Use 1–30 levels and a floor height of 3–9 m.");
  const edits = c.routing || {};
  const lockIds = new Set(Object.keys(edits).filter((id) => edits[id]?.locked));
  const routes = [],
    totals = {},
    h = c.height,
    allObs = Array.from({ length: c.floors }, (_, f) =>
      obstacles(c.plates?.[f] || p, c),
    );
  const roots = {},
    codes = {
      water: "CW",
      hot: "HW",
      drain: "DW",
      electrical: "EL",
      data: "IT",
      fire: "FP",
      air: "HV",
      storm: "RW",
    };
  Object.keys(names).forEach((k, i) => {
    const port = c.ports?.[k];
    if (
      port &&
      (![port.x, port.z].every(Number.isFinite) ||
        port.x < 0 ||
        port.z < 0 ||
        port.x > p.w ||
        port.z > p.d)
    )
      throw Error("Service port outside sheet");
    roots[k] = port
      ? [port.x, port.z]
      : [c.shaftX + (i - 3.5) * Math.min(0.37, p.w / 11), c.shaftZ];
  });
  let planned = 0;
  const highest = {};
  const levels = Array.from({ length: c.floors }, (_, f) => {
    const points = endpoints(c.plates?.[f] || p, c, f);
    planned += points.length;
    if (planned > 12000) throw Error("Over 12,000 paths. Split the project.");
    for (const point of points) highest[point.system] = f;
    return points;
  });
  const floorSets = new Map();
  const order = [
    "drain",
    "water",
    "hot",
    "air",
    "fire",
    "storm",
    "data",
    "electrical",
  ];
  for (let f = 0; f < c.floors; f++) {
    const plate = c.plates?.[f] || p,
      obs = allObs[f];
    let devices = levels[f];
    if (routes.length + devices.length > 12000)
      throw Error(
        "Over 12,000 paths. Split the building into separate zones or reduce the level count.",
      );
    if (devices.some((d) => d.system === "electrical"))
      devices.unshift({
        room: "CORE",
        kind: "Panel feeder",
        system: "electrical",
        group: -1,
      });
    if (devices.some((d) => d.system === "data"))
      devices.unshift({
        room: "CORE",
        kind: "Switch uplink",
        system: "data",
        group: -2,
      });
    if (routes.length + devices.length > 12000)
      throw Error("Maximum 12,000 paths including feeders.");
    devices.sort((a, b) => order.indexOf(a.system) - order.indexOf(b.system));
    const keyOf = (d) => d.system + "-" + d.room + "-" + d.kind;
    let records = devices.map((d) => {
      let id =
        "L" +
        (f + 1) +
        "-" +
        codes[d.system] +
        "-" +
        d.room +
        "-" +
        (d.manualId ? "PIN_" + d.manualId : d.kind.replaceAll(" ", "_"));
      const moved = c.changes[id];
      return moved
        ? { ...d, id, x: moved.x, y: moved.y, z: moved.z }
        : { ...d, id };
    });
    if (lockIds.size)
      records.sort(
        (a, b) => Number(lockIds.has(b.id)) - Number(lockIds.has(a.id)),
      );
    const cacheKey =
      (plate !== p ? "custom" + f : "default") +
      (f === c.floors - 1 ? "top" : "level") +
      Object.keys(names)
        .map((k) => (highest[k] === f ? "T" : highest[k] > f ? "R" : "-"))
        .join("") +
      JSON.stringify(
        records.map((d) => [
          keyOf(d),
          d.x,
          d.y,
          d.z,
          !!c.changes[d.id],
          d.marked,
          d.manualId,
          edits[d.id],
        ]),
      );
    let prev = floorSets.get(cacheKey);
    const template = [],
      placed = [],
      seen = new Map();
    const addSeg = (a, b, k, id) => {
      const key = k + "|" + a.join() + "|" + b.join();
      if (!seen.has(key)) {
        const seg = { a, b, k, id, box: extent(a, b, radius[k]) };
        placed.push(seg);
        seen.set(key, seg);
      }
    };
    for (const k of Object.keys(names)) {
      if (!(highest[k] >= f)) continue;
      const [x, z] = roots[k];
      addSeg(
        [x, 0, z],
        [x, f === highest[k] ? (k === "storm" ? 0.42 : bands[k]) * h : h, z],
        k,
        k + " riser",
      );
    }
    for (const d of records) {
      const { id, room, system: k, kind } = d,
        [x, z] = roots[k],
        height = h * bands[k],
        y0 = k === "storm" ? h * 0.42 : height;
      const core = d.group < 0,
        panel = k === "electrical" || k === "data";
      const a = [x, y0, z],
        e = core ? a : [d.x, d.y, d.z].map(round);
      const edit = edits[id];
      let reason = core
          ? "Vertical connection to the level distribution point."
          : "Direct orthogonal run at the service elevation.",
        issue = "",
        path;
      if (prev) {
        ({ path, issue, reason } = prev[template.length]);
      } else if (core) {
        path = [a];
      } else {
        let start = [x, z],
          end = [e[0], e[2]];
        let paths = [
          [start, [x, e[2]], end],
          [start, [e[0], z], end],
        ];
        const evaluate = (path2, frozen) => {
          let walk = 0,
            pts = [a];
          for (let i = 1; i < path2.length; i++) {
            const [u, v] = path2[i],
              last = pts.at(-1);
            walk += Math.hypot(u - last[0], v - last[2]);
            const b = [u, y0 + (low(k) ? walk * c.slope : 0), v];
            if (len(last, b) > 1e-6) pts.push(b);
          }
          const last = pts.at(-1);
          // Waste traps may sit above the local graded branch.
          const dest =
            k === "drain" && !c.changes[id]
              ? [e[0], Math.max(e[1], last[1] + 0.04), e[2]]
              : e;
          let cross = "",
            problem =
              last[1] > h - radius[k] ||
              dest[1] > h ||
              (low(k) && last[1] > dest[1] + 1e-6)
                ? "Insufficient fall space"
                : "";
          if (len(dest, last) > 1e-6) pts.push([...dest]);
          if (frozen) {
            if (
              !Array.isArray(frozen) ||
              frozen.length < 2 ||
              frozen.length > 512 ||
              frozen.some(
                (q) =>
                  !Array.isArray(q) ||
                  q.length !== 3 ||
                  !q.every(Number.isFinite) ||
                  q[0] < 0 ||
                  q[2] < 0 ||
                  q[0] > p.w ||
                  q[2] > p.d ||
                  q[1] < 0 ||
                  q[1] > h,
              ) ||
              len(frozen[0], a) > 1e-5 ||
              len(frozen.at(-1), edit.end) > 1e-5 ||
              len(edit.anchor, e) > 1e-5 ||
              edit.height !== h
            )
              throw Error(
                "Unlock " +
                  id +
                  " before changing its port, point or level height.",
              );
            pts = frozen.map((q) => [...q]);
            problem = "";
            for (let j = 1; j < pts.length; j++) {
              const u = pts[j - 1],
                v = pts[j],
                run = Math.hypot(u[0] - v[0], u[2] - v[2]);
              if (Math.abs((u[0] - v[0]) * (u[2] - v[2])) > 1e-8)
                throw Error("Invalid locked path");
              if (low(k) && v[1] - u[1] < run * c.slope - 1e-6)
                problem = "Insufficient locked fall";
            }
          }
          for (let j = 1; j < pts.length; j++) {
            let u = pts[j - 1],
              v = pts[j],
              bounds = extent(u, v, radius[k] + c.clear);
            if (!cross)
              for (const o of placed)
                if (
                  o.k !== k &&
                  overlaps(bounds, o.box) &&
                  lineDistance(u, v, o.a, o.b)[0] <
                    radius[k] + radius[o.k] + c.clear - 1e-6
                ) {
                  cross = "Clearance vs " + o.id;
                  break;
                }
            for (const o of obs)
              if (
                overlaps(bounds, o.box) &&
                boxDistance(u, v, ...o.box)[0] < radius[k] + c.clear
              )
                problem = "Obstruction " + o.id;
          }
          return {
            pts,
            problem: problem || cross,
            walk,
            priority: problem ? 2 : cross ? 1 : 0,
          };
        };
        let best = evaluate(paths[0]);
        const directIssue = best.problem;
        if (edit?.locked) {
          best = evaluate([start], edit.locked);
          reason = "Locked geometry · checked against current obstacles.";
        } else if (edit?.points) {
          if (
            !Array.isArray(edit.points) ||
            edit.points.length > 32 ||
            edit.points.some(
              (q) =>
                !Array.isArray(q) ||
                q.length !== 2 ||
                !q.every(Number.isFinite) ||
                q[0] < 0 ||
                q[1] < 0 ||
                q[0] > p.w ||
                q[1] > p.d,
            )
          )
            throw Error("Invalid waypoint");
          best = evaluate(via(start, end, edit.points, edit.firstX));
          reason =
            "Manual · " +
            edit.points.length +
            " waypoint(s), " +
            (edit.firstX ? "X" : "Z") +
            " first.";
        } else {
          if (best.problem) {
            for (let o of obs) {
              if (!best.problem.endsWith(" " + o.id)) continue;
              for (let i = 0; i < 2; i++) {
                const u =
                    o.box[i][0] + (i ? 1 : -1) * (radius[k] + c.clear + 0.04),
                  v = o.box[i][2] + (i ? 1 : -1) * (radius[k] + c.clear + 0.04);
                if (u > 0 && u < p.w)
                  paths.push([start, [u, z], [u, e[2]], end]);
                if (v > 0 && v < p.d)
                  paths.push([start, [x, v], [e[0], v], end]);
              }
            }
            for (const offset of [-0.35, 0.35, -0.72, 0.72]) {
              const v = e[2] + offset,
                u = e[0] + offset;
              if (v > 0.15 && v < p.d - 0.15)
                paths.push([start, [x, v], [e[0], v], end]);
              if (u > 0.15 && u < p.w - 0.15)
                paths.push([start, [u, z], [u, e[2]], end]);
            }
            for (let path2 of paths.slice(1)) {
              let candidate = evaluate(path2);
              if (
                candidate.priority < best.priority ||
                (candidate.priority === best.priority &&
                  candidate.walk + 0.18 * candidate.pts.length <
                    best.walk + 0.18 * best.pts.length - 1e-7)
              )
                best = candidate;
              if (
                !best.priority &&
                best.walk <= Math.abs(x - e[0]) + Math.abs(z - e[2]) + 1e-6 &&
                best.pts.length <= 4
              )
                break;
            }
          }
          let usedSearch = false;
          if (
            best.priority ||
            (directIssue &&
              best.walk > Math.abs(x - e[0]) + Math.abs(z - e[2]) + 1e-6)
          ) {
            const pad = radius[k] + c.clear;
            const barriers = [
              ...obs,
              ...placed.filter((o) => o.k !== k),
            ].filter(
              (o) =>
                o.box[1][1] + pad >= y0 && (low(k) || o.box[0][1] - pad <= y0),
            );
            const lanes = barriers.map((o) =>
              o.box.map((q, i) =>
                [q[0], q[2]].map((v) => v + (i ? pad : -pad)),
              ),
            );
            const free = (u, v, walk, l) => {
              const A = [u[0], y0 + (low(k) ? walk * c.slope : 0), u[1]],
                B = [v[0], y0 + (low(k) ? (walk + l) * c.slope : 0), v[1]];
              const box = extent(A, B, pad);
              return (
                B[1] <= h - radius[k] &&
                !barriers.some(
                  (o) =>
                    overlaps(box, o.box) &&
                    (o.k
                      ? lineDistance(A, B, o.a, o.b)[0] <
                        pad + radius[o.k] - 1e-6
                      : boxDistance(A, B, ...o.box)[0] < pad),
                )
              );
            };
            if (free(start, start, 0, 0) && (low(k) || free(end, end, 0, 0))) {
              const route = searchPath(start, end, [p.w, p.d], lanes, free);
              if (route) {
                const alt = evaluate(route);
                if (
                  alt.priority < best.priority ||
                  (!alt.priority &&
                    alt.walk + 0.18 * alt.pts.length <
                      best.walk + 0.18 * best.pts.length)
                ) {
                  best = alt;
                  usedSearch = true;
                }
              }
            }
          }
          if (
            best.priority &&
            (panel || k === "water" || k === "hot") &&
            e[1] < y0
          ) {
            // Try dropping beside the terminal and returning at device height.
            for (const dx of [-0.36, 0, 0.36])
              for (const dz of [-0.36, 0, 0.36]) {
                if (!best.priority) break;
                const u = e[0] + dx,
                  v = e[2] + dz;
                if (
                  (dx && dz) ||
                  (!dx && !dz) ||
                  u < 0.06 ||
                  v < 0.06 ||
                  u >= p.w - 0.06 ||
                  v >= p.d - 0.06
                )
                  continue;
                const target = [...e];
                e[0] = u;
                e[2] = v;
                let candidate = evaluate([start, [x, v], [u, v]]);
                if (candidate.priority)
                  candidate = evaluate([start, [u, z], [u, v]]);
                e[0] = target[0];
                e[2] = target[2];
                if (candidate.priority) continue;
                const last = candidate.pts.at(-1),
                  bounds = extent(last, target, radius[k] + c.clear);
                if (
                  obs.some(
                    (o) =>
                      overlaps(bounds, o.box) &&
                      boxDistance(last, target, ...o.box)[0] <
                        radius[k] + c.clear,
                  )
                )
                  continue;
                if (
                  placed.some(
                    (o) =>
                      o.k !== k &&
                      overlaps(bounds, o.box) &&
                      lineDistance(last, target, o.a, o.b)[0] <
                        radius[k] + radius[o.k] + c.clear,
                  )
                )
                  continue;
                candidate.pts.push(target);
                best = candidate;
              }
          }
          if (best.priority && !d.marked && !c.changes[id] && room !== "ROOF") {
            const zone = plate.rooms.find((r) => r.id === room),
              u = e[0],
              v = e[2];
            // Only shift a suggested point within its own room, never a manually pinned fixture.
            for (let [dx, dz] of [
              [0, 0.16],
              [0, -0.16],
              [0.16, 0],
              [-0.16, 0],
              [0.21, 0.21],
              [-0.21, -0.21],
            ]) {
              if (
                u + dx <= zone.x + 0.06 ||
                u + dx >= zone.x + zone.w - 0.06 ||
                v + dz <= zone.z + 0.06 ||
                v + dz >= zone.z + zone.d - 0.06
              )
                continue;
              e[0] = u + dx;
              e[2] = v + dz;
              const candidate = evaluate([start, [x, e[2]], [e[0], e[2]]]);
              if (!candidate.priority) {
                best = candidate;
                break;
              }
            }
            e[0] = u;
            e[2] = v;
          }
          if (directIssue)
            reason = best.problem
              ? "No clear path in the tested alternatives. Initial check — " +
                directIssue
              : "Changed the approach to avoid " +
                directIssue.toLowerCase() +
                ".";
          if (usedSearch)
            reason =
              "A* detour · " +
              (best.pts.length - 2) +
              " bends. Initial conflict: " +
              directIssue +
              ". Ranked by length plus 0.18 m per turn.";
        }
        path = best.pts;
        issue = best.problem;
      }
      if (!prev)
        for (let s = 1; s < path.length; s++)
          addSeg(path[s - 1], path[s], k, id.slice(id.indexOf("-") + 1));
      template.push({ path, issue, reason });
      if (path.length < 2 && !core) issue = "Coincident endpoints";
      if (
        !core &&
        (e[0] < 0 ||
          e[0] > p.w ||
          e[2] < 0 ||
          e[2] > p.d ||
          e[1] < 0 ||
          e[1] > h)
      )
        issue = "Outside envelope";
      const branch = path.map((q) => [q[0], q[1] + f * h, q[2]]);
      const endpoint = branch.at(-1);
      if (!panel || core) branch.unshift([x, 0.025, z]);
      if (low(k)) branch.reverse();
      if (
        roots[k].some((v, i) => v < radius[k] || v > [p.w, p.d][i] - radius[k])
      )
        issue = "Core outside envelope";
      if (!panel || core)
        for (let level = 0; level <= f; level++)
          for (const o of allObs[level])
            if (
              boxDistance(
                [x, 0, z],
                [x, level === f ? y0 : h, z],
                ...o.box,
              )[0] <
              radius[k] + c.clear
            )
              issue = "Riser obstruction L" + (level + 1) + " " + o.id;
      if (!core && room !== "ROOF" && c.changes[id]) {
        const zone = plate.rooms.find((r) => r.id === room);
        if (
          endpoint[0] < zone.x ||
          endpoint[2] < zone.z ||
          endpoint[0] > zone.x + zone.w ||
          endpoint[2] > zone.z + zone.d
        )
          issue = [issue, "Outside assigned room"].filter(Boolean).join(" · ");
      }
      let length = 0;
      for (let i = 1; i < branch.length; i++)
        length += len(branch[i], branch[i - 1]);
      const circuit =
        panel && !core
          ? "L" +
            (f + 1) +
            "-" +
            codes[k] +
            "-" +
            room +
            "-" +
            d.group +
            "-" +
            (1 + Math.floor(((parseInt(kind.split(" ").at(-1)) || 1) - 1) / 6))
          : "L" + (f + 1) + "-" + codes[k];
      if (edit?.locked) lockIds.delete(id);
      routes.push({
        locked: !!edit?.locked,
        local: path,
        anchor: e,
        id,
        system: k,
        floor: f,
        room,
        kind,
        circuit,
        manualId: d.manualId,
        reason,
        basis: c.changes[id]
          ? "Moved by user"
          : core
            ? "Required by floor devices"
            : d.basis || "Specified roof count",
        source:
          c.changes[id] || d.manualId
            ? "Manual"
            : d.marked
              ? "Drawing"
              : "Proposed",
        pts: branch,
        endpoint,
        issue,
        length,
      });
    }
    floorSets.set(cacheKey, template);
  }
  let cost = 0;
  for (const system of Object.keys(names)) {
    let runs = routes.filter((r) => r.system === system),
      shared = unionLength(runs),
      length = runs.reduce((a, b) => a + b.length, 0);
    let quantity =
      system === "electrical"
        ? length * c.conductors
        : system === "data"
          ? length
          : shared;
    totals[system] = {
      count: runs.length,
      shared,
      length,
      quantity,
      cost: quantity * c.rates[system],
    };
    cost += quantity * c.rates[system];
  }
  if (lockIds.size)
    throw Error("Unlock " + [...lockIds][0] + " before removing it.");
  const analysis = study(routes, c, cost);
  const network = traceNetwork(routes, c, roots);
  analysis.slope = c.slope;
  demand(analysis, network, routes);
  return { routes, totals, cost, study: analysis, network };
}

// Compare complete rebuilds so changes in shared lengths and obstructions count.
export function compareCores(p, c, current) {
  const candidates = [];
  const add = (shaftX, shaftZ, result) => {
    if (
      candidates.some(
        (x) =>
          Math.hypot(x.config.shaftX - shaftX, x.config.shaftZ - shaftZ) < 0.01,
      )
    )
      return;
    const config = { ...c, shaftX, shaftZ };
    const model = result || buildPlaza(p, config);
    candidates.push({
      config,
      flags: model.routes.filter((x) => x.issue).length,
      budget: model.study.budget,
      wire: model.totals.electrical.quantity,
    });
  };
  add(c.shaftX, c.shaftZ, current);
  for (const [x, z] of [
    [0.5, 0.5],
    [0.45, 0.5],
    [0.55, 0.5],
    [0.5, 0.45],
    [0.5, 0.55],
  ])
    add(x * p.w, z * p.d);
  return candidates.sort((a, b) => a.flags - b.flags || a.budget - b.budget);
}
