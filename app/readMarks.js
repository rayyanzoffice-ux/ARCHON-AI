import { createWorker } from "tesseract.js";
const roomWords = {
  bedroom: "bedroom",
  bed: "bedroom",
  master: "bedroom",
  lounge: "living",
  living: "living",
  drawing: "living",
  hall: "living",
  dining: "dining",
  kitchen: "kitchen",
  kitch: "kitchen",
  bathroom: "bath",
  bath: "bath",
  washroom: "bath",
  garage: "garage",
  porch: "garage",
  shop: "shop",
  office: "office",
  lobby: "lobby",
  store: "utility",
  garden: "garden",
  stairs: "stairs",
  staircase: "stairs",
};
const symbols = {
  wc: "WC",
  toilet: "WC",
  sink: "Basin",
  basin: "Basin",
  shower: "Shower",
  socket: "Socket",
  outlet: "Socket",
  switch: "Switch",
  light: "Light",
  lamp: "Light",
  vent: "Vent",
  drain: "Floor drain",
  data: "Data port",
  sprinkler: "Sprinkler",
  detector: "Detector",
  column: "Column",
};
export const devices = [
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
export const within = (rooms, x, z) =>
  rooms.find((r) => x >= r.x && z >= r.z && x <= r.x + r.w && z <= r.z + r.d);
async function readInk(canvas, lines) {
  if (typeof OCR_DATA === "undefined") return [];
  const url = URL.createObjectURL(
    new Blob(
      [
        OCR_CORE,
        ";\nconst localFetch=self.fetch.bind(self);self.fetch=async(u,...args)=>!String(u).includes('eng.traineddata')?localFetch(u,...args):new Response(Uint8Array.from(atob('" +
          OCR_DATA +
          "'),s=>s.charCodeAt(0)));\n",
        OCR_WORKER,
      ],
      { type: "application/javascript" },
    ),
  );
  let worker,
    timer,
    expired = false;
  try {
    worker = await new Promise((resolve, reject) => {
      timer = setTimeout(() => reject(Error("OCR timeout")), 18000);
      createWorker("eng", 1, {
        workerPath: url,
        workerBlobURL: false,
        cacheMethod: "none",
        langPath: "file:///embedded",
        errorHandler: reject,
      }).then((w) => {
        if (expired) return w.terminate();
        clearTimeout(timer);
        resolve(w);
      }, reject);
    });
    const clean = document.createElement("canvas");
    clean.width = canvas.width * 2;
    clean.height = canvas.height * 2;
    const ctx = clean.getContext("2d");
    ctx.scale(2, 2);
    ctx.drawImage(canvas, 0, 0);
    ctx.strokeStyle = "white";
    ctx.lineCap = "square";
    for (const [x, z, X, Z, t] of lines) {
      ctx.lineWidth = t + 2;
      ctx.beginPath();
      ctx.moveTo(x, z);
      ctx.lineTo(X, Z);
      ctx.stroke();
    }
    await worker.setParameters({
      tessedit_pageseg_mode: "11",
      user_defined_dpi: "200",
    });
    const { data: result } = await worker.recognize(
      clean,
      {},
      { blocks: true },
    );
    return (result.blocks || []).flatMap((b) =>
      b.paragraphs.flatMap((p) =>
        p.lines.flatMap((l) =>
          l.words.map((word) => ({
            text: word.text,
            score: word.confidence,
            x: (word.bbox.x0 + word.bbox.x1) / 4,
            z: (word.bbox.y0 + word.bbox.y1) / 4,
            line: l.text,
          })),
        ),
      ),
    );
  } finally {
    expired = true;
    clearTimeout(timer);
    worker?.terminate();
    URL.revokeObjectURL(url);
  }
}
// Isolated, dark square footprints and circular crossed lighting symbols.
function components(mask, w, h) {
  const seen = mask.slice(),
    q = new Int32Array(w * h),
    out = [];
  let letters = 0;
  for (let i = 0; i < seen.length; i++) {
    if (!seen[i]) continue;
    let n = 1,
      l = w,
      r = 0,
      t = h,
      b = 0;
    q[0] = i;
    seen[i] = 0;
    for (let k = 0; k < n; k++) {
      const j = q[k],
        x = j % w,
        y = Math.floor(j / w);
      l = Math.min(x, l);
      r = Math.max(x, r);
      t = Math.min(y, t);
      b = Math.max(y, b);
      for (const e of [j - 1, j + 1, j - w, j + w])
        if (seen[e] && Math.abs((e % w) - x) <= 1) {
          q[n++] = e;
          seen[e] = 0;
        }
    }
    const a = r - l + 1,
      d = b - t + 1;
    if (a >= 2 && d >= 5 && d < h / 9) letters++;
    if (
      Math.min(a, d) < Math.max(10, w * 0.009) ||
      Math.max(a, d) > w * 0.08 ||
      Math.abs(a - d) > a * 0.15
    )
      continue;
    const x = (l + r) / 2,
      z = (t + b) / 2;
    if (n > a * d * 0.88)
      out.push({ kind: "Column", x, z, size: a, source: "Solid square" });
    else if (a >= 16 && n > a * d * 0.18 && n < a * d * 0.66) {
      const hit = (u, v) => {
        const k = Math.round(t + v * (d - 1)) * w + Math.round(l + u * (a - 1));
        return [0, 1, -1, w, -w].some((o) => mask[k + o]);
      };
      if (
        [
          [0, 0.5],
          [1, 0.5],
          [0.5, 0],
          [0.5, 1],
          [0.5, 0.5],
          [0.15, 0.15],
          [0.85, 0.15],
          [0.15, 0.85],
          [0.85, 0.85],
        ].every((j) => hit(...j)) &&
        !hit(0, 0)
      )
        out.push({ kind: "Light", x, z, source: "Crossed circle" });
    }
  }
  return { out, letters };
}
export function bridge(lines, w, h) {
  const extra = [];
  for (const vert of [false, true]) {
    const a = vert ? 1 : 0,
      b = 1 - a;
    const list = lines
      .filter((s) => s[a + 2] > s[a])
      .sort((s, t) => s[a] - t[a]);
    for (const l of list) {
      const next = list.find(
        (s) => s[a] > l[a] && Math.abs(l[b] - s[b]) <= Math.max(2, l[4] * 0.45),
      );
      if (!next) continue;
      const span = next[a] - l[a + 2];
      if (
        span < Math.max(5, l[4] * 1.6) ||
        span > Math.min(w, h) * 0.23 ||
        Math.min(l[a + 2] - l[a], next[a + 2] - next[a]) < span * 0.38
      )
        continue;
      const edge = vert ? w : h;
      const line = [l[2], l[3], next[0], next[1], Math.min(l[4], next[4])];
      line[b + 2] = line[b];
      extra.push({
        line,
        kind: l[b] < edge * 0.12 || l[b] > edge * 0.88 ? "window" : "door",
      });
    }
  }
  return extra;
}
export async function identify(c, ink, lines, rooms, u) {
  const { out, letters } = components(ink, c.width, c.height);
  let words = c.words || [],
    failure = false;
  if (!words.length && letters >= 3)
    try {
      words = await readInk(c, lines);
    } catch {
      failure = true;
    }
  let width = c.realWidth || 0;
  for (const w of words) {
    const key = w.text.toLowerCase().replace(/[^a-z]/g, "");
    const dim = w.line?.match(
      /(?:sheet|overall|total)\s*(?:width)?\s*[:=]?\s*(\d+(?:\.\d+)?)\s*(mm|metres?|meters?|m\b|ft|feet|')/i,
    );
    if (dim && !width) {
      const val =
        Number(dim[1]) *
        (/mm/i.test(dim[2]) ? 0.001 : /ft|feet|'/i.test(dim[2]) ? 0.3048 : 1);
      if (val >= 1 && val <= 200) width = val;
    }
    const room = within(rooms, w.x * u, w.z * u);
    if (!room || w.score < 35) continue;
    const origin = w.vector
      ? "Vector label"
      : "OCR " + Math.round(w.score) + "%";
    if (Object.hasOwn(roomWords, key)) {
      room.kind = roomWords[key];
      room.origin = origin;
    }
    if (Object.hasOwn(symbols, key))
      out.push({ ...w, kind: symbols[key], source: origin });
  }
  const marks = [];
  for (const m of out) {
    const x = m.x * u,
      z = m.z * u,
      r = within(rooms, x, z);
    if (
      !r ||
      marks.length >= 300 ||
      marks.some(
        (k) => k.kind === m.kind && Math.hypot(k.x - x, k.z - z) < 0.18,
      )
    )
      continue;
    if (["WC", "Shower", "Basin"].includes(m.kind) && !r.origin) {
      r.kind = "bath";
      r.origin = "Fixture inference";
    }
    marks.push({
      x,
      z,
      room: r.id,
      kind: m.kind,
      source: m.source,
      size: m.size ? m.size * u : 0,
    });
  }
  return { marks, widthHint: width, readFailed: failure };
}
export function attach(p) {
  for (const r of p.rooms) r.anchors = [];
  p.blocks = p.blocks.filter((b) => !b.fromMark);
  for (const m of p.marks || []) {
    const r = within(p.rooms, m.x, m.z);
    if (!r || m.kind === "Ignore") continue;
    if (m.kind === "Column") {
      const size = m.size || 0.35;
      let id = "P" + (p.blocks.length + 1);
      while (p.blocks.some((b) => b.id === id)) id += "x";
      p.blocks.push({
        id,
        kind: "column",
        fromMark: true,
        x: m.x - size / 2,
        z: m.z - size / 2,
        w: size,
        d: size,
        h: p.h,
        y: 0,
      });
      continue;
    }
    if (devices.includes(m.kind))
      r.anchors.push({
        kind: m.kind,
        basis: m.source || "Drawing point",
        u: (m.x - r.x) / r.w,
        v: (m.z - r.z) / r.d,
      });
  }
}
