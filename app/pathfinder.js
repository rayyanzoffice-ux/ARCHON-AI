// Orthogonal A* on lanes through terminals and just beyond exclusion boxes.
// State includes the incoming axis because a change of direction has a cost.
export function searchPath(
  start,
  end,
  size,
  boxes,
  free,
  bend = 0.18,
  limit = 4200,
) {
  const axes = size.map((max, i) => {
    const lanes = new Set([start[i], end[i]]);
    for (const box of boxes)
      for (const side of [0, 1]) {
        const v = box[side][i] + (side ? 1 : -1) * 0.025;
        if (v > 0.02 && v < max - 0.02) lanes.add(v);
      }
    return [...lanes].sort((a, b) => a - b);
  });
  const [xs, zs] = axes;
  const heap = [],
    scores = new Map();
  function push(q) {
    let i = heap.length;
    while (i > 0) {
      const j = (i - 1) >> 1;
      if (heap[j].f <= q.f) break;
      heap[i] = heap[j];
      i = j;
    }
    heap[i] = q;
  }
  function pop() {
    const top = heap[0],
      tail = heap.pop();
    if (heap.length) {
      let i = 0;
      while (i * 2 + 1 < heap.length) {
        let j = i * 2 + 1;
        if (j + 1 < heap.length && heap[j + 1].f < heap[j].f) j++;
        if (heap[j].f >= tail.f) break;
        heap[i] = heap[j];
        i = j;
      }
      heap[i] = tail;
    }
    return top;
  }
  push({
    i: xs.indexOf(start[0]),
    j: zs.indexOf(start[1]),
    p: start,
    axis: -1,
    g: 0,
    f: 0,
    walk: 0,
  });
  let visited = 0;
  while (heap.length && visited++ < limit) {
    let q = pop();
    if (q.g > scores.get(q.key)) continue;
    if (q.p[0] === end[0] && q.p[1] === end[1]) {
      const path = [];
      let axis = -2;
      while (q) {
        if (axis !== q.axis) path.push(q.p);
        axis = q.axis;
        q = q.prev;
      }
      return path.reverse();
    }
    for (const [di, dj] of [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
    ]) {
      const i = q.i + di,
        j = q.j + dj,
        axis = di ? 0 : 1;
      if (i < 0 || j < 0 || i >= xs.length || j >= zs.length) continue;
      const key = (j * xs.length + i) * 2 + axis,
        p = [xs[i], zs[j]];
      const l = Math.abs(p[axis] - q.p[axis]);
      const g = q.g + l + (q.axis >= 0 && axis !== q.axis ? bend : 0);
      if (g >= (scores.get(key) ?? Infinity) - 1e-8 || !free(q.p, p, q.walk, l))
        continue;
      scores.set(key, g);
      push({
        i,
        j,
        key,
        p,
        g,
        axis,
        prev: q,
        walk: q.walk + l,
        f: g + Math.abs(p[0] - end[0]) + Math.abs(p[1] - end[1]),
      });
    }
  }
  return null;
}
export function via(start, end, points, firstX) {
  const out = [start];
  for (const b of [...points, end]) {
    const a = out.at(-1);
    const corner = firstX ? [b[0], a[1]] : [a[0], b[1]];
    for (const item of [corner, b]) {
      const last = out.at(-1);
      if (last[0] === item[0] && last[1] === item[1]) continue;
      const prev = out.at(-2);
      if (
        prev &&
        [0, 1].some((i) => prev[i] === last[i] && last[i] === item[i])
      ) {
        const j = prev[0] === last[0] ? 1 : 0;
        if ((last[j] - prev[j]) * (item[j] - last[j]) < 0)
          throw Error("Backtracking path. Change the bend order or waypoint.");
        out.pop();
      }
      out.push(item);
    }
  }
  // A crossing back through this same run would double-count physical intervals.
  for (let i = 1; i < out.length; i++)
    for (let j = i + 2; j < out.length; j++) {
      if (
        [0, 1].every(
          (k) =>
            Math.max(
              Math.min(out[i - 1][k], out[i][k]),
              Math.min(out[j - 1][k], out[j][k]),
            ) <=
            Math.min(
              Math.max(out[i - 1][k], out[i][k]),
              Math.max(out[j - 1][k], out[j][k]),
            ),
        )
      )
        throw Error("This route crosses itself. Move or remove a waypoint.");
    }
  return out;
}
