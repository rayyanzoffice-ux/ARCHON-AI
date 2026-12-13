import { classifyGap } from "./survey.js";
import { bridge, identify } from "./readMarks.js";
import { firstPage } from "./reader/pdf.js";

const round = (x) => Math.round(10000 * x) / 10000;
const err = (s) => {
  throw new Error(s);
};

function canvasFor(w, h, vector = false) {
  const s = Math.min(vector ? Infinity : 1, 1400 / Math.max(w, h));
  if (!(Math.min(w, h) * s >= 64))
    err("Drawing has invalid dimensions or is too narrow. Crop to the plan.");
  const c = document.createElement("canvas");
  c.width = Math.round(w * s);
  c.height = Math.round(h * s);
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, c.width, c.height);
  return c;
}

// Read only ENTITIES. DXF units are unspecified here, so all results need calibration.
function dxf(text) {
  const lines = text
    .replace(/^\uFEFF/, "")
    .split(/\r\n|\r|\n/)
    .map((x) => x.trim());
  const segments = [];
  let entities = false,
    obj = "",
    vertices = [],
    closed = false;
  function flush() {
    if (!entities || !["LINE", "LWPOLYLINE"].includes(obj)) return;
    if (closed) vertices.push(vertices[0]);
    for (let j = 1; j < vertices.length; j++) {
      const a = vertices[j - 1],
        b = vertices[j];
      if (![a[0], a[1], b[0], b[1]].every(Number.isFinite))
        err("Incomplete DXF coordinates.");
      if (a[0] === b[0] || a[1] === b[1]) segments.push([a, b]);
    }
  }
  for (let i = 0; i + 1 < lines.length; i += 2) {
    const code = Number(lines[i]),
      v = lines[i + 1];
    if (code === 0) {
      flush();
      obj = v;
      vertices = [];
      closed = false;
      if (obj === "ENDSEC") entities = false;
    } else if (obj === "SECTION" && code === 2) entities = v === "ENTITIES";
    else if (entities) {
      if (code === 10 || (obj === "LINE" && code === 11))
        vertices.push([Number(v)]);
      if (code === 20 || (obj === "LINE" && code === 21)) {
        if (vertices.length) vertices.at(-1)[1] = Number(v);
      }
      if (code === 70 && obj === "LWPOLYLINE") closed = !!(Number(v) & 1);
      if (code === 42 && Number(v) !== 0 && obj === "LWPOLYLINE")
        err("Convert curved polylines to straight lines before import.");
    }
  }
  flush();
  if (!segments.length || segments.length > 10000)
    err(
      "Expected 1–10,000 orthogonal LINE / LWPOLYLINE segments in an ASCII DXF.",
    );
  const xs = segments.flat().map((p) => p[0]),
    ys = segments.flat().map((p) => p[1]);
  const x0 = Math.min(...xs),
    y1 = Math.max(...ys),
    w = Math.max(...xs) - x0,
    h = y1 - Math.min(...ys);
  const c = canvasFor(w, h, true),
    ctx = c.getContext("2d");
  ctx.lineWidth = 10;
  ctx.lineCap = "square";
  ctx.beginPath();
  for (const [[x, y], [X, Y]] of segments) {
    ctx.moveTo(((x - x0) * c.width) / w, ((y1 - y) * c.height) / h);
    ctx.lineTo(((X - x0) * c.width) / w, ((y1 - Y) * c.height) / h);
  }
  ctx.stroke();
  const unit = text.match(/\$INSUNITS\s+70\s+(\d+)/);
  const factor =
    unit && { 1: 0.0254, 2: 0.3048, 4: 0.001, 5: 0.01, 6: 1 }[unit[1]];
  if (factor && w * factor >= 1 && w * factor <= 200) c.realWidth = w * factor;
  return c;
}

async function drawing(file, ext, pageNo) {
  if (ext === "pdf") return firstPage(file, canvasFor, pageNo);
  if (ext === "dxf") return dxf(await file.text());
  if (!["png", "jpg", "jpeg", "svg"].includes(ext))
    err("Use PNG, JPEG, SVG, PDF or ASCII DXF.");
  const img = new Image();
  const url = URL.createObjectURL(file);
  try {
    img.src = url;
    await img.decode();
    const c = canvasFor(img.naturalWidth, img.naturalHeight, ext === "svg");
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    return c;
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Otsu between-class variance with an explicit dark-ink cap for white sheets.
function inkMask(c) {
  const n = c.width * c.height;
  const rgba = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
  const gray = new Uint8Array(n),
    hist = new Uint32Array(256);
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const k = 4 * i,
      g = ((rgba[k] * 3 + rgba[k + 1] * 6 + rgba[k + 2]) / 10) | 0;
    gray[i] = g;
    hist[g]++;
    sum += g;
  }
  let count = 0,
    total = 0,
    max = 0,
    cutoff = 0;
  for (let k = 0; k < 255; k++) {
    count += hist[k];
    total += k * hist[k];
    if (!count || count === n) continue;
    const score =
      (total / count - (sum - total) / (n - count)) ** 2 * count * (n - count);
    if (score > max) {
      max = score;
      cutoff = k;
    }
  }
  const threshold = Math.min(175, cutoff + 10);
  let dark = 0;
  for (let i = 0; i < n; i++) dark += gray[i] = +(gray[i] <= threshold);
  if (dark > n * 0.48)
    err(
      "Expected dark walls on a light background. Crop the sheet or invert its colours.",
    );
  return gray;
}

function scan(ink, w, h, vertical) {
  const size = Math.min(w, h);
  const minLength = Math.max(8, Math.round(size * 0.065));
  const minThickness = Math.max(1, Math.round(size * 0.0028));
  const runs = [];
  for (let j = 0; j < (vertical ? w : h); j++) {
    let start = -1;
    const end = vertical ? h : w;
    for (let i = 0; i <= end; i++) {
      if (i < end && ink[vertical ? i * w + j : j * w + i]) {
        if (start < 0) start = i;
      } else if (start >= 0) {
        if (i - start >= minLength) {
          let match;
          for (let k = runs.length - 1; k >= 0; k--) {
            const r = runs[k];
            if (
              r.last === j - 1 &&
              Math.abs(r.a - start) < minLength * 0.55 &&
              Math.abs(r.b - i) < minLength * 0.55
            ) {
              match = r;
              break;
            }
          }
          if (match) {
            match.last = j;
            match.a = Math.min(start, match.a);
            match.b = Math.max(i, match.b);
          } else runs.push({ a: start, b: i, first: j, last: j });
          if (runs.length > 3500)
            err("Dense drawing. Remove annotations or crop to a single plan.");
        }
        start = -1;
      }
    }
  }
  return runs
    .filter((r) => {
      const t = r.last - r.first + 1;
      return t >= minThickness && t < size * 0.072 && r.b - r.a > t * 2;
    })
    .map((r) => {
      const mid = (r.first + r.last + 1) / 2,
        t = r.last - r.first + 1;
      const a = r.a + t / 2,
        b = r.b - t / 2;
      return vertical ? [mid, a, mid, b, t] : [a, mid, b, mid, t];
    });
}

// Flood fill bounded voids in the vectorized mask. Only emit rectangular room candidates.
function spaces(lines, w, h, u) {
  const mask = new Uint8Array(w * h),
    q = new Int32Array(w * h),
    rooms = [];
  for (const [x, y, X, Y, t] of lines) {
    const x1 = Math.max(0, Math.floor(x - t / 2)),
      x2 = Math.min(w, Math.ceil(X + t / 2));
    for (
      let j = Math.max(0, Math.floor(y - t / 2));
      j < Math.min(h, Y + t / 2);
      j++
    )
      mask.fill(1, j * w + x1, j * w + x2);
  }
  let skipped = 0,
    irregular = 0;
  for (let i = 0; i < mask.length; i++) {
    if (mask[i]) continue;
    let lo = w,
      hi = 0,
      top = h,
      bottom = 0,
      n = 0;
    function visit(p) {
      if (!mask[p]) {
        mask[p] = 1;
        q[n++] = p;
      }
    }
    visit(i);
    for (let j = 0; j < n; j++) {
      const p = q[j],
        x = p % w,
        y = (p / w) | 0;
      lo = Math.min(lo, x);
      hi = Math.max(hi, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
      if (x) visit(p - 1);
      if (x < w - 1) visit(p + 1);
      if (y) visit(p - w);
      if (y < h - 1) visit(p + w);
    }
    if (!lo || !top || hi === w - 1 || bottom === h - 1 || n < w * h * 0.008)
      continue;
    const a = hi - lo + 1,
      b = bottom - top + 1;
    if (n < a * b * 0.96) {
      // Largest interior rectangle via monotone histogram stack. Nonrectangular
      // zones remain flagged because this loses alcoves and circulation areas.
      const member = new Uint8Array(a * b),
        heights = new Int32Array(a + 1);
      for (let j = 0; j < n; j++)
        member[(((q[j] / w) | 0) - top) * a + ((q[j] % w) - lo)] = 1;
      let best = { area: 0 };
      for (let row = 0; row < b; row++) {
        const stack = [];
        for (let col = 0; col <= a; col++) {
          heights[col] =
            col < a && member[row * a + col] ? heights[col] + 1 : 0;
          while (stack.length && heights[stack.at(-1)] > heights[col]) {
            const height = heights[stack.pop()],
              start = stack.length ? stack.at(-1) + 1 : 0;
            const width = col - start,
              area = width * height;
            if (area > best.area) best = { area, width, height, start, row };
          }
          stack.push(col);
        }
      }
      if (
        best.area >= n * 0.22 &&
        Math.min(best.width, best.height) * u > 0.65
      ) {
        rooms.push({
          id: "R" + (rooms.length + 1),
          kind: "utility",
          irregular: true,
          x: round((lo + best.start) * u),
          z: round((top + best.row - best.height + 1) * u),
          w: round(best.width * u),
          d: round(best.height * u),
        });
        irregular++;
      } else skipped++;
      continue;
    }
    rooms.push({
      id: "R" + (rooms.length + 1),
      kind: "utility",
      x: round(lo * u),
      z: round(top * u),
      w: round(a * u),
      d: round(b * u),
    });
  }
  return { rooms, skipped, irregular };
}

export async function recognize(file, pageNo = 1) {
  if (!file?.size || file.size > 20 * 1024 * 1024)
    err("Choose a nonempty drawing up to 20 MB.");
  const ext = file.name.split(".").pop().toLowerCase();
  const c = await drawing(file, ext, pageNo);
  const ink = inkMask(c),
    w = c.width,
    h = c.height,
    u = 12 / w;
  const lines = [...scan(ink, w, h, false), ...scan(ink, w, h, true)];
  if (lines.length > 350)
    err(
      "More than 350 line candidates. Crop to one floor and remove annotations.",
    );
  const walls = lines.map(([x, z, X, Z, t], i) => ({
    id: "W" + (i + 1),
    kind: "wall",
    solid: false,
    x: round(x * u),
    z: round(z * u),
    X: round(X * u),
    Z: round(Z * u),
    t: ext === "dxf" ? 0.15 : round(t * u),
  }));
  const openings = bridge(lines, w, h).map((o) => ({
    ...o,
    ...classifyGap(o, ink, w, h),
  }));
  const { rooms, skipped, irregular } = spaces(
    [...lines, ...openings.map((x) => x.line)],
    w,
    h,
    u,
  );
  for (const {
    line: [x, z, X, Z, t],
    kind,
    basis,
  } of openings)
    walls.push({
      id: "W" + (walls.length + 1),
      kind,
      x: x * u,
      z: z * u,
      X: X * u,
      Z: Z * u,
      t: t * u,
      solid: false,
      opening: true,
      basis,
    });
  const features = await identify(c, ink, lines, rooms, u);
  const format =
    ext === "pdf"
      ? "PDF page " + pageNo + ". "
      : ext === "dxf"
        ? "DXF orthogonal strokes only. 0.15 m initial thickness. "
        : "";
  const note = walls.length
    ? walls.length +
      " wall candidates, " +
      rooms.length +
      " room zones. " +
      (irregular ? irregular + " partial irregular zones. " : "") +
      (skipped ? skipped + " irregular areas skipped. " : "")
    : "No clear walls. Trace manually. ";
  return {
    ...features,
    pageNo,
    pages: c.pageCount || 1,
    w: 12,
    d: round(u * h),
    walls,
    rooms,
    image: c.toDataURL("image/png"),
    notes: format + note + "Verify full image width, openings and room uses.",
  };
}
