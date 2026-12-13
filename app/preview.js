// Presentation-only facade. Never feed these guessed openings back into routing.
export function facade(p) {
  const walls = p.walls,
    front = Math.max(...walls.flatMap((r) => [r.Z, r.z]));
  const hasDoor = walls.some(
    (w) => w.kind === "door" && w.Z === front && w.z === front,
  );
  const entry = walls
    .filter(
      (w) =>
        !hasDoor &&
        w.kind === "wall" &&
        !w.solid &&
        w.z === front &&
        w.Z === front &&
        Math.abs(w.x - w.X) > 2.4,
    )
    .sort((a, b) => Math.abs(b.x - b.X) - Math.abs(a.x - a.X))[0];
  const xs = walls.flatMap((w) => [w.x, w.X]),
    zs = walls.flatMap((w) => [w.z, w.Z]);
  const minX = Math.min(...xs),
    maxX = Math.max(...xs),
    minZ = Math.min(...zs);
  const spans = walls.flatMap((w) => {
    const dx = w.X - w.x,
      dz = w.Z - w.z,
      len = Math.hypot(dx, dz);
    if (
      w.kind !== "wall" ||
      w.solid ||
      len < 2.4 ||
      !(
        (!dz && (w.z === minZ || w.z === front)) ||
        (!dx && (w.x === minX || w.x === maxX))
      )
    )
      return [w];
    let n = Math.max(1, Math.round(len / 3.6)),
      out = [];
    const add = (a, b, kind) =>
      out.push({
        ...w,
        x: w.x + dx * a,
        z: w.z + dz * a,
        X: w.x + dx * b,
        Z: w.z + dz * b,
        kind,
      });
    for (let i = 0; i < n; i++) {
      const door = w === entry && i === Math.floor(n / 2),
        width = Math.min(door ? 1.12 : 2.1, (len / n) * 0.6) / len;
      const mid = (i + 0.5) / n;
      add(i / n, mid - width / 2, "wall");
      add(mid - width / 2, mid + width / 2, door ? "door" : "window");
      add(mid + width / 2, (i + 1) / n, "wall");
    }
    return out;
  });
  return {
    ...p,
    walls: spans,
    roof: { x: minX, z: minZ, w: maxX - minX, d: front - minZ },
  };
}
