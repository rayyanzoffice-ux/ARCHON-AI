import { performanceStudy } from "./performance.js";
// Browser-only exports. The current geometry is recomputed at export time.
import { zipSync, strToU8 } from "fflate";
import { jsPDF } from "jspdf";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { measure, metrics, clashes } from "./engine.js";

const finite = Number.isFinite;
const value = (n) => (finite(n) ? n : "Unavailable");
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
        Math.min(
          65,
          Math.max(
            16,
            ...rows.map((r) =>
              typeof r[j] === "string" ? r[j].length + 5 : 0,
            ),
          ),
        ),
      );
    const body = rows
      .map(
        (row, r) =>
          `<row r="${r + 1}" ht="${row.some((a, j) => typeof a === "string" && a.length > widths[j] - 4) ? 64 : 24}" customHeight="1">${row
            .map((v, c) => {
              const number = finite(v) || v?.f;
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
function summarize(p, base) {
  const now = metrics(p),
    old = metrics(base),
    problems = clashes(p),
    before = clashes(base);
  const rows = p.routes.map((r) => ({ ...r, ...measure(p, r) }));
  const comparison = [
    [
      "ARCHON / " + p.name + (p.unscaled ? " / Scale unverified" : ""),
      "Baseline",
      "Current",
      "Change",
    ],
  ];
  for (const [title, b, a] of [
    ["Length (m)", old.length, now.length],
    ["Bends", old.bends, now.bends],
    ["Open issues", before.length, problems.length],
    ["Materials (PKR)", old.material, now.material],
    ["Labour (PKR)", old.labour, now.labour],
    ["Total (PKR)", old.cost, now.cost],
    ["Carbon (kg CO2e)", old.carbon, now.carbon],
  ]) {
    let k = comparison.length + 1;
    comparison.push([
      title,
      value(b),
      value(a),
      finite(a) && finite(b)
        ? formula("C" + k + "-B" + k, a - b)
        : "Unavailable",
    ]);
  }
  const register = [
    ["Issue", "Route", "Related", "Type", "X (m)", "Y (m)", "Z (m)", "Details"],
    ...problems.map((q) => [
      q.id,
      q.route,
      q.other,
      q.type,
      ...q.point,
      q.detail,
    ]),
  ];
  const items = [
    [
      "Route",
      "System",
      "Diameter (mm)",
      "Length (m)",
      "Bends",
      "Rate / m",
      "Material PKR",
      "Labour PKR",
      "Total PKR",
      "Carbon kg CO2e",
      "Locked",
    ],
    ...rows.map((r, i) => {
      const k = i + 2;
      return [
        r.id,
        r.system,
        2000 * r.radius,
        r.length,
        r.bends,
        formula(
          "Rates!B" + (Object.keys(p.rates).indexOf(r.system) + 2),
          p.rates[r.system],
        ),
        formula(
          `D${k}*F${k}+E${k}*Rates!B${Object.keys(p.rates).length + 3}`,
          r.material,
        ),
        formula(`D${k}*Rates!B${Object.keys(p.rates).length + 2}`, r.labour),
        formula(`G${k}+H${k}`, r.cost),
        value(r.carbon),
        r.locked ? "Yes" : "No",
      ];
    }),
  ];
  const part = (systems) =>
    items
      .map((row, i) =>
        i
          ? row.map((item, j) => {
              const raw = item?.v ?? item;
              return finite(raw)
                ? formula("Materials!" + cols[j] + (i + 1), raw)
                : raw;
            })
          : row,
      )
      .filter((row, i) => !i || systems.includes(row[1]));
  const comparisonBySystem = [
    [
      "System",
      "Baseline m",
      "Current m",
      "Change m",
      "Baseline PKR",
      "Current PKR",
    ],
  ];
  for (const system of new Set(
    [...base.routes, ...p.routes].map((r) => r.system),
  )) {
    const sum = (project) =>
      metrics({
        ...project,
        routes: project.routes.filter((r) => r.system === system),
      });
    const a = sum(base),
      b = sum(p),
      k = comparisonBySystem.length + 1;
    comparisonBySystem.push([
      system,
      a.length,
      b.length,
      formula("C" + k + "-B" + k, b.length - a.length),
      value(a.cost),
      value(b.cost),
    ]);
  }
  if (rows.length) {
    for (const [i, column] of [
      [1, "D"],
      [2, "E"],
      [4, "G"],
      [5, "H"],
      [6, "I"],
    ]) {
      comparison[i][2] = formula(
        "SUM(Materials!" + column + "2:" + column + (rows.length + 1) + ")",
        comparison[i][2],
      );
    }
  }
  const sheets = {
    Summary: comparison,
    Scenario: [
      ["Per-run assumption or result", "Value"],
      ...Object.entries(p.demands || {}),
      ...performanceStudy(p, p.demands || {}),
    ],
    Coverage: [
      ["Service plan", "Review"],
      [
        "Origin",
        p.layout
          ? "Inferred points, verify all connections"
          : "Author supplied",
      ],
      ...(p.layout?.missing || []).map((s) => ["Unserved at generation", s]),
      ...(p.layout?.skipped || []).map((s) => ["Retained system", s]),
      ...p.routes
        .filter((r) => r.auto)
        .map((r) => [r.id + " " + r.system, "For " + r.room]),
    ],
    Comparison: comparisonBySystem,
    Materials: items,
    Pipes: part(["water", "drain"]),
    Cables: part(["electrical", "data"]),
    Issues: register,
    Rates: [
      ["Input", "Assumed value", "Units"],
      ...Object.keys(p.rates).map((s) => [s, value(p.rates[s]), "PKR / m"]),
      ["Labour", p.labour, "PKR / m"],
      ["Fitting", p.fitting, "PKR / bend"],
      ["Clearance", p.clear, "m"],
      ["Drain slope", p.slope, "rise / run"],
      ["Height", p.h, "m"],
      [
        "Scale",
        p.unscaled
          ? "Unverified. All quantities provisional."
          : "Project dimensions",
        "",
      ],
      [
        "Status",
        "Concept only. Verify all assumptions, prices and penetrations.",
        "",
      ],
    ],
    Environment: [
      ["System", "Metres", "kg CO2e / m", "kg CO2e"],
      ...Object.keys(p.rates).map((s) => {
        const l = rows
          .filter((r) => r.system === s)
          .reduce((a, r) => a + r.length, 0);
        const factor = p.carbon?.[s];
        return [
          s,
          l,
          finite(factor) && factor >= 0 ? factor : "Unavailable",
          finite(factor) && factor >= 0 ? l * factor : "Unavailable",
        ];
      }),
    ],
    Coordinates: [
      ["Route", "Point", "X (m)", "Y (m)", "Z (m)"],
      ...rows.flatMap((r) => r.pts.map((pt, i) => [r.id, i + 1, ...pt])),
    ],
  };
  return { sheets, rows, now, old, problems, before };
}

function pdf(p, snapshot, { rows, sheets, problems, before }) {
  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true });
  const teal = "#006d63",
    ink = "#18302e",
    muted = "#536b68";
  let y = 0,
    page = 0;
  const text = (
    s,
    x,
    y,
    size = 10,
    color = ink,
    bold = false,
    align = "left",
  ) =>
    doc
      .setTextColor(color)
      .setFont("helvetica", bold ? "bold" : "normal")
      .setFontSize(size)
      .text(String(s), x, y, { align });
  function start(title) {
    if (page++) doc.addPage();
    doc.setFillColor(teal).rect(15, 13, 4, 4, "F");
    text("ARCHON    /    DESIGN REVIEW", 22, 16.5, 10, teal, true);
    text(
      new Date().toISOString().slice(0, 10) +
        "    /    " +
        String(page).padStart(2, "0"),
      195,
      16.5,
      9,
      muted,
      false,
      "right",
    );
    text(title, 15, 31, 19, ink, true);
    text(
      "Preliminary coordination only. Verify dimensions, penetrations, rates and compliance before construction.",
      15,
      285,
      9,
      muted,
    );
    y = 40;
  }
  function line(s, bold = false, width = 177) {
    doc.setFont("helvetica", bold ? "bold" : "normal").setFontSize(10);
    for (const t of doc.splitTextToSize(String(s), width)) {
      if (y > 273) start("Coordination details  /  continued");
      text(t, 15, y, 10, bold ? teal : ink, bold);
      y += 5;
    }
    y += 2;
  }
  function table(data, widths, title) {
    let offset = 0;
    function row(cells, head = false) {
      doc.setFont("helvetica", head ? "bold" : "normal").setFontSize(9);
      const lines = cells.map((v, j) =>
        doc.splitTextToSize(finite(v) ? fmt(v) : String(v), widths[j] - 4),
      );
      const h = Math.max(...lines.map((a) => a.length)) * 4 + 5;
      if (y + h > 275 && !head) {
        start(title + "  /  continued");
        row(data[0], true);
      }
      doc
        .setFillColor(head ? teal : offset++ % 2 ? "#f0f6f4" : "#fafbfa")
        .rect(15, y, 180, h, "F");
      let x = 17;
      lines.forEach((a, j) => {
        a.forEach((s, k) =>
          text(s, x, y + 5.6 + 4 * k, 9, head ? "#ffffff" : ink, head),
        );
        x += widths[j];
      });
      y += h;
    }
    data.forEach((a, i) => row(a, i === 0));
    y += 6;
  }
  start("Building services review");
  line(
    p.name +
      (p.unscaled ? "   /   SCALE UNVERIFIED - PROVISIONAL ESTIMATES" : ""),
    true,
  );
  if (snapshot) {
    const img = doc.getImageProperties(snapshot);
    const scale = Math.min(180 / img.width, 95 / img.height),
      w = img.width * scale,
      h = img.height * scale;
    doc.addImage(snapshot, "JPEG", 105 - w / 2, y, w, h);
    y += h + 6;
  }
  table(
    [
      ["Quantity", "Baseline", "Current", "Net change"],
      ...sheets.Summary.slice(1).map((r) => r.map((a) => a?.v ?? a)),
    ],
    [60, 40, 40, 40],
    "Quantities",
  );
  line(
    "Net change equals current minus baseline. Negative quantities indicate reductions. Estimates cover modeled services only. Missing carbon factors are reported as unavailable.",
  );
  start("Plan and coordination issues");
  const s = Math.min(172 / p.w, 98 / p.d),
    ox = 105 - (s * p.w) / 2,
    oz = 45;
  doc.setFillColor("#f4f4f1").rect(ox, oz, s * p.w, s * p.d, "F");
  for (const a of p.walls)
    doc
      .setLineWidth(Math.max(0.3, a.t * s))
      .setDrawColor(
        a.kind === "glass"
          ? "#a0cfdb"
          : a.kind === "door"
            ? "#ddd2bb"
            : "#566361",
      )
      .line(ox + a.x * s, oz + a.z * s, ox + a.X * s, oz + a.Z * s);
  for (const a of p.blocks)
    doc
      .setFillColor("#ad9180")
      .rect(ox + a.x * s, oz + a.z * s, a.w * s, a.d * s, "F");
  const colors = {
    water: "#1689ec",
    electrical: "#e9980a",
    drain: "#8b5cf6",
    air: "#14b8a6",
    data: "#64748b",
  };
  for (const r of rows)
    for (let i = 1; i < r.pts.length; i++) {
      const [x, , z] = r.pts[i - 1],
        [X, , Z] = r.pts[i];
      doc
        .setDrawColor(colors[r.system] || teal)
        .setLineWidth(0.55)
        .line(ox + x * s, oz + z * s, ox + X * s, oz + Z * s);
    }
  for (const q of problems)
    doc
      .setFillColor("#d64040")
      .circle(ox + q.point[0] * s, oz + q.point[2] * s, 1.4, "F");
  y = oz + s * p.d + 8;
  Object.keys(colors).forEach((k, i) =>
    text(k.toUpperCase(), 15 + 30 * i, y, 9, colors[k], true),
  );
  text("ISSUE", 165, y, 9, "#d64040", true);
  y += 10;
  line(
    "Plan extent " +
      fmt(p.w) +
      " x " +
      fmt(p.d) +
      " m. Coordinates in metres, Y up. Plan for review only.",
  );
  line(problems.length + " open issues", true);
  if (p.layout) {
    line(
      "Service points and room uses are proposals. Check every connection and wall crossing.",
    );
    for (const issue of p.layout.missing)
      line("Unserved at generation: " + issue);
    for (const name of p.layout.skipped) line("Kept existing system: " + name);
  }
  for (const q of problems)
    line(
      q.id +
        "  /  " +
        q.route +
        " vs " +
        q.other +
        "  /  " +
        q.type +
        " at (" +
        q.point.map(fmt).join(", ") +
        "). " +
        q.detail,
    );
  const gone = before.filter(
    (q) =>
      !problems.some(
        (a) => a.route === q.route && a.other === q.other && a.type === q.type,
      ),
  );
  if (gone.length) {
    line("Baseline issue pairs no longer flagged", true);
    for (const q of gone)
      line(
        q.route +
          " vs " +
          q.other +
          "  /  " +
          q.type +
          ". Confirm any reroutes or removed components.",
      );
  }
  start("Materials and assumptions");
  table(
    [
      [
        "Route",
        "System",
        "Dia. mm",
        "Run m",
        "Bends",
        "Material PKR",
        "Labour PKR",
        "Total PKR",
      ],
      ...rows.map((r) => [
        r.id,
        r.system,
        r.radius * 2000,
        r.length,
        r.bends,
        r.material,
        r.labour,
        r.cost,
      ]),
    ],
    [23, 24, 18, 18, 16, 29, 26, 26],
    "Materials",
  );
  if (y + 20 + sheets.Comparison.length * 10 > 265)
    start("Services comparison");
  if (sheets.Comparison.length > 1) {
    line("Comparison by service", true);
    table(
      sheets.Comparison.map((r) => r.map((a) => a?.v ?? a)),
      [29, 28, 27, 28, 34, 34],
      "Services comparison",
    );
  }
  line("Assumed rates and geometry", true);
  line(
    Object.entries(p.rates)
      .map(([k, v]) => k + " " + fmt(v) + " PKR/m")
      .join("    /    "),
  );
  line(
    "Each bend adds " +
      fmt(p.fitting) +
      " PKR to materials. Labour adds " +
      fmt(p.labour) +
      " PKR/m. These are scenario inputs, not verified market quotations.",
  );
  line(
    "Ceiling " +
      fmt(p.h) +
      " m. Clearance " +
      fmt(p.clear) +
      " m. Minimum drain gradient " +
      fmt(p.slope * 100) +
      "%. Only designated solid walls constrain routes. Confirm all other crossings and structural information separately.",
  );
  line(
    "Carbon factors in kg CO2e per metre are user inputs. " +
      (Object.entries(p.carbon || {})
        .map(([k, v]) => k + " " + fmt(v))
        .join(", ") || "No factors specified."),
  );
  if (p.demands) {
    start("Service scenarios");
    line(
      "Per-run inputs: " +
        Object.entries(p.demands)
          .map(([k, v]) => k + " " + v)
          .join(", "),
    );
    line(
      "Flow L/min, internal bore mm, dimensionless Darcy factor, W per electrical run and m3/h per duct. Equal demand. Straight-run water friction only. No network pressure balance or sizing.",
    );
    table(
      sheets.Scenario.slice(0, 1).concat(performanceStudy(p, p.demands)),
      [105, 72],
      "Calculated values",
    );
  }
  return doc.output("arraybuffer");
}
function csv(data) {
  return (
    "\ufeff" +
    data
      .map((row) =>
        row
          .map((v) => {
            const s = String(v?.v ?? v);
            return (
              '"' +
              (typeof v === "string" && /^\s*[-+=@]/.test(s) ? "'" : "") +
              s.replaceAll('"', '""') +
              '"'
            );
          })
          .join(","),
      )
      .join("\r\n")
  );
}
export async function report(type, p, base, snapshot, group) {
  let bytes;
  if (type === "glb") {
    if (!group) throw new Error("Open the 3D model before exporting.");
    bytes = await new GLTFExporter().parseAsync(group, {
      binary: true,
      maxTextureSize: 1024,
    });
  } else {
    const data = summarize(p, base || p);
    if (type === "xlsx") bytes = xlsx(data.sheets);
    else if (type === "pdf") bytes = pdf(p, snapshot, data);
    else if (type === "csv")
      bytes = csv(
        data.sheets.Materials.map((r, i) => [
          ...r,
          i ? (p.unscaled ? "Unverified" : "Project dimensions") : "Scale",
        ]),
      );
    else throw new Error("Unknown report format");
  }
  const mime = {
    pdf: "application/pdf",
    xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    csv: "text/csv;charset=utf-8",
    glb: "model/gltf-binary",
  };
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([bytes], { type: mime[type] }));
  a.download =
    "ARCHON-" + String(p.name).replace(/[^a-zA-Z0-9_-]/g, "_") + "." + type;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
