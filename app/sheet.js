import { colors, names } from "./plaza.js";
import { ports } from "./network.js";
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;");
const f = (x) => x.toFixed(2);
export const short = (r) =>
  (({
    Basin: "B",
    WC: "WC",
    Shower: "SH",
    Light: "L",
    Socket: "SO",
    Switch: "SW",
    "Floor drain": "FD",
    "Data port": "DP",
    "Panel feeder": "DB",
    Vent: "V",
    Detector: "DT",
    Sprinkler: "SP",
    "AC feed": "AC",
  })[r.kind.replace(/ \d+$/, "")] || r.kind.slice(0, 2).toUpperCase()) +
  (r.kind.match(/\d+$/)?.[0] || "");
export function sheet(p, c, result, view, rows) {
  const k = view.system,
    level = view.floor,
    plan = c.plates?.[level] || p;
  const scale = Math.min(870 / p.w, 540 / p.d),
    x0 = (1040 - p.w * scale) / 2,
    z0 = 363 - (p.d * scale) / 2;
  const x = (u) => x0 + u * scale,
    z = (v) => z0 + v * scale;
  const ink = "#253f4b",
    muted = "#617986",
    color = colors[k] || ink;
  const text = (
    u,
    v,
    label,
    size = 13,
    fill = ink,
    anchor = "middle",
    weight = 500,
  ) =>
    `<text x="${u}" y="${v}" font-size="${size}" fill="${fill}" text-anchor="${anchor}" font-weight="${weight}">${esc(label)}</text>`;
  const line = (a, b, d, e, col, w = 1, attr = "") =>
    `<line x1="${a}" y1="${b}" x2="${d}" y2="${e}" stroke="${col}" stroke-width="${w}" ${attr}/>`;
  const box = (a, b, w, h, fill, attr = "") =>
    `<rect x="${a}" y="${b}" width="${w}" height="${h}" fill="${fill}" ${attr}/>`;
  const selected = rows.find((r) => r.id === view.selected);
  const linked = new Set(selected?.links || []);
  const [px, pz] = result.network.roots[k] || [0, 0];
  const title = names[k] || "Combined coordination";
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1040 760" font-family="Inter,Arial,sans-serif" data-scale="${scale}" data-x="${x0}" data-z="${z0}">`;
  s +=
    box(0, 0, 1040, 760, "white") +
    box(14, 14, 1012, 732, "none", 'stroke="#baccce"') +
    text(36, 50, "ARCHON  /  " + title.toUpperCase(), 20, ink, "start", 750) +
    text(
      1004,
      50,
      "L" + (level + 1) + "   ·   " + rows.length + " routes   /   CONCEPT",
      15,
      muted,
      "end",
      650,
    ) +
    line(14, 68, 1026, 68, "#c7d4d7");
  for (const room of plan.rooms) {
    const a = x(room.x),
      b = z(room.z),
      w = room.w * scale,
      h = room.d * scale;
    s += box(a, b, w, h, "#f4f7f7");
    if (w > 42 && h > 32)
      s += text(
        a + 10,
        b + 21,
        room.id + (w > 123 ? "  " + room.kind.toUpperCase() : ""),
        13,
        muted,
        "start",
        630,
      );
  }
  for (const w of plan.walls) {
    const door = w.kind === "door",
      opening = w.kind === "glass" || w.kind === "window";
    s += line(
      x(w.x),
      z(w.z),
      x(w.X),
      z(w.Z),
      door ? "#b6c7ce" : opening ? "#71a0ad" : w.solid ? "#493b32" : "#697780",
      door ? 1.5 : opening ? 3 : Math.max(3, Math.min(10, w.t * scale)),
      door ? 'stroke-dasharray="5 4"' : 'stroke-linecap="square"',
    );
  }
  for (const b of plan.blocks)
    s += box(x(b.x), z(b.z), b.w * scale, b.d * scale, "#46535b");
  s +=
    line(x0, 651, x(p.w), 651, muted) +
    line(x0, 645, x0, 657, muted) +
    line(x(p.w), 645, x(p.w), 657, muted) +
    box(456, 638, 128, 24, "white") +
    text(520, 655, f(p.w) + " m sheet", 14, muted);
  s +=
    line(60, z0, 60, z(p.d), muted) +
    line(54, z0, 66, z0, muted) +
    line(54, z(p.d), 66, z(p.d), muted) +
    `<g transform="rotate(-90 60 363)">` +
    box(1, 352, 118, 23, "white") +
    text(60, 368, f(p.d) + " m sheet", 14, muted) +
    "</g>";
  const ordered = rows
    .slice()
    .sort((a, b) => Number(a === selected) - Number(b === selected));
  const tags = [],
    dense = rows.length > 32;
  for (const r of ordered) {
    const focus = r === selected || linked.has(r.id),
      tint = r.issue
        ? "#b42a32"
        : linked.has(r.id)
          ? "#8839a9"
          : colors[r.system],
      dim = selected && !focus;
    const attr = `data-p="pick/${esc(r.id)}" style="cursor:pointer" opacity="${dim ? 0.13 : 1}"`;
    const points = r.pts.map(([u, , v]) => [x(u), z(v)]);
    const path = points.map((a) => a.join(",")).join(" ");
    s += `<g ${attr}><title>${esc(r.from + " → " + r.to + " · " + f(r.length) + " m")}</title><polyline points="${path}" fill="none" stroke="transparent" stroke-width="14"/><polyline points="${path}" fill="none" stroke="${tint}" stroke-linejoin="round" stroke-width="${focus ? 5 : 3}" ${r.source === "Proposed" && r.room !== "CORE" ? 'stroke-dasharray="8 4"' : ""}/>`;
    let longest = 35,
      arrow = "";
    for (let i = 1; i < points.length; i++) {
      const [a, b] = points[i - 1],
        [u, v] = points[i],
        l = Math.hypot(u - a, v - b);
      if (l > longest) {
        longest = l;
        arrow = `<path transform="translate(${(a + u) / 2} ${(b + v) / 2}) rotate(${(Math.atan2(v - b, u - a) * 180) / Math.PI})" d="M-7 -6L7 0L-7 6Z" fill="${tint}"/>`;
      }
    }
    if (!dense || focus) s += arrow;
    s += "</g>";
    if (r.room === "CORE") continue;
    const u = x(r.endpoint[0]),
      v = z(r.endpoint[2]);
    tags.push(
      `<g ${attr}><title>${esc(r.kind + " · " + r.room + " · " + r.source)}</title><circle cx="${u}" cy="${v}" r="${focus ? 9 : 6}" stroke="${tint}" stroke-width="3" fill="white"/>` +
        ((!dense && !dim) || focus
          ? text(u + 10, v - 9, r.room + "-" + short(r), 14, tint, "start", 700)
          : "") +
        "</g>",
    );
  }
  if (
    !selected &&
    k !== "all" &&
    !["data", "electrical"].includes(k) &&
    !dense
  ) {
    for (const n of result.network.nodes)
      if (
        n.system === k &&
        n.adj.size >= 3 &&
        Math.floor(n.xyz[1] / c.height) === level
      ) {
        const u = x(n.xyz[0]),
          v = z(n.xyz[2]);
        s +=
          '<circle pointer-events="none" cx="' +
          u +
          '" cy="' +
          v +
          '" r="4.3" fill="' +
          color +
          '"/>';
      }
  }
  s += tags.join("");
  if (k !== "all") {
    const u = x(px),
      v = z(pz);
    const dx = u > 780 ? -80 : 80,
      dy = v < 155 ? 48 : -48;
    s +=
      line(u, v, u + dx, v + dy, color, 1.5) +
      box(
        u + dx - 61,
        v + dy - 12,
        122,
        24,
        "white",
        'stroke="' + color + '" rx="5"',
      ) +
      box(u - 8, v - 8, 16, 16, color, 'stroke="white" stroke-width="2"') +
      text(
        u + dx,
        v + dy + 5,
        k === "electrical"
          ? "DB-" + (level + 1)
          : k === "data"
            ? "Rack-" + (level + 1)
            : ports[k],
        14,
        ink,
        "middle",
        730,
      );
  }
  s +=
    line(14, 678, 1026, 678, "#baccce") +
    text(
      36,
      705,
      p.name +
        "   /   " +
        (selected ? selected.from + " → " + selected.to : title),
      16,
      ink,
      "start",
      700,
    ) +
    text(
      36,
      730,
      "Square  port     ○  terminal     – –  suggested     Red  review     Arrows  " +
        (k === "electrical" || k === "data"
          ? "trace direction"
          : "service direction") +
        "     ·     Do not scale",
      13,
      muted,
      "start",
    );
  s += text(
    1005,
    706,
    k === "all" ? "Combined" : c.ports?.[k] ? "Port placed" : "Port assumed",
    14,
    c.ports?.[k] ? ink : "#985b12",
    "end",
    700,
  );
  return s + "</svg>";
}
export function profile(r) {
  let distance = 0;
  const pts = r.pts.map(([x, y, z], i) => {
    if (i) distance += Math.hypot(x - r.pts[i - 1][0], z - r.pts[i - 1][2]);
    return [distance, y];
  });
  const top = Math.max(...pts.map((p) => p[1])),
    bottom = Math.min(...pts.map((p) => p[1]));
  const path = pts
    .map(([d, y]) =>
      [
        9 + (218 * d) / (distance || 1),
        10 + (52 * (top - y)) / (top - bottom || 1),
      ].join(","),
    )
    .join(" ");
  return `<svg viewBox="0 0 236 74" style="width:100%;background:#f6f9f9"><path d="M9 10H227M9 36H227M9 62H227" stroke="#dce4e4"/><polyline points="${path}" fill="none" stroke="${colors[r.system]}" stroke-width="3"/></svg><small>Elevation ${f(pts[0][1])} → ${f(pts.at(-1)[1])} m · Horizontal ${f(distance)} m · schematic</small>`;
}
