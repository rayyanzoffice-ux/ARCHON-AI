import { clashes, options, measure } from "./engine.js";
const center = (r) => [r.x + r.w / 2, r.z + r.d / 2];
const distance = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[2] - b[2]);
const kinds = ["living", "bath", "kitchen"];
export function suggest(p) {
  const rooms = structuredClone(p.rooms);
  const boundary = p.walls.flatMap((w) => [
    [w.x, w.z],
    [w.X, w.Z],
  ]);
  if (boundary.length && rooms.some((r) => r.irregular) && rooms.length >= 5) {
    const xs = boundary.map((q) => q[0]),
      zs = boundary.map((q) => q[1]);
    for (const r of rooms)
      if (
        !r.origin &&
        r.kind === "utility" &&
        !r.irregular &&
        r.x > Math.min(...xs) + 0.6 &&
        r.z > Math.min(...zs) + 0.6 &&
        r.x + r.w < Math.max(...xs) - 0.6 &&
        r.z + r.d < Math.max(...zs) - 0.6
      ) {
        r.kind = "garden";
        r.origin = "Inferred";
      }
  }
  const free = rooms
    .filter((r) => r.kind === "utility" && !r.origin)
    .sort((a, b) => a.w * a.d - b.w * b.d);
  for (let k of kinds) {
    if (!free.length || rooms.some((r) => r.kind === k)) continue;
    const r = k === "living" ? free.pop() : free.shift();
    if (
      k === "kitchen" &&
      r.w * r.d >= 13 &&
      rooms.some(
        (x) => x.irregular && x.kind === "living" && x.d >= 6 && x.w >= 3,
      )
    ) {
      const common = rooms.find(
        (x) => x.irregular && x.kind === "living" && x.d >= 6 && x.w >= 3,
      );
      const id = "K" + common.id;
      if (!rooms.some((x) => x.id === id)) {
        const depth = common.d * 0.34;
        rooms.push({
          ...common,
          id,
          kind: "kitchen",
          d: depth,
          origin: "Inferred",
        });
        common.z += depth;
        common.d -= depth;
        free.unshift(r);
        continue;
      }
    }
    r.kind = k;
    r.origin = "Inferred";
  }
  for (let r of free) {
    r.kind = r.w * r.d > 6 ? "bedroom" : "utility";
    r.origin = "Inferred";
  }
  return rooms;
}
export const services = {
  drain: [0.051, 0.06, 0.22, 0.35, "Waste outlet"],
  water: [0.022, 0.39, 0.22, 0.35, "Supply"],
  air: [0.09, 0.92, 0.5, 0.5, "Air unit"],
  electrical: [0.02, 0.79, 0.76, 0.17, "Panel"],
  data: [0.013, 0.66, 0.78, 0.74, "Router"],
};
const serves = (system, r) =>
  r.kind !== "garden" &&
  (["water", "drain"].includes(system)
    ? ["bath", "kitchen", "utility"].includes(r.kind)
    : system === "data"
      ? [
          "living",
          "bedroom",
          "dining",
          "utility",
          "shop",
          "office",
          "lobby",
        ].includes(r.kind)
      : true);
function bendPath(a, b, xFirst) {
  const mid = xFirst ? [b[0], a[1], a[2]] : [a[0], a[1], b[2]];
  if (distance(a, mid) < 0.001 || distance(mid, b) < 0.001) return [a, b];
  mid[1] = a[1] + ((b[1] - a[1]) * distance(a, mid)) / distance(a, b);
  return [a, mid, b];
}
// Each tree grows from explicit vertices. For drains grow upstream and reverse flow.
export function design(p, side = "West", weights = [35, 40, 20, 5]) {
  if (p.unscaled) throw Error("Confirm the drawing scale first.");
  if (!p.rooms.length)
    throw Error("Draw a room zone before generating services.");
  const reserved = new Set(
    p.routes
      .filter((r) => !r.auto || r.locked || r.origin === "Manual")
      .map((r) => r.system),
  );
  const keep = p.routes.filter((r) => reserved.has(r.system));
  const q = { ...p, routes: [...keep] },
    original = { ...p, routes: [...keep] },
    missing = [],
    roots = {},
    skipped = [];
  const used = new Set(
    [...p.rooms, ...p.walls, ...p.blocks, ...keep].map((o) => o.id),
  );
  let serial = 0;
  const uid = () => {
    let id;
    do {
      id = "AUTO" + ++serial;
    } while (used.has(id));
    used.add(id);
    return id;
  };
  for (const [system, [radius, height, fx, fz, label]] of Object.entries(
    services,
  )) {
    const types = {
      water: ["WC", "Basin", "Shower"],
      drain: ["WC", "Basin", "Shower", "Floor drain"],
      electrical: [
        "Socket",
        "Light",
        "Switch",
        "AC feed",
        "Detector",
        "Appliance",
      ],
      air: ["Vent"],
      data: ["Data port"],
    };
    const pins = (r) =>
      (r.anchors || []).filter((a) => types[system].includes(a.kind));
    const targets = p.rooms.filter((r) => serves(system, r) || pins(r).length);
    if (!targets.length) {
      missing.push(system + " · no applicable room");
      continue;
    }
    const drain = system === "drain";
    const y = drain ? 0.11 : height * p.h;
    const zs = targets.map((r) => center(r)[1]).sort((a, b) => a - b);
    const xs = targets.map((r) => center(r)[0]).sort((a, b) => a - b);
    const outer = p.walls.length
      ? p.walls
      : p.rooms.map((r) => ({ ...r, X: r.x + r.w, Z: r.z + r.d }));
    const bx = outer.flatMap((w) => [w.x, w.X]),
      bz = outer.flatMap((w) => [w.z, w.Z]);
    const source = [
      side === "West"
        ? Math.min(...bx) + 0.24
        : side === "East"
          ? Math.max(...bx) - 0.24
          : xs[Math.floor(xs.length / 2)],
      y,
      side === "North"
        ? Math.min(...bz) + 0.24
        : side === "South"
          ? Math.max(...bz) - 0.24
          : zs[Math.floor(zs.length / 2)],
    ];
    roots[system] = { label, point: source };
    let nodes = [source];
    const existing = keep.filter((r) => r.system === system);
    if (existing.length) {
      skipped.push(system);
      continue;
    }
    const todo = targets.flatMap((r) => {
      const anchors = pins(r);
      return (anchors.length ? anchors : [{ u: fx, v: fz }]).map((a) => ({
        room: r.id,
        point: [r.x + r.w * a.u, y, r.z + r.d * a.v],
      }));
    });
    while (todo.length) {
      const pairs = todo
        .flatMap((t) => nodes.map((a) => ({ a, t, d: distance(a, t.point) })))
        .sort((a, b) => a.d - b.d);
      let { t } = pairs[0];
      todo.splice(todo.indexOf(t), 1);
      let found = false,
        id = uid();
      for (let { a, d } of pairs.filter((o) => o.t === t).slice(0, 6)) {
        if (d < 0.02) continue;
        let b = [...t.point];
        if (drain) b[1] = a[1] + (d + 0.6) * (p.slope + 0.002);
        const [u, v] = drain ? [b, a] : [a, b];
        let r = {
          id,
          system,
          room: t.room,
          auto: true,
          origin: "Inferred",
          radius,
          locked: false,
          pts: bendPath(u, v, true),
        };
        let trial = { ...q, routes: [...q.routes, r] };
        let valid = () =>
          !clashes(trial).some((c) => c.route === id || c.other === id);
        const direct = structuredClone(r);
        if (!valid()) r.pts = bendPath(u, v, false);
        if (!valid()) {
          const best = options(trial, id, weights)[0];
          if (!best) continue;
          r.pts = best.pts;
          if (!valid()) continue;
        }
        q.routes.push(r);
        original.routes.push(direct);
        nodes.push(b);
        found = true;
        break;
      }
      if (!found) missing.push(t.room + " · " + system + " unreachable");
    }
  }
  return {
    routes: q.routes,
    baseline: original,
    meta: { missing, skipped, side, roots },
  };
}
// Median-cut style palette, sorted by luminance. Retain a downscaled reference only.
export async function samplePhoto(file) {
  if (!file || file.size > 20 * 1024 * 1024)
    throw Error("Choose a JPG, WebP or PNG under 20 MB.");
  const bitmap = await createImageBitmap(file);
  const c = document.createElement("canvas"),
    ctx = c.getContext("2d", { willReadFrequently: true });
  const scale = Math.min(1, 640 / Math.max(bitmap.width, bitmap.height));
  c.width = Math.max(1, Math.round(bitmap.width * scale));
  c.height = Math.max(1, Math.round(bitmap.height * scale));
  ctx.drawImage(bitmap, 0, 0, c.width, c.height);
  bitmap.close();
  const image = c.toDataURL("image/jpeg", 0.8);
  const pixels = ctx.getImageData(0, 0, c.width, c.height).data,
    samples = [];
  for (
    let i = 0;
    i < pixels.length;
    i += 4 * Math.max(1, Math.floor(pixels.length / 32000))
  ) {
    if (pixels[i + 3] < 100) continue;
    const [r, g, b] = pixels.slice(i, i + 3);
    samples.push([r, g, b, 0.2126 * r + 0.7152 * g + 0.0722 * b]);
  }
  if (!samples.length) throw Error("The selected image is transparent.");
  samples.sort((a, b) => a[3] - b[3]);
  const swatches = [0.09, 0.27, 0.45, 0.63, 0.81, 0.95].map((f) => {
    const group = samples.slice(
      Math.floor(samples.length * (f - 0.04)),
      Math.ceil(samples.length * (f + 0.04)),
    );
    return (
      "#" +
      [0, 1, 2]
        .map((i) =>
          Math.round(group.reduce((s, p) => s + p[i], 0) / group.length)
            .toString(16)
            .padStart(2, "0"),
        )
        .join("")
    );
  });
  return { image, swatches };
}
