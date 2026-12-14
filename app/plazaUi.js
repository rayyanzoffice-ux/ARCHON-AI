import { editor } from "./routeEditor.js";
import { sheet, profile, short } from "./sheet.js";
import { ports } from "./network.js";
import arcade from "../demo-projects/Arcade-plaza.json";
import { attach, devices, within } from "./readMarks.js";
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
  '<button class="' + cls + '" data-p="' + esc(k) + '">' + text + "</button>";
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
    '<div class="plhead"><strong>ARCHON</strong><b>Coordination</b><select id="plsource"><option value="demo">Market Square · estimates</option><option value="arcade">Arcade · marked points</option><option value="maze">Detour lab · barriers</option><option value="map">Current plan</option></select><span class="spacer"></span>' +
    button("undo", "Undo") +
    button("load", "Open") +
    button("save", "Save project") +
    button("export", "Export", "primary") +
    button("exit", "Close") +
    '</div><div class="plbody"><div class="plcol" id="plleft"></div><div class="plstage"><canvas id="plcanvas"></canvas><div id="plsheetView"></div><div id="plbar"></div><div id="plbadge"></div></div><div class="plcol" id="plright"></div></div><div id="plbottom"></div><dialog id="plmodal"></dialog><input hidden type=file id="plopen" accept=".json">';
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
    if (view.floor >= c.floors) view.floor = 0;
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
      floor: 0,
      sheet: true,
      system: result.totals.water.count
        ? "water"
        : result.routes[0]?.system || "water",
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
    view.isolate = false;
    if (id) search = "";
    right();
    paint();
  }
  function paint() {
    const selected = r.routes.find((x) => x.id === view.selected);
    const rows = filter().filter(
      (x) => !view.isolate || !view.selected || x.id === view.selected,
    );
    if (selected && !view.isolate)
      for (const id of selected.links || []) {
        const link = r.routes.find((x) => x.id === id);
        if (link && !rows.includes(link)) rows.push(link);
      }
    const drawing = view.sheet && view.floor >= 0;
    $("canvas").style.visibility = drawing ? "hidden" : "visible";
    $("sheetView").hidden = !drawing;
    $("sheetView").innerHTML = drawing ? sheet(p, c, r, view, rows) : "";
    drawer.show(p, c, { ...r, routes: rows }, view);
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
    $("list").innerHTML = !rows.length
      ? "<p>No matching routes. Choose a service or enter fixture counts in Rooms & fixtures.</p>"
      : rows
          .slice(0, 100)
          .map((x) =>
            button(
              "pick/" + x.id,
              "<span>" +
                esc(x.room + "-" + short(x)) +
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
          '<div class="journey"><small>FROM</small><strong>' +
          esc(sel.from) +
          "</strong><small>TO</small><strong>" +
          esc(sel.to) +
          "</strong></div>" +
          "<p>" +
          esc(sel.basis) +
          " · " +
          esc(sel.reason) +
          "</p>" +
          (sel.room !== "CORE"
            ? '<div class="tools">' +
              (sel.locked ? "" : button("draft", "Edit route", "primary")) +
              button("freeze", sel.locked ? "Unlock route" : "Lock route") +
              "</div>"
            : "") +
          row("Port", esc(sel.responsibility)) +
          row("Continuity", sel.connected ? "Linked" : "Disconnected") +
          (sel.upstream
            ? button(
                "feeder/" + r.routes.findIndex((x) => x.id === sel.upstream),
                "Trace " + esc(sel.upstream),
                "wide",
              )
            : "") +
          row(
            sel.system === "electrical" ? "Circuit" : "Group",
            esc(sel.circuit),
          ) +
          row("Placement", esc(sel.source)) +
          row("Full path", sel.length.toFixed(2) + " m") +
          (!["electrical", "data"].includes(sel.system)
            ? row(
                "Shared portion",
                Math.max(0, sel.length - sel.unique).toFixed(2) + " m",
              ) + row("Allocated material", sel.billLength.toFixed(2) + " m")
            : "") +
          row("Sample share", "PKR " + fmt(sel.materialCost)) +
          profile(sel) +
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
          (sel.power
            ? row("Feeder drop", sel.power.feed.toFixed(3) + " V") +
              row("Branch drop", sel.power.branch.toFixed(3) + " V") +
              row("Total drop", sel.power.pct.toFixed(3) + "%") +
              "<small>2 × 0.0175 × length × current / area, summed for feeder and longest branch. Unity power factor.</small>"
            : "") +
          (sel.hydro
            ? row("One outlet", fmt(sel.hydro.residual) + " kPa") +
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
          (sel.demand
            ? "<h4>All outlets operating</h4>" +
              (sel.demand.conflict
                ? ""
                : row("Peak segment", sel.demand.flow.toFixed(3) + " L/s") +
                  (sel.hydro
                    ? row("Friction", sel.demand.loss.toFixed(2) + " kPa") +
                      row("Residual", sel.demand.residual.toFixed(2) + " kPa") +
                      "<small>Inlet − 9.81 × rise − sum of segment friction. Fixed Darcy factor.</small>"
                    : row(
                        "Full-area speed",
                        sel.demand.speed.toFixed(2) + " m/s",
                      ) +
                      row(
                        "Target horizontal fall",
                        (1000 * sel.demand.targetFall).toFixed(1) + " mm",
                      ) +
                      "<small>Full-area comparison only. No partial-flow or stack sizing.</small>")) +
              "<details><summary>Segment loads · " +
              sel.demand.parts.length +
              "</summary>" +
              sel.demand.parts
                .map((x) =>
                  row(
                    x.id + " · " + x.length.toFixed(2) + " m",
                    x.flow.toFixed(3) + " L/s",
                  ),
                )
                .join("") +
              "</details>"
            : "") +
          (sel.stress ? '<p class="danger">' + esc(sel.stress) + "</p>" : "") +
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
          (sel.room !== "CORE" && !sel.locked
            ? button("move", "Move endpoint", "wide")
            : "") +
          (sel.manualId
            ? button("removePoint", "Remove placed fixture", "wide warn")
            : "") +
          button(
            "isolate",
            view.isolate ? "Show service" : "Isolate route",
            "wide",
          ) +
          button("clear", "Clear selection", "wide") +
          "<hr>"
        : overview()) +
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
      view.selected = "";
      view.isolate = false;
      const pos = $("search").selectionStart;
      right();
      $("search").focus();
      $("search").setSelectionRange(pos, pos);
      paint();
    };
    list();
  }
  function previewEdit(next, title, focusId) {
    const alt = buildPlaza(p, next),
      flags = (m) => m.routes.filter((x) => x.issue).length;
    const changed = Object.keys(names).filter(
      (k) => Math.abs(alt.totals[k].quantity - r.totals[k].quantity) > 0.0001,
    );
    const target = focusId && alt.routes.find((x) => x.manualId === focusId);
    show(
      title,
      row("Paths", r.routes.length + " → " + alt.routes.length) +
        row("Flagged paths", flags(r) + " → " + flags(alt)) +
        changed
          .map((k) =>
            row(
              names[k] + " m",
              fmt(r.totals[k].quantity) + " → " + fmt(alt.totals[k].quantity),
            ),
          )
          .join("") +
        row("Sample PKR", fmt(r.cost) + " → " + fmt(alt.cost)) +
        (target ? "<p>" + esc(target.from + " → " + target.to) + "</p>" : "") +
        alt.routes
          .filter((x) => focusId && x.manualId === focusId && x.issue)
          .map((x) => '<p class="danger">' + esc(x.issue) + "</p>")
          .join(""),
      () => {
        apply(next);
        view.selected = target?.id || "";
        problems = false;
        search = "";
        view.isolate = false;
        if (target) view.system = target.system;
        render();
      },
    );
  }
  $("sheetView").addEventListener("click", (e) => {
    const kind = $("addPoint")?.value;
    if (!kind || kind === "inspect") return;
    e.stopPropagation();
    const svg = $("sheetView").querySelector("svg");
    const point = new DOMPoint(e.clientX, e.clientY).matrixTransform(
      svg.getScreenCTM().inverse(),
    );
    const x = (point.x - svg.dataset.x) / svg.dataset.scale,
      z = (point.y - svg.dataset.z) / svg.dataset.scale;
    if (kind === "port") {
      const next = structuredClone(c);
      next.ports ??= {};
      next.ports[view.system] = { x: +x.toFixed(3), z: +z.toFixed(3) };
      $("addPoint").value = "inspect";
      $("sheetView").style.cursor = "";
      try {
        previewPort(next);
      } catch (e) {
        message(e.message);
      }
      return;
    }
    const room = within((c.plates?.[view.floor] || p).rooms, x, z);
    if (!room) {
      message("Select a point within a room boundary.");
      return;
    }
    const next = structuredClone(c);
    next.pins ??= [];
    const id = 1 + Math.max(0, ...next.pins.map((x) => x.id));
    next.pins.push({
      id,
      kind,
      level: view.floor,
      room: room.id,
      u: (x - room.x) / room.w,
      v: (z - room.z) / room.d,
    });
    $("addPoint").value = "inspect";
    $("sheetView").style.cursor = "";
    try {
      previewEdit(next, "Add " + esc(kind) + " · " + esc(room.id), id);
    } catch (e) {
      message(e.message);
    }
  });
  function overview() {
    const rows = filter(),
      k = view.system;
    const here = rows.filter((x) => x.room !== "CORE");
    return (
      "<h3>" +
      (names[k] || "Coordination") +
      "</h3>" +
      (k === "all"
        ? ""
        : row(ports[k], c.ports?.[k] ? "Placed" : "Assumed") +
          button("port", "Set service port", "wide")) +
      row("Terminals in view", here.length) +
      row(
        "Suggested positions",
        here.filter((x) => x.source === "Proposed").length,
      ) +
      "<p>" +
      (r.routes.length
        ? "Select a terminal or schedule row to inspect its source, destination and material share."
        : "No marked devices. Add fixture counts or enable estimates. No service quantities assumed.") +
      "</p>"
    );
  }
  function placePort() {
    const k = view.system,
      [x, z] = r.network.roots[k];
    show(
      "Position " + ports[k],
      "<p>All floors share this connection. Coordinates in metres from the top left of the drawing. Verify the physical source or outlet and shaft space.</p>" +
        gridPort(x, z) +
        button("autoport", "Restore assumed core offset", "wide"),
      () => {
        const next = structuredClone(c);
        next.ports ??= {};
        next.ports[k] = { x: num("portX"), z: num("portZ") };
        previewPort(next);
      },
    );
  }
  const gridPort = (x, z) =>
    '<div class="grid">' +
    field("portX", "X (m)", x, 0, p.w) +
    field("portZ", "Z (m)", z, 0, p.d) +
    "</div>";
  function previewPort(next) {
    const alt = buildPlaza(p, next),
      k = view.system;
    const problems = (m) => m.routes.filter((x) => x.issue).length;
    show(
      "Review port change",
      row(
        ports[k] + " · X / Z",
        alt.network.roots[k].map((x) => x.toFixed(2)).join(" / ") + " m",
      ) +
        "<p>" +
        esc(names[k]) +
        " · All levels. Recalculation can affect other services.</p>" +
        row(
          "Material m",
          fmt(r.totals[k].quantity) + " → " + fmt(alt.totals[k].quantity),
        ) +
        row("All flagged paths", problems(r) + " → " + problems(alt)) +
        row("Project estimate", "PKR " + fmt(r.cost) + " → " + fmt(alt.cost)) +
        "<p>Unresolved routes remain flagged. Apply only after checking the selected position.</p>",
      () => apply(next),
    );
  }
  function render() {
    $("left").innerHTML =
      "<h3>Design basis</h3>" +
      button(
        "basis",
        c.scope === "marked" ? "Marked + entered only" : "Estimates enabled",
        "wide " + (c.scope === "marked" ? "selected" : "warn"),
      ) +
      "<small>" +
      (c.scope === "marked"
        ? "No area-based fixtures."
        : "Includes inferred device positions.") +
      "</small><hr>" +
      row("Floor plate", fmt(p.w) + " × " + fmt(p.d) + " m") +
      row("Levels", c.floors + " × " + c.height + " m") +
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
        ? "<small>Sheet includes margins. Check marked points. Save the model after closing to retain coordination edits.</small>"
        : "") +
      "<hr><h3>Service layers</h3>" +
      button(
        "layer/all",
        "All systems <b>" +
          fmt(
            r.routes.filter((x) => view.floor < 0 || view.floor === x.floor)
              .length,
          ) +
          "</b>",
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
              r.routes.filter(
                (x) =>
                  x.system === k && (view.floor < 0 || view.floor === x.floor),
              ).length +
              "</b>",
            "choice " + (view.system === k ? "selected" : ""),
          ),
        )
        .join("") +
      "<hr><h3>Project</h3>" +
      button("study", "Engineering review", "wide") +
      button("compare", "Compare core positions", "wide") +
      button("setup", "Building & rates", "wide") +
      button("zones", "Rooms & fixtures", "wide primary") +
      button("plate", "Level drawings", "wide") +
      button("bill", "Bill of quantities", "wide") +
      button("notes", "Assumptions", "wide");
    $("bar").innerHTML =
      '<select id="plfloor">' +
      opt(-1, "All floors", view.floor) +
      Array.from({ length: c.floors }, (_, i) =>
        opt(i, "Level " + (i + 1), view.floor),
      ).join("") +
      "</select>" +
      button("sheetmode", view.sheet ? "3D view" : "Plan sheet", "primary") +
      (view.sheet
        ? '<select aria-label="Place a device" id="pladdPoint"><option value="inspect">Inspect</option>' +
          (view.system === "all"
            ? ""
            : '<option value="port">Move port</option>') +
          devices
            .map((x) => '<option value="' + x + '">+ ' + x + "</option>")
            .join("") +
          "</select>" +
          button("svg", "Save SVG")
        : button("top", view.top ? "Orbit" : "Top") +
          button("explode", view.explode ? "Stack" : "Explode") +
          button("arch", view.arch ? "Hide shell" : "Show shell") +
          button("fit", "Fit"));
    if ($("addPoint"))
      $("addPoint").onchange = () => {
        const placing = val("addPoint") !== "inspect";
        $("sheetView").style.cursor = placing ? "crosshair" : "";
        message(
          val("addPoint") === "port"
            ? "Click the plan to set the service port for every level."
            : placing
              ? "Click in a room to preview a " +
                val("addPoint") +
                " on Level " +
                (view.floor + 1) +
                "."
              : "Select a route to inspect it.",
        );
      };
    $("floor").onchange = () => {
      view.floor = num("floor");
      if (view.floor < 0) view.sheet = false;
      search = "";
      view.selected = "";
      render();
    };
    right();
    paint();
    message(
      fmt(r.routes.length) +
        " paths · whole project   ·   " +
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
          ? row("Lowest · one outlet", fmt(weakest.hydro.residual) + " kPa") +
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
        "<details open><summary>Full demand · " +
        r.study.stress.length +
        " paths to check</summary><p>Every modeled outlet runs at its entered rate. These checks are separate from drawing flags.</p>" +
        r.study.stress
          .slice(0, 12)
          .map((x) =>
            button(
              "trace/" + r.routes.indexOf(x),
              esc(x.id + " · " + x.stress),
              "wide",
            ),
          )
          .join("") +
        "</details>" +
        '<hr><h3>Scenario inputs</h3><div class="grid">' +
        Object.entries(inputs)
          .map(([k, [label, d, min, max]]) =>
            field("in" + k, label, a[k], min, max),
          )
          .join("") +
        "</div><p>Single-phase resistive loads. Copper area uses voltage drop only. Compare one outlet with all outlets on fixed paths. Shared flows add on matching segments. Pipe bores are uniform per category. Excludes fittings, pressure balancing, partial flow, protection and code checks. See Excel for details.</p>",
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
    $("use").onchange = () => {
      if (c.scope !== "marked") fields(counts(val("use"), room));
    };
    fill();
  }
  function plates() {
    show(
      "Level drawings",
      '<p>The base floor repeats until replaced. Import an aligned sheet of the same width and depth with identical margins. Its wall and room geometry will replace the selected level. Check all inferred uses. Base structural blocks are carried over. Replacing a sheet clears added points on that level.</p><label>Floor<select id="pllevel">' +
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
        a.pins = a.pins?.filter((x) => x.level !== level);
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
    if (
      a.pins &&
      (!Array.isArray(a.pins) ||
        a.pins.length > 4000 ||
        new Set(a.pins.map((x) => x.id)).size !== a.pins.length ||
        a.pins.some(
          (x) =>
            !Number.isSafeInteger(x.id) ||
            x.id < 1 ||
            !Number.isInteger(x.level) ||
            x.level < 0 ||
            x.level >= 30 ||
            !devices.includes(x.kind) ||
            ![x.u, x.v].every((v) => Number.isFinite(v) && v >= 0 && v <= 1),
        ))
    )
      throw Error("Invalid device positions");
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
    remember();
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
  function remember() {
    if (!r) return;
    drafts[source] = [p, c];
    if (source === "map") current().coordination = structuredClone(c);
  }
  let source = "demo";
  function switchTo(k) {
    remember();
    const q = current();
    if (k === "map" && (q.unscaled || !q.rooms.length)) {
      message("Confirm the plan width and room boundaries first.");
      $("source").value = source;
      return;
    }
    const old = drafts[k];
    source = k;
    if (old && k !== "map") setup(...old);
    else if (k === "maze") {
      const { plan } = structuredClone(arcade);
      plan.name = "Detour lab";
      plan.blocks.push(
        { x: 6, z: 0, w: 0.3, d: 8, h: 3, y: 0, kind: "column", id: "A" },
        { x: 4, z: 5, w: 0.3, d: 6.99, h: 3, y: 0, kind: "column", id: "B" },
      );
      setup(plan, defaults(plan));
    } else if (k === "arcade") {
      const example = structuredClone(arcade);
      example.config.scope = "marked";
      example.config.rain = 0;
      setup(example.plan, example.config);
    } else if (k === "map")
      setup(
        {
          ...q,
          routes: [],
          image: undefined,
          style: undefined,
          coordination: undefined,
        },
        q.coordination ? structuredClone(q.coordination) : undefined,
      );
    else setup(sample());
    if (k === "maze") pick(r.routes.find((x) => x.system === "water").id);
    source = k;
    $("source").value = k;
  }
  $("source").onchange = () => switchTo(val("source"));
  panel.addEventListener("close", () => {
    remember();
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
      if (act === "draft" || act === "freeze") {
        const route = r.routes.find((x) => x.id === view.selected);
        if (!route || route.room === "CORE") return;
        if (act === "draft") {
          if (!route.locked)
            editor({ p, c, r, route, show, apply, modal, esc, row });
        } else {
          const next = structuredClone(c);
          next.routing ??= {};
          const prior = next.routing[route.id];
          if (route.locked) {
            if (prior.points)
              next.routing[route.id] = {
                points: prior.points,
                firstX: prior.firstX,
              };
            else delete next.routing[route.id];
          } else
            next.routing[route.id] = {
              ...prior,
              locked: route.local,
              anchor: route.anchor,
              end: route.local.at(-1),
              height: c.height,
            };
          apply(next);
        }
        return;
      }
      if (act === "removePoint") {
        const id = r.routes.find((x) => x.id === view.selected)?.manualId;
        if (id) {
          const next = structuredClone(c);
          next.pins = next.pins.filter((x) => x.id !== id);
          for (const path of r.routes)
            if (path.manualId === id) {
              delete next.changes[path.id];
              if (next.routing && !path.locked) delete next.routing[path.id];
            }
          previewEdit(next, "Remove all connections for this fixture");
        }
      }
      if (act === "basis") {
        show(
          "Design basis",
          '<p>Marked mode uses drawing points and manually entered quantities. Unmarked positions from manual counts are proposals. Estimated mode fills missing types using room area, perimeter and use. Explicit overrides and roof counts remain in both modes.</p><select id="plbasis">' +
            opt(
              "marked",
              "Marked and entered devices only",
              c.scope || "estimate",
            ) +
            opt("estimate", "Add estimated devices", c.scope || "estimate") +
            "</select>",
          () => apply({ ...c, scope: val("basis") }),
        );
      }
      if (act === "isolate") {
        view.isolate = !view.isolate;
        render();
      }
      if (act === "port") placePort();
      if (act === "autoport") {
        const next = structuredClone(c);
        if (next.ports) delete next.ports[view.system];
        previewPort(next);
      }
      if (act === "sheetmode") {
        view.sheet = !view.sheet;
        view.top = false;
        if (view.sheet && view.floor < 0) {
          view.floor = r.routes.find((x) => x.id === view.selected)?.floor || 0;
        }
        render();
      }
      if (act === "svg") {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(
          new Blob([$("sheetView").innerHTML], { type: "image/svg+xml" }),
        );
        a.download = "L" + (view.floor + 1) + "-" + view.system + ".svg";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      }
      if (act === "exit") panel.close();
      if (act === "cancel") modal.close();
      if (act === "zones") zones();
      if (act === "plate") plates();
      if (act === "revert") {
        const a = structuredClone(c);
        if (a.plates) delete a.plates[num("level")];
        a.pins = a.pins?.filter((x) => x.level !== num("level"));
        apply(a);
      }
      if (act === "compare") compare();
      if (act === "core") apply(options[Number(k)].config);
      if (act === "study") engineering();
      if (act === "trace" || act === "feeder") {
        view.isolate = false;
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
        if (view.floor >= c.floors) view.floor = 0;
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
          view.sheet = false;
          view.floor = -1;
        }
        render();
      }
      if (act === "fit") drawer.reset();
      if (["top", "arch", "explode"].includes(act)) {
        view.sheet = false;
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
          "<p>A base plate repeats unless replaced by a level drawing. Drawing points take precedence. Estimates are optional. Service ports are assumptions until placed. Shared lengths are allocated equally across paths using each segment. Cable lengths are counted individually. Confirm counts and positions. Each electrical endpoint has a conceptual radial run to the floor panel. L, N and PE are listed separately. Switch associations are logical. Branch area estimates cover voltage drop only. Water and drains use shared risers. A sloped branch may need a raised trap. The fire layer shows illustrative sprinkler paths only.</p><p>Cross-service clearances, structural boxes and walls marked solid are screened. Ordinary wall and slab crossings require review. Same-system conflicts, code compliance and service capacity are outside these checks. Prices are sample PKR rates.</p><p>Save plaza JSON before closing. The workspace uses the room geometry from Model and has its own service plan.</p>",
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
    try {
      switchTo(mode);
    } catch (e) {
      panel.close();
      throw e;
    }
  };
}
