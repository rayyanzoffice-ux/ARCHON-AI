import { facade } from "./preview.js";
import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { build } from "./scene.js";
export const colors = {
  water: "#098af2",
  electrical: "#ee9505",
  air: "#00ab91",
  drain: "#9454e8",
  data: "#516681",
};
let render,
  cam,
  controls,
  scene,
  old,
  group,
  mini,
  focus,
  dirty = true,
  planKey,
  architecture,
  ratio = 1.25;
const vec = (a) => new T.Vector3(...a);
function dispose(g, except) {
  if (!g) return;
  g.traverse((o) => {
    if (o.geometry) {
      o.geometry.dispose();
      for (let m of [].concat(o.material)) {
        m.map?.dispose();
        m.dispose();
      }
    }
  });
}
function mesh(g, geo, color, id, opacity = 1, glow = false) {
  const m = new T.Mesh(
    geo,
    new T.MeshStandardMaterial({
      color,
      roughness: 0.53,
      transparent: opacity < 1,
      opacity,
      depthWrite: opacity === 1,
      emissive: glow ? color : 0,
      emissiveIntensity: 0.28,
    }),
  );
  m.userData.id = id;
  g.add(m);
  return m;
}
function model(p, s, previous = false) {
  const g = new T.Group();
  if (s.arch) {
    let key = JSON.stringify([
      p.w,
      p.d,
      p.h,
      p.rooms,
      p.walls,
      p.color,
      p.floor,
      p.style?.tones,
      s.facade,
      s.furnished,
      s.section,
    ]);
    if (previous)
      g.add(build({ ...p, furnished: s.furnished, section: s.section }));
    else {
      if (key !== planKey) {
        dispose(architecture);
        architecture = build({
          ...(s.facade ? facade(p) : p),
          furnished: s.furnished,
          section: s.section,
        });
        planKey = key;
        architecture.traverse((o) => {
          if (o.isMesh && o.userData.wall) o.material = o.material.clone();
        });
      }
      g.add(architecture);
    }
    g.traverse((o) => {
      if (o.isMesh && o.userData.wall) {
        let m = o.material;
        m.userData.initial ??= [m.opacity, m.transparent, m.depthWrite];
        [m.opacity, m.transparent, m.depthWrite] = s.xray
          ? [0.17, true, false]
          : m.userData.initial;
      }
    });
  } else {
    const grid = new T.GridHelper(Math.max(p.w, p.d), 30, 0x969593, 0xbcbab6);
    grid.position.set(p.w / 2, 0, p.d / 2);
    g.add(grid);
  }
  if (s.structure)
    for (let b of p.blocks) {
      let m = mesh(
        g,
        new T.BoxGeometry(b.w, b.h, b.d),
        b.id === s.sel ? "#09796f" : "#99928a",
        b.id,
        s.xray ? 0.65 : 1,
      );
      m.position.set(b.x + b.w / 2, b.y + b.h / 2, b.z + b.d / 2);
    }
  function pipe(a, b, c, id, r) {
    let u = vec(a),
      v = vec(b),
      delta = v.clone().sub(u);
    if (delta.length() < 0.00001) return;
    let m = mesh(
      g,
      new T.CylinderGeometry(r, r, delta.length(), 12),
      c,
      id,
      1,
      true,
    );
    m.position.copy(u.lerp(v, 0.5));
    m.quaternion.setFromUnitVectors(vec([0, 1, 0]), delta.normalize());
  }
  if (s.systems)
    for (let r of p.routes) {
      if (!s.layers[r.system]) continue;
      let preview = !previous && s.preview && s.sel === r.id,
        pts = preview ? s.preview.pts : r.pts,
        c = preview ? "#00ad72" : colors[r.system],
        radius = Math.max(r.radius, 0.045) * (s.sel === r.id ? 1.28 : 1);
      pts.forEach((a, i) => {
        if (i) pipe(pts[i - 1], a, c, r.id, radius);
        mesh(
          g,
          new T.SphereGeometry(
            radius * (i && i < pts.length - 1 ? 1.14 : 1.8),
            12,
            8,
          ),
          c,
          r.id,
          1,
          true,
        ).position.copy(vec(a));
      });
    }
  if (s.systems)
    for (let issue of previous ? s.before : s.issues) {
      if (!previous && s.preview && issue.route === s.sel) continue;
      for (let r of [0.12, 0.29]) {
        let m = mesh(
          g,
          new T.SphereGeometry(r, 20, 16),
          "#fa3030",
          issue.route,
          r > 0.2 ? 0.3 : 1,
          true,
        );
        m.position.copy(vec(issue.point));
        m.material.depthTest = false;
        m.renderOrder = 5;
      }
    }
  let sc = new T.Scene();
  sc.add(g, new T.HemisphereLight(0xfffbf7, 0xddd3c7, 1.85));
  let sun = new T.DirectionalLight(0xfff6ed, 2.05);
  sun.position.set(6, 12, 8);
  sc.add(sun);
  return [sc, g];
}
export function reset(p, top = false, point = null) {
  let d = Math.max(p.w, p.d),
    target = point ? vec(point) : vec([p.w / 2, 0.75, p.d * 0.57]);
  cam.position
    .copy(target)
    .add(
      point
        ? vec([2, 2, 3])
        : vec(top ? [0, 1.75, 0.001] : [-0.32, 1.54, 1.46]).multiplyScalar(d),
    );
  controls.target.copy(target);
  controls.update();
  dirty = true;
}
export function camera() {
  return [cam.position.toArray(), controls.target.toArray()];
}
export function move(a) {
  cam.position.fromArray(a[0]);
  controls.target.fromArray(a[1]);
  controls.update();
  dirty = true;
}
export function zoom(f) {
  cam.position.sub(controls.target).multiplyScalar(f).add(controls.target);
  controls.update();
  dirty = true;
}
export function quality(f) {
  ratio = f;
  dirty = true;
}
export function init(el, p, onPick) {
  render = new T.WebGLRenderer({
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
    canvas: el,
  });
  cam = new T.PerspectiveCamera(36, 1, 0.03, 1200);
  controls = new OrbitControls(cam, el);
  controls.maxPolarAngle = Math.PI * 0.495;
  controls.minDistance = 0.4;
  controls.addEventListener("change", () => (dirty = true));
  reset(p);
  let start;
  el.onpointerdown = (e) => (start = [e.clientX, e.clientY]);
  el.onclick = (e) => {
    if (
      old ||
      !start ||
      Math.hypot(start[0] - e.clientX, start[1] - e.clientY) > 4
    )
      return;
    let ray = new T.Raycaster(),
      b = el.getBoundingClientRect();
    ray.setFromCamera(
      new T.Vector2(
        ((e.clientX - b.left) / b.width) * 2 - 1,
        1 - ((e.clientY - b.top) / b.height) * 2,
      ),
      cam,
    );
    let hits = ray.intersectObject(group).filter((i) => i.object.userData.id);
    let hit =
      hits.find(
        (i) => !architecture || !architecture.getObjectById(i.object.id),
      ) || hits[0];
    if (hit) onPick(hit.object.userData.id);
  };
  new ResizeObserver(() => (dirty = true)).observe(el);
  function loop() {
    requestAnimationFrame(loop);
    if (dirty && el.clientWidth && scene) draw();
  }
  loop();
}
export function refresh(p, s) {
  if (architecture) architecture.removeFromParent();
  dispose(group);
  dispose(old);
  [scene, group] = model(p, s);
  old = s.compare ? model(s.base, s, true)[0] : null;
  mini = document.querySelector("#mini");
  focus = s.focus;
  dirty = true;
}
export function draw() {
  let el = render.domElement,
    w = el.clientWidth,
    h = el.clientHeight;
  if (!w || !h) return;
  dirty = false;
  if (render.getPixelRatio() !== ratio) render.setPixelRatio(ratio);
  if (Math.abs(el.width - w * ratio) > 1 || Math.abs(el.height - h * ratio) > 1)
    render.setSize(w, h, false);
  let half = old ? w / 2 : w;
  cam.aspect = half / h;
  cam.updateProjectionMatrix();
  render.setScissorTest(true);
  function paint(sc, c, x, width = half, height = h) {
    render.setViewport(x, 0, width, height);
    render.setScissor(x, 0, width, height);
    render.render(sc, c);
  }
  if (mini && focus) {
    let c = cam.clone(),
      t = vec(focus.point);
    c.position.copy(t).add(vec([1.2, 0.92, 1.6]));
    c.lookAt(t);
    c.aspect = 1.55;
    c.updateProjectionMatrix();
    let a = Math.min(w, 400, h * 1.55);
    paint(scene, c, 0, a, a / 1.55);
    mini
      .getContext("2d")
      .drawImage(
        el,
        0,
        el.height - (a * ratio) / 1.55,
        a * ratio,
        (a * ratio) / 1.55,
        0,
        0,
        mini.width,
        mini.height,
      );
  }
  if (old) paint(old, cam, 0);
  paint(scene, cam, w - half);
  render.setScissorTest(false);
  let badge = document.querySelector("#pin");
  if (badge && focus) {
    let v = vec(focus.point).project(cam);
    badge.style.left = (v.x + 1) * 50 + "%";
    badge.style.top = (1 - v.y) * 50 + "%";
    badge.hidden = Math.abs(v.z) > 1;
  }
}
export function snap(type = "jpeg") {
  draw();
  let a = document.createElement("canvas"),
    el = render.domElement;
  a.width = el.width;
  a.height = el.height;
  let ctx = a.getContext("2d");
  ctx.fillStyle = "#e2dfdb";
  ctx.fillRect(0, 0, a.width, a.height);
  ctx.drawImage(el, 0, 0);
  return a.toDataURL("image/" + type, 0.92);
}
export function getGroup() {
  return group;
}
export function walk(p) {
  cam.position.set(p.w * 0.29, Math.min(1.6, p.h * 0.6), p.d * 0.91);
  controls.target.copy(cam.position).add(vec([0.35, -0.18, -1]));
  controls.update();
  dirty = true;
}
export function step(k) {
  let u = controls.target.clone().sub(cam.position);
  if (k === "w" || k === "s") {
    u.y = 0;
    u.normalize().multiplyScalar(k === "w" ? 0.33 : -0.33);
    cam.position.add(u);
    controls.target.add(u);
  } else {
    u.applyAxisAngle(vec([0, 1, 0]), k === "a" ? 0.14 : -0.14);
    controls.target.copy(cam.position).add(u);
  }
  controls.update();
  dirty = true;
}
