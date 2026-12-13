import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { colors } from "./plaza.js";

const Y = new THREE.Vector3(0, 1, 0);
const clamp = THREE.MathUtils.clamp;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ink = "#656666";
const systemWidths = {
  air: 1.75,
  drain: 1.3,
  storm: 1.3,
  water: 1,
  hot: 1,
  fire: 1,
  data: 0.76,
  electrical: 0.82,
};

// Small batches of unit geometry. Display radii are diagrammatic and never
// written into the analytical model or the quantity schedule.
function batches(scene, resources) {
  const sets = new Map(),
    matrix = new THREE.Matrix4(),
    rotation = new THREE.Quaternion(),
    scale = new THREE.Vector3();
  function instance(kind, c, alpha, position, size, q, id, order = 0) {
    const key = kind + "/" + alpha + "/" + order;
    if (!sets.has(key)) sets.set(key, { kind, alpha, order, items: [] });
    matrix.compose(position, q, size);
    sets.get(key).items.push([matrix.clone(), c, id]);
  }
  return {
    box(x, y, z, w, h, d, color, alpha = 1, angle = 0, order = 0) {
      instance(
        "box",
        color,
        alpha,
        V(x, y, z),
        scale.set(w, h, d),
        rotation.setFromAxisAngle(Y, angle),
        null,
        order,
      );
    },
    pipe(a, b, r, c, alpha, id, order) {
      const dir = b.clone().sub(a),
        l = dir.length();
      if (l < 1e-5) return;
      instance(
        "tube",
        c,
        alpha,
        a.clone().lerp(b, 0.5),
        scale.set(r, l + r * 0.3, r),
        rotation.setFromUnitVectors(Y, dir.normalize()),
        id,
        order,
      );
    },
    dot(at, r, c, alpha, id, order) {
      instance(
        "dot",
        c,
        alpha,
        at,
        scale.setScalar(r),
        rotation.identity(),
        id,
        order,
      );
    },
    flush() {
      const meshes = [];
      for (const { kind, alpha, order, items } of sets.values()) {
        const geometry = resources[kind];
        const passive = kind === "box";
        const material = passive
          ? new THREE.MeshStandardMaterial({
              roughness: 0.84,
              transparent: alpha < 1,
              opacity: alpha,
              depthWrite: alpha === 1,
            })
          : new THREE.MeshBasicMaterial({
              transparent: true,
              depthWrite: alpha === 1,
              opacity: alpha,
              depthTest: order < 10,
            });
        const mesh = new THREE.InstancedMesh(geometry, material, items.length);
        mesh.renderOrder = order;
        if (!passive) {
          mesh.userData.routes = items.map((a) => a[2]);
          meshes.push(mesh);
        }
        const col = new THREE.Color();
        for (let i = 0; i < items.length; i++) {
          const [m, c] = items[i];
          mesh.setMatrixAt(i, m);
          mesh.setColorAt(i, col.set(c));
        }
        scene.add(mesh);
      }
      return meshes;
    },
  };
}

function architecture(batch, p, floor, y, H, scale, base, flat) {
  const { box } = batch,
    { w, d } = p;
  const edge = 0.075 * scale;
  // Separated slab edges and a recessed plinth give each storey a clear outline.
  box(
    w / 2,
    y - 0.1,
    d / 2,
    w + 0.22,
    0.18,
    d + 0.22,
    "#d8cdbf",
    base ? 1 : 0.27,
  );
  if (base) {
    box(w / 2, y - 0.26, d / 2, w + 0.16, 0.19, d + 0.16, "#766e66");
    for (let j = 1; j <= 7; j++)
      box(
        w / 2 + j * 0.037,
        y - 0.47 - j * 0.004,
        d / 2 + j * 0.058,
        w + 0.17 + j * edge * 1.35,
        0.012,
        d + 0.17 + j * edge * 1.35,
        "#695d4f",
        0.047,
      );
  }
  for (const z of [-0.1, d + 0.1])
    box(w / 2, y - 0.12, z, w + 0.32, 0.132, 0.07, "#8d8176", 0.87);
  for (const x of [-0.1, w + 0.1])
    box(x, y - 0.12, d / 2, 0.07, 0.132, d + 0.29, "#8d8176", 0.87);
  for (const room of p.rooms || []) {
    let tint =
      {
        bath: "#a2bebd",
        kitchen: "#e2c89f",
        garden: "#a0b591",
        garage: "#bfc7c8",
        utility: "#d1d6d6",
        office: "#b7c9c7",
      }[room.kind] || "#e2d1b9";
    box(
      room.x + room.w / 2,
      y + 0.001,
      room.z + room.d / 2,
      Math.max(0.01, room.w - 0.09),
      0.009,
      Math.max(0.01, room.d - 0.09),
      tint,
      base ? 0.66 : 0.16,
    );
  }
  for (const s of p.walls || []) {
    const dx = s.X - s.x,
      dz = s.Z - s.z,
      L = Math.hypot(dx, dz);
    if (!L || s.kind === "door") continue;
    const angle = Math.atan2(-dz, dx),
      t = Math.max(0.09, s.t || 0.14);
    const glass = s.kind === "glass" || s.kind === "window",
      solid = s.solid;
    const height = flat ? 0.08 : H - 0.19;
    const line = (h, thick, width, color, opacity) =>
      box(
        s.x + dx * 0.5,
        y + h,
        s.z + dz * 0.5,
        L,
        thick,
        width,
        color,
        opacity,
        angle,
      );
    line(
      height / 2,
      height,
      t,
      glass ? "#83b8c1" : solid ? "#b28b76" : "#dfd7cb",
      flat ? 0.88 : solid ? 0.42 : glass ? 0.16 : 0.17,
    );
    line(0.052, 0.093, t + 0.02, glass ? "#70999a" : ink, flat ? 0.94 : 0.63);
    if (flat) continue;
    line(height, 0.072, t + 0.017, glass ? "#607979" : "#877d71", 0.58);
    if (glass) {
      const count = Math.ceil(L / 1.8);
      for (let i = 0; i <= count; i++) {
        box(
          s.x + (dx * i) / count,
          y + height / 2,
          s.z + (dz * i) / count,
          0.063,
          height,
          0.071,
          "#4a6868",
          0.59,
          angle,
        );
      }
    }
  }
  for (const b of p.blocks || []) {
    box(
      b.x + b.w / 2,
      y + b.y + (b.kind === "column" ? H : b.h) / 2,
      b.z + b.d / 2,
      b.w,
      b.kind === "column" ? H : b.h,
      b.d,
      b.kind === "column" ? "#625d55" : "#a1856e",
      0.72,
    );
  }
}

export function createPlazaView(canvas, onPick) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(Math.min(1.6, window.devicePixelRatio || 1));
  const scene = new THREE.Scene(),
    cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 3000);
  const controls = new OrbitControls(cam, canvas);
  controls.minZoom = 0.16;
  controls.maxZoom = 45;
  controls.maxPolarAngle = Math.PI * 0.497;
  controls.screenSpacePanning = true;
  controls.zoomToCursor = true;
  const resources = {
    box: new THREE.BoxGeometry(),
    tube: new THREE.CylinderGeometry(1, 1, 1, 8),
    dot: new THREE.SphereGeometry(1, 12, 8),
  };
  const sun = new THREE.DirectionalLight(0xfff5e4, 2.1);
  sun.position.set(-8, 20, 12);
  scene.add(sun, new THREE.HemisphereLight(0xfffbf5, 0xede2d1, 1.95));
  const group = new THREE.Group();
  scene.add(group);
  let frame = 0,
    closed = false,
    prior = "",
    pointer = null,
    active = [],
    targets = [],
    size = null;
  function clear() {
    for (const m of group.children) {
      m.material.dispose();
      m.dispose?.();
    }
    group.clear();
    active = [];
    targets = [];
  }
  function draw() {
    if (closed || !size || !canvas.clientWidth || !canvas.clientHeight) return;
    renderer.render(scene, cam);
  }
  function invalidate() {
    if (!frame && !closed)
      frame = requestAnimationFrame(() => {
        frame = 0;
        draw();
      });
  }
  function fit() {
    if (!size) return;
    const { w, d, extent, top } = size;
    const aspect = Math.max(
      0.1,
      canvas.clientWidth / (canvas.clientHeight || 1),
    );
    let target = V(w / 2, extent * 0.5, d / 2);
    let dir = top
      ? V(0, 1, 0.00001)
      : V(-0.54, extent < 0.18 * w ? 1.36 : 0.77, 1);
    cam.position
      .copy(target)
      .addScaledVector(dir.normalize(), Math.hypot(w, d, extent) * 3 + 5);
    cam.zoom = 1;
    controls.target.copy(target);
    controls.enableRotate = !top;
    controls.update();
    cam.updateMatrixWorld();
    let radius = 0;
    for (let x of [-0.4, w + 0.4])
      for (let y of [-0.5, extent + 0.3])
        for (let z of [-0.4, d + 0.4]) {
          const pt = V(x, y, z).applyMatrix4(cam.matrixWorldInverse);
          radius = Math.max(radius, Math.abs(pt.x) / aspect, Math.abs(pt.y));
        }
    radius *= 1.12;
    cam.left = -radius * aspect;
    cam.right = radius * aspect;
    cam.top = radius;
    cam.bottom = -radius;
    cam.far = Math.hypot(w, d, extent) * 10 + 50;
    cam.updateProjectionMatrix();
    invalidate();
  }
  function resize() {
    if (closed || !canvas.clientWidth || !canvas.clientHeight) return;
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    fit();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  controls.addEventListener("change", invalidate);
  function down(e) {
    pointer = [e.clientX, e.clientY];
  }
  function pick(e) {
    if (
      !pointer ||
      Math.hypot(e.clientX - pointer[0], e.clientY - pointer[1]) > 4
    )
      return;
    const r = canvas.getBoundingClientRect();
    const mouse = new THREE.Vector2(
      (2 * (e.clientX - r.left)) / r.width - 1,
      1 - (2 * (e.clientY - r.top)) / r.height,
    );
    const ray = new THREE.Raycaster();
    ray.setFromCamera(mouse, cam);
    // Resolution-independent click tolerance. Prefer an endpoint over a
    // trunk immediately behind it and the nearest level on a tie.
    const pixel = (cam.right - cam.left) / cam.zoom / r.width;
    const witness = new THREE.Vector3();
    let chosen,
      best = Infinity;
    for (const item of targets) {
      const { a, b, radius, id } = item;
      let d;
      if (b) d = Math.sqrt(ray.ray.distanceSqToSegment(a, b, witness));
      else {
        ray.ray.closestPointToPoint(a, witness);
        d = witness.distanceTo(a);
      }
      if (d > radius + pixel * 4) continue;
      const score =
        Math.max(0, d - radius) / pixel +
        (b ? 1.4 : 0) +
        witness.distanceTo(ray.ray.origin) / cam.far;
      if (score < best) {
        best = score;
        chosen = id;
      }
    }
    if (chosen != null) onPick?.(chosen);
  }
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("click", pick);
  function show(p, config, result, view) {
    if (closed) return;
    clear();
    const { w, d } = p,
      H = Number(config.height),
      floors = Number(config.floors),
      floor = Number(view.floor);
    const single = floor >= 0,
      top = !!view.top;
    const step = H * (view.explode && !single && !top ? 1.72 : 1);
    const scale = clamp(Math.max(w, d) / 28, 0.65, 2.4);
    const batch = batches(group, resources);
    const count = single ? 1 : floors;
    if (view.arch !== false)
      for (let f = 0; f < count; f++)
        architecture(
          batch,
          config.plates?.[single ? floor : f] || p,
          single ? floor : f,
          f * step,
          H,
          scale,
          f === 0,
          top,
        );
    // Position each riser segment at its actual level. Clipping a storey
    // removes lower trunks from inspection without changing saved lengths.
    const selected = view.selected;
    const exposed = result.routes.filter(
      (r) =>
        (!single || +r.floor === floor) &&
        (!view.system || view.system === "all" || r.system === view.system),
    );
    const focused = selected && exposed.find((r) => r.id === selected);
    const linked = new Set(focused?.links || []);
    const unique = new Set();
    for (const r of exposed) {
      const lift = (q) => {
        const storey = clamp(Math.floor((q[1] + 0.00001) / H), 0, +r.floor);
        const y = single
          ? clamp(q[1] - floor * H, 0, H)
          : q[1] + storey * (step - H);
        return V(q[0], y, q[2]);
      };
      const focus = r.id === selected || linked.has(r.id);
      const dim = focused && !focus;
      const color = focus
        ? linked.has(r.id)
          ? "#8b44cf"
          : "#00664b"
        : r.issue
          ? "#dd3741"
          : colors[r.system] || "#44596b";
      const alpha = dim ? 0.12 : 1;
      const radius =
        (focus ? 0.086 : dim ? 0.026 : 0.043) *
        scale *
        (systemWidths[r.system] || 1);
      const line = r.pts || [];
      for (let i = 1; i < line.length; i++) {
        if (
          single &&
          Math.max(line[i - 1][1], line[i][1]) < floor * H - 0.00001
        )
          continue;
        const a = lift(line[i - 1]),
          b = lift(line[i]);
        if (!focus) {
          const key =
            r.system + "/" + color + "/" + a.toArray() + "/" + b.toArray();
          if (unique.has(key)) continue;
          unique.add(key);
        }
        if (a.distanceToSquared(b) > 1e-10)
          targets.push({ a, b, radius, id: r.id });
        batch.pipe(a, b, radius, color, alpha, r.id, focus ? 11 : 2);
      }
      const terminal = r.endpoint || line.at(-1);
      if (terminal) {
        const point = lift(terminal);
        const marker = clamp(radius * 1.78, 0.076 * scale, 0.187 * scale);
        targets.push({ a: point, radius: marker, id: r.id });
        batch.dot(point, marker, color, alpha, r.id, focus ? 12 : 4);
        if (focus || r.issue)
          batch.dot(point, marker * 1.85, color, 0.18, r.id, 13);
      }
    }
    active = batch.flush();
    size = { w, d, extent: (count - 1) * step + H, top };
    const stamp = JSON.stringify([w, d, count, H, step, top]);
    if (stamp !== prior) {
      prior = stamp;
      resize();
    }
    invalidate();
  }
  function snap() {
    draw();
    const out = document.createElement("canvas");
    out.width = canvas.width;
    out.height = canvas.height;
    const ctx = out.getContext("2d");
    ctx.fillStyle = "#e9e6e0";
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.drawImage(canvas, 0, 0);
    return out.toDataURL("image/jpeg", 0.92);
  }
  function dispose() {
    closed = true;
    if (frame) cancelAnimationFrame(frame);
    observer.disconnect();
    canvas.removeEventListener("pointerdown", down);
    canvas.removeEventListener("click", pick);
    controls.removeEventListener("change", invalidate);
    controls.dispose();
    clear();
    for (const g of Object.values(resources)) g.dispose();
    renderer.dispose();
  }
  return { show, reset: fit, dispose, snap };
}
