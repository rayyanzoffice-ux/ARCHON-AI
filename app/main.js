import { calibratedWidth } from "./survey.js";
import { mountInputs } from "./controls.js";
import { devices, attach, within } from "./readMarks.js";
import { plazaUI } from "./plazaUi.js";
let launchPlaza;
import { performanceStudy } from "./performance.js";
import { suggest, design, samplePhoto } from "./design.js";
import * as V from "./view.js";
import { demo } from "./demos.js";
import { metrics, measure, clashes, options, topology } from "./engine.js";
import { report } from "./reports.js";
import { recognize } from "./import.js";
import {
  Box,
  Layers,
  Scan,
  House,
  RotateCcw,
  RotateCw,
  Upload,
  Download,
  Plus,
  Minus,
  Maximize,
  Settings,
  ChevronDown,
  Folder,
  MousePointer2,
  ArrowRight,
  Route,
  Eye,
  View,
  Check,
  X,
  Focus,
  Move3d,
  PanelLeft,
  Save,
  Undo2,
  Redo2,
  Rotate3d,
  TriangleAlert,
  FileText,
  SlidersHorizontal,
  Trash2,
  MessagesSquare,
  Pencil,
  Ruler,
  Grid2x2,
  Play,
} from "lucide";
const icons = {
  Box,
  Layers,
  Scan,
  House,
  RotateCcw,
  RotateCw,
  Upload,
  Download,
  Plus,
  Minus,
  Maximize,
  Settings,
  ChevronDown,
  Folder,
  MousePointer2,
  ArrowRight,
  Route,
  Eye,
  View,
  Check,
  X,
  Focus,
  Move3d,
  PanelLeft,
  Save,
  Undo2,
  Redo2,
  Rotate3d,
  TriangleAlert,
  FileText,
  SlidersHorizontal,
  Trash2,
  MessagesSquare,
  Pencil,
  Ruler,
  Grid2x2,
  Play,
};
const $ = (s) => document.querySelector(s),
  copy = structuredClone,
  dialog = $("dialog"),
  names = {
    water: "Water",
    electrical: "Electrical",
    drain: "Drainage",
    air: "Ventilation",
    data: "Networking",
  },
  systems = Object.keys(names),
  kinds = [
    "office",
    "shop",
    "stairs",
    "lobby",
    "bedroom",
    "living",
    "kitchen",
    "dining",
    "bath",
    "garden",
    "garage",
    "utility",
  ],
  cols = ["walls", "rooms", "blocks", "routes"];
const esc = (s) =>
    String(s)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll('"', "&quot;"),
  num = (n) => Number(n.toFixed(3)),
  money = (n) =>
    Number.isFinite(n) ? Math.round(n).toLocaleString("en-US") : "Unknown",
  m = (n) => n.toFixed(2) + " m";
const icon = (k, w = 16) =>
  k
    ? '<svg width="' +
      w +
      '" height="' +
      w +
      '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">' +
      icons[k]
        .map(
          ([tag, a]) =>
            "<" +
            tag +
            " " +
            Object.entries(a)
              .map(([k, v]) => k + '="' + v + '"')
              .join(" ") +
            "/>",
        )
        .join("") +
      "</svg>"
    : "";
const btn = (id, txt = "", ic = "", cls = "", title = "") =>
    '<button data-a="' +
    id +
    '" class="' +
    cls +
    '" title="' +
    esc(title || txt.replace(/<[^>]*>/g, "") || id) +
    '">' +
    icon(ic) +
    txt +
    "</button>",
  ib = (id, ic, title) => btn(id, "", ic, "icon", title),
  wide = (id, txt, ic = "", cls = "") => btn(id, txt, ic, "wide " + cls),
  stat = (a, b) =>
    '<div class="split stat"><span>' + a + "</span><b>" + b + "</b></div>",
  row = (t) => '<div class="row">' + t + "</div>",
  split = (t) => '<div class="split">' + t + "</div>",
  box = (t) => '<div class="box">' + t + "</div>",
  dot = (c) => '<i class="dot" style="background:' + c + '"></i> ',
  toggle = (id, t, v) =>
    '<label class="split"><span>' +
    t +
    '</span><input class="toggle" type=checkbox data-toggle="' +
    id +
    '" ' +
    (v ? "checked" : "") +
    "></label>",
  select = (id, arr, v) =>
    '<select id="' +
    id +
    '">' +
    arr
      .map(
        (a) =>
          "<option " + (a === v ? "selected" : "") + ">" + esc(a) + "</option>",
      )
      .join("") +
    "</select>",
  field = (id, t, v, type = "number") =>
    "<label>" +
    t +
    '<input id="' +
    id +
    '" type="' +
    type +
    '" step="any" value="' +
    esc(v) +
    '"></label>',
  grid = (a) => '<div class="grid">' + a + "</div>";
let p = demo(),
  base = copy(p),
  undo = [],
  redo = [],
  page = "Model",
  sel = "",
  focus,
  issues = [],
  preview,
  choices,
  tool = "Select",
  points = [],
  weights = [35, 40, 20, 5],
  full = false,
  toastTimer,
  history = [],
  index = 0,
  orient = true;
const ui = {
  arch: true,
  structure: true,
  furnished: true,
  section: false,
  xray: false,
  overlay: true,
  layers: Object.fromEntries(systems.map((k) => [k, true])),
};
const all = () => cols.flatMap((k) => p[k]),
  get = (id) => all().find((x) => x.id === id),
  current = () => get(sel),
  route = () => p.routes.find((r) => r.id === sel);
function toast(s) {
  $("#toast").hidden = false;
  $("#toast").textContent = s;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("#toast").hidden = true), 4100);
}
function popup(title, body) {
  dialog.innerHTML =
    split("<h2>" + title + "</h2>" + ib("close", "X", "Close")) + body;
  if (!dialog.open) dialog.showModal();
}
function pack() {
  return JSON.stringify({
    format: "archon-1",
    p,
    base,
    weights,
    camera: V.camera(),
    index,
  });
}
function autosave() {
  try {
    localStorage.setItem("archon.recent", pack());
  } catch {
    toast("Browser storage full. Save a project file.");
  }
}
function clear() {
  preview = choices = focus = null;
  points = [];
}
function commit(label, fn) {
  undo.push(copy(p));
  if (undo.length > 45) undo.shift();
  redo = [];
  fn();
  p.log = [...(p.log || []), label].slice(-80);
  clear();
  if (!current()) sel = "";
  if (page === "Systems") focus = clashes(p).find((i) => i.route === sel);
  dialog.close();
  render();
  autosave();
}
function load(q, b = copy(q), i = -1, a = null, w = [35, 40, 20, 5]) {
  Object.assign(ui, {
    overlay: true,
    structure: true,
    layers: Object.fromEntries(systems.map((k) => [k, true])),
  });
  p = q;
  base = b;
  index = i;
  weights = w;
  undo = [];
  redo = [];
  sel = "";
  tool = "Select";
  clear();
  page = "Model";
  ui.facade = false;
  ui.section = false;
  ui.furnished = true;
  ui.arch = true;
  full = false;
  dialog.close();
  if (a) V.move(a);
  else V.reset(p);
  render();
  autosave();
}
function changePage(t) {
  $("#toast").hidden = true;
  page = t;
  ui.facade = false;
  clear();
  sel = "";
  tool = "Select";
  ui.xray = t !== "Model";
  if (t === "Systems" && issues.length) {
    focus = issues[0];
    sel = focus.route;
  }
  render();
}
function plan(small = false) {
  let a = Math.max(p.w, p.d) / 30,
    svg =
      '<svg id="' +
      (small ? "thumb" : "drawing") +
      '" viewBox="' +
      [-a, -a, p.w + 2 * a, p.d + 2 * a].join(" ") +
      '" xmlns="http://www.w3.org/2000/svg">';
  let rect = (o, c, b = "none") =>
    '<rect data-id="' +
    o.id +
    '" x="' +
    o.x +
    '" y="' +
    o.z +
    '" width="' +
    o.w +
    '" height="' +
    o.d +
    '" fill="' +
    c +
    '" stroke="' +
    b +
    '" stroke-width=".04"/>';
  svg += rect({ x: 0, z: 0, w: p.w, d: p.d, id: "" }, "#fff", "#d7dcda");
  if (p.image && ui.overlay)
    svg +=
      '<image href="' +
      p.image +
      '" width="' +
      p.w +
      '" height="' +
      p.d +
      '" opacity=".46"/>';
  for (let r of p.rooms)
    svg +=
      rect(
        r,
        r.id === sel
          ? "#9cd8ce99"
          : r.kind === "garden"
            ? "#a7c8a777"
            : "#dcd5c344",
        "#cabfaa",
      ) +
      '<text pointer-events="none" text-anchor="middle" font-size=".28" x="' +
      (r.x + r.w / 2) +
      '" y="' +
      (r.z + r.d / 2) +
      '" fill="#465753">' +
      esc(r.kind) +
      "</text>";
  for (let r of p.walls)
    svg +=
      '<line data-id="' +
      r.id +
      '" x1="' +
      r.x +
      '" y1="' +
      r.z +
      '" x2="' +
      r.X +
      '" y2="' +
      r.Z +
      '" stroke="' +
      (sel === r.id
        ? "#10b491"
        : r.kind === "door"
          ? "#bd9869"
          : r.kind === "glass"
            ? "#86bab8"
            : "#283635") +
      '" stroke-width="' +
      r.t +
      '"/>';
  if (!small) {
    for (let r of p.blocks)
      svg += rect(r, sel === r.id ? "#006d63" : "#99877b", "#574d45");
    for (let r of p.routes)
      if (ui.layers[r.system]) {
        svg +=
          '<polyline data-id="' +
          r.id +
          '" points="' +
          r.pts.map((q) => q[0] + "," + q[2]).join(" ") +
          '" stroke="' +
          V.colors[r.system] +
          '" fill="none" stroke-width="' +
          (sel === r.id ? 0.12 : 0.075) +
          '"/>';
        r.pts.forEach(
          ([x, y, z], i) =>
            (svg +=
              '<circle data-id="' +
              r.id +
              '" data-i="' +
              i +
              '" cx="' +
              x +
              '" cy="' +
              z +
              '" r=".115" fill="' +
              V.colors[r.system] +
              '"/>'),
        );
      }
    for (let [x, z] of points)
      svg += '<circle cx="' + x + '" cy="' + z + '" r=".11" fill="#00a38c"/>';
  }
  for (const r of p.rooms)
    for (const a of r.anchors || [])
      svg +=
        '<circle cx="' +
        (r.x + r.w * a.u) +
        '" cy="' +
        (r.z + r.d * a.v) +
        '" r=".1" fill="#ce7305"><title>' +
        esc(a.kind) +
        "</title></circle>";
  return svg + "</svg>";
}
function studioTools() {
  return (
    wide("plazaMap", "Coordinate this plan", "Layers", "primary") +
    wide("plaza", "Market Square · estimates", "Layers") +
    wide("arcade", "Arcade · marked points", "House") +
    wide("generate", "Residential estimates", "Route") +
    wide("photo", p.style ? "Change reference" : "Reference image", "Eye") +
    (p.style
      ? '<button class="ref" data-a="palette"><img alt="Design reference" src="' +
        p.style.image +
        '"><span>Finishes<br>' +
        p.style.swatches.map((c) => dot(c)).join("") +
        "</span></button>"
      : "") +
    wide(
      "facade",
      ui.facade && page === "Model" ? "Show interior" : "Exterior concept",
      "House",
    )
  );
}
function roomDiagram(rooms) {
  const old = p.rooms;
  try {
    p.rooms = rooms;
    return plan(true);
  } finally {
    p.rooms = old;
  }
}
function serviceDialog() {
  if (p.unscaled) return scale();
  if (!p.rooms.length)
    return popup(
      "Room boundaries needed",
      "<p>No enclosed room zones were found. Use Room to draw opposite corners for each space first.</p>" +
        wide("PlanGo", "Open plan", "Pencil", "primary"),
    );
  const rooms = suggest(p);
  const preserve = p.routes
    .filter((r) => !r.auto || r.locked || r.origin === "Manual")
    .map((r) => r.system);
  popup(
    "Design all services",
    "<p>Check room uses inferred from size and position. * marks an approximate zone inside an irregular space. Utility, bath and kitchen receive water and drainage. Power and air serve indoor rooms. Data serves living, dining, utility and bedrooms.</p>" +
      '<div class="roomreview"><div>' +
      roomDiagram(rooms) +
      "</div><div>" +
      rooms
        .map(
          (r, i) =>
            "<label>" +
            r.id +
            (r.irregular ? "*" : "") +
            " · " +
            num(r.w * r.d) +
            " m² " +
            (r.origin === "Inferred" ? "· suggested" : "") +
            select("use" + i, kinds, r.kind) +
            "</label>",
        )
        .join("") +
      "</div></div>" +
      "<label>Estimated service entry and drain outlet side" +
      select(
        "side",
        ["West", "East", "North", "South"],
        p.layout?.side || "West",
      ) +
      "</label>" +
      "<p>Room points and service heights are assumptions. Routing allows wall crossings except where you mark a barrier. Confirm all penetrations and structure.</p>" +
      (preserve.length
        ? "<p>Existing manual or locked systems stay unchanged. " +
          esc([...new Set(preserve)].join(", ")) +
          "</p>"
        : "") +
      "<p>Replaces unlocked generated runs and sets the direct layout as the Review baseline.</p>" +
      wide("runDesign", "Generate layout", "Route", "primary"),
  );
  const thumb = $("#thumb");
  thumb
    .querySelectorAll("text")
    .forEach((el, i) => (el.textContent = rooms[i].id));
}
async function generate() {
  const next = copy(p);
  next.rooms = suggest(p);
  next.rooms.forEach((r, i) => {
    if (val("use" + i) !== r.kind) r.origin = "Manual";
    r.kind = val("use" + i);
  });
  const side = val("side");
  popup(
    "Routing services",
    "<p>Checking geometry, clearances and drainage gradients…</p>",
  );
  await new Promise((resolve) => setTimeout(resolve, 60));
  if (!dialog.open) return;
  let solution;
  try {
    solution = design(next, side, weights);
  } catch (e) {
    dialog.close();
    throw e;
  }
  const { routes, baseline, meta } = solution;
  next.routes = routes;
  next.layout = meta;
  commit("Generated service trees", () => {
    p = next;
    base = copy(baseline);
  });
  ui.arch = true;
  ui.furnished = true;
  ui.structure = true;
  for (let k of systems) ui.layers[k] = true;
  changePage("Systems");
  V.reset(p);
  summaryDialog();
}
function summaryDialog() {
  let mta = p.layout;
  popup(
    "Service review",
    systems
      .map((k) => {
        const runs = p.routes.filter((r) => r.system === k);
        return stat(
          dot(V.colors[k]) + names[k],
          runs.length +
            " runs · " +
            m(runs.reduce((s, r) => s + measure(p, r).length, 0)),
        );
      })
      .join("") +
      box(
        stat("Modeled issues", clashes(p).length) +
          stat("Estimated PKR", money(metrics(p).cost)),
      ) +
      (mta?.missing.length
        ? '<p class="danger">Unserved at generation · ' +
          esc(mta.missing.join(", ")) +
          "</p>"
        : "") +
      (mta?.skipped.length
        ? "<p>Kept existing systems · " + esc(mta.skipped.join(", ")) + "</p>"
        : "") +
      '<p>Proposed points in metres, X / elevation / Z. Select any connection to edit its vertices.</p><div class="list">' +
      p.routes
        .filter((r) => r.auto)
        .map((r) =>
          stat(
            esc(r.id) + " · " + esc(r.room) + " · " + names[r.system],
            (r.system === "drain" ? r.pts[0] : r.pts.at(-1))
              .map(num)
              .join(" / "),
          ),
        )
        .join("") +
      "</div>" +
      wide("close", "Inspect in 3D", "Box", "primary"),
  );
}
let reference;
function palette(ref) {
  reference = ref;
  popup(
    "Reference finishes",
    '<img style="width:100%;height:180px;object-fit:contain;background:#eeeae5;border-radius:9px" src="' +
      ref.image +
      '"><p>ARCHON samples colors from your image. Adjust the swatches to guide the 3D model. The plan controls geometry.</p>' +
      grid(
        ["Walls", "Floor", "Trim", "Furniture", "Textiles", "Roof"]
          .map((t, i) =>
            field(
              "tone" + i,
              t,
              ref.tones?.[i] || ref.swatches[[4, 2, 0, 1, 3, 0][i]],
              "color",
            ),
          )
          .join(""),
      ) +
      "<p>The project includes a small reference image. Changes affect finishes only.</p>" +
      wide("applyPhoto", "Apply finishes", "Check", "primary") +
      wide("photo", "Choose another image", "Upload"),
  );
}
function loadPhoto() {
  let f = $("#file");
  f.value = "";
  f.accept = ".jpg,.jpeg,.webp,.png";
  f.onchange = async () => {
    try {
      if (f.files.length) palette(await samplePhoto(f.files[0]));
    } catch (e) {
      dialog.close();
      toast(e.message);
    }
  };
  f.click();
}

function home() {
  return (
    split("<h2>Floor plan</h2>" + ib("import", "Upload", "Import drawing")) +
    btn("projects", esc(p.name), "FileText", "choice") +
    '<button class="thumb" data-a="Plan">' +
    plan(true) +
    "</button>" +
    box(
      stat(dot("#00836c") + "Walls", p.walls.length) +
        stat(dot("#00836c") + "Room zones", p.rooms.length) +
        stat(
          dot(p.unscaled ? "#df9223" : "#00836c") + "Width",
          p.unscaled ? "Unverified" : m(p.w),
        ) +
        stat(dot("#cc8733") + "Open issues", issues.length),
    ) +
    studioTools() +
    wide("Plan", "Edit floor plan", "Pencil") +
    wide("import", "Import drawing", "Upload") +
    "<hr>" +
    toggle("furnished", "Furniture", ui.furnished) +
    toggle("section", "Cutaway", ui.section) +
    wide("settings", "Materials & scale", "Settings")
  );
}
function layers() {
  return (
    '<h3 class="row">' +
    icon("Layers") +
    "Layers</h3><hr>" +
    toggle("arch", "Architecture", ui.arch) +
    toggle("structure", "Structure", ui.structure) +
    toggle("xray", "X-ray", ui.xray) +
    "<hr>" +
    systems
      .map((k) => toggle(k, dot(V.colors[k]) + names[k], ui.layers[k]))
      .join("") +
    wide("generate", "Auto design", "Route") +
    wide("coverage", "Coverage", "Layers") +
    wide("study", "Simulation", "SlidersHorizontal") +
    "<hr><h4>Connections</h4>" +
    p.routes
      .map((r) =>
        btn(
          "pick:" + r.id,
          dot(V.colors[r.system]) + r.id + " · " + m(measure(p, r).length),
          "",
          "choice " + (sel === r.id ? "selected" : ""),
        ),
      )
      .join("") +
    wide("Plan", "Draw & edit", "Pencil") +
    wide("addBlock", "Add obstacle", "Plus") +
    wide("settings", "Assumptions", "Settings") +
    wide("batch", "Resolve eligible", "Route") +
    wide("network", "Network graph", "Layers")
  );
}
function inspection() {
  let r = route(),
    out =
      '<h3 class="row">' +
      icon("Focus") +
      (focus ? "Clash " + focus.id : "Coordination") +
      '<span class="spacer"></span>' +
      (focus ? ib("dismiss", "X", "Back to issues") : "") +
      "</h3>";
  if (p.layout?.missing.length)
    out +=
      '<p class="danger">' +
      p.layout.missing.length +
      " unserved at generation. See Coverage.</p>";
  if (focus)
    out +=
      '<canvas width="420" height="271" id="mini"></canvas><h3>' +
      esc(focus.type) +
      " · " +
      focus.route +
      " / " +
      focus.other +
      "</h3><p>" +
      esc(focus.detail) +
      "</p><small>XYZ in metres · " +
      focus.point.map(num).join(" / ") +
      "</small>" +
      wide("focus", "Inspect in 3D", "Focus");
  if (r)
    out +=
      box(
        stat(names[r.system] + " · " + r.id, m(measure(p, r).length)) +
          stat("Estimated PKR", money(measure(p, r).cost)) +
          grid(
            btn("edit", "Edit", "Pencil") +
              btn("lock", r.locked ? "Unlock" : "Lock"),
          ),
      ) +
      (r.locked
        ? "<p>Locked connection</p>"
        : wide("options", "Find alternate route", "Route", "primary"));
  if (!focus)
    out +=
      "<hr><h4>" +
      issues.length +
      " open issues</h4>" +
      issues
        .map((a, i) =>
          btn(
            "clash:" + i,
            a.route + " / " + a.other + " · " + a.type,
            "TriangleAlert",
            "choice danger",
          ),
        )
        .join("") +
      "<p>" +
      (issues.length
        ? "Select a conflict to inspect its location."
        : "No modeled clashes. Verify penetrations, dimensions and endpoint assumptions.") +
      "</p>";
  return out + wide("cost", "Quantities & rates", "SlidersHorizontal");
}
function optimization() {
  let r = route();
  return (
    split(
      "<h3>Route options · " + r.id + "</h3>" + ib("dismiss", "X", "Cancel"),
    ) +
    "<p>Current run · " +
    m(measure(p, r).length) +
    " · PKR " +
    money(measure(p, r).cost) +
    "</p>" +
    ["Length", "Cost", "Bends", "Change"]
      .map(
        (t, i) =>
          '<label class="split">' +
          t +
          " " +
          weights[i] +
          '<input type=range min=0 max=100 data-weight="' +
          i +
          '" value="' +
          weights[i] +
          '"></label>',
      )
      .join("") +
    "<hr>" +
    (choices.length
      ? choices
          .map(
            (a, i) =>
              '<button class="choice ' +
              (a === preview ? "selected" : "") +
              '" data-a="preview:' +
              i +
              '"><span>' +
              (i ? "Option " + (i + 1) : "Recommended") +
              " · " +
              m(a.length) +
              "<small>" +
              a.bends +
              " bends · PKR " +
              money(a.cost) +
              " · " +
              (a.pareto ? "Pareto" : "Feasible") +
              "</small><small>" +
              a.pts
                .slice(1, -1)
                .map((q) => q.map(num).join("/"))
                .join(" → ") +
              "</small></span>" +
              (preview === a ? icon("Check") : "") +
              "</button>",
          )
          .join("") +
        "<p>Lowest weighted penalty ranks first. Green previews the selected run. Costs use sample rates.</p>" +
        wide("apply", "Apply correction", "Check", "primary")
      : "<p>No feasible alternative found in the search. Review endpoints, clearance and locked geometry.</p>") +
    wide("dismiss", "Cancel preview")
  );
}
function comparison() {
  let a = metrics(base),
    b = metrics(p);
  return (
    '<div style="left:50%;height:100%;border-left:2px solid white"></div><span class="pill">Baseline</span><span class="pill" style="left:52%">Current design</span><div class="compare">' +
    [
      ["Total length", a.length, b.length, " m"],
      ["Bends", a.bends, b.bends, ""],
      ["Open issues", clashes(base).length, issues.length, ""],
      ["Estimate", a.cost, b.cost, " PKR"],
    ]
      .map(
        ([t, x, y, u]) =>
          "<div><b>" +
          t +
          "</b><p>" +
          num(x) +
          " → " +
          num(y) +
          u +
          "</p>" +
          [x, y]
            .map(
              (v) =>
                '<div class="track"><div style="width:' +
                (v / Math.max(x, y, 0.01)) * 100 +
                '%"></div></div>',
            )
            .join("") +
          "</div>",
      )
      .join("") +
    '<div><small class="warn">Engineering review required</small>' +
    wide("export", "Export review", "Download", "primary") +
    "</div></div>"
  );
}
function editor() {
  return (
    "<h2>Plan editor</h2><p>" +
    esc(
      p.notes ||
        "Select an object or draw with two clicks. Coordinates snap to 0.1 m.",
    ) +
    "</p>" +
    wide(
      "scale",
      p.unscaled ? "Confirm scale" : m(p.w) + " × " + m(p.d),
      "Ruler",
      p.unscaled ? "primary" : "",
    ) +
    wide("plazaMap", "Coordinate this plan", "Layers", "primary") +
    wide("generate", "Residential estimates", "Route") +
    (p.image ? toggle("overlay", "Drawing overlay", ui.overlay) : "") +
    "<hr>" +
    grid(
      [
        "Select",
        "Measure",
        "Wall",
        "Door",
        "Glass",
        "Room",
        "Beam",
        "Column",
        ...systems,
      ]
        .map((t) =>
          btn("tool:" + t, names[t] || t, "", tool === t ? "active" : ""),
        )
        .join(""),
    ) +
    '<p style="margin-top:14px">' +
    (tool === "Select"
      ? "Click a shape to edit its properties."
      : points.length
        ? "Click the second point."
        : "Click the first point.") +
    "</p>" +
    wide("Model", "View 3D model", "Box", "primary") +
    wide("Systems", "Check systems", "Route") +
    wide("import", "Import drawing", "Upload")
  );
}
function render() {
  V.quality(
    { Low: 0.75, Medium: 1, High: 1.5, Presentation: 2 }[p.quality] || 1,
  );
  issues = clashes(p);
  let M = page === "Model",
    D = page === "Plan",
    C = page === "Review",
    S = page === "Systems",
    summary = metrics(p);
  $("header").innerHTML =
    row(
      '<div class="brand row"><svg width="33" height="29" viewBox="0 0 36 30"><path fill="#006d63" d="M0 28L15 2H22L36 28H27L18 10L8 28Z"/></svg><strong>ARCHON</strong></div>' +
        btn(
          "projects",
          esc(p.name.slice(0, 23)) + " " + icon("ChevronDown", 13),
          "",
          "flat",
        ),
    ) +
    "<nav>" +
    ["Model", "Systems", "Review"]
      .map((t) =>
        btn(t, t, "", t === page || (D && t === "Model") ? "active" : ""),
      )
      .join("") +
    "</nav>" +
    row(
      ib("undo", "Undo2", "Undo") +
        ib("redo", "Redo2", "Redo") +
        ib("save", "Save", "Save project") +
        btn("export", "Export", "Download") +
        '<div class="avatar">AI</div>',
    );
  $("#left").innerHTML = full || C ? "" : M ? home() : D ? editor() : layers();
  $("#left").className = S ? "slim" : "";
  $("#right").innerHTML =
    S && !full ? (choices ? optimization() : inspection()) : "";
  $("#plan").className = D ? "" : "off";
  $("#plan").innerHTML = D ? plan() : "";
  $("#model").style.visibility = D ? "hidden" : "visible";
  $("#hud").innerHTML = C
    ? comparison()
    : D
      ? ""
      : '<button class="pill" data-a="Plan">' +
        icon("Box") +
        (M ? (ui.facade ? "Exterior concept" : "3D model") : "Systems") +
        "</button>" +
        (S && focus && !preview
          ? btn("focus", focus.id, "", "pin").replace(
              "<button",
              '<button id="pin"',
            )
          : "") +
        '<div class="bar">' +
        btn("reset", "Orbit", "Rotate3d") +
        btn("top", "Top", "Grid2x2") +
        btn("walk", "Walk", "Move3d") +
        btn("section", "Section", "Scan", ui.section ? "on" : "") +
        "<i></i>" +
        ib("out", "Minus", "Zoom out") +
        ib("in", "Plus", "Zoom in") +
        ib("full", "Maximize", "Presentation mode") +
        "</div>";
  $("footer").innerHTML =
    dot("#08786e") +
    ' Offline studio · Concept only <span class="hide"> &nbsp; / &nbsp; ' +
    (p.unscaled
      ? "Scale unverified"
      : m(summary.length) + " · PKR " + money(summary.cost) + " sample") +
    '</span><span class="spacer"></span>' +
    btn("cost", "Quantities", "SlidersHorizontal", "flat") +
    btn("assistant", "Assistant", "MessagesSquare", "flat") +
    ib("projects", "Folder", "Projects");
  if (!D)
    V.refresh(p, {
      ...ui,
      issues,
      sel,
      focus,
      preview,
      base,
      before: clashes(base),
      facade: M && ui.facade,
      systems: !M,
      compare: C,
      xray: C || (S && ui.xray),
    });
}

const val = (id) => $("#" + id).value,
  read = (id, min = -100, max = 200) => {
    let v = Number(val(id));
    if (!val(id).trim() || !Number.isFinite(v) || v < min || v > max)
      throw Error("Enter " + min + " to " + max + " in " + id);
    return v;
  };
function edit(o) {
  if (!o) return;
  sel = o.id;
  let fields = Object.keys(o).filter((k) =>
    ["x", "z", "y", "w", "h", "d", "X", "Z", "t", "radius"].includes(k),
  );
  let kind = o.pts
    ? systems
    : p.rooms.includes(o)
      ? kinds
      : p.blocks.includes(o)
        ? ["beam", "column"]
        : ["wall", "window", "glass", "door"];
  popup(
    "Edit " + o.id,
    "<p>All distances in metres. Axis Y is elevation.</p>" +
      select("kind", kind, o.system || o.kind) +
      grid(
        fields
          .map((k) =>
            field(
              "f" + k,
              {
                X: "End X",
                Z: "End Z",
                w: "Width",
                d: "Depth",
                h: "Height",
                t: "Thickness",
                radius: "Radius",
              }[k] || k.toUpperCase(),
              num(o[k]),
            ),
          )
          .join(""),
      ) +
      (o.pts
        ? '<p>Source to destination · one X, Y, Z point per line</p><textarea rows="5" id="path">' +
          o.pts.map((q) => q.join(", ")).join("\n") +
          "</textarea>"
        : p.walls.includes(o)
          ? toggle("solid", "Block routing through this wall", o.solid)
          : "") +
      (o.locked
        ? wide("lock", "Unlock to edit")
        : wide("update", "Save changes", "Check", "primary") +
          wide("delete", "Delete component", "Trash2", "danger")) +
      '<p id="err"></p>',
  );
  $("#kind").onchange = () => {};
  dialog.querySelector(
    '[data-a="' + (o.locked ? "lock" : "update") + '"]',
  ).onclick = (e) => {
    if (o.locked) return;
    e.stopPropagation();
    try {
      let r = copy(o);
      for (let k of fields)
        r[k] = read(
          "f" + k,
          ["h", "w", "t", "radius", "d"].includes(k) ? 0.005 : -100,
        );
      if (o.pts) {
        r.system = val("kind");
        r.pts = val("path")
          .trim()
          .split("\n")
          .map((s) => s.split(",").map((t) => (t.trim() ? Number(t) : NaN)));
        if (
          r.pts.length < 2 ||
          r.pts.length > 200 ||
          r.pts.some(
            (q) =>
              q.length !== 3 ||
              q.some((x) => !isFinite(x) || Math.abs(x) > 300),
          )
        )
          throw Error("Provide at least two valid X, Y, Z points.");
      } else r.kind = val("kind");
      if ($("#solid")) r.solid = $("#solid").checked;
      if (r.X != null && r.X === r.x && r.Z === r.z)
        throw Error("Wall needs two distinct endpoints.");
      r.origin = "Manual";
      commit("Edited " + sel, () => Object.assign(o, r));
    } catch (e) {
      $("#err").textContent = e.message;
    }
  };
}
function pick(id) {
  let o = get(id);
  if (!o) return;
  if (page === "Systems" && o.pts) {
    clear();
    sel = id;
    focus = issues.find((i) => i.route === id);
    render();
  } else edit(o);
}
let lastDrawing;
function scale() {
  const fresh = p.unscaled && p.image;
  const openings = p.walls.filter((w) => w.opening);
  let markers = copy(p.marks || []);
  const types = [...devices, "Column", "Ignore"];
  const review = fresh
    ? '<div class="readgrid"><div><div id="sheet"></div><div class="measure"><label>Known span (m)<input type="number" min="0" step="any" id="spanM" placeholder="e.g. 4.5"></label><button type="button" id="pickSpan">Pick two points</button></div><small id="spanNote">Optional · measure a known dimension across the drawing.</small><div id="widthCheck" hidden><strong id="scaleAlert"></strong> <button type="button" id="restoreScale">Use detected width</button></div><label>Click drawing to add a point' +
      select("addType", ["Inspect", ...devices, "Column"], "Inspect") +
      '</label><small id="feedback">Select a numbered point to reposition it. Click again to place.</small></div><div class="findings">' +
      "<h4>Room labels · " +
      p.rooms.length +
      "</h4>" +
      p.rooms
        .map(
          (r, i) =>
            "<label>" +
            r.id +
            '<small id="size' +
            i +
            '"></small>' +
            (r.irregular ? " · partial" : "") +
            " · " +
            esc(r.origin || "Check use") +
            select("class" + i, kinds, r.kind) +
            "</label>",
        )
        .join("") +
      "<h4>Wall gaps · " +
      openings.length +
      "</h4>" +
      openings
        .map(
          (o, i) =>
            "<label>" +
            o.id +
            " · " +
            esc(o.basis || "Geometry estimate") +
            '<small id="spanGap' +
            i +
            '"></small>' +
            select("gap" + i, ["door", "window", "wall", "Open"], o.kind) +
            "</label>",
        )
        .join("") +
      '<h4>Fixture & column candidates</h4><div id="markList"></div></div></div>'
    : "";

  popup(
    "Calibrate drawing",
    (fresh
      ? "<p>" +
        (p.readFailed
          ? "OCR unavailable. Review room uses manually. "
          : p.widthHint
            ? "Sheet width detected. Confirm the value before continuing. "
            : "Enter the full sheet width including margins. ") +
        "Check proposed locations. OCR scores refer to text only.</p>"
      : "<p>Use full width including margins. Elevations stay fixed.</p>") +
      (fresh && p.pages > 1 && lastDrawing
        ? "<label>PDF page" +
          select(
            "sheetPage",
            Array.from({ length: p.pages }, (_, i) => i + 1),
            p.pageNo,
          ) +
          "</label>"
        : "") +
      review +
      field(
        "width",
        "Full width (m)",
        fresh && p.widthHint ? p.widthHint : p.w,
      ) +
      wide("resize", "Confirm scale", "Ruler", "primary") +
      (p.rooms.length
        ? wide("resizePlaza", "Confirm & coordinate marked points", "Layers") +
          wide("resizeDesign", "Residential estimates", "Route")
        : ""),
  );
  if (!fresh) return;
  if ($("#sheetPage"))
    $("#sheetPage").onchange = () => lastDrawing(Number(val("sheetPage")));
  let moving = -1,
    measuring = false,
    points = [];
  const dimensions = () => {
    const ratio = Number(val("width")) / p.w;
    p.rooms.forEach(
      (r, i) =>
        ($("#size" + i).textContent =
          " · " +
          (r.w * ratio).toFixed(2) +
          " × " +
          (r.d * ratio).toFixed(2) +
          " m"),
    );
    openings.forEach(
      (o, i) =>
        ($("#spanGap" + i).textContent =
          " · " +
          (Math.hypot(o.X - o.x, o.Z - o.z) * ratio).toFixed(2) +
          " m centre span"),
    );
  };
  const checkScale = () => {
    const delta = Math.abs(Number(val("width")) / p.widthHint - 1);
    $("#widthCheck").hidden = !(p.widthHint > 0 && delta > 0.01);
    if (!$("#widthCheck").hidden)
      $("#scaleAlert").textContent =
        "Check scale · " +
        (100 * delta).toFixed(1) +
        "% difference from detected " +
        p.widthHint +
        " m.";
  };
  $("#restoreScale").onclick = () => {
    $("#width").value = p.widthHint;
    $("#width").oninput();
    $("#spanNote").textContent = "Detected width restored.";
  };
  dimensions();
  $("#width").oninput = () => {
    points = [];
    measuring = false;
    $("#spanNote").textContent = "Manual sheet width";
    dimensions();
    checkScale();
    draw();
  };
  $("#pickSpan").onclick = () => {
    if (!(Number(val("spanM")) > 0)) {
      $("#spanNote").textContent = "Enter the known length first.";
      return;
    }
    points = [];
    moving = -1;
    measuring = true;
    draw();
    $("#spanNote").textContent = "Click the first end of the known dimension.";
  };
  $("#spanM").oninput = () => {
    if (measuring || points.length) {
      points = [];
      measuring = false;
      $("#spanNote").textContent =
        "Pick both points again to change the scale.";
      draw();
    }
  };

  function draw() {
    const sheet = $("#sheet");
    sheet.innerHTML =
      '<svg viewBox="0 0 ' +
      p.w +
      " " +
      p.d +
      '"><image width="' +
      p.w +
      '" height="' +
      p.d +
      '" href="' +
      p.image +
      '"/>' +
      p.walls
        .filter((o) => !o.opening)
        .map(
          (o) =>
            `<line pointer-events="none" x1="${o.x}" y1="${o.z}" x2="${o.X}" y2="${o.Z}" stroke="#1b83d8" opacity=".85" stroke-width=".035"/>`,
        )
        .join("") +
      p.rooms
        .map(
          (r) =>
            '<rect x="' +
            r.x +
            '" y="' +
            r.z +
            '" width="' +
            r.w +
            '" height="' +
            r.d +
            '" fill="#08927612" stroke="#007864" stroke-width=".024"/><text x="' +
            (r.x + 0.08) +
            '" y="' +
            (r.z + 0.25) +
            '">' +
            r.id +
            "</text>",
        )
        .join("") +
      openings
        .map(
          (o) =>
            '<line x1="' +
            o.x +
            '" x2="' +
            o.X +
            '" y1="' +
            o.z +
            '" y2="' +
            o.Z +
            '" stroke="#c47410" stroke-width=".07"/><text x="' +
            (o.x + o.X) / 2 +
            '" y="' +
            ((o.z + o.Z) / 2 - 0.08) +
            '">' +
            o.id +
            "</text>",
        )
        .join("") +
      markers
        .map((m, i) =>
          m.kind === "Ignore"
            ? ""
            : '<g data-mark="' +
              i +
              '"><circle cx="' +
              m.x +
              '" cy="' +
              m.z +
              '" r=".17" fill="' +
              (moving === i ? "#ba5d13" : "#035f59") +
              '"/><text x="' +
              m.x +
              '" y="' +
              (m.z + 0.061) +
              '" text-anchor="middle" style="fill:white">' +
              (i + 1) +
              "</text></g>",
        )
        .join("") +
      (points.length === 2
        ? `<line x1="${points[0].x}" y1="${points[0].y}" x2="${points[1].x}" y2="${points[1].y}" stroke="#bc3363" stroke-width=".045"/>`
        : "") +
      points
        .map(
          (pt) => `<circle cx="${pt.x}" cy="${pt.y}" r=".08" fill="#bc3363"/>`,
        )
        .join("") +
      "</svg>";
    $("#markList").innerHTML = markers
      .map(
        (m, i) =>
          "<label>" +
          (i + 1) +
          " · " +
          esc(m.room) +
          " · " +
          esc(m.source) +
          select("mark" + i, types, m.kind) +
          "</label>",
      )
      .join("");
    $("#markList").onchange = (e) => {
      markers[+e.target.id.slice(4)].kind = e.target.value;
      draw();
    };
    sheet.onclick = (e) => {
      const g = e.target.closest("[data-mark]");
      if (g && !measuring && moving < 0) {
        moving = +g.dataset.mark;
        $("#feedback").textContent =
          "Click a room to move point " + (moving + 1);
        draw();
        return;
      }
      const svg = sheet.querySelector("svg"),
        pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(
          svg.getScreenCTM().inverse(),
        );
      if (measuring) {
        if (pt.x < 0 || pt.y < 0 || pt.x > p.w || pt.y > p.d) return;
        points.push(pt);
        $("#spanNote").textContent = "Click the second end.";
        if (points.length === 2) {
          try {
            const width = calibratedWidth(p.w, ...points, Number(val("spanM")));
            $("#width").value = width;
            dimensions();
            checkScale();
            measuring = false;
            $("#spanNote").textContent =
              "Measured sheet · " +
              width.toFixed(3) +
              " × " +
              ((width * p.d) / p.w).toFixed(3) +
              " m. Check room dimensions.";
          } catch (e) {
            points = [];
            $("#spanNote").textContent = e.message + " Try again.";
          }
        }
        draw();
        return;
      }
      const room = within(p.rooms, pt.x, pt.y);
      if (!room) {
        $("#feedback").textContent = "Choose a position inside a shaded room.";
        return;
      }
      const kind = moving >= 0 ? markers[moving].kind : val("addType");
      if (kind === "Inspect" || (markers.length >= 300 && moving < 0)) return;
      const i = moving >= 0 ? moving : markers.length;
      markers[i] = {
        kind,
        x: pt.x,
        z: pt.y,
        room: room.id,
        source: "Manual",
        size: markers[i]?.size || 0,
      };
      moving = -1;
      draw();
      $("#feedback").textContent = "Updated point " + (i + 1);
      $("#mark" + i).scrollIntoView({ block: "nearest" });
    };
  }
  draw();
  dialog.review = () => {
    if (measuring)
      throw Error("Finish picking a span or enter the full width.");
    if (points.length === 2)
      p.calibration = {
        metres: Number(val("spanM")),
        fraction: points.map((q) => [q.x / p.w, q.y / p.d]),
      };
    p.rooms.forEach((r, i) => {
      if (r.kind !== val("class" + i)) {
        r.kind = val("class" + i);
        r.origin = "Manual";
      }
    });
    openings.forEach((o, i) => (o.kind = val("gap" + i)));
    p.walls = p.walls.filter((o) => o.kind !== "Open");
    p.marks = markers.filter((m) => m.kind !== "Ignore");
  };
}
function settings() {
  popup(
    "Model settings",
    grid(
      field("name", "Project", p.name, "text") +
        field("height", "Ceiling (m)", p.h) +
        field("clear", "Clearance (m)", p.clear) +
        field("slope", "Min. drain fall (m/m)", p.slope) +
        field("floor", "Floor", p.floor, "color") +
        field("color", "Walls", p.color, "color") +
        field("marla", "ft² per marla", p.marla || 225) +
        "<label>Exterior roof" +
        select("roofType", ["Flat", "Terrace", "Gable"], p.roofType || "Flat") +
        "</label>" +
        "<label>Resolution" +
        select(
          "quality",
          ["Low", "Medium", "High", "Presentation"],
          p.quality || "Medium",
        ) +
        "</label>",
    ) +
      "<p>Walls allow penetrations unless marked as barriers. Confirm structure and endpoints manually. No code compliance check.</p>" +
      wide("set", "Update settings", "Check", "primary") +
      wide("scale", "Calibrate plan", "Ruler"),
  );
}
function costs() {
  let a = metrics(base),
    b = metrics(p),
    area = p.w * p.d,
    ft = area * 10.76391;
  popup(
    "Quantities & assumptions",
    "<p>PKR sample rates for illustration. No market verification. Material includes bend allowances. Labour is per metre.</p>" +
      box(
        stat(
          "Sheet footprint",
          num(area) +
            " m² · " +
            money(ft) +
            " ft² · " +
            num(ft / (p.marla || 225)) +
            " marla",
        ) +
          stat(
            "Materials + labour",
            money(b.material) + " + " + money(b.labour) + " PKR",
          ) +
          stat(
            "Baseline → current",
            money(a.cost) + " → " + money(b.cost) + " PKR",
          ) +
          stat(
            "Modeled carbon",
            b.carbon == null ? "Missing factors" : num(b.carbon) + " kg CO₂e",
          ),
      ) +
      p.routes
        .map((r) =>
          stat(
            dot(V.colors[r.system]) + r.id + " · " + names[r.system],
            m(measure(p, r).length) +
              " · " +
              measure(p, r).bends +
              " bends · PKR " +
              money(measure(p, r).cost),
          ),
        )
        .join("") +
      "<hr>" +
      grid(
        field("labour", "Labour / m", p.labour) +
          field("fitting", "Fitting / bend", p.fitting) +
          systems
            .map(
              (k) =>
                field("rate" + k, names[k] + " / m", p.rates[k]) +
                field("ef" + k, "kg CO₂e / m (optional)", p.carbon[k] ?? ""),
            )
            .join(""),
      ) +
      field(
        "source",
        "Rate and factor source, region, date",
        p.source || "Illustrative only · Pakistan · undated",
        "text",
      ) +
      wide("rates", "Update estimates", "Check", "primary"),
  );
}
function projects() {
  popup(
    "Projects",
    "<p>Save your current design before opening another project.</p>" +
      [0, 1, 2]
        .map((i) =>
          btn(
            "demo:" + i,
            demo(i).name +
              "<small>" +
              ["Courtyard residence", "25 × 45 ft", "Locked & trapped routes"][
                i
              ] +
              "</small>",
            "House",
            "choice",
          ),
        )
        .join("") +
      grid(
        btn("new", "New plan", "Plus") +
          btn("import", "Import drawing", "Upload") +
          btn("open", "Open JSON", "Folder") +
          btn("save", "Save as JSON", "Save") +
          btn("recent", "Recover autosave", "RotateCcw") +
          btn("checkpoint", "Use as baseline", "Check") +
          btn("restore", "Restore baseline", "Undo2") +
          btn("resetDemo", "Reset demo", "RotateCcw"),
      ) +
      "<hr><h4>Recent changes</h4>" +
      [...(p.log || [])]
        .reverse()
        .slice(0, 12)
        .map((s) => "<p>" + esc(s) + "</p>")
        .join(""),
  );
}
function save(name, url) {
  let a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
}
function validate(q) {
  if (
    !q ||
    !/^#[a-f0-9]{6}$/i.test(q.color) ||
    !/^#[a-f0-9]{6}$/i.test(q.floor) ||
    typeof q.name !== "string" ||
    !q.rates ||
    !q.carbon ||
    ![
      q.w,
      q.d,
      q.h,
      q.clear,
      q.slope,
      q.fitting,
      q.labour,
      ...systems.map((k) => q.rates[k]),
    ].every((x) => Number.isFinite(x) && x >= 0) ||
    Math.min(q.w, q.d, q.h) < 0.1 ||
    Math.max(q.w, q.d, q.h) > 200
  )
    throw Error("Invalid project values");
  let ids = new Set();
  for (let k of cols) {
    if (!Array.isArray(q[k]) || q[k].length > 1000) throw Error("Invalid " + k);
    for (let o of q[k]) {
      if (
        (k === "rooms" && !kinds.includes(o.kind)) ||
        (k === "walls" &&
          !["wall", "window", "glass", "door"].includes(o.kind)) ||
        (k === "blocks" && !["beam", "column"].includes(o.kind))
      )
        throw Error("Invalid type");
      if (
        !/^[a-zA-Z0-9_-]{1,36}$/.test(o.id) ||
        ids.has(o.id) ||
        typeof o.id !== "string"
      )
        throw Error("Invalid identifier");
      ids.add(o.id);
      let a = {
        walls: ["x", "z", "X", "Z", "t"],
        rooms: ["x", "z", "w", "d"],
        blocks: ["x", "y", "z", "w", "h", "d"],
        routes: ["radius"],
      }[k];
      if (
        a.some((t) => !Number.isFinite(o[t]) || Math.abs(o[t]) > 500) ||
        (k === "routes" &&
          (!systems.includes(o.system) ||
            o.pts.length < 2 ||
            o.pts.length > 200 ||
            o.pts.some((v) => v.length !== 3 || !v.every(Number.isFinite))))
      )
        throw Error("Invalid component");
    }
  }
  if (
    q.marks &&
    (!Array.isArray(q.marks) ||
      q.marks.length > 300 ||
      q.marks.some((m) => ![m.x, m.z, m.size].every(Number.isFinite)))
  )
    throw Error("Invalid markers");
  for (const room of q.rooms)
    if (
      room.anchors &&
      (!Array.isArray(room.anchors) ||
        room.anchors.length > 300 ||
        room.anchors.some(
          (a) =>
            !devices.includes(a.kind) ||
            ![a.u, a.v].every((v) => Number.isFinite(v) && v >= 0 && v <= 1),
        ))
    )
      throw Error("Invalid fixture positions");
  if (q.coordination) {
    const a = q.coordination;
    if (
      !Number.isInteger(a.floors) ||
      a.floors < 1 ||
      a.floors > 30 ||
      !Number.isInteger(a.rain) ||
      a.rain < 0 ||
      a.rain > 80 ||
      !Number.isInteger(a.conductors) ||
      a.conductors < 3 ||
      a.conductors > 12 ||
      !a.rates ||
      !Object.values(a.rates).every(Number.isFinite) ||
      !a.edits ||
      !a.areas ||
      !a.changes ||
      Object.values(a.plates || {}).some((plate) =>
        [...plate.rooms, ...plate.walls, ...plate.blocks].some(
          (o) => !/^[-a-zA-Z0-9_]+$/.test(o.id),
        ),
      )
    )
      throw Error("Invalid coordination settings");
  }
  if (q.image && !/^data:image\/png;base64,[a-zA-Z0-9+/=]+$/.test(q.image))
    throw Error("Invalid image");
  if (
    q.style &&
    (!/^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(q.style.image) ||
      ![q.style.tones, q.style.swatches].every(
        (a) =>
          Array.isArray(a) &&
          a.length === 6 &&
          a.every((c) => /^#[a-f0-9]{6}$/i.test(c)),
      ))
  )
    throw Error("Invalid reference");
  if (
    q.layout &&
    (!Array.isArray(q.layout.missing) || !Array.isArray(q.layout.skipped))
  )
    throw Error("Invalid layout");
  if (
    q.demands &&
    Object.values(q.demands).some((n) => !Number.isFinite(n) || n <= 0)
  )
    throw Error("Invalid demands");
  if (q.log && !Array.isArray(q.log)) throw Error("Invalid history");
  clashes(q);
}
function reopen(t) {
  let a = JSON.parse(t);
  if (a.format !== "archon-1") throw Error("Choose an ARCHON project");
  validate(a.p);
  validate(a.base);
  if (
    ![-1, 0, 1, 2].includes(a.index) ||
    a.weights.length !== 4 ||
    !a.weights.every(Number.isFinite) ||
    a.camera.length !== 2 ||
    a.camera.some((q) => q.length !== 3 || !q.every(Number.isFinite))
  )
    throw Error("Invalid preferences");
  load(a.p, a.base, a.index, a.camera, a.weights);
}
function input(project) {
  dialog.close();
  let f = $("#file");
  f.accept = project ? ".json" : ".jpg,.jpeg,.png,.pdf,.svg,.dxf";
  f.value = "";
  f.onchange = async () => {
    let file = f.files[0];
    if (!file) return;
    const parse = async (pageNo = 1) => {
      try {
        if (project) {
          reopen(await file.text());
          return;
        }
        popup("Reading floor plan", "Processing geometry locally…");
        let r = await recognize(file, pageNo);
        if (!dialog.open || parse !== lastDrawing) return;
        let q = {
          ...demo(),
          ...r,
          ...(p.style
            ? { style: copy(p.style), color: p.color, floor: p.floor }
            : {}),
          name: file.name.slice(0, 36),
          blocks: [],
          routes: [],
          unscaled: true,
        };
        load(q);
        changePage("Plan");
        scale();
      } catch (e) {
        dialog.close();
        toast(e.message);
      }
    };
    lastDrawing = parse;
    await parse();
  };
  f.click();
}
function alternatives() {
  if (!route() || route().locked) return toast("Choose an unlocked route.");
  if (p.unscaled) return scale();
  choices = options(p, sel, weights);
  preview = choices[0];
  focus = null;
  ui.layers[route().system] = true;
  render();
}
function add(k, o) {
  let n = p[k].length + 1;
  while (get(k[0].toUpperCase() + n)) n++;
  sel = k[0].toUpperCase() + n;
  o.id = sel;
  o.origin = "Manual";
  commit("Added " + o.id, () => p[k].push(o));
}
function addBlock(x, z, w, d, kind = "column") {
  add("blocks", {
    kind,
    x,
    z,
    w,
    d,
    y: kind === "beam" ? p.h * 0.7 : 0,
    h: kind === "beam" ? p.h * 0.3 : p.h,
  });
}
$("#plan").onclick = (e) => {
  let svg = $("#drawing"),
    v = new DOMPoint(e.clientX, e.clientY).matrixTransform(
      svg.getScreenCTM().inverse(),
    );
  if (tool === "Select") {
    pick(e.target.dataset.id);
    return;
  }
  let snap = (x, a) => Math.min(a, Math.max(0, Math.round(x * 10) / 10)),
    X = snap(v.x, p.w),
    Z = snap(v.y, p.d);
  if (!points.length) {
    points.push([X, Z]);
    return render();
  }
  let [x, z] = points[0],
    w = num(Math.abs(X - x)),
    d = num(Math.abs(Z - z)),
    u = Math.min(x, X),
    v0 = Math.min(z, Z);
  if (!w && !d) return toast("Select a different second point.");
  if (tool === "Measure") {
    points = [];
    render();
    let a = Math.hypot(w, d);
    popup(
      "Measured span",
      stat("Length", m(a) + " · " + num(a / 0.3048) + " ft") +
        field("span", "Known distance (m)", num(a)) +
        wide("spanSet", "Calibrate from span", "Ruler", "primary"),
    );
    $("[data-a=spanSet]").onclick = (e) => {
      e.stopPropagation();
      try {
        resize((p.w * read("span", 0.01)) / a);
      } catch (e) {
        alert(e.message);
      }
    };
    return;
  }
  if (systems.includes(tool)) {
    let y = tool === "drain" ? p.h * 0.2 : p.h * 0.82,
      pts = [[x, y, z]];
    if (w && d) pts.push([X, y, z]);
    pts.push([X, y, Z]);
    if (tool === "drain")
      for (let q of pts)
        q[1] -= (Math.abs(q[0] - x) + Math.abs(q[2] - z)) * p.slope;
    add("routes", {
      system: tool,
      pts,
      radius: tool === "air" ? 0.1 : 0.035,
      locked: false,
    });
  } else if (["Wall", "Glass", "Door"].includes(tool))
    add("walls", {
      kind: tool.toLowerCase(),
      x,
      z,
      X,
      Z,
      t: 0.15,
      solid: false,
    });
  else if (!w || !d) return toast("Choose opposite corners.");
  else if (tool === "Room") {
    add("rooms", { kind: "utility", x: u, z: v0, w, d });
    edit(current());
  } else addBlock(u, v0, w, d, tool.toLowerCase());
};
function resize(width) {
  if (width < 1 || width > 200 || p.routes.some((r) => r.locked))
    throw Error("Use a width of 1–200 m and unlock routes first.");
  let a = width / p.w;
  commit("Calibrated scale", () => {
    const reviewing = p.unscaled && $("#sheet");
    if (reviewing) dialog.review();
    else if (a !== 1) delete p.calibration;
    for (const m of p.marks || []) {
      m.x *= a;
      m.z *= a;
      m.size *= a;
    }
    for (let o of [p, ...all()]) {
      for (let k of ["x", "X", "Z", "z", "w", "d", "t"])
        if (typeof o[k] === "number") o[k] *= a;
      if (o.pts)
        o.pts.forEach((q) => {
          q[0] *= a;
          q[2] *= a;
        });
    }
    if (p.unscaled && p.marks) attach(p);
    if (p.unscaled) {
      p.unscaled = false;
      base = copy(p);
    }
    V.reset(p);
  });
}
function simulate() {
  const a = p.demands || {};
  popup(
    "Service simulation",
    "<p>Enter scenario values for the services you want to test. Leave unknown inputs blank. The same inputs apply to each run.</p>" +
      grid(
        [
          ["flow", "Water per run (L/min)"],
          ["bore", "Internal bore (mm)"],
          ["friction", "Darcy friction factor"],
          ["watts", "Demand per electrical run (W)"],
          ["airflow", "Air per duct (m³/h)"],
        ]
          .map(([k, t]) => field(k, t, a[k] ?? ""))
          .join(""),
      ) +
      wide("solve", "Calculate", "Play", "primary") +
      '<div class="list">' +
      performanceStudy(p, a)
        .map(([k, v]) => stat(esc(k), esc(v)))
        .join("") +
      "</div><small>Water loss uses Darcy–Weisbach and a density of 1,000 kg/m³. Straight runs only. Air assumes the specified circular radius. Electrical demand sums equal loads without diversity. No whole-system pressure balance, fitting losses or sizing checks.</small>",
  );
}
function assistant(answer = "") {
  popup(
    "Offline assistant",
    "<p>English keyword commands · current selection " +
      esc(sel || "none") +
      "</p>" +
      box(
        esc(
          answer ||
            "Try “optimize water”, “longest electrical”, “show clashes”, “cost difference”, “missing information” or “undo”.",
        ),
      ) +
      '<form id="ask" class="row"><input id="query" placeholder="Ask about this design" required><button class="primary">Run</button></form>' +
      '<div class="row"><button id="speak">Dictate locally</button><button id="motion">Enable camera gestures</button></div><small id="inputStatus">Optional on-device controls. Speech needs a local English pack. Camera detects broad swipes. Nothing is recorded.</small>' +
      history
        .slice(-4)
        .map((s) => "<p>" + esc(s) + "</p>")
        .join(""),
  );
  mountInputs(dialog);
  $("#query").focus();
  $("#ask").onsubmit = (e) => {
    e.preventDefault();
    let q = val("query").toLowerCase();
    history.push(q);
    dialog.close();
    if (/arcade/.test(q)) return action("arcade");
    if (/plaza|multi.floor|coordinate/.test(q)) return action("plazaMap");
    if (/exterior|facade/.test(q)) return action("facade");
    if (/walk/.test(q)) return action("walk");
    if (/zoom in|closer/.test(q)) return action("in");
    if (/zoom out|further/.test(q)) return action("out");
    if (/top view|overhead/.test(q)) return action("top");
    if (/import|load drawing/.test(q)) return action("import");
    if (/floor plan|edit plan/.test(q)) return action("Plan");
    if (/show model|3d model/.test(q)) return action("Model");
    if (/generate|design all|route all/.test(q)) return action("generate");
    if (/simulate|flow|pressure|demand/.test(q)) return action("study");
    if (/reference|photo/.test(q)) return action("photo");
    if (/coverage|missing connections/.test(q)) return action("coverage");
    if (/undo|restore/.test(q)) return action("undo");
    if (/report|export/.test(q)) return action("export");
    if (/cost|price/.test(q))
      return assistant(
        "Baseline minus current = PKR " +
          money(metrics(base).cost - metrics(p).cost) +
          " using project assumptions.",
      );
    if (/missing|assum/.test(q))
      return assistant(
        (p.unscaled ? "Scale missing. " : "") +
          "Verify wall penetrations, service positions and rates. " +
          issues.length +
          " open issues. " +
          (metrics(p).carbon == null ? "Carbon factors incomplete." : ""),
      );
    if (/compar/.test(q)) return changePage("Review");
    let k =
      systems.find((t) => q.includes(t)) || (/plumb/.test(q) ? "water" : null);
    let r = p.routes
      .filter((o) => !k || o.system === k)
      .sort((a, b) => measure(p, b).length - measure(p, a).length)[0];
    if (/clash|conflict|issue/.test(q)) {
      changePage("Systems");
      let a = issues.findIndex((o) => !k || get(o.route)?.system === k);
      if (a >= 0) action("clash:" + a);
      else assistant("No matching issues.");
      return;
    }
    if (r && /optim|cheaper|longest|hide|show/.test(q)) {
      changePage("Systems");
      pick(r.id);
      ui.layers[r.system] = !q.includes("hide");
      if (/optim|cheap/.test(q)) {
        if (q.includes("cheap")) weights = [0, 100, 0, 0];
        alternatives();
      } else render();
      return;
    }
    assistant(
      "No matching command or route. Try “show clashes” or “cost difference”.",
    );
  };
}
async function action(id) {
  let [a, b] = id.split(":"),
    o = current();
  switch (a) {
    case "Model":
    case "Systems":
    case "Review":
    case "Plan":
      full = false;
      changePage(a);
      V.reset(p);
      if (a === "Review")
        V.zoom(Math.max(1.12, (1.85 * innerHeight) / innerWidth));
      break;
    case "close":
      dialog.close();
      break;
    case "projects":
      projects();
      break;
    case "demo":
      load(demo(+b), undefined, +b);
      break;
    case "resetDemo":
      load(demo(index >= 0 ? index : 0), undefined, index >= 0 ? index : 0);
      break;
    case "new":
      load({
        ...demo(),
        name: "New residence",
        walls: [],
        rooms: [],
        blocks: [],
        routes: [],
      });
      changePage("Plan");
      scale();
      break;
    case "save":
      dialog.close();
      save(
        "ARCHON.json",
        URL.createObjectURL(new Blob([pack()], { type: "application/json" })),
      );
      autosave();
      break;
    case "recent":
      if (localStorage.getItem("archon.recent"))
        reopen(localStorage.getItem("archon.recent"));
      else alert("No autosave yet.");
      break;
    case "checkpoint":
      base = copy(p);
      dialog.close();
      render();
      autosave();
      toast("Comparison baseline updated");
      break;
    case "restore":
      commit("Restored baseline", () => (p = copy(base)));
      V.reset(p);
      break;
    case "import":
    case "open":
      input(a === "open");
      break;
    case "scale":
      scale();
      break;
    case "PlanGo":
      dialog.close();
      changePage("Plan");
      tool = "Room";
      render();
      break;
    case "arcade":
      launchPlaza ??= plazaUI(() => p);
      launchPlaza("arcade");
      break;
    case "plaza":
    case "plazaMap":
    case "resizePlaza":
      if (a === "resizePlaza") resize(read("width", 1));
      if (a !== "plaza" && p.unscaled) return scale();
      if (a !== "plaza" && !p.rooms.length)
        return toast("Add room zones first");
      launchPlaza ??= plazaUI(() => p);
      launchPlaza(a === "plaza" ? "demo" : "map");
      break;
    case "resizeDesign":
      resize(read("width", 1));
      serviceDialog();
      break;
    case "generate":
      serviceDialog();
      break;
    case "runDesign":
      await generate();
      break;
    case "study":
      simulate();
      break;
    case "solve": {
      const a = {};
      for (const key of ["flow", "bore", "friction", "watts", "airflow"])
        if (val(key)) a[key] = read(key, 0.000001, 1e8);
      commit("Scenario inputs", () => (p.demands = a));
      simulate();
      break;
    }
    case "coverage":
      summaryDialog();
      break;
    case "photo":
      loadPhoto();
      break;
    case "palette":
      palette(p.style);
      break;
    case "applyPhoto": {
      let tones = Array.from({ length: 6 }, (_, i) => val("tone" + i));
      commit("Reference finishes", () => {
        p.style = { ...reference, tones };
        p.color = tones[0];
        p.floor = tones[1];
      });
      break;
    }
    case "facade": {
      if (!p.walls.length) return toast("Add walls first.");
      ui.facade = !ui.facade;
      ui.section = false;
      ui.arch = true;
      render();
      if (ui.facade) {
        let d = Math.max(p.w, p.d);
        V.move([
          [p.w / 2 - d * 0.52, p.h + 0.26 * d, p.d + d * 1.12],
          [p.w / 2, p.h * 0.48, p.d * 0.55],
        ]);
        toast("Illustrative roof and openings · export PNG to save this view");
      } else V.reset(p);
      break;
    }
    case "resize":
      resize(read("width", 1));
      break;
    case "settings":
      settings();
      break;
    case "set": {
      let data = {
        name: val("name").trim() || p.name,
        h: read("height", 1, 12),
        clear: read("clear", 0, 5),
        slope: read("slope", 0, 1),
        marla: read("marla", 1, 10000),
        floor: val("floor"),
        color: val("color"),
        quality: val("quality"),
        roofType: val("roofType"),
      };
      commit("Model settings", () => Object.assign(p, data));
      break;
    }
    case "cost":
      costs();
      break;
    case "rates": {
      let rates = {},
        carbon = {},
        labour = read("labour", 0, 1e9),
        fitting = read("fitting", 0, 1e9);
      for (let k of systems) {
        rates[k] = read("rate" + k, 0, 1e9);
        if (val("ef" + k)) carbon[k] = read("ef" + k, 0, 1e9);
      }
      commit("Price and carbon assumptions", () =>
        Object.assign(p, {
          rates,
          carbon,
          fitting,
          labour,
          source: val("source"),
        }),
      );
      break;
    }
    case "tool":
      tool = b;
      points = [];
      render();
      break;
    case "pick":
      pick(b);
      break;
    case "edit":
      edit(o);
      break;
    case "lock":
      commit("Lock toggle " + sel, () => (o.locked = !o.locked));
      break;
    case "delete":
      commit("Deleted " + sel, () =>
        cols.forEach((k) => (p[k] = p[k].filter((q) => q !== o))),
      );
      break;
    case "addBlock":
      changePage("Plan");
      tool = "Column";
      render();
      toast("Click opposite corners of a column footprint.");
      break;
    case "clash":
      clear();
      focus = issues[b];
      sel = focus.route;
      render();
      break;
    case "focus":
      V.reset(p, false, focus.point);
      break;
    case "dismiss":
      clear();
      sel = "";
      render();
      break;
    case "network":
      popup(
        "Service connectivity",
        "<p>Shared vertices form connections. Independent runs may have different sources. Terminals are vertices with one connection.</p>" +
          systems
            .map((k) => {
              let t = topology(p, k);
              return box(
                "<b>" +
                  names[k] +
                  "</b>" +
                  stat(
                    "Components / junctions / terminals",
                    [t.components, t.junctions, t.terminals].join(" / "),
                  ) +
                  stat("Vertices / edges", t.nodes + " / " + t.edges),
              );
            })
            .join(""),
      );
      break;
    case "batch": {
      if (p.unscaled) return scale();
      let trial = copy(p),
        changed = [];
      for (let id of new Set(issues.map((i) => i.route))) {
        let r = trial.routes.find((r) => r.id === id);
        if (!r || r.locked || !clashes(trial).some((c) => c.route === id))
          continue;
        let best = options(trial, id, weights)[0];
        if (best) {
          r.pts = best.pts;
          changed.push(id);
        }
      }
      if (!changed.length)
        return toast("No eligible corrections. Check locks and endpoints.");
      popup(
        "Review batch correction",
        box(
          stat("Reroute", changed.join(", ")) +
            stat("Issues", issues.length + " → " + clashes(trial).length) +
            stat(
              "PKR",
              money(metrics(p).cost) + " → " + money(metrics(trial).cost),
            ),
        ) +
          "<p>Each run was checked against earlier changes. Locked runs remain fixed. Review geometry after applying or undo the batch.</p>" +
          wide("batchOK", "Apply changes", "Check", "primary"),
      );
      $("[data-a=batchOK]").onclick = (e) => {
        e.stopPropagation();
        commit("Resolved " + changed.join(", "), () => (p = trial));
      };
      break;
    }
    case "options":
      alternatives();
      break;
    case "preview":
      preview = choices[b];
      render();
      break;
    case "apply":
      if (preview && !o.locked) {
        let r = { ...o, pts: copy(preview.pts) };
        if (
          clashes({
            ...p,
            routes: p.routes.map((t) => (t === o ? r : t)),
          }).some((c) => c.route === sel || c.other === sel)
        )
          throw Error("Conflict remains. Recheck constraints.");
        commit("Rerouted " + sel, () => Object.assign(o, r));
        toast("Revalidated · " + issues.length + " open issues");
      }
      break;
    case "undo":
    case "redo": {
      let from = a === "undo" ? undo : redo,
        to = a === "undo" ? redo : undo;
      if (!from.length) return toast("Nothing to " + a);
      to.push(p);
      p = from.pop();
      clear();
      sel = "";
      render();
      autosave();
      break;
    }
    case "reset":
    case "top":
      V.reset(p, a === "top");
      break;
    case "in":
    case "out":
      V.zoom(a === "in" ? 0.83 : 1.2);
      break;
    case "walk":
      V.walk(p);
      toast("W / S to move · A / D to turn · Orbit to reset");
      break;
    case "full":
      full = !full;
      if (full) document.documentElement.requestFullscreen?.().catch(() => {});
      else if (document.fullscreenElement) document.exitFullscreen();
      render();
      break;
    case "section":
      ui.facade = false;
      ui.section = !ui.section;
      render();
      break;
    case "assistant":
      assistant();
      break;
    case "export":
      if (preview)
        return toast("Apply or cancel your preview before exporting.");
      popup(
        "Export project",
        "<p>Conceptual design · estimates use project assumptions. 3D exports reflect visible layers. Plan view switches to the model for snapshots.</p>" +
          grid(
            ["pdf", "xlsx", "csv", "glb", "png", "json"]
              .map((k, i) =>
                btn(
                  "download:" + k,
                  [
                    "PDF report",
                    "Excel workbook",
                    "CSV quantities",
                    "GLB model",
                    "PNG snapshot",
                    "Project JSON",
                  ][i],
                  "Download",
                ),
              )
              .join(""),
          ),
      );
      break;
    case "download":
      dialog.close();
      if (b === "json") return action("save");
      if (p.unscaled && b !== "png") return scale();
      if (page === "Plan") changePage("Model");
      if (b === "png") save("ARCHON.png", V.snap("png"));
      else await report(b, p, base, V.snap(), V.getGroup());
      break;
  }
}
document.addEventListener("click", (e) => {
  let t = e.target.closest("[data-a]");
  if (t)
    action(t.dataset.a).catch((e) =>
      dialog.open ? alert(e.message) : toast(e.message),
    );
});
document.onchange = (e) => {
  let { weight, toggle: k } = e.target.dataset;
  if (weight != null) {
    weights[weight] = +e.target.value;
    alternatives();
    autosave();
  }
  if (!k || k === "solid") return;
  if (systems.includes(k)) ui.layers[k] = e.target.checked;
  else ui[k] = e.target.checked;
  render();
};
document.onkeydown = (e) => {
  if (dialog.open) return;
  if (!e.ctrlKey && page !== "Plan" && ["w", "a", "s", "d"].includes(e.key))
    V.step(e.key);
  if (e.ctrlKey && ["z", "y", "s"].includes(e.key)) {
    e.preventDefault();
    action({ z: "undo", y: "redo", s: "save" }[e.key]);
  }
  if (e.key === "Escape") {
    full = false;
    tool = "Select";
    clear();
    render();
  }
};
try {
  V.init($("#model"), p, pick);
  render();
} catch (e) {
  console.error(e);
  alert("3D requires WebGL 2 in a current browser. " + e.message);
}
