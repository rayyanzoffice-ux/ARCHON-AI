import { sheet } from "./sheet.js";
import { buildPlaza } from "./plaza.js";
export function editor({ p, c, r, route, show, apply, modal, esc, row }) {
  const id = route.id,
    prior = c.routing?.[id],
    level = route.floor;
  let points = structuredClone(prior?.points || []),
    mode = prior?.points ? "manual" : "auto",
    firstX = prior?.firstX ?? true;
  let next,
    tool = "bend",
    ruler = [],
    moving = -1,
    zoom = 1;
  const $ = (id) => modal.querySelector("#" + id);
  const btn = (id, name) =>
    '<button type="button" id="' + id + '">' + name + "</button>";
  show(
    "Edit route · " + esc(route.kind),
    '<div id="studio"><div><div class="tools">' +
      btn("addBend", "Place bends") +
      btn("measure", "Measure") +
      '<select aria-label="Grid spacing" id="spacing"><option value=".1">100 mm</option><option value=".05">50 mm</option><option value=".5">500 mm</option><option value="0">Free</option></select>' +
      btn("minus", "−") +
      btn("plus", "+") +
      btn("resetZoom", "Fit") +
      '</div><div id="viewport"><div id="draft"></div></div><small id="coords">Click the sheet to place a bend. Select a numbered point to move it.</small></div>' +
      '<div class="draftInfo"><small>L' +
      (level + 1) +
      " · " +
      esc(id) +
      '</small><h4>Route options</h4><div class="tools">' +
      btn("autoPath", "Automatic") +
      btn("xPath", "X first") +
      btn("zPath", "Z first") +
      '</div><div class="tools">' +
      btn("backPoint", "Remove last") +
      btn("clearPoints", "Clear bends") +
      btn("optimize", "Compare costs") +
      '</div><div id="delta"></div></div></div>',
    () => {
      if (next) apply(next);
    },
  );
  const submit = modal.querySelector("[type=submit]");
  const toMoney = (n) =>
    n.toLocaleString("en-US", { maximumFractionDigits: 1 });
  let model = r,
    target = route;
  function paint() {
    const v = { system: route.system, selected: id, floor: level };
    const area = $("draft");
    area.style.width = 100 * zoom + "%";
    area.innerHTML = sheet(
      p,
      c,
      model,
      v,
      model.routes.filter(
        (x) => x.floor === level && x.system === route.system,
      ),
    );
    const svg = area.querySelector("svg");
    const at = ([x, z]) => [
      +svg.dataset.x + x * svg.dataset.scale,
      +svg.dataset.z + z * svg.dataset.scale,
    ];
    const poly = (pts) => pts.map((t) => at(t).join(",")).join(" ");
    const original = route.local.map(([x, y, z]) => [x, z]);
    let overlay =
      '<polyline points="' +
      poly(original) +
      '" fill="none" stroke="#a04b10" stroke-width="2" stroke-dasharray="6 6" pointer-events="none"/>';
    if (mode === "manual")
      points.forEach((q, i) => {
        const [x, y] = at(q);
        overlay +=
          '<g data-index="' +
          i +
          '"><circle cx="' +
          x +
          '" cy="' +
          y +
          '" r="12" fill="' +
          (i === moving ? "#ff8d00" : "#183451") +
          '"/><text x="' +
          x +
          '" y="' +
          (y + 5) +
          '" text-anchor="middle" font-size="14" fill="white">' +
          (i + 1) +
          "</text></g>";
      });
    if (ruler.length)
      overlay +=
        '<polyline points="' +
        poly(ruler) +
        '" stroke="#9d2a76" stroke-width="3" fill="none"/>' +
        ruler
          .map(
            (q) =>
              '<circle cx="' +
              at(q)[0] +
              '" cy="' +
              at(q)[1] +
              '" r="6" fill="#9d2a76"/>',
          )
          .join("");
    svg.insertAdjacentHTML("beforeend", overlay);
    for (const k of ["autoPath", "xPath", "zPath", "addBend", "measure"])
      $(k).classList.toggle(
        "primary",
        [
          mode === "auto" ? "autoPath" : firstX ? "xPath" : "zPath",
          tool === "bend" ? "addBend" : "measure",
        ].includes(k),
      );
  }
  function preview() {
    next = null;
    submit.disabled = true;
    const config = structuredClone(c);
    config.routing ??= {};
    if (mode === "auto") delete config.routing[id];
    else config.routing[id] = { points: structuredClone(points), firstX };
    try {
      model = buildPlaza(p, config);
      target = model.routes.find((x) => x.id === id);
      const flags = (m) => m.routes.filter((x) => x.issue).length;
      const bends = (t) => Math.max(0, t.local.length - 2);
      const oldFlags = new Map(r.routes.map((x) => [x.id, x.issue]));
      const newFlags = model.routes.filter(
        (x) => x.id !== id && x.issue && oldFlags.get(x.id) !== x.issue,
      );
      $("delta").innerHTML =
        "<p>Dashed orange shows the original run. Bends start at the service core.</p>" +
        row(
          "Total path",
          route.length.toFixed(2) + " → " + target.length.toFixed(2) + " m",
        ) +
        row("Branch bends", bends(route) + " → " + bends(target)) +
        row("Project PKR", toMoney(r.cost) + " → " + toMoney(model.cost)) +
        row("Path flags", flags(r) + " → " + flags(model)) +
        row(
          "Demand flags",
          r.study.stress.length + " → " + model.study.stress.length,
        ) +
        "<p>" +
        esc(target.reason) +
        "</p>" +
        [target.issue, target.stress]
          .filter(Boolean)
          .map((t) => '<p class="danger">' + esc(t) + "</p>")
          .join("") +
        newFlags
          .slice(0, 4)
          .map(
            (x) =>
              '<p class="danger">Also affected · ' +
              esc(x.id) +
              " · " +
              esc(x.issue) +
              "</p>",
          )
          .join("") +
        "<small>Sample material costs. Check penetrations and installation space.</small>";
      next = config;
      submit.disabled = false;
    } catch (e) {
      model = r;
      $("delta").textContent = e.message;
    }
    paint();
  }
  function locate(e) {
    const s = $("draft").querySelector("svg"),
      v = new DOMPoint(e.clientX, e.clientY).matrixTransform(
        s.getScreenCTM().inverse(),
      );
    const g = Number($("spacing").value);
    return [
      (v.x - s.dataset.x) / s.dataset.scale,
      (v.y - s.dataset.z) / s.dataset.scale,
    ].map((n) => +(g ? Math.round(n / g) * g : n).toFixed(4));
  }
  $("draft").onclick = (e) => {
    e.stopPropagation();
    const mark = e.target.closest("[data-index]");
    if (mark && tool === "bend" && moving < 0) {
      moving = +mark.dataset.index;
      paint();
      $("coords").textContent = "Click a new position for bend " + (moving + 1);
      return;
    }
    const q = locate(e);
    if (q[0] < 0 || q[1] < 0 || q[0] > p.w || q[1] > p.d) {
      $("coords").textContent = "Click inside the plan.";
      return;
    }
    if (tool === "measure") {
      if (ruler.length === 2) ruler = [];
      ruler.push(q);
      $("coords").textContent =
        ruler.length === 1
          ? "Pick the second point."
          : "Plan distance · " +
            Math.hypot(q[0] - ruler[0][0], q[1] - ruler[0][1]).toFixed(3) +
            " m";
      paint();
      return;
    }
    mode = "manual";
    if (moving >= 0) points[moving] = q;
    else if (points.length < 32) points.push(q);
    else return;
    moving = -1;
    $("coords").textContent = "Bend · X " + q[0] + " m / Z " + q[1] + " m";
    preview();
  };
  for (const k of [
    "autoPath",
    "xPath",
    "zPath",
    "backPoint",
    "clearPoints",
    "addBend",
    "measure",
  ]) {
    $(k).onclick = () => {
      moving = -1;
      ruler = [];
      tool = k === "measure" ? "measure" : "bend";
      $("coords").textContent =
        tool === "measure"
          ? "Pick two points to measure in plan."
          : "Select a numbered bend to move it or click to add.";
      if (k === "autoPath") {
        mode = "auto";
        points = [];
      }
      if (k === "xPath" || k === "zPath") {
        mode = "manual";
        firstX = k === "xPath";
      }
      if (k === "backPoint") points.pop();
      if (k === "clearPoints") points = [];
      preview();
    };
  }
  for (const [k, d] of [
    ["minus", -0.5],
    ["plus", 0.5],
    ["resetZoom", 0],
  ])
    $(k).onclick = () => {
      zoom = d ? Math.min(5, Math.max(1, zoom + d)) : 1;
      paint();
    };
  $("optimize").onclick = () => {
    const results = [];
    for (const name of ["Automatic", "X first", "Z first"]) {
      const cfg = structuredClone(c);
      cfg.routing ??= {};
      if (name === "Automatic") delete cfg.routing[id];
      else cfg.routing[id] = { points: [], firstX: name === "X first" };
      const alt = buildPlaza(p, cfg),
        run = alt.routes.find((x) => x.id === id);
      results.push({
        name,
        cost: alt.cost,
        bends: run.local.length - 2,
        issue: run.issue,
        flags: alt.routes.filter((x) => x.issue).length,
        loads: alt.study.stress.length,
      });
    }
    const best = results
      .slice()
      .sort(
        (a, b) =>
          Number(!!a.issue) - Number(!!b.issue) ||
          a.flags - b.flags ||
          a.loads - b.loads ||
          a.cost - b.cost ||
          a.bends - b.bends,
      )[0];
    mode = best.name === "Automatic" ? "auto" : "manual";
    firstX = best.name === "X first";
    points = [];
    moving = -1;
    preview();
    $("delta").insertAdjacentHTML(
      "afterbegin",
      "<h4>Preview · " +
        best.name +
        "</h4>" +
        results
          .map((x) =>
            row(
              x.name + (x.issue ? " ⚠" : ""),
              toMoney(x.cost) + " PKR · " + x.flags + " flags",
            ),
          )
          .join("") +
        "<small>Ranked by route conflicts, project flags, demand flags, material cost, then bends.</small>",
    );
  };
  preview();
}
