import arcade from "../demo-projects/Arcade-plaza.json";
import { attach } from "./readMarks.js";
import { inputs, gaps } from "./study.js";
import { recognize } from "./import.js";
import {
  buildPlaza,
  compareCores,
  defaults,
  zone,
  names,
  colors,
  sample,
  uses,
  deviceNames,
  counts,
} from "./plaza.js";
import { createPlazaView } from "./plazaView.js";
import { plazaExport } from "./plazaExports.js";
const esc = (x) =>
  String(x)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;");
const fmt = (n) => n.toLocaleString("en-US", { maximumFractionDigits: 1 });
const opt = (k, text, v) =>
  '<option value="' +
  esc(k) +
  '" ' +
  (v === k ? "selected" : "") +
  ">" +
  esc(text) +
  "</option>";
const button = (k, text, cls = "") =>
  '<button class="' + cls + '" data-p="' + k + '">' + text + "</button>";
const field = (k, text, n, min = 0, max = 100000, step = "any") =>
  "<label>" +
  text +
  '<input required type=number id="pl' +
  k +
  '" min="' +
  min +
  '" max="' +
  max +
  '" step="' +
  step +
  '" value="' +
  Number(n) +
  '"></label>';
const row = (k, v) =>
  '<div class="split stat"><span>' + k + "</span><b>" + v + "</b></div>";
export function plazaUI(current) {
  const panel = document.createElement("dialog");
  panel.id = "plaza";
  document.body.appendChild(panel);
  panel.innerHTML =
    '<div class="plhead"><strong>ARCHON</strong><b>Plaza</b><select id="plsource"><option value="demo">Market Square · demo</option><option value="map">Current plan</option></select><span class="spacer"></span>' +
    button("undo", "Undo") +
    button("load", "Open") +
    button("save", "Save project") +
    button("export", "Export", "primary") +
    button("exit", "Close") +
    '</div><div class="plbody"><div class="plcol" id="plleft"></div><div class="plstage"><canvas id="plcanvas"></canvas><div id="plbar"></div><div id="plbadge"></div></div><div class="plcol" id="plright"></div></div><div id="plbottom"></div><dialog id="plmodal"></dialog><input hidden type=file id="plopen" accept=".json">';
  const $ = (k) => panel.querySelector("#pl" + k),
    val = (k) => $(k).value,
    num = (k) => Number(val(k));
  let p = sample(),
    c = defaults(p),
    r,
    view,
    drawer,
    history = [],
    roomId = "",
    search = "",
    problems = false;
  const modal = $("modal");
  const filter = () =>
    r.routes.filter(
      (x) =>
        (view.floor < 0 || x.floor === view.floor) &&
        (view.system === "all" || view.system === x.system) &&
        (!problems || x.issue) &&
        (!search ||
          [x.id, x.kind, x.room, x.circuit, x.issue, names[x.system]]
            .join(" ")
            .toLowerCase()
            .includes(search.toLowerCase())),
    );
  function message(s) {
    $("bottom").textContent = s;
  }
  function show(title, body, save) {
    modal.innerHTML =
      '<form><div class="split"><h2>' +
      title +
      '</h2><button type="button" data-p="cancel">Close</button></div>' +
      body +
      (save
        ? '<button type="submit" class="wide primary">Apply & recalculate</button>'
        : "") +
      '<p class="danger" id="plerror"></p></form>';
    modal.querySelector("form").onsubmit = (ev) => {
      ev.preventDefault();
      try {
        save?.();
      } catch (e) {
        $("error").textContent = e.message;
      }
    };
    if (!modal.open) modal.showModal();
  }
  function apply(next) {
    const result = buildPlaza(p, next);
    history.push(c);
    if (history.length > 25) history.shift();
    c = next;
    r = result;
    if (view.floor >= c.floors) view.floor = -1;
    if (!r.routes.some((x) => x.id === view.selected)) view.selected = "";
    modal.close();
    render();
  }
  function setup(plan, config) {
    const fresh = config || defaults(plan),
      result = buildPlaza(plan, fresh);
    p = plan;
    c = fresh;
    r = result;
    history = [];
    roomId = p.rooms[0].id;
    search = "";
    problems = false;
    view = {
      floor: -1,
      system: "all",
      selected: "",
      explode: false,
      arch: true,
      top: false,
    };
    if (!drawer) drawer = createPlazaView($("canvas"), pick);
    render();
    drawer.reset();
  }
  function pick(id) {
    view.selected = id;
    right();
    paint();
  }
  function paint() {
    drawer.show(p, c, r, view);
    $("badge").innerHTML =
      "<b>" +
      esc(p.name) +
      "</b> &nbsp; / &nbsp; " +
      (view.floor < 0
        ? "All " + c.floors + " levels"
        : "Level " + (view.floor + 1)) +
      " · " +
      (names[view.system] || "All services");
  }
  function list() {
    const rows = filter();
    $("count").textContent = fmt(rows.length) + " paths";
    $("list").innerHTML =
      rows
        .slice(0, 100)
        .map((x) =>
          button(
            "pick/" + x.id,
            "<span>" +
              esc(x.room) +
              " · " +
              esc(x.kind) +
              "<small>L" +
              (x.floor + 1) +
              " · " +
              names[x.system] +
              " &nbsp; " +
              fmt(x.length) +
              " m</small></span>" +
              (x.issue
                ? '<span class="danger">!</span>'
                : '<i class="dot" style="background:' +
                  colors[x.system] +
                  '"></i>'),
            "choice " + (view.selected === x.id ? "selected" : ""),
          ),
        )
        .join("") +
      (rows.length > 100
        ? "<p>First 100 shown. Search by ID, room, device or circuit.</p>"
        : "");
  }
  function right() {
    const sel = r.routes.find((x) => x.id === view.selected);
    $("right").innerHTML =
      (sel
        ? "<h3>" +
          esc(sel.kind) +
          "</h3><small>" +
          esc(sel.id) +
          "</small>" +
          row("Circuit", esc(sel.circuit)) +
          row("Placement", esc(sel.source)) +
          row("Path", fmt(sel.length) + " m") +
          (sel.type
            ? row("Branch current", fmt(sel.amps) + " A") +
              row("Drop-only area", sel.area.toFixed(3) + " mm²")
            : "") +
          (sel.links?.length
            ? "<details open><summary>Linked controls · " +
              sel.links.length +
              "</summary>" +
              sel.links
                .map((id) =>
                  button(
                    "trace/" + r.routes.findIndex((x) => x.id === id),
                    esc(id),
                    "wide",
                  ),
                )
                .join("") +
              "</details>"
            : "") +
          (sel.hydro
            ? row("Residual", fmt(sel.hydro.residual) + " kPa") +
              row("Speed", sel.hydro.speed.toFixed(2) + " m/s")
            : "") +
          (sel.gravity
            ? row(
                "Minimum fall",
                sel.gravity.minSlope === null
                  ? "Vertical"
                  : (100 * sel.gravity.minSlope).toFixed(2) + "%",
              ) + row("Flow-only bore", fmt(sel.gravity.diameter) + " mm")
            : "") +
          (sel.system === "electrical"
            ? row("Wire", fmt(sel.length * c.conductors) + " m")
            : "") +
          (sel.issue ? '<p class="danger">' + esc(sel.issue) + "</p>" : "") +
          "<details><summary>Path XYZ · m</summary>" +
          sel.pts
            .map(
              (v) =>
                "<small>" +
                v.map((n) => n.toFixed(2)).join(" / ") +
                "</small><br>",
            )
            .join("") +
          "</details>" +
          (sel.room !== "CORE" ? button("move", "Move endpoint", "wide") : "") +
          button("clear", "Clear selection", "wide") +
          "<hr>"
        : "") +
      '<h3 class="split">Schedule <small id="plcount"></small></h3><input placeholder="Room, fixture or circuit" id="plsearch" value="' +
      esc(search) +
      '">' +
      button(
        "issues",
        problems
          ? "Show all paths"
          : r.routes.filter((x) => x.issue).length + " paths to review",
        "wide " + (problems ? "primary" : "warn"),
      ) +
      '<div id="pllist"></div>';
    $("search").oninput = () => {
      search = val("search");
      list();
    };
    list();
  }
  function render() {
    $("left").innerHTML =
      "<h3>Building</h3>" +
      row("Floor plate", fmt(p.w) + " × " + fmt(p.d) + " m") +
      row("Levels", c.floors + " × " + c.height + " m") +
      row("Gross plate area", fmt(p.w * p.d * c.floors) + " m²") +
      row("Gross ft²", fmt(p.w * p.d * c.floors * 10.76391)) +
      row(
        "Room zones",
        fmt(
          Array.from(
            { length: c.floors },
            (_, i) => (c.plates?.[i] || p).rooms.length,
          ).reduce((a, b) => a + b, 0),
        ),
      ) +
      (source === "map"
        ? "<small>Plate includes drawing margins. Check proposed wet rooms and service points.</small>"
        : "") +
      button("study", "Engineering review", "wide") +
      button("compare", "Compare core positions", "wide") +
      button("setup", "Building & rates", "wide") +
      button("zones", "Rooms & fixtures", "wide primary") +
      button("plate", "Level drawings", "wide") +
      "<hr><h3>Service layers</h3>" +
      button(
        "layer/all",
        "All systems <b>" + fmt(r.routes.length) + "</b>",
        "choice " + (view.system === "all" ? "selected" : ""),
      ) +
      Object.keys(names)
        .map((k) =>
          button(
            "layer/" + k,
            '<span><i class="dot" style="background:' +
              colors[k] +
              '"></i> ' +
              names[k] +
              "</span><b>" +
              r.totals[k].count +
              "</b>",
            "choice " + (view.system === k ? "selected" : ""),
          ),
        )
        .join("") +
      button("bill", "Bill of quantities", "wide") +
      button("notes", "Assumptions", "wide");
    $("bar").innerHTML =
      '<select id="plfloor">' +
      opt(-1, "All floors", view.floor) +
      Array.from({ length: c.floors }, (_, i) =>
        opt(i, "Level " + (i + 1), view.floor),
      ).join("") +
      "</select>" +
      button("top", view.top ? "3D view" : "Top") +
      button("explode", view.explode ? "Stack" : "Explode") +
      button("arch", view.arch ? "Hide shell" : "Show shell") +
      button("fit", "Fit");
    $("floor").onchange = () => {
      view.floor = num("floor");
      view.selected = "";
      render();
    };
    right();
    paint();
    message(
      fmt(r.routes.length) +
        " paths   ·   " +
        fmt(r.totals.electrical.quantity) +
        " m conductor   ·   " +
        fmt(r.totals.data.length) +
        " m data   ·   PKR " +
        fmt(r.cost) +
        " sample materials   ·   Includes flagged paths",
    );
  }
  let options = [];
  function compare() {
    options = compareCores(p, c, r);
    show(
      "Compare core positions",
      "<p>All levels · Sorted by fewest flagged routes, then estimated materials including allowance. Review available shaft space before applying. Undo restores the previous layout.</p>" +
        options
          .map(({ config, flags, budget, wire }, i) => {
            const current =
              config.shaftX === c.shaftX && config.shaftZ === c.shaftZ;
            const saving = r.study.budget - budget;
            return (
              "<hr>" +
              row(
                (current ? "Current" : "Option " + (i + 1)) +
                  " · X " +
                  fmt(config.shaftX) +
                  " / Z " +
                  fmt(config.shaftZ),
                flags + " flagged",
              ) +
              row(fmt(wire) + " m conductor", "PKR " + fmt(budget)) +
              (current
                ? ""
                : button(
                    "core/" + i,
                    "Apply · PKR " +
                      fmt(Math.abs(saving)) +
                      (saving >= 0 ? " less" : " more"),
                    "wide",
                  ))
            );
          })
          .join(""),
    );
  }
  function engineering() {
    const { a, panels, circuits, controls, water, drains, watts, budget } =
      r.study;
    const weakest = water.reduce(
      (b, x) => (!b || x.hydro.residual < b.hydro.residual ? x : b),
      null,
    );
    const flags = r.routes.filter((x) => x.issue);
    const floor = Math.max(0, view.floor),
      plate = c.plates?.[floor] || p,
      openings = gaps(plate);
    show(
      "Engineering review",
      "<p>All levels · Concept estimates. Select a switch or light in the schedule to trace its linked points in purple.</p>" +
        row("Branch circuits", circuits.length) +
        row("Controlled lights", controls.length) +
        row("Connected load", fmt(watts / 1000) + " kW") +
        row("Materials with allowance", "PKR " + fmt(budget)) +
        (weakest
          ? row(
              "Lowest outlet pressure",
              fmt(weakest.hydro.residual) + " kPa",
            ) +
            button(
              "trace/" + r.routes.indexOf(weakest),
              "Inspect " + esc(weakest.id),
              "wide",
            )
          : "") +
        row("Drainage routes", drains.length) +
        "<details><summary>Floor panels</summary>" +
        panels
          .map((x) =>
            row(esc(x.id), x.count + " branches · " + fmt(x.w / 1000) + " kW"),
          )
          .join("") +
        "</details>" +
        "<details><summary>" +
        flags.length +
        " paths need review</summary>" +
        flags
          .slice(0, 20)
          .map((x) =>
            button(
              "trace/" + r.routes.indexOf(x),
              esc(x.id + " · " + x.issue),
              "wide",
            ),
          )
          .join("") +
        "<small>See Excel for the full list.</small></details>" +
        "<details><summary>Level " +
        (floor + 1) +
        " · " +
        openings.length +
        " possible wall openings</summary><p>Aligned wall gaps only. Check doors and windows against the drawing.</p>" +
        openings
          .map((o) =>
            row("X " + fmt(o.x) + " · Z " + fmt(o.z), fmt(o.width) + " m"),
          )
          .join("") +
        "</details>" +
        '<hr><h3>Scenario inputs</h3><div class="grid">' +
        Object.entries(inputs)
          .map(([k, [label, d, min, max]]) =>
            field("in" + k, label, a[k], min, max),
          )
          .join("") +
        "</div><p>Single-phase resistive loads. Copper area uses voltage drop only. Water uses one outlet at a time. Drain diameter assumes full area at the stated velocity. Excludes simultaneous demand, fittings, protection and code checks. See Excel for details.</p>",
      () =>
        apply({
          ...c,
          study: Object.fromEntries(
            Object.keys(inputs).map((k) => [k, num("in" + k)]),
          ),
        }),
    );
  }
  function settings() {
    show(
      "Building & rates",
      '<p>Repeat this calibrated floor plate. Level 1 begins at zero. Place the service core inside the plan.</p><div class="grid">' +
        field("floors", "Floors", c.floors, 1, 30, 1) +
        field("height", "Floor height (m)", c.height, 3, 9) +
        field("shaftX", "Core X (m)", c.shaftX, 0, p.w) +
        field("shaftZ", "Core Z (m)", c.shaftZ, 0, p.d) +
        field("clear", "Service clearance (m)", c.clear, 0, 1) +
        field("slope", "Fall (m/m)", c.slope, 0.001, 0.1) +
        field("conductors", "Conductors per route", c.conductors, 3, 12, 1) +
        field("rain", "Roof drains", c.rain, 0, 80, 1) +
        '</div><hr><h4>Illustrative material rates · PKR/m</h4><div class="grid">' +
        Object.keys(names)
          .map((k) => field(k, names[k], c.rates[k]))
          .join("") +
        "</div>",
      () => {
        let a = structuredClone(c);
        for (let k of [
          "floors",
          "height",
          "shaftX",
          "shaftZ",
          "clear",
          "slope",
          "conductors",
          "rain",
        ])
          a[k] = num(k);
        for (let k in names) a.rates[k] = num(k);
        apply(a);
      },
    );
  }
  function zones() {
    const f = view.floor;
    const plate = c.plates?.[f] || p;
    let room = plate.rooms.find((x) => x.id === roomId) || plate.rooms[0];
    show(
      "Rooms & fixtures",
      '<div class="grid"><label>Zone<select id="plzone">' +
        plate.rooms
          .map((x) =>
            opt(
              x.id,
              x.id +
                " · " +
                zone(p, c, x, view.floor).use +
                " · " +
                fmt(x.w * x.d) +
                " m²",
              room.id,
            ),
          )
          .join("") +
        '</select></label><label>Apply to<select id="plscope">' +
        opt(-1, "All levels", view.floor) +
        Array.from({ length: c.floors }, (_, i) =>
          opt(i, "Level " + (i + 1), view.floor),
        ).join("") +
        '</select></label></div><p>All levels replaces individual count overrides for this zone. A basin receives hot, cold and waste runs. A WC receives cold water and waste.</p><label>Use<select id="pluse">' +
        uses.map((u) => opt(u, u, null)).join("") +
        '</select></label><div class="grid" id="pldevices"></div><small>Quantities are design assumptions. Select the actual room use and enter your device counts.</small>',
      () => {
        const a = structuredClone(c),
          scope = num("scope"),
          key = scope < 0 ? room.id : scope + "-" + room.id;
        if (scope < 0)
          for (let i = 0; i < 30; i++) {
            delete a.areas[i + "-" + room.id];
            delete a.edits[i + "-" + room.id];
          }
        a.areas[key] = val("use");
        a.edits[key] = deviceNames.map((x, i) => num("n" + i));
        apply(a);
      },
    );
    const fields = (qty) =>
      ($("devices").innerHTML = deviceNames
        .map((t, i) => field("n" + i, t, qty[i], 0, 500, 1))
        .join(""));
    function fill() {
      roomId = val("zone");
      room = plate.rooms.find((x) => x.id === roomId);
      const z = zone(p, c, room, num("scope"));
      $("use").value = z.use;
      fields(z.qty);
    }
    $("zone").onchange = $("scope").onchange = fill;
    $("use").onchange = () => fields(counts(val("use"), room));
    fill();
  }
  function plates() {
    show(
      "Level drawings",
      '<p>The base floor repeats until replaced. Import an aligned sheet of the same width and depth with identical margins. Its wall and room geometry will replace the selected level. Check all inferred uses. Structural blocks on the base plan are carried over.</p><label>Floor<select id="pllevel">' +
        Array.from({ length: c.floors }, (_, i) =>
          opt(
            i,
            "Level " +
              (i + 1) +
              " · " +
              (c.plates?.[i]?.name || "Repeated base"),
            i === Math.max(0, view.floor),
          ),
        ).join("") +
        '</select></label><label>PDF page (ignored for images)<input type=number min=1 step=1 id=plpageNo value=1></label><input type="file" id="plsheet" accept=".jpg,.png,.jpeg,.pdf,.svg,.dxf">' +
        button("revert", "Restore repeated floor", "wide") +
        '<p id="plstatus"></p>',
    );
    $("sheet").onchange = async () => {
      const file = $("sheet").files[0],
        level = num("level");
      if (!file) return;
      $("status").textContent = "Reading drawing…";
      try {
        const rec = await recognize(file, num("pageNo"));
        if (!modal.open || !$("sheet") || $("sheet").files[0] !== file) return;
        const scale = p.w / rec.w;
        if (!rec.rooms.length || Math.abs(rec.d * scale - p.d) > p.d * 0.015)
          throw Error(
            "Match the sheet proportions and provide closed room zones.",
          );
        const a = structuredClone(c);
        for (let o of [...rec.walls, ...rec.rooms]) {
          o.id = "F" + (level + 1) + "_" + o.id;
          for (let k of ["x", "X", "z", "Z", "t", "w", "d"])
            if (typeof o[k] === "number") o[k] *= scale;
        }
        const q = {
          name: file.name,
          w: p.w,
          d: p.d,
          h: c.height,
          rooms: rec.rooms,
          walls: rec.walls,
          blocks: p.blocks.filter((o) => !o.fromMark),
          marks: rec.marks.map((m) => ({
            ...m,
            x: m.x * scale,
            z: m.z * scale,
            size: m.size * scale,
          })),
        };
        attach(q);
        a.plates ??= {};
        a.plates[level] = q;
        Object.assign(a.areas, defaults(q).areas);
        view.floor = level;
        view.selected = "";
        apply(a);
      } catch (e) {
        if ($("error")) $("error").textContent = e.message;
      }
    };
  }
  function move() {
    const d = r.routes.find((o) => o.id === view.selected);
    show(
      "Move " + esc(d.kind),
      "<p>Pin this service point to local XYZ coordinates on level " +
        (d.floor + 1) +
        ". Only this connection changes.</p>" +
        field("x", "X (m)", d.endpoint[0], 0, p.w) +
        field(
          "y",
          "Height (m)",
          +(d.endpoint[1] - d.floor * c.height).toFixed(5),
          0,
          c.height,
        ) +
        field("z", "Z (m)", d.endpoint[2], 0, p.d) +
        button("unpin", "Restore suggested point", "wide"),
      () => {
        const a = structuredClone(c);
        a.changes[d.id] = { x: num("x"), y: num("y"), z: num("z") };
        apply(a);
      },
    );
  }
  function save() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob(
        [JSON.stringify({ format: "archon-plaza-1", plan: p, config: c })],
        { type: "application/json" },
      ),
    );
    a.download = "ARCHON-Plaza.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  function check({ format, plan: q, config: a }) {
    const finite = (v) => Number.isFinite(v) && Math.abs(v) < 5000;
    if (
      format !== "archon-plaza-1" ||
      ![q.w, q.d, a.height, a.shaftX, a.shaftZ, a.clear, a.slope].every(
        finite,
      ) ||
      q.w <= 0 ||
      q.d <= 0 ||
      !Number.isInteger(a.rain) ||
      a.rain < 0 ||
      a.rain > 80 ||
      !Number.isInteger(a.conductors) ||
      a.conductors < 3 ||
      a.conductors > 12 ||
      !Object.keys(names).every(
        (k) => Number.isFinite(a.rates[k]) && a.rates[k] >= 0,
      )
    )
      throw Error("Invalid plaza project");
    for (let [arr, fields] of [
      [q.rooms, ["x", "z", "w", "d"]],
      [q.walls, ["x", "z", "X", "Z", "t"]],
      [q.blocks, ["x", "y", "z", "w", "h", "d"]],
    ])
      if (
        arr.length > 1000 ||
        arr.some(
          (x) =>
            !/^[-a-zA-Z0-9_]+$/.test(x.id) ||
            !fields.every((k) => finite(x[k])),
        )
      )
        throw Error("Invalid geometry");
    for (const qty of Object.values(a.edits))
      if (Array.isArray(qty) && qty.length === 12) qty.push(0);
    for (let v of Object.values(a.edits))
      if (
        !Array.isArray(v) ||
        v.length !== deviceNames.length ||
        v.some((n) => !Number.isInteger(n) || n < 0 || n > 500)
      )
        throw Error("Invalid quantity");
    for (let v of Object.values(a.changes))
      if (
        Object.keys(v).some((k) => !["x", "y", "z"].includes(k)) ||
        ![v.x, v.y, v.z].every(finite)
      )
        throw Error("Invalid position");
    for (const plate of Object.values(a.plates || {})) {
      if (
        !plate.rooms?.length ||
        plate.w !== q.w ||
        plate.d !== q.d ||
        [...plate.rooms, ...plate.walls, ...plate.blocks].some(
          (o) => !/^[-a-zA-Z0-9_]+$/.test(o.id) || !finite(o.x) || !finite(o.z),
        )
      )
        throw Error("Invalid floor sheet");
    }
    if (r) drafts[source] = [p, c];
    source = "saved";
    setup(q, a);
  }
  $("open").onchange = async () => {
    try {
      if ($("open").files[0]) {
        check(JSON.parse(await $("open").files[0].text()));
        $("source").value = "saved";
      }
    } catch (e) {
      message(e.message);
    }
  };
  $("source").insertAdjacentHTML(
    "beforeend",
    '<option value="saved" hidden>Saved plaza</option>',
  );
  const drafts = {};
  let source = "demo";
  function switchTo(k) {
    if (r) drafts[source] = [p, c];
    const q = current();
    if (k === "map" && (q.unscaled || !q.rooms.length)) {
      message("Confirm the plan width and room boundaries first.");
      $("source").value = source;
      return;
    }
    const old = drafts[k];
    source = k;
    if (old && k === "demo") setup(...old);
    else if (k === "map")
      setup(
        { ...q, routes: [], image: undefined, style: undefined },
        old &&
          JSON.stringify(old[0].rooms) === JSON.stringify(q.rooms) &&
          old[0].name === q.name
          ? old[1]
          : undefined,
      );
    else setup(sample());
    source = k;
    $("source").value = k;
  }
  $("source").onchange = () => switchTo(val("source"));
  panel.addEventListener("close", () => {
    if (r) drafts[source] = [p, c];
    drawer?.dispose();
    drawer = null;
    r = null;
  });
  panel.onkeydown = (e) => {
    e.stopPropagation();
    if (e.ctrlKey && e.key === "s") {
      e.preventDefault();
      save();
    }
  };
  panel.onclick = (e) => {
    const t = e.target.closest("[data-p]");
    if (!t) return;
    e.preventDefault();
    const [act, k] = t.dataset.p.split("/");
    try {
      if (act === "exit") panel.close();
      if (act === "cancel") modal.close();
      if (act === "zones") zones();
      if (act === "plate") plates();
      if (act === "revert") {
        const a = structuredClone(c);
        if (a.plates) delete a.plates[num("level")];
        apply(a);
      }
      if (act === "compare") compare();
      if (act === "core") apply(options[Number(k)].config);
      if (act === "study") engineering();
      if (act === "trace") {
        modal.close();
        const target = r.routes[Number(k)];
        view.system = target.system;
        view.floor = target.floor;
        view.selected = target.id;
        search = "";
        problems = false;
        render();
      }
      if (act === "setup") settings();
      if (act === "save") save();
      if (act === "load") {
        $("open").value = "";
        $("open").click();
      }
      if (act === "clear") pick("");
      if (act === "move") move();
      if (act === "unpin") {
        let a = structuredClone(c);
        delete a.changes[view.selected];
        apply(a);
      }
      if (act === "pick") pick(k);
      if (act === "undo" && !history.length)
        message("No previous settings in this session.");
      if (act === "undo" && history.length) {
        c = history.pop();
        r = buildPlaza(p, c);
        view.selected = "";
        view.floor = -1;
        render();
      }
      if (act === "layer") {
        view.system = k;
        view.selected = "";
        search = "";
        problems = false;
        render();
      }
      if (act === "issues") {
        problems = !problems;
        search = "";
        view.selected = "";
        if (problems) {
          view.system = "all";
          view.floor = -1;
        }
        render();
      }
      if (act === "fit") drawer.reset();
      if (["top", "arch", "explode"].includes(act)) {
        view[act] = !view[act];
        if (act === "explode") view.floor = -1;
        render();
      }
      if (act === "bill")
        show(
          "Bill of quantities",
          "<p>All levels · modeled routes including flagged paths. Rates exclude labour and fittings.</p>" +
            Object.keys(names)
              .map((k) =>
                row(
                  names[k],
                  fmt(r.totals[k].quantity) +
                    " m · PKR " +
                    fmt(r.totals[k].cost),
                ),
              )
              .join("") +
            row("Total materials", "PKR " + fmt(r.cost)) +
            "<p>Electrical uses " +
            c.conductors +
            " conductors per path. Data uses one cable per path. Other services count shared segments once.</p>",
        );
      if (act === "notes")
        show(
          "Design assumptions",
          "<p>A base plate repeats unless replaced by a level drawing. Drawing points take precedence. Other devices are proposed from area, perimeter and use. Confirm counts and positions. Each electrical endpoint has a conceptual radial run to the floor panel. L, N and PE are listed separately. Switch associations are logical. Branch area estimates cover voltage drop only. Water and drains use shared risers. A sloped branch may need a raised trap. The fire layer shows illustrative sprinkler paths only.</p><p>Cross-service clearances, structural boxes and walls marked solid are screened. Ordinary wall and slab crossings require review. Same-system conflicts, code compliance and service capacity are outside these checks. Prices are sample PKR rates.</p><p>Save plaza JSON before closing. The workspace uses the room geometry from Model and has its own service plan.</p>",
        );
      if (act === "export")
        show(
          "Export plaza",
          "<p>All levels and services are included. The PDF snapshot reflects your current view.</p>" +
            ["xlsx", "csv", "pdf"]
              .map((x) =>
                button(
                  "download/" + x,
                  x.toUpperCase() + " · complete schedule",
                  "wide",
                ),
              )
              .join(""),
        );
      if (act === "download") {
        modal.close();
        plazaExport(k, p, c, r, k === "pdf" ? drawer.snap() : null);
      }
    } catch (err) {
      if (modal.open) $("error").textContent = err.message;
      else message(err.message);
    }
  };
  return (mode) => {
    panel.showModal();
    if (mode === "arcade") {
      check(structuredClone(arcade));
      $("source").value = "saved";
    } else switchTo(mode);
  };
}
