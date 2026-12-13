// ARCHON procedural interior kit. Geometries use metres, Y up.
// Batch by source element + material to keep picking and sectioning cheap.
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const PI = Math.PI,
  sin = Math.sin,
  cos = Math.cos,
  boxGeo = new T.BoxGeometry(),
  sphere = new T.SphereGeometry(1, 12, 8),
  cyl = new T.CylinderGeometry(1, 1, 1, 16),
  rod = new T.CylinderGeometry(1, 1, 1, 6),
  flat = new T.PlaneGeometry().rotateX(-PI / 2),
  vert = new T.Vector3(),
  norm = new T.Vector3(),
  rot = new T.Quaternion(),
  up = new T.Vector3(0, 1, 0);
function randomStream(seed) {
  return () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
}

// Deterministic finish samples. Store in memory only; no network / DOM dependency.
const tiles = {};
function finish(kind) {
  if (!tiles[kind]) {
    const N = kind === "oak" ? 512 : 256,
      data = new Uint8Array(N * N * 4),
      rand = randomStream(4651);
    const tone = Array.from({ length: 128 }, () => rand() * 24 - 12);
    for (let i = 0; i < N * N; i++) {
      const x = i % N,
        y = (i / N) | 0,
        a = x / N,
        b = y / N,
        t = a * PI * 2,
        s = b * PI * 2;
      let v = 245,
        alpha = 255;
      switch (kind) {
        case "veneer":
        case "oak": {
          const row = y >> 5,
            odd = (x + row * 67) % 256;
          const grain =
            s * 51 + sin(t * 3 + s * 8) + 3 * cos(s * 18 + t) + sin(7 * t);
          v =
            229 +
            tone[2 * row + (((x + row * 67) % 512) >> 8)] +
            5 * sin(grain) +
            3 * sin(grain * 3) +
            3 * cos(s * 15 + t * 2) +
            10 * (rand() - 0.5);
          if (kind === "veneer")
            v = 230 + 7 * sin(grain) + 5 * sin(grain * 3) + 8 * (rand() - 0.5);
          else if (y % 32 === 0 || odd === 0) v -= 44;
          if (y % 32 === 1 && kind === "oak") v += 12;
          break;
        }
        case "tile":
          v =
            x % 64 === 0 || y % 64 === 0
              ? 174
              : 232 + 10 * rand() + tone[(x >> 6) + (y >> 6) * 4] * 0.45;
          break;
        case "weave":
          v = 223 + rand() * 26 + 6 * ((x % 2) + (y % 2));
          break;
        case "stone":
          v =
            229 +
            rand() * 22 -
            27 *
              Math.pow(
                Math.abs(
                  sin(t + s + sin(s * 2) + 0.15 * cos(t * 7) + 0.13 * rand()),
                ),
                14,
              );
          break;
        case "soil":
          v = 151 + rand() * 104;
          break;
        case "shadow": {
          let edge = Math.max(Math.abs(2 * a - 1), Math.abs(2 * b - 1));
          alpha = 255 * Math.min(1, Math.pow((1 - edge) * 2.5, 1.65));
          v = 255;
          break;
        }
      }
      data.set(
        [Math.min(255, v), Math.min(255, v), Math.min(255, v), alpha],
        4 * i,
      );
    }
    tiles[kind] = { N, data };
  }
  const { N, data } = tiles[kind],
    tex = new T.DataTexture(data, N, N);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.colorSpace = T.SRGBColorSpace;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.magFilter = T.LinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}
export function build(p) {
  const group = new T.Group(),
    cache = {},
    rand = randomStream(587),
    { w: W, d: D, h: H } = p;
  group.name = "Architecture";
  const milk = 0xfaf2e7,
    oak = p.style?.tones[3] || 0xc49869,
    smoke = p.style?.tones[2] || 0x272a2a,
    beige = p.style?.tones[4] || 0xd4bca4,
    brass = 0xb98f51,
    cream = 0xf4e7d5;
  function material(k) {
    const ck = wall ? "wall_" + k : k;
    if (!cache[ck]) {
      let m = { vertexColors: true, roughness: 0.81 };
      if (
        ["veneer", "oak", "stone", "tile", "weave", "soil", "shadow"].includes(
          k,
        )
      )
        m.map = finish(k);
      if (k === "stone" || k === "tile") m.roughness = 0.38;
      if (k === "glass")
        Object.assign(m, {
          transparent: true,
          opacity: 0.19,
          depthWrite: false,
          roughness: 0.15,
          metalness: 0.19,
        });
      if (k === "leaf") m.side = T.DoubleSide;
      if (k === "light")
        Object.assign(m, { emissive: 0xffdea1, emissiveIntensity: 0.69 });
      cache[ck] =
        k === "shadow"
          ? new T.MeshBasicMaterial({
              map: m.map,
              transparent: true,
              opacity: 0.39,
              depthWrite: false,
              vertexColors: true,
            })
          : new T.MeshStandardMaterial(m);
    }
    return cache[ck];
  }
  let origin = new T.Matrix4(),
    parts = {},
    id,
    wall = false;
  function flush() {
    for (const [kind, b] of Object.entries(parts)) {
      const g = new T.BufferGeometry();
      for (const a of ["position", "normal", "color", "uv"])
        g.setAttribute(
          a,
          new T.Float32BufferAttribute(b[a], a === "uv" ? 2 : 3),
        );
      g.setIndex(b.indices);
      const m = new T.Mesh(g, material(kind));
      m.userData = { id, wall };
      m.name = String(id) + "_" + kind;
      m.castShadow = kind !== "shadow" && kind !== "glass";
      m.receiveShadow = kind !== "shadow";
      if (kind === "shadow") {
        m.raycast = () => {};
        m.renderOrder = -1;
      }
      group.add(m);
    }
    parts = {};
    origin.identity();
  }
  function batch(k) {
    return (parts[k] ??= {
      position: [],
      normal: [],
      uv: [],
      color: [],
      indices: [],
    });
  }
  function place(x, y, z, angle = 0, scale = 1) {
    origin
      .makeRotationY(angle)
      .scale(new T.Vector3(scale, scale, scale))
      .setPosition(x, y, z);
  }
  const matrix = new T.Matrix4(),
    normalMatrix = new T.Matrix3(),
    color = new T.Color();
  function add(g, x, y, z, w, h, d, c, k = "mat", r = 0) {
    if (k === "oak" && id !== "floor" && id !== "site") k = "veneer";
    const b = batch(k),
      first = b.position.length / 3,
      A = g.attributes;
    if (typeof r === "number") matrix.makeRotationY(r);
    else if (r.isQuaternion) matrix.makeRotationFromQuaternion(r);
    else matrix.makeRotationFromEuler(new T.Euler(...r));
    matrix
      .scale(new T.Vector3(w, h, d))
      .setPosition(x, y, z)
      .premultiply(origin);
    normalMatrix.getNormalMatrix(matrix);
    color.set(c);
    for (let i = 0; i < A.position.count; i++) {
      vert.fromBufferAttribute(A.position, i).applyMatrix4(matrix);
      norm.fromBufferAttribute(A.normal, i).applyNormalMatrix(normalMatrix);
      b.position.push(vert.x, vert.y, vert.z);
      b.normal.push(norm.x, norm.y, norm.z);
      let ao =
        k === "shadow"
          ? 1
          : wall
            ? 0.61 + 0.39 * Math.min(1, Math.max(0, vert.y) / H)
            : 0.77 + 0.23 * Math.min(1, Math.max(0, vert.y) * 2) + 0.1 * norm.y;
      if (vert.y < 0.04 && norm.y > 0.9) ao = 1;
      b.color.push(color.r * ao, color.g * ao, color.b * ao);
      const span =
        k === "oak"
          ? 3.2
          : k === "veneer"
            ? 2.3
            : k === "tile"
              ? 2.2
              : k === "soil"
                ? 1
                : 1.15;
      if (k === "shadow") b.uv.push(A.uv.getX(i), A.uv.getY(i));
      else
        b.uv.push(
          (Math.abs(norm.x) > 0.8 ? vert.z : vert.x) / span,
          (Math.abs(norm.y) > 0.8 ? vert.z : vert.y) / span,
        );
    }
    if (g.index) for (const i of g.index.array) b.indices.push(i + first);
    else for (let i = 0; i < A.position.count; i++) b.indices.push(i + first);
  }
  const box = (...a) => add(boxGeo, ...a);
  function round(x, y, z, w, h, d, c, rad = 0.05, r = 0, k = "weave") {
    add(new RoundedBoxGeometry(w, h, d, 1, rad), x, y, z, 1, 1, 1, c, k, r);
  }
  function disk(x, y, z, r, h, c, k) {
    add(cyl, x, y, z, r, h, r, c, k);
  }
  function ball(x, y, z, r, c, sy = 1, sz = 1, k) {
    add(sphere, x, y, z, r, r * sy, r * sz, c, k);
  }
  function line(x, y, z, X, Y, Z, r, c) {
    const dv = new T.Vector3(X - x, Y - y, Z - z),
      len = dv.length();
    rot.setFromUnitVectors(up, dv.normalize());
    add(rod, (x + X) / 2, (y + Y) / 2, (z + Z) / 2, r, len, r, c, "mat", rot);
  }
  function shadow(x, z, w, d, y = 0.007, r = 0, c = 0x402e21) {
    add(flat, x, y, z, w, 1, d, c, "shadow", r);
  }
  function leaves(x, y, z, r, count, high = false) {
    const b = batch("leaf"),
      colors = high
        ? [0x4f6333, 0x8c9548, 0x657735, 0xa2a253, 0x74863c]
        : [0x354120, 0x637339, 0x929151, 0x50592b];
    for (let i = 0; i < count; i++) {
      const a = rand() * PI * 2,
        l = r * (0.44 + rand() * 0.61),
        dx = cos(a) * l,
        dz = sin(a) * l,
        dy = (high ? rand() - 0.45 : rand() * 1.14 + 0.15) * r;
      let first = b.position.length / 3;
      color.set(colors[(rand() * colors.length) | 0]);
      for (const [t, s, h] of [
        [0, 0, 0],
        [0.56, -0.135, 0.22],
        [0.55, 0, 0.27],
        [0.55, 0.135, 0.22],
        [1, 0, 0.06],
      ]) {
        vert
          .set(x + t * dx + s * dz, y + t * dy + h * r, z + t * dz - s * dx)
          .applyMatrix4(origin);
        b.position.push(vert.x, vert.y, vert.z);
        b.normal.push(0, Math.sqrt(1 - 0.19 * 0.19), 0.19);
        b.color.push(
          color.r * (0.55 + t),
          color.g * (0.55 + t),
          color.b * (0.55 + t),
        );
        b.uv.push(t, s);
      }
      for (const j of [0, 1, 2, 0, 2, 3, 2, 1, 4, 3, 2, 4])
        b.indices.push(j + first);
    }
  }
  function pot(x, y, z, r) {
    shadow(x, z, r * 3.7, r * 3.7, y + 0.008);
    disk(x, y + r, z, r, 2 * r, 0xe8d7bb, "stone");
    disk(x, y + 2 * r, z, r * 0.89, r * 0.08, 0x443422);
    for (let i = 0; i < 6; i++) {
      let tx = x + (rand() - 0.5) * r * 1.7,
        tz = z + (rand() - 0.5) * r * 1.7,
        ty = y + r * (2.4 + rand() * 1.9);
      line(x, y + 2 * r, z, tx, ty, tz, r * 0.052, 0x574638);
      leaves(tx, ty, tz, r * 1.3, 14);
    }
  }
  // Floating slab, site contact and interior finishes.
  id = "floor";
  box(
    W / 2,
    -0.135,
    D / 2,
    W + 0.17,
    0.27,
    D + 0.17,
    p.floor || 0xc99c72,
    "oak",
  );
  shadow(W / 2, D / 2, W * 1.46, D * 1.48, -0.275);
  shadow(W / 2, D / 2, W * 1.13, D * 1.14, -0.271);
  flush();
  if (p.roof) {
    let { x, z, w, d } = p.roof;
    id = "roof";
    place(x + w / 2, 0, z + d / 2);
    box(
      0,
      H + 0.1,
      0,
      w + 0.55,
      0.2,
      d + 0.55,
      p.style?.tones[5] || 0x484844,
      "stone",
    );
    box(0, H + 0.24, 0, w + 0.16, 0.09, d + 0.16, p.color);
    const finish = p.style?.tones[5] || 0x485252;
    if (p.roofType === "Gable") {
      const slope = 0.34,
        L = (d / 2 + 0.38) / cos(slope);
      for (const side of [-1, 1]) {
        box(
          0,
          H + 0.36 + (L * sin(slope)) / 2,
          (side * (d / 2 + 0.38)) / 2,
          w + 0.85,
          0.13,
          L,
          finish,
          "stone",
          [side * slope, 0, 0],
        );
        for (let i = -w / 2; i <= w / 2; i += 0.52)
          box(
            i,
            H + 0.435 + (L * sin(slope)) / 2,
            (side * (d / 2 + 0.38)) / 2,
            0.035,
            0.045,
            L,
            smoke,
            "mat",
            [side * slope, 0, 0],
          );
      }
      for (let j = 0; j < 40; j++) {
        const pitch = (L * sin(slope)) / 40;
        box(
          0,
          H + 0.29 + pitch * (j + 0.5),
          0,
          w,
          pitch + 0.002,
          d * (1 - j / 40),
          p.color,
        );
      }
    } else if (p.roofType === "Terrace") {
      for (const side of [-1, 1]) {
        box(0, H + 0.54, (side * d) / 2, w + 0.12, 0.54, 0.12, p.color);
        box((side * w) / 2, H + 0.54, 0, 0.12, 0.54, d, p.color);
      }
      for (let i = 0; i < 4; i++)
        pot(-w * 0.34 + i * w * 0.22, H + 0.29, d * 0.31, 0.21);
      for (const i of [-1, 1])
        for (const j of [-1, 1])
          box(i * w * 0.15, H + 1.35, j * d * 0.14, 0.09, 2.12, 0.09, smoke);
      for (let i = -8; i <= 8; i++)
        box(i * w * 0.021, H + 2.45, 0, 0.08, 0.14, d * 0.34, oak, "oak");
    }
    for (let i = -w * 0.45; i < w * 0.45; i += 0.19)
      box(i, H + 0.05, d / 2 + 0.33, 0.092, 0.095, 0.19, oak, "oak");
    flush();
  }
  // Project opaque walls onto the slab along the approximate daylight
  // vector. Clip to the slab footprint and soften the penumbra with taps.
  if (!p.section && !p.xray) {
    const positions = [],
      indices = [];
    for (const v of p.walls) {
      if (v.kind !== "wall" && v.kind) continue;
      for (const f of [0.82, 0.93, 1.04, 1.15]) {
        const dx = -0.36 * H * f,
          dz = -0.46 * H * f;
        let poly = [
          [v.x, v.z],
          [v.X, v.Z],
          [v.X + dx, v.Z + dz],
          [v.x + dx, v.z + dz],
        ];
        for (let dim = 0; dim < 2; dim++) {
          let next = [];
          for (let j = 0; j < poly.length; j++) {
            const a = poly[j],
              b = poly[(j + 1) % poly.length];
            if (a[dim] >= 0) next.push(a);
            if (a[dim] >= 0 !== b[dim] >= 0) {
              let t = a[dim] / (a[dim] - b[dim]);
              next.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
            }
          }
          poly = next;
        }
        const first = positions.length / 3;
        for (const [x, z] of poly) positions.push(x, 0.003, z);
        for (let j = 2; j < poly.length; j++)
          indices.push(first, first + j - 1, first + j);
      }
    }
    if (indices.length) {
      const geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
      geo.setIndex(indices);
      const sunShade = new T.Mesh(
        geo,
        new T.MeshBasicMaterial({
          transparent: true,
          opacity: 0.061,
          depthWrite: false,
          side: T.DoubleSide,
          color: 0x332e2b,
        }),
      );
      sunShade.userData.shading = true;
      sunShade.name = "Projected wall shading";
      sunShade.material.forceSinglePass = true;
      sunShade.raycast = () => {};
      group.add(sunShade);
    }
  }
  for (const v of p.walls) {
    const { x, z, X, Z, t, kind } = v,
      L = Math.hypot(X - x, Z - z);
    if (L < 0.001) continue;
    id = v.id;
    wall = true;
    place((x + X) / 2, 0, (z + Z) / 2, Math.atan2(z - Z, X - x));
    let h = p.section ? Math.min(0.92, H) : H;
    const thick = t || 0.15;
    shadow(0, 0, L + 0.38, thick + 0.68, 0.014);
    if (kind === "glass" || kind === "window") {
      let bot = kind === "window" ? Math.min(0.78, h * 0.7) : 0.045;
      if (bot > 0.08) box(0, bot / 2, 0, L, bot, thick, p.color || milk);
      box(0, (bot + h) / 2, 0, L, h - bot, 0.016, 0xb4cecc, "glass");
      for (const j of [bot, h - 0.021]) box(0, j, 0, L, 0.052, 0.086, smoke);
      let n = Math.ceil(L / 1.58);
      for (let i = 0; i <= n; i++)
        box(
          -L / 2 + (i * L) / n,
          (h + bot) / 2,
          0,
          0.05,
          h - bot,
          0.069,
          smoke,
        );
    } else if (kind === "door") {
      const top = Math.min(H, 2.21);
      if (h > top) box(0, (h + top) / 2, 0, L, h - top, thick, p.color || milk);
      for (const i of [-1, 1])
        box(
          i * (L / 2 - 0.023),
          Math.min(h, top) / 2,
          0,
          0.052,
          Math.min(h, top),
          thick + 0.018,
          oak,
          "oak",
        );
      if (h >= top) box(0, top - 0.04, 0, L, 0.08, thick + 0.018, oak, "oak");
      if (L > 2.3) {
        for (let y = top - 0.14; y > (p.section ? 0 : top - 0.61); y -= 0.126)
          if (y < h) box(0, y, 0, L - 0.08, 0.12, 0.045, 0x736b63);
        flush();
        continue;
      }
      const width = L * 0.9,
        a = (Math.abs(z - Z) > Math.abs(x - X) ? -1 : 1) * 0.93;
      box(
        -L / 2 + (width * cos(a)) / 2,
        Math.min(h, top) / 2,
        (-width * sin(a)) / 2,
        width,
        Math.min(h, top) - 0.07,
        0.042,
        0xcba884,
        "oak",
        a,
      );
      ball(
        -L / 2 + width * cos(a) * 0.88,
        0.92,
        -width * sin(a) * 0.88 + 0.035,
        0.047,
        brass,
      );
    } else {
      box(0, h / 2, 0, L + 0.006, h, thick, p.color || milk);
      box(0, 0.047, 0, L, 0.094, thick + 0.018, 0xc0aa95);
      box(0, h + 0.006, 0, L, 0.012, thick, 0xfffcf8);
    }
    flush();
  }
  wall = false;
  // Furniture is fitted to rectilinear room bounds; small rooms scale down uniformly.
  function rug(x, z, w, d) {
    shadow(x, z, w + 0.43, d + 0.43);
    box(x, 0.016, z, w, 0.022, d, 0xb9a38c, "weave");
    box(x, 0.028, z, w - 0.09, 0.004, d - 0.09, 0xe0ceb5, "weave");
    box(x, 0.031, z, w - 0.18, 0.003, d - 0.18, 0xd0b9a2, "weave");
    for (let i = -w / 2 + 0.05; i < w / 2; i += 0.055)
      box(x + i, 0.023, z, 0.017, 0.008, d + 0.094, 0xcfbea2);
  }
  function lamp(x, z, y) {
    disk(x, y + 0.022, z, 0.108, 0.044, brass);
    disk(x, y + 0.146, z, 0.018, 0.25, brass);
    ball(x, y + 0.32, z, 0.136, 0xffebc3, 1.12, 1, "light");
  }
  function table(x, z, w, d, h, c = oak, stone = false) {
    shadow(x, z, w + 0.5, d + 0.48, 0.041);
    shadow(x - 0.229, z - 0.281, w + 0.539, d + 0.6, 0.043, 0, 0x836348);
    box(x, h - 0.041, z, w, 0.082, d, c, stone ? "stone" : "oak");
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        box(
          x + a * (w / 2 - 0.086),
          h / 2 - 0.035,
          z + b * (d / 2 - 0.086),
          0.067,
          h - 0.07,
          0.067,
          0x976d46,
          "oak",
        );
  }
  function dining(x, z, deck = false) {
    table(x, z, 1.85, 0.89, 0.77, 0xd0a072);
    if (deck)
      for (let j = -4; j <= 4; j++)
        box(x, 0.773, z + j * 0.096, 1.8, 0.008, 0.008, 0x946940);
    for (const a of [-0.456, 0.456])
      for (const b of [-1, 1]) {
        const X = x + a,
          Z = z + b * 0.686;
        shadow(X, Z, 0.76, 0.76, 0.037);
        round(X, 0.47, Z, 0.46, 0.084, 0.446, cream, 0.035);
        for (const j of [-1, 1]) {
          line(
            X + j * 0.21,
            0.02,
            Z - b * 0.22,
            X + j * 0.17,
            0.45,
            Z - b * 0.15,
            0.024,
            oak,
          );
          line(
            X + j * 0.22,
            0.02,
            Z + b * 0.22,
            X + j * 0.18,
            0.81,
            Z + b * 0.22,
            0.024,
            oak,
          );
        }
        round(X, 0.79, Z + b * 0.21, 0.45, 0.18, 0.05, oak, 0.026, 0, "oak");
        if (!deck) {
          disk(X, 0.782, z + b * 0.266, 0.126, 0.022, milk);
          disk(X, 0.796, z + b * 0.266, 0.086, 0.01, beige);
        }
      }
    pot(x, 0.78, z, 0.116);
  }
  function sleep(w, d, reverse, wardrobe) {
    const s = reverse ? -1 : 1,
      head = s * (-d / 2 + 0.187);
    rug(0, head + s * 1.55, 2.35, 2.09);
    shadow(0, head + s * 1.14, 2.36, 2.89, 0.035);
    round(0, 0.59, head, 1.81, 1.16, 0.131, beige, 0.064);
    round(0, 0.225, head + s * 1.126, 1.69, 0.325, 2.12, 0xae957f, 0.086);
    round(0, 0.45, head + s * 1.128, 1.67, 0.232, 2.1, milk, 0.091);
    round(0, 0.572, head + s * 1.384, 1.75, 0.179, 1.666, 0xfffaf3, 0.087);
    round(0, 0.67, head + s * 0.793, 1.76, 0.071, 0.324, 0xf6eee1, 0.033);
    round(0, 0.69, head + s * 1.812, 1.79, 0.071, 0.61, 0xc0a185, 0.035);
    for (let j = 0; j < 12; j++)
      box(
        0,
        0.727,
        head + s * (1.57 + j * 0.043),
        1.78,
        0.008,
        0.012,
        0xb39781,
      );
    for (const a of [-1, 1]) {
      round(
        a * 0.394,
        0.688,
        head + s * 0.343,
        0.739,
        0.19,
        0.512,
        milk,
        0.095,
        [s * 0.36, a * 0.08, 0],
      );
      round(
        a * 0.289,
        0.775,
        head + s * 0.529,
        0.467,
        0.191,
        0.373,
        0xdbc2a8,
        0.089,
        [s * 0.56, -a * 0.13, 0],
      );
      shadow(a * 1.207, head + s * 0.4, 0.817, 0.826);
      box(a * 1.207, 0.256, head + s * 0.4, 0.489, 0.49, 0.447, oak, "oak");
      box(a * 1.207, 0.29, head + s * 0.4, 0.49, 0.022, 0.45, 0x8b6648);
      lamp(a * 1.207, head + s * 0.4, 0.502);
    }
    // Framed print above the bed.
    box(0, 1.844, head, 1.089, 0.804, 0.054, 0x856647);
    box(0, 1.844, head + 0.035 * s, 1.024, 0.744, 0.017, milk);
    box(0, 1.844, head + 0.052 * s, 0.858, 0.58, 0.019, 0xc5ab91);
    ball(0.167, 1.93, head + 0.07 * s, 0.163, 0xf6ddbb, 1, 0.051);
    if (d > 3.86 && wardrobe) {
      const Z = s * (d / 2 - 0.404);
      for (let j = 0; j < 4; j++) {
        box(0.44 * j - 0.417, 1.134, Z, 0.431, 2.25, 0.542, 0xcdae8a, "oak");
        box(
          0.44 * j - 0.417 + (j % 2 ? -0.171 : 0.171),
          1.09,
          Z - 0.281 * s,
          0.017,
          0.28,
          0.026,
          brass,
        );
      }
      pot(w / 2 - 0.554, 0, Z - 0.153 * s, 0.197);
    } else if (d > 3.86) {
      const Z = s * (d / 2 - 0.526);
      pot(w / 2 - 0.565, 0, Z, 0.207);
      table(-0.26, Z, 1.28, 0.428, 0.76);
      box(-0.611, 0.79, Z, 0.24, 0.055, 0.23, milk);
      lamp(0.176, Z, 0.76);
    }
  }
  function cook(w, d) {
    const z = -d / 2 + 0.469;
    shadow(0, z, w, 1.24);
    shadow(-0.07, z - 0.19, w + 0.5, 2.06, 0.009, 0, 0x836348);
    box(0, 1.166, z - 0.365, w - 0.432, 2.332, 0.037, 0xbaa68d, "veneer");
    let n = Math.max(3, Math.round((w - 0.42) / 0.59)),
      unit = (w - 0.42) / n;
    box(0, 0.414, z, w - 0.43, 0.828, 0.593, 0x776653);
    for (let j = 0; j < n; j++) {
      let x = unit * (j - (n - 1) / 2);
      box(x, 0.464, z, unit - 0.011, 0.762, 0.626, 0xcfb499, "oak");
      box(x, 1.923, z - 0.106, unit - 0.011, 0.806, 0.414, 0xdac7b0, "oak");
    }
    box(0, 0.877, z, w - 0.39, 0.074, 0.679, 0xf2e3cf, "stone");
    box(0, 1.509, z - 0.046, w - 0.52, 0.017, 0.168, 0xffe3a0, "light");
    box(0, 1.219, z - 0.334, w - 0.414, 0.614, 0.035, 0xf3dfc9, "tile");
    box(-0.655, 0.924, z, 0.675, 0.019, 0.516, smoke);
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        disk(-0.655 + a * 0.157, 0.942, z + b * 0.121, 0.091, 0.013, 0x62615d);
        disk(-0.655 + a * 0.157, 0.95, z + b * 0.121, 0.075, 0.008, 0x1f1b19);
      }
    box(0.597, 0.922, z, 0.614, 0.016, 0.408, 0xb5aba1);
    box(0.597, 0.933, z, 0.549, 0.01, 0.332, 0x655f57);
    disk(0.597, 1.07, z - 0.231, 0.021, 0.31, smoke);
    box(0.597, 1.21, z - 0.126, 0.033, 0.034, 0.216, smoke);
    pot(-w / 2 + 0.435, 0.918, z, 0.121);
    const tx = w / 2 - 0.526;
    box(tx, 1.187, z, 0.659, 2.37, 0.706, 0xb29572, "oak");
    box(tx, 1.293, z + 0.36, 0.534, 0.642, 0.026, smoke);
    box(tx, 1.539, z + 0.41, 0.45, 0.042, 0.075, 0x645449);
    if (d >= 3.28) {
      const Z = z + 2.019;
      shadow(0, Z, 2.86, 1.354);
      box(0, 0.447, Z - 0.128, 2.199, 0.896, 0.615, 0xc8a683, "oak");
      box(0, 0.912, Z, 2.397, 0.078, 0.933, milk, "stone");
      for (let a of [-1, 1])
        box(a * 1.164, 0.455, Z, 0.071, 0.91, 0.926, milk, "stone");
      for (let a of [-0.68, 0, 0.68]) {
        shadow(a, Z + 0.548, 0.656, 0.585);
        disk(a, 0.63, Z + 0.548, 0.178, 0.075, oak, "oak");
        for (let i = 0; i < 3; i++) {
          const j = (i * 2 * PI) / 3;
          line(
            a + 0.2 * sin(j),
            0.015,
            Z + 0.548 + 0.2 * cos(j),
            a + 0.112 * sin(j),
            0.613,
            Z + 0.548 + 0.112 * cos(j),
            0.022,
            oak,
          );
        }
      }
      pot(0.756, 0.951, Z, 0.134);
      disk(-0.47, 1.004, Z, 0.204, 0.09, 0x9f764b);
      for (let j = 0; j < 6; j++)
        ball(
          -0.47 + 0.11 * cos(j),
          1.062,
          Z + 0.11 * sin(j),
          0.062,
          j % 2 ? 0xc2ae41 : 0x889e31,
        );
    }
  }
  function lounge(w, d) {
    rug(0.011, 0.03, 2.796, 2.429);
    const x = 1.103;
    shadow(x, 0, 1.393, 3.051, 0.043);
    shadow(x - 0.246, -0.296, 1.551, 3.266, 0.044, 0, 0x755939);
    round(x, 0.244, 0, 0.92, 0.294, 2.676, beige, 0.072);
    round(x + 0.39, 0.593, 0, 0.203, 0.724, 2.679, 0xe2ceb4, 0.083);
    for (const j of [-1, 0, 1]) {
      const offset = j * 0.799;
      round(x - 0.08, 0.461, offset, 0.779, 0.217, 0.788, cream, 0.084);
      round(
        x + 0.19,
        0.744,
        offset,
        0.228,
        0.59,
        0.782,
        cream,
        0.096,
        [0, 0, -0.175],
      );
      if (j)
        round(
          x - 0.071,
          0.712,
          offset + j * 0.095,
          0.198,
          0.486,
          0.497,
          j > 0 ? 0xb49675 : milk,
          0.088,
          [j * 0.329, j * 0.236, -0.32],
        );
    }
    for (const a of [-1, 1])
      round(x, 0.495, 1.249 * a, 0.96, 0.467, 0.194, 0xe9d6c1, 0.079);
    round(x - 0.761, 0.33, 0.884, 0.611, 0.462, 0.813, cream, 0.093);
    shadow(-0.264, -0.194, 1.472, 1.368, 0.043);
    disk(-0.264, 0.214, -0.194, 0.344, 0.386, 0xa48768, "oak");
    disk(-0.264, 0.432, -0.194, 0.517, 0.063, 0xede0cf, "stone");
    box(-0.397, 0.489, -0.056, 0.226, 0.045, 0.307, 0x8b725b, "mat", -0.26);
    box(-0.397, 0.518, -0.056, 0.212, 0.018, 0.289, milk, "mat", -0.26);
    pot(-0.145, 0.466, -0.339, 0.088);
    const tv = -w / 2 + 0.31;
    shadow(tv, 0, 0.956, 2.384);
    box(tv, 0.198, 0, 0.381, 0.381, 2.09, oak, "oak");
    box(tv - 0.073, 1.02, 0, 0.062, 0.846, 1.479, 0x22211f);
    box(tv - 0.038, 1.02, 0, 0.016, 0.809, 1.432, 0x393736);
    pot(tv + 0.087, 0.396, 0.928, 0.092);
    pot(tv + 0.468, 0, d / 2 - 0.447, 0.196);
    const z = -1.195;
    disk(tv + 0.602, 0.028, z, 0.19, 0.046, smoke);
    line(tv + 0.602, 0.03, z, tv + 0.602, 1.79, z, 0.019, smoke);
    for (let i = 0; i < 12; i++)
      line(
        tv + 1 - 0.4 * cos(i * 0.229),
        1.79 + 0.4 * sin(i * 0.229),
        z,
        tv + 1 - 0.4 * cos((i + 1) * 0.229),
        1.79 + 0.4 * sin((i + 1) * 0.229),
        z,
        0.017,
        smoke,
      );
    ball(tv + 1.39, 1.796, z, 0.189, milk, 0.94, 1, "light");
  }
  function bathroom(w, d) {
    box(0, 0.013, 0, w - 0.125, 0.023, d - 0.125, 0xbbae9e, "tile");
    box(0, 1.214, -d / 2 + 0.113, w - 0.186, 2.428, 0.042, 0xd2c4b2, "tile");
    const x = -w / 2 + 0.651,
      z = -d / 2 + 0.685;
    box(x, 0.084, z, 1.064, 0.117, 1.064, 0xc8bbaf, "tile");
    for (let a of [-1, 1])
      box(x + a * 0.518, 1.164, z + 0.52, 0.027, 2.088, 0.027, smoke);
    box(x, 1.18, z + 0.52, 1.04, 2.08, 0.016, 0xc4dad9, "glass");
    box(x, 2.226, z + 0.52, 1.079, 0.033, 0.038, smoke);
    disk(x, 1.29, z - 0.51, 0.017, 1.72, smoke);
    box(x, 2.139, z - 0.304, 0.023, 0.026, 0.419, smoke);
    disk(x, 2.087, z - 0.098, 0.137, 0.041, smoke);
    shadow(0.073, z, 0.927, 1.104, 0.029);
    round(
      0.073,
      0.512,
      z - 0.419,
      0.415,
      0.652,
      0.163,
      milk,
      0.067,
      0,
      "stone",
    );
    ball(0.073, 0.316, z - 0.151, 0.217, milk, 0.875, 1.42);
    round(
      0.073,
      0.493,
      z - 0.138,
      0.447,
      0.068,
      0.629,
      milk,
      0.034,
      0,
      "stone",
    );
    const sx = w / 2 - 0.421;
    shadow(sx, 0, 1.08, 1.856, 0.031);
    box(sx, 0.54, 0, 0.562, 0.627, 1.414, oak, "oak");
    box(sx, 0.87, 0, 0.594, 0.072, 1.46, milk, "stone");
    round(sx, 0.973, 0, 0.421, 0.156, 0.647, milk, 0.066, 0, "stone");
    disk(sx + 0.205, 1.059, 0, 0.021, 0.32, smoke);
    box(sx + 0.134, 1.213, 0, 0.156, 0.032, 0.037, smoke);
    box(sx + 0.289, 1.664, 0, 0.04, 1.021, 1.129, 0xa5b5b8);
    pot(sx, 0.91, 0.529, 0.09);
  }
  function garden(w, d) {
    box(0, 0.024, 0, w - 0.12, 0.037, d - 0.12, 0xd0c1a7, "soil");
    for (let i = 0; i < 43; i++) {
      let x = (rand() - 0.5) * (w - 0.66),
        z = (rand() - 0.5) * (d - 0.66);
      shadow(x, z, 0.57, 0.57, 0.051, 0, 0x988672);
      if (i % 3 === 0)
        add(
          sphere,
          x,
          0.126,
          z,
          0.11 + rand() * 0.19,
          0.104 + rand() * 0.12,
          0.125 + rand() * 0.18,
          0xb0a48d,
          "stone",
          [rand(), rand(), rand()],
        );
      else leaves(x, 0.043, z, 0.17 + rand() * 0.21, 27);
    }
    shadow(-0.2, -0.13, 2.54, 2.54, 0.052, 0, 0x665541);
    const bark = 0x5a432b;
    line(0, 0.02, 0, -0.076, 1.343, 0, 0.08, bark);
    line(-0.076, 1.34, 0, 0.083, 2.29, -0.08, 0.042, bark);
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4,
        y = 1.62 + i * 0.091 + rand() * 0.2,
        r = 1 - (y - 1.62) * 0.43;
      const x = cos(a) * r,
        z = sin(a) * r;
      let tx = x * 0.57,
        ty = y - 0.42,
        tz = z * 0.57;
      line(-0.014, y - 0.894, 0, tx, ty, tz, 0.031, bark);
      for (let j = 0; j < 4; j++) {
        const bx = x + (rand() - 0.5) * 0.39,
          bz = z + (rand() - 0.5) * 0.43,
          by = y + (rand() - 0.5) * 0.52;
        line(tx, ty, tz, bx, by, bz, 0.016, bark);
        leaves(bx, by, bz, 0.22 + rand() * 0.172, 25, true);
      }
    }
  }
  if (p.furnished !== false) {
    for (const room of p.rooms) {
      id = room.id;
      const { x, z, w, d, kind } = room;
      if (w <= 0.42 || d <= 0.42) continue;
      const [minW, minD] = {
        bedroom: [3.28, 3.48],
        living: [4.31, 3.32],
        dining: [2.4, 2.329],
        garden: [3, 3.26],
        kitchen: [3.997, 2.08],
        bath: [3.24, 1.877],
      }[kind] || [1, 1];
      const scale = Math.min(1, w / minW, d / minD);
      place(x + w / 2, 0, z + d / 2, 0, scale);
      if (kind === "bedroom") {
        const clear = p.walls.every(
          (v) =>
            !(
              ["glass", "door", "window"].includes(v.kind) &&
              Math.abs(v.z - (z + d)) < 0.14 &&
              v.z === v.Z &&
              Math.min(v.x, v.X) < x + w &&
              Math.max(v.x, v.X) > x
            ),
        );
        sleep(w / scale, d / scale, false, clear);
      }
      if (kind === "living") lounge(w / scale, d / scale);
      if (kind === "kitchen") cook(w / scale, d / scale);
      const pins = room.anchors || [];
      if (
        kind === "bath" &&
        !pins.some((a) => ["WC", "Shower", "Basin"].includes(a.kind))
      )
        bathroom(w / scale, d / scale);
      if (kind === "office" || kind === "shop") {
        const n = Math.max(1, Math.min(6, Math.floor(w / 2.2)));
        for (let j = 0; j < n; j++) {
          const u = w * ((j + 0.5) / n - 0.5);
          if (kind === "office") {
            table(u, 0, Math.min((w / n) * 0.8, 1.65), 0.74, 0.76, oak);
            box(u, 1.08, 0.13, 0.62, 0.37, 0.052, smoke);
            box(u, 0.87, 0.13, 0.08, 0.22, 0.07, smoke);
            box(u, 0.46, -0.68, 0.53, 0.1, 0.45, beige, "weave");
            box(u, 0.73, -0.91, 0.53, 0.51, 0.085, beige, "weave");
            disk(u, 0.23, -0.68, 0.048, 0.45, smoke);
          } else {
            box(
              u,
              1,
              -d / 2 + 0.13,
              Math.min(1.75, (w / n) * 0.89),
              2,
              0.09,
              smoke,
            );
            for (let k = 0; k < 5; k++) {
              box(
                u,
                0.2 + k * 0.4,
                -d / 2 + 0.32,
                Math.min(1.8, (w / n) * 0.9),
                0.045,
                0.45,
                oak,
                "oak",
              );
              for (let i = -2; i <= 2; i++)
                box(
                  u + i * 0.27,
                  0.36 + k * 0.4,
                  -d / 2 + 0.3,
                  0.22,
                  0.27,
                  0.25,
                  [beige, oak, smoke, milk][(k + i + 2) % 4],
                );
            }
          }
        }
        if (kind === "shop")
          table(0, 0.16 * d, Math.min(w * 0.48, 3), 0.82, 0.96, beige, true);
        pot(w * 0.38, 0, d * 0.35, 0.19);
      }
      if (kind === "stairs") {
        const n = 18,
          span = d * 0.88;
        for (let j = 0; j < n; j++)
          box(
            0,
            (H * (j + 1)) / n - 0.07,
            span * ((j + 0.5) / n - 0.5),
            Math.min(w * 0.78, 1.45),
            0.14,
            span / n + 0.01,
            oak,
            "oak",
          );
        for (const side of [-1, 1]) {
          const x = side * Math.min(w * 0.39, 0.725);
          line(x, 0.87, -span / 2, x, H + 0.87, span / 2, 0.035, smoke);
          for (let j = 0; j < n; j += 2)
            disk(
              x,
              (H * (j + 1)) / n + 0.42,
              span * ((j + 0.5) / n - 0.5),
              0.019,
              0.86,
              smoke,
            );
        }
      }
      for (const a of pins) {
        place(x + a.u * w, 0, z + a.v * d);
        if (a.kind === "WC") {
          box(0, 0.42, -0.25, 0.42, 0.83, 0.17, milk);
          ball(0, 0.29, 0.01, 0.244, milk, 0.72, 1.32);
          disk(0, 0.46, 0.03, 0.19, 0.035, 0xbdd0d1);
        } else if (a.kind === "Basin") {
          box(0, 0.39, 0, 0.65, 0.78, 0.48, oak, "oak");
          box(0, 0.82, 0, 0.69, 0.08, 0.52, milk);
          ball(0, 0.86, 0, 0.22, 0xb0d1d4, 0.1, 0.72);
          disk(0, 0.97, -0.19, 0.021, 0.24, smoke);
        } else if (a.kind === "Shower") {
          box(0, 0.04, 0, 0.96, 0.08, 0.96, milk);
          box(0.47, 1, 0, 0.02, 2, 0.96, 0x99cece, "glass");
          disk(0, 1, -0.44, 0.02, 2, smoke);
          disk(0, 2, -0.34, 0.13, 0.04, smoke);
        } else if (a.kind === "Light")
          disk(0, H - 0.11, 0, 0.17, 0.08, 0xffe1a8, "light");
        else if (a.kind === "Floor drain") disk(0, 0.03, 0, 0.09, 0.02, smoke);
        else
          box(0, a.kind === "Switch" ? 1.2 : 0.36, 0, 0.15, 0.13, 0.07, smoke);
      }
      place(x + w / 2, 0, z + d / 2, 0, scale);
      if (kind === "dining") dining(0, 0);
      if (kind === "garden") garden(w / scale, d / scale);
      if (kind === "garage" || kind === "utility")
        box(0, 0.008, 0, w - 0.16, 0.012, d - 0.16, 0xb4ada5, "tile");
      flush();
    }
    // Garden strip and outdoor terrace, attached to a street-facing glazed lounge only.
    const living = p.rooms.find(
      (r) =>
        r.kind === "living" &&
        Math.abs(r.z + r.d - D) < 0.05 &&
        p.walls.some(
          (v) =>
            v.kind === "glass" &&
            v.z === D &&
            v.Z === D &&
            Math.abs(v.X - v.x) > 2 &&
            Math.min(v.x, v.X) < r.x + r.w,
        ),
    );
    id = "site";
    if (living && living.w > 3.5) {
      const extent = Math.min(W - living.x, living.w + 2);
      place(living.x + extent / 2, 0, D + 1.195);
      box(0, -0.168, 0, extent, 0.301, 2.28, 0xb6926d, "oak");
      for (let i = 0; i < 15; i++)
        box(0, -0.013, (i - 7) * 0.15, extent, 0.024, 0.143, 0xc49f74, "oak");
      shadow(0, 0.172, extent * 1.21, 3.29, -0.281);
      dining(0, 0, true);
      pot(-extent / 2 + 0.662, 0, -0.265, 0.224);
      flush();
    }
    for (let a of [-1, 1]) {
      place(a === 1 ? W + 0.31 : -0.31, -0.191, D / 2);
      box(0, -0.05, 0, 0.517, 0.1, D + 0.24, 0xbca789, "soil");
      for (let j = 0; j < Math.min(60, D * 3); j++) {
        let z = rand() * D - D / 2;
        shadow(0, z, 0.56, 0.85);
        leaves(0, 0, z, 0.172 + rand() * 0.187, 18);
      }
      shadow(0, 0, 1.44, D * 1.22, -0.09);
      flush();
    }
    if (W > 5) {
      place(0.775 * W, -0.193, D + 0.324);
      box(0, -0.05, 0, 0.45 * W, 0.1, 0.528, 0xbba589, "soil");
      for (let i = 0; i < Math.min(70, W * 3.28); i++) {
        const x = ((i + rand()) / Math.min(70, W * 3.28) - 0.5) * W * 0.421;
        shadow(x, 0, 0.82, 0.5);
        leaves(x, 0, 0, 0.155 + rand() * 0.216, 21);
      }
      flush();
    }
  }
  return group;
}
