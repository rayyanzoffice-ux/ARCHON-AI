// Drawing coordinates are uniform across both axes, including margins.
export function calibratedWidth(width, a, b, metres) {
  const distance = Math.hypot(a.x - b.x, a.y - b.y);
  if (!(distance >= width * 0.02 && metres > 0))
    throw Error(
      "Use two points at least 2% of the sheet width apart and a positive length.",
    );
  const result = (width * metres) / distance;
  if (!(result >= 1 && result <= 200))
    throw Error("Check the span. Full width must be 1–200 m.");
  return +result.toFixed(5);
}

// Sample in local wall coordinates so the same tests work on either axis.
export function classifyGap({ line, kind }, ink, w, h) {
  const [x, y, X, Y, t] = line,
    L = Math.hypot(X - x, Y - y),
    dx = (X - x) / L,
    dy = (Y - y) / L;
  const hit = (u, v) => {
    const i = Math.round(x + dx * u - dy * v),
      j = Math.round(y + dy * u + dx * v);
    return i >= 0 && j >= 0 && i < w && j < h && !!ink[j * w + i];
  };
  const coverage = (fn) =>
    Array.from({ length: 21 }, (_, i) => fn(0.12 + (0.76 * i) / 20)).filter(
      Boolean,
    ).length / 21;
  // A hinge needs both a leaf and a matching circular stroke.
  for (const end of [0, 1])
    for (const side of [-1, 1]) {
      const dir = end ? -1 : 1;
      for (const inset of [0, t * 0.5, t]) {
        const origin = end * L + dir * inset,
          radius = L - 2 * inset;
        if (radius < 9) continue;
        const leaf = coverage((q) =>
          [-1, 0, 1].some((e) => hit(origin + e, side * q * radius)),
        );
        if (leaf < 0.7) continue;
        const arc = coverage((q) =>
          [-1, 0, 1].some((e) =>
            hit(
              origin + dir * (radius + e) * Math.cos((q * Math.PI) / 2),
              side * (radius + e) * Math.sin((q * Math.PI) / 2),
            ),
          ),
        );
        if (arc >= 0.65) return { kind: "door", basis: "Swing arc + leaf" };
      }
    }
  let band = false,
    gap = false;
  for (
    let offset = -Math.ceil(t * 0.7);
    offset <= Math.ceil(t * 0.7);
    offset++
  ) {
    const ratio = coverage((q) => hit(L * q, offset));
    if (ratio > 0.8) {
      if (gap) return { kind: "window", basis: "Parallel strokes" };
      band = true;
    }
    if (band && ratio < 0.2) gap = true;
  }
  return { kind, basis: "Position only · verify" };
}
