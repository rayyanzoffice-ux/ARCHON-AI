import { inputs } from "./study.js";
import { names } from "./plaza.js";
import { zipSync, strToU8 } from "fflate";
import { jsPDF } from "jspdf";
const finite = Number.isFinite;

const fmt = (n) =>
  finite(n) ? n.toLocaleString("en-US", { maximumFractionDigits: 2 }) : "n/a";
const xml = (s) =>
  String(s)
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const formula = (f, v) => (finite(v) ? { f, v } : "Unavailable");
const cols = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
function xlsx(sheets) {
  const x = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  const rel =
    "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const pkg = "http://schemas.openxmlformats.org/package/2006/relationships";
  const mime = "application/vnd.openxmlformats-officedocument.spreadsheetml.";
  const zip = {};
  const add = (file, body) =>
    (zip[file] = strToU8(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + body,
    ));
  const names = Object.keys(sheets);
  add(
    "[Content_Types].xml",
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${mime}sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${mime}styles+xml"/>${names.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${mime}worksheet+xml"/>`).join("")}</Types>`,
  );
  add(
    "_rels/.rels",
    `<Relationships xmlns="${pkg}"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
  );
  add(
    "xl/workbook.xml",
    `<workbook xmlns="${x}" xmlns:r="${rel}"><sheets>${names.map((name, i) => `<sheet name="${name}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`,
  );
  add(
    "xl/_rels/workbook.xml.rels",
    `<Relationships xmlns="${pkg}"><Relationship Id="s" Type="${rel}/styles" Target="styles.xml"/>${names.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${rel}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}</Relationships>`,
  );
  add(
    "xl/styles.xml",
    `<styleSheet xmlns="${x}"><fonts count="2"><font><sz val="11"/><color rgb="FF1D3232"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF006D63"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFEDF7F5"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="5">${[0, 2, 3, 0, 3].map((fill, i) => `<xf numFmtId="${i >= 3 ? 4 : 0}" fontId="${i === 1 ? 1 : 0}" fillId="${fill}" borderId="0" xfId="0" applyFill="1" applyFont="1" applyNumberFormat="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>`).join("")}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
  );
  names.forEach((name, i) => {
    const rows = sheets[name],
      widths = rows[0].map((s, j) =>
        rows.reduce(
          (w, r) =>
            Math.max(
              w,
              typeof r[j] === "string" ? Math.min(80, r[j].length + 5) : 0,
            ),
          16,
        ),
      );
    const body = rows
      .map(
        (row, r) =>
          `<row r="${r + 1}" ht="${row.some((a, j) => typeof a === "string" && a.length > widths[j] - 4) ? 64 : 24}" customHeight="1">${row
            .map((v, c) => {
              const number = finite(v) || typeof v?.f === "string";
              const style = r === 0 ? 1 : number ? 3 + (r % 2) : 2 * (r % 2);
              return `<c r="${cols[c]}${r + 1}" s="${style}" ${number ? 't="n"' : 't="inlineStr"'}>${number ? (v.f ? `<f>${xml(v.f)}</f><v>${v.v}</v>` : `<v>${v}</v>`) : `<is><t>${xml(v ?? "")}</t></is>`}</c>`;
            })
            .join("")}</row>`,
      )
      .join("");
    add(
      `xl/worksheets/sheet${i + 1}.xml`,
      `<worksheet xmlns="${x}"><sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${widths.map((w, j) => `<col min="${j + 1}" max="${j + 1}" width="${w}" customWidth="1"/>`).join("")}</cols><sheetData>${body}</sheetData>${rows.length > 1 ? `<autoFilter ref="A1:${cols[widths.length - 1]}${rows.length}"/>` : ""}</worksheet>`,
    );
  });
  return zipSync(zip);
}
// A route is a complete path. Installed material is deduplicated only for shared systems.
function schedule(p, c, r) {
  const rows = r.routes,
    systems = Object.keys(r.totals),
    flagged = rows.filter((x) => x.issue);
  const review = [
    ["Project", p.name],
    ["Floor count", c.floors],
    ["Floor height (m)", c.height],
    ["Drawing width (m)", p.w],
    ["Drawing depth (m)", p.d],
    ["Paths", rows.length],
    ["Paths flagged", flagged.length],
    ["Conductors per path", c.conductors],
    [
      "Grouping",
      "Feeder and radial runs are conceptual. Light and switch routes are modeled independently. This is not a switching schematic.",
    ],
    [
      "Coordinates",
      "Metres in X, Y, Z order. Y measures elevation from the project datum. Level 1 is the first floor plate.",
    ],
    [
      "Scope",
      "This schedule covers every modeled route on all levels. The viewport may show a filtered selection.",
    ],
    [
      "Review",
      "A clear status means the model reported no flag for that path. Confirm locations, sizing, separation, protection and capacity with qualified engineers.",
    ],
    [
      "Penetrations",
      "Verify permissions for every wall, slab and shaft crossing. A path through a wall does not imply permission to drill or cut.",
    ],
    [
      "Sample pricing",
      "PKR per metre, including flagged routes. Enter project rates in the quantities sheet. No labour, equipment, fittings, waste, supports or taxes included.",
    ],
    [
      "Counting",
      "Shared metres count coincident runs once within a service. Full metres sum paths to every endpoint, including repeated segments.",
    ],
    [
      "Wire and data",
      "Wire metres multiply the total electrical path by the specified conductor count. Each data path receives one cable. Other services use shared metres.",
    ],
    [
      "Safety",
      "Conceptual coordination only. Fire coverage, supply capacity, circuit protection, drainage performance and code compliance require separate verification.",
    ],
  ];
  const bill = [
    [
      "Service",
      "Endpoints",
      "Full m",
      "Shared m",
      "Basis",
      "Priced m",
      "PKR / m",
      "Amount PKR",
      "Flagged",
    ],
  ];
  for (const k of systems) {
    const t = r.totals[k],
      i = bill.length + 1;
    bill.push([
      names[k] || k,
      t.count,
      t.length,
      t.shared,
      k === "electrical" ? "Conductors" : k === "data" ? "Cable" : "Shared",
      formula(
        k === "electrical"
          ? "C" + i + "*Project!B9"
          : (k === "data" ? "C" : "D") + i,
        t.quantity,
      ),
      c.rates[k],
      formula("F" + i + "*G" + i, t.cost),
      flagged.filter((x) => x.system === k).length,
    ]);
  }
  const levels = [["Level", "Service", "Paths", "Flagged", "Full path m"]];
  for (let f = 0; f < c.floors; f++) {
    for (const k of systems) {
      const part = rows.filter((x) => x.floor === f && x.system === k);
      if (part.length)
        levels.push([
          f + 1,
          names[k] || k,
          part.length,
          part.filter((x) => x.issue).length,
          part.reduce((s, x) => s + x.length, 0),
        ]);
    }
  }
  const cores = [
    [
      "Conductor ID",
      "Path",
      "Level",
      "Space",
      "Group",
      "Device",
      "Role",
      "Length m",
      "Review",
    ],
  ];
  const conductors = rows.map((x) => {
    const roles =
      x.system === "electrical"
        ? Array.from(
            { length: c.conductors },
            (_, i) =>
              [
                ["L", "Line"],
                ["N", "Neutral"],
                ["PE", "Protective earth"],
              ][i] || ["X" + (i - 2), "Extra core " + (i - 2)],
          )
        : x.system === "data"
          ? [["DATA", "Cable"]]
          : [];
    return roles
      .map(([suffix, role]) => {
        const id = x.id + "-" + suffix;
        cores.push([
          id,
          String(x.id),
          x.floor + 1,
          String(x.room ?? ""),
          String(x.circuit ?? ""),
          String(x.kind ?? ""),
          role,
          x.length,
          String(x.issue || "No flag"),
        ]);
        return id + " (" + role + ")";
      })
      .join(", ");
  });
  const header = [
    "Path",
    "Level",
    "Space",
    "Service",
    "Device",
    "Circuit / group",
    "Endpoint X m",
    "Endpoint Y m",
    "Endpoint Z m",
    "Full path m",
    "Review",
    "Conductors along the same path",
    "From",
    "To",
    "Connection basis",
    "Port basis",
    "Route logic",
    "Linked",
    "Exclusive path m",
    "Allocated material m",
    "Allocated PKR",
    "Upstream",
    "Placement",
  ];
  const routeRows = rows.map((x, i) => [
    String(x.id),
    x.floor + 1,
    String(x.room ?? ""),
    names[x.system] || x.system,
    String(x.kind ?? ""),
    String(x.circuit ?? ""),
    ...x.endpoint,
    x.length,
    String(x.issue || "No flag"),
    conductors[i],
    x.from,
    x.to,
    x.basis,
    x.responsibility,
    x.reason,
    x.connected ? "Yes" : "No",
    x.unique,
    x.billLength,
    x.materialCost,
    x.upstream,
    x.source,
  ]);
  return {
    Project: [
      ["Plaza study", "Value / assumption"],
      ...review,
      [
        "Estimated PKR",
        bill.length === 1
          ? 0
          : formula("SUM(Quantities!H2:H" + bill.length + ")", r.cost),
      ],
    ],
    Quantities: bill,
    Levels: levels,
    Scenario: [
      ["Illustrative input", "Value"],
      ...Object.entries(inputs).map(([k, [label]]) => [label, r.study.a[k]]),
      ["Materials incl. allowance PKR", r.study.budget],
      [
        "Power",
        "Unity power factor. Copper at 0.0175 ohm mm²/m. All load at furthest point. Combined drop includes feeder. No ampacity or protection checks.",
      ],
      [
        "Supply",
        "Pressure = single outlet. FullDemand = all outlets on fixed paths. Fixed Darcy factor, no minor losses.",
      ],
      [
        "Drain",
        "Equivalent full flow area only. Excludes stack demand and partial flow.",
      ],
    ],
    Panels: [
      ["Floor panel", "Branches", "Connected W"],
      ...r.study.panels.map((x) => [x.id, x.count, x.w]),
    ],
    Branches: [
      ["Circuit", "Panel", "W", "A", "Longest m", "Drop only mm²", "Points"],
      ...r.study.circuits.map((x) => [
        x.id,
        x.panel,
        x.w,
        x.amps,
        x.longest,
        x.area,
        x.items.length,
      ]),
    ],
    Controls: [["Switch ID", "Light ID"], ...r.study.controls],
    Pressure: [
      ["Outlet", "Rise m", "Speed m/s", "Friction kPa", "Residual kPa"],
      ...r.study.water.map(({ id, hydro: h }) => [
        id,
        h.rise,
        h.speed,
        h.loss,
        h.residual,
      ]),
    ],
    Gravity: [
      ["Route", "Run m", "Total fall m", "Minimum m/m", "L/s", "Flow only mm"],
      ...r.study.drains.map(({ id, gravity: g }) => [
        id,
        g.horizontal,
        g.fall,
        g.minSlope ?? "Vertical",
        g.flow,
        g.diameter,
      ]),
    ],
    Conductors: cores,
    FullDemand: [
      [
        "Route",
        "Peak L/s",
        "Peak speed m/s",
        "Friction kPa",
        "Residual kPa",
        "Target horizontal fall m",
        "Feeder V drop",
        "Branch V drop",
        "Total drop %",
        "Review",
      ],
      ...r.routes
        .filter((x) => x.demand || x.power)
        .map((x) => {
          const d = x.demand?.conflict ? null : x.demand;
          return [
            x.id,
            d?.flow ?? "",
            d?.speed ?? "",
            x.hydro && d ? d.loss : "",
            d?.residual ?? "",
            d?.targetFall ?? "",
            x.power?.feed ?? "",
            x.power?.branch ?? "",
            x.power?.pct ?? "",
            x.stress,
          ];
        }),
    ],
    Segments: [
      [
        "ID",
        "Service",
        "Start X",
        "Start Y",
        "Start Z",
        "End X",
        "End Y",
        "End Z",
        "Length m",
        "Path uses",
        "Start degree",
        "End degree",
        "Example path",
        "Opposing uses",
        "All outlets L/s",
        "Speed m/s",
        "Water loss kPa",
      ],
      ...r.network.edges.map((e) => [
        e.id,
        names[e.system],
        ...e.a.xyz,
        ...e.b.xyz,
        e.length,
        e.count,
        e.a.adj.size,
        e.b.adj.size,
        e.owner,
        e.opposed ? "Yes" : "No",
        e.load?.flow ?? "",
        e.load?.speed ?? "",
        ["hot", "water"].includes(e.system) ? e.load.loss : "",
      ]),
    ],
    Ports: [
      ["System", "X", "Z", "Basis", "Scope"],
      ...Object.entries(r.network.roots)
        .filter(([k]) => r.totals[k].count)
        .map(([k, [x, z]]) => [
          names[k],
          x,
          z,
          c.ports?.[k] ? "Placed" : "Assumed",
          c.scope === "marked" ? "Marked and entered" : "Estimated",
        ]),
    ],
    Endpoints: [header, ...routeRows],
    Review: [header, ...routeRows.filter((_, i) => rows[i].issue)],
  };
}
const pathText = (r, round = false) =>
  r.pts
    .map((q) => q.map((v) => (round ? Number(v.toFixed(3)) : v)).join(", "))
    .join("  /  ");
function csv(s, result) {
  const encode = (x) => {
    let str = String(x ?? "");
    if (typeof x === "string" && /^[\s\x00-\x1f]*[=+@-]/.test(str))
      str = "'" + str;
    return '"' + str.replaceAll('"', '""') + '"';
  };
  return (
    "\ufeff" +
    s.Endpoints.map((row, i) =>
      [
        ...row,
        i
          ? pathText(result.routes[i - 1])
          : "Ordered vertices in metres (X, Y up, Z)",
        i ? "Concept only. Verify wall and slab penetrations." : "Scope",
      ]
        .map(encode)
        .join(","),
    ).join("\r\n")
  );
}
function pdf(s, p, c, result, snapshot) {
  const d = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
    compress: true,
  });
  const teal = "#006d63",
    ink = "#20302f",
    gray = "#5b6968",
    light = "#eef4f2",
    warn = "#a24320";
  let y = 0;
  const clean = (v) => String(v ?? "").replace(/[^\x20-\x7e\xa0-\xff]/g, " ");
  const label = (
    v,
    x,
    b,
    size = 9,
    color = ink,
    bold = false,
    align = "left",
  ) => {
    d.setFont("helvetica", bold ? "bold" : "normal")
      .setFontSize(size)
      .setTextColor(color)
      .text(clean(v), x, b, { align });
  };
  const wrap = (v, w, size = 8) =>
    d
      .setFont("helvetica", "normal")
      .setFontSize(size)
      .splitTextToSize(clean(v), w);
  const rect = (x, y, w, h, fill) => d.setFillColor(fill).rect(x, y, w, h, "F");
  function page(title, sub) {
    if (y) d.addPage();
    rect(0, 0, 297, 2.4, teal);
    label("ARCHON   /   PLAZA", 13, 12, 10, teal, true);
    label(clean(p.name).slice(0, 65), 284, 12, 10, gray, false, "right");
    label(title, 13, 24, 20, ink, true);
    label(sub, 13, 31, 9, gray);
    d.setDrawColor("#d6dfdc").line(13, 196, 284, 196);
    label(
      "Conceptual study   /   Review all routes and penetrations before construction",
      13,
      202,
      8,
      gray,
    );
    label(
      "ARCHON    /    " + d.getNumberOfPages(),
      284,
      202,
      8,
      teal,
      true,
      "right",
    );
    y = 37;
  }
  page(
    "Building services estimate",
    c.floors +
      " levels   /   " +
      fmt(c.height) +
      " m floor height   /   " +
      fmt(p.w) +
      " x " +
      fmt(p.d) +
      " m plan extent   /   All levels included",
  );
  const metrics = [
    ["MODELED PATHS", result.routes.length],
    ["FLAGGED", s.Review.length - 1],
    ["CONDUCTORS PER RUN", c.conductors],
    ["MATERIAL ESTIMATE", "PKR " + fmt(result.cost)],
  ];
  metrics.forEach(([name, n], i) => {
    let x = 13 + 68.5 * i;
    rect(x, y, 65.5, 19, light);
    label(name, x + 4, y + 6, 7.5, gray, true);
    label(n, x + 4, y + 14.5, 13, i === 1 && n ? warn : teal, true);
  });
  y += 24;
  function tableHeader(labels, widths) {
    let x = 13;
    rect(x, y, 271, 8, teal);
    labels.forEach((v, i) => {
      label(v, x + 2, y + 5.4, 8, "#ffffff", true);
      x += widths[i];
    });
    y += 8;
  }
  const widths = [41, 24, 31, 29, 33, 29, 25, 38, 21];
  tableHeader(
    [
      "Service",
      "Points",
      "Full m",
      "Shared m",
      "Basis",
      "Priced m",
      "PKR / m",
      "Amount PKR",
      "Flags",
    ],
    widths,
  );
  s.Quantities.slice(1).forEach((r, i) => {
    let x = 13;
    if (i % 2 === 0) rect(x, y, 271, 7, light);
    r.forEach((v, j) => {
      const n = v?.v ?? v;
      label(
        finite(n) ? fmt(n) : n,
        x + 2,
        y + 4.7,
        8.2,
        j === 8 && n ? warn : ink,
        j === 7,
      );
      x += widths[j];
    });
    y += 7;
  });
  y += 5;
  const split = !!snapshot;
  if (snapshot) {
    const img = d.getImageProperties(snapshot),
      scale = Math.min(116 / img.width, (188 - y) / img.height);
    d.addImage(snapshot, "JPEG", 13, y, img.width * scale, img.height * scale);
    label(
      "Current viewport. The schedule includes hidden services.",
      13,
      192,
      7.5,
      gray,
    );
  }
  const left = split ? 135 : 13;
  label("Measurement notes", left, y + 3, 10, teal, true);
  let noteY = y + 9;
  for (const note of [
    "Prices use sample or project rates, including flagged paths. Equipment, fittings, supports, waste, taxes and labour are excluded.",
    "Full length repeats common sections. Shared length counts overlapping runs once per service. Wire quantity equals full length times conductor count. Data uses one cable per path.",
    "Panel feeders, light and switch paths are conceptual. Verify control circuits independently.",
    "A clear path has no model flag. Confirm every endpoint, wall and slab crossing, shaft, capacity, fire strategy, circuit and gradient with qualified engineers.",
  ]) {
    for (const line of wrap(note, 283 - left, 8.4)) {
      label(line, left, noteY, 8.4, ink);
      noteY += 3.7;
    }
    noteY += 1.8;
  }
  const fields = [
    "Path",
    "Level",
    "Space",
    "Service",
    "Device",
    "Circuit / group",
    "Endpoint X, Y, Z",
    "Full m",
    "Review",
  ];
  const sizes = [29, 13, 21, 30, 35, 31, 47, 18, 47];
  function pathPage() {
    page(
      "Endpoint and route register",
      "Metres in X, Y, Z order. Y is elevation. Each row includes the full ordered path, rounded to 0.001 m. Use CSV or Excel for precise coordinates.",
    );
    tableHeader(fields, sizes);
  }
  pathPage();
  if (!result.routes.length) label("No modeled paths.", 13, y + 10);
  result.routes.forEach((r, i) => {
    const row = s.Endpoints[i + 1];
    const parts = [
      ...row.slice(0, 6),
      r.endpoint.map((x) => Number(x.toFixed(3))).join(", "),
      fmt(r.length),
      row[10],
    ];
    const lines = parts.map((v, j) => wrap(v, sizes[j] - 4));
    const h = Math.max(...lines.map((l) => l.length)) * 3.5 + 3;
    const vertices = wrap(
      r.from +
        " to " +
        r.to +
        " / " +
        r.source +
        " / " +
        r.responsibility +
        " port / " +
        r.reason +
        " / " +
        (row[11] ? row[11] + "    /    " : "") +
        "Path    " +
        pathText(r, true),
      265,
      7.5,
    );
    if (y + h + vertices.length * 3.2 + 3 > 194) pathPage();
    if (i % 2 === 0)
      rect(13, y, 271, Math.min(194 - y, h + vertices.length * 3.2 + 3), light);
    let x = 13;
    lines.forEach((col, j) => {
      col.forEach((line, n) =>
        label(
          line,
          x + 2,
          y + 4.2 + n * 3.5,
          8,
          j === 8 && r.issue ? warn : ink,
        ),
      );
      x += sizes[j];
    });
    y += h;
    for (const line of vertices) {
      if (y > 190) {
        pathPage();
        label(r.id + " continued", 15, y + 4, 8, teal, true);
        y += 6;
      }
      label(line, 15, y + 2.6, 7.5, gray);
      y += 3.2;
    }
    y += 3;
  });
  return d.output("arraybuffer");
}
export function plazaExport(type, p, config, result, snapshot) {
  const s = schedule(p, config, result);
  let data;
  if (type === "xlsx") {
    s.Vertices = [
      [
        "Path",
        "Level",
        "Vertex",
        "X m",
        "Y elevation m",
        "Z m",
        "Segment m",
        "Cumulative m",
      ],
    ];
    for (const r of result.routes) {
      let total = 0;
      r.pts.forEach((q, i) => {
        let delta = i ? Math.hypot(...q.map((a, j) => a - r.pts[i - 1][j])) : 0;
        total += delta;
        s.Vertices.push([r.id, r.floor + 1, i + 1, ...q, delta, total]);
      });
    }
    if (s.Vertices.length > 1048576)
      throw Error("Too many vertices for one Excel sheet. Export CSV instead.");
    data = xlsx(s);
  } else if (type === "csv") data = csv(s, result);
  else if (type === "pdf") data = pdf(s, p, config, result, snapshot);
  else throw Error("Choose PDF, CSV or XLSX.");
  const mime = {
    csv: "text/csv;charset=utf-8",
    pdf: "application/pdf",
    xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  };
  const url = URL.createObjectURL(new Blob([data], { type: mime[type] }));
  const a = document.createElement("a");
  a.href = url;
  a.download =
    "ARCHON-Plaza-" + String(p.name).replace(/[^\w-]+/g, "_") + "." + type;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
