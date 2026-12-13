// All geometry is authored in metres. No correction paths or scores are stored.
export function demo(i = 0) {
  const local = i === 1;
  const p = {
    name: ["House 07", "5 Marla Residence", "Coordination Lab"][i],
    w: local ? 7.62 : 12,
    d: local ? 13.716 : 10,
    h: 3,
    clear: 0.08,
    labour: 100,
    fitting: 80,
    slope: 0.01,
    rates: { water: 300, electrical: 200, drain: 400, air: 500, data: 150 },
    carbon: {},
    routes: [],
    blocks: [],
    walls: [],
    rooms: [],
    color: "#efe6da",
    floor: local ? "#c9ac88" : "#bc9774",
  };
  const { w, d, rooms, walls, blocks, routes } = p;
  const room = (kind, x, z, w, d) =>
    rooms.push({ id: "R" + (rooms.length + 1), kind, x, z, w, d });
  function axis(vertical, k, start, ...spans) {
    let a = start;
    for (const span of spans) {
      const [b, kind = "wall"] = Array.isArray(span) ? span : [span];
      const [x, z, X, Z] = vertical ? [k, a, k, b] : [a, k, b, k];
      walls.push({
        id: "W" + (walls.length + 1),
        x,
        z,
        X,
        Z,
        t: kind === "glass" ? 0.075 : 0.16,
        kind,
        solid: false,
      });
      a = b;
    }
  }
  const H = (...a) => axis(false, ...a),
    V = (...a) => axis(true, ...a);
  function block(kind, x, y, z, w, h, d) {
    blocks.push({ id: "S" + (blocks.length + 1), kind, x, y, z, w, h, d });
  }
  function line(id, system, radius, pts, locked = false) {
    routes.push({ id, system, radius, pts, locked });
  }
  H(0, 0, w);
  if (local) {
    // 25 ft × 45 ft, 225 square feet per marla.
    H(d, 0, [3.6, "door"], 4.1, [5.1, "door"], 5.5, [7.1, "glass"], w);
    V(0, 0, 1, [3, "glass"], 5, [7, "glass"], d);
    V(w, 0, 1, [3, "glass"], 6, [7.2, "glass"], 10, [12.8, "glass"], d);
    V(3.81, 0, 4.4);
    H(4.4, 0, 2.4, [3.4, "door"], 4.3, [5.3, "door"], w);
    H(5.7, 0, 0.6, [1.5, "door"], 2.3, [3.2, "door"], 3.81);
    H(7.9, 0, 3.81);
    V(1.9, 5.7, 7.9);
    V(3.81, 5.7, 7.9);
    H(8.5, 0, 3.81);
    V(3.81, 8.5, 9.3, [10.3, "door"], d);
    room("bedroom", 0, 0, 3.81, 4.4);
    room("bedroom", 3.81, 0, 3.81, 4.4);
    room("bath", 0, 5.7, 1.9, 2.2);
    room("bath", 1.9, 5.7, 1.91, 2.2);
    room("kitchen", 3.81, 5.7, 3.81, 3.8);
    room("living", 3.81, 9.5, 3.81, d - 9.5);
    room("garage", 0, 8.5, 3.81, d - 8.5);
    block("column", 3.62, 0, 6.3, 0.38, 3, 0.38);
    line("P1", "water", 0.04, [
      [0.45, 2.3, 6.5],
      [5.7, 2.3, 6.5],
      [5.7, 2.3, 6],
    ]);
    line("E1", "electrical", 0.026, [
      [4.2, 2.75, 13],
      [7, 2.75, 13],
      [7, 2.75, 2],
      [2, 2.75, 2],
    ]);
    line("D1", "drain", 0.055, [
      [0.6, 0.35, 7.4],
      [0.6, 0.18, 13.3],
    ]);
    return p;
  }
  H(
    d,
    0,
    0.25,
    [5.5, "glass"],
    [6.55, "door"],
    [7.05, "glass"],
    9.1,
    [11.55, "glass"],
    w,
  );
  V(0, 0, 2.3, [4, "glass"], 4.5, [6.1, "glass"], d);
  V(w, 0, 1, [3.8, "glass"], 6.4, [9.2, "glass"], d);
  H(5, 8.6, w);
  V(8.6, 0, 2.8, [3.75, "door"], 6.25, [7.2, "door"], d);
  V(5, 0, 2.6);
  H(2.6, 5, 5.4, [6.3, "door"], 8.6);
  for (const z of [4, 7.4]) H(z, 5, [8, "glass"]);
  for (const x of [5, 8]) V(x, 4, [7.4, "glass"]);
  room("kitchen", 0, 0, 5, 4);
  room("dining", 0, 4, 5, 2.5);
  room("living", 0, 6.5, 5, 3.5);
  room("garden", 5, 4, 3, 3.4);
  room("bath", 5, 0, 3.6, 2.6);
  room("bedroom", 8.6, 0, 3.4, 5);
  room("bedroom", 8.6, 5, 3.4, 5);
  block("beam", 4.85, 2.3, 2.4, 0.3, 0.7, 1.3);
  line("P1", "water", 0.047, [
    [0.6, 2.46, 1.1],
    [0.6, 2.46, 3.1],
    [6.9, 2.46, 3.1],
    [6.9, 2.46, 1.6],
  ]);
  line("E1", "electrical", 0.032, [
    [0.35, 2.77, 5.7],
    [0.35, 2.77, 0.45],
    [10.6, 2.77, 0.45],
    [10.6, 2.77, 7.55],
  ]);
  if (i === 2) {
    block("column", 10.4, 0, 4.75, 0.45, 3, 0.45);
    block("column", 3.4, 0, 1, 0.5, 3, 1.6);
    block("beam", 7.7, 2.15, 0, 0.42, 0.85, 2.6);
    block("column", 2, 0, 8, 0.5, 3, 0.5);
    line("D1", "drain", 0.055, [
      [7.5, 0.4, 1],
      [1, 0.26, 1],
      [1, 0.14, 9],
    ]);
    line("N1", "data", 0.03, [
      [2.25, 2, 8.25],
      [2.25, 2, 6],
      [4.5, 2, 6],
    ]); // deliberately trapped
    line(
      "V1",
      "air",
      0.12,
      [
        [7.3, 2.2, 2],
        [9.75, 2.2, 2],
        [9.75, 2.2, 8],
      ],
      true,
    );
  }
  return p;
}
