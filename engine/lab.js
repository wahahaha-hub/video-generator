import * as T from "three-next/webgpu";
import { GLTFLoader } from "three-next/addons/loaders/GLTFLoader.js";
import { RoundedBoxGeometry } from "three-next/addons/geometries/RoundedBoxGeometry.js";
import { gsap } from "gsap";
import { rectangle } from "@meta2d/core/src/diagrams/base/rectangle.js";
import { hexagon } from "@meta2d/core/src/diagrams/base/hexagon.js";
import { diamond } from "@meta2d/core/src/diagrams/base/diamond.js";
import { circle } from "@meta2d/core/src/diagrams/base/circle.js";
import history from "./physics.json";

import { kinds as relayKinds, relayModel, post } from "./relay.js";
let impeller;
const kinds = ["陀螺仪", "连锁碰撞", "集成电路", ...relayKinds];
const camera = new T.PerspectiveCamera(35, 16 / 9, 0.05, 180);
const stage = new T.Scene();
const group = new T.Group();
stage.add(group);
let renderer,
  gyro,
  ready,
  active,
  imported,
  backend = "等待初始化";
const copper = new T.MeshStandardMaterial({
  color: 0xe3a664,
  metalness: 0.89,
  roughness: 0.24,
});
const dark = new T.MeshStandardMaterial({
  color: 0x13415c,
  metalness: 0.6,
  roughness: 0.29,
});
const white = new T.MeshStandardMaterial({
  color: 0xede4ce,
  metalness: 0.33,
  roughness: 0.34,
});
const dice = history[0].map(
  (_, i) =>
    new T.Mesh(
      i === 16
        ? new T.SphereGeometry(0.31, 40, 24)
        : new RoundedBoxGeometry(0.19, 1.36, 0.69, 3, 0.045),
      i === 16 || i % 4 === 3 ? copper : i % 4 === 1 ? white : dark,
    ),
);
const platform = new T.Mesh(
  new RoundedBoxGeometry(13, 0.27, 2.8, 4, 0.1),
  dark,
);
platform.position.set(0, -0.135, 0);
const dummy = new T.Quaternion(),
  position = new T.Vector3();
const lightbox = () => {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 512;
  const a = c.getContext("2d");
  const g = a.createLinearGradient(0, 0, 0, 512);
  [
    [0, "#30476d"],
    [0.33, "#758499"],
    [0.48, "#101929"],
    [0.6, "#202b3a"],
    [1, "#030712"],
  ].forEach(([t, color]) => g.addColorStop(t, color));
  a.fillStyle = g;
  a.fillRect(0, 0, 1024, 512);
  for (const [x, y, w, h, col] of [
    [114, 58, 148, 166, "#fff4d8"],
    [42, 200, 72, 24, "#b1defe"],
    [529, 87, 45, 277, "#b8efff"],
    [738, 41, 220, 72, "#fff5eb"],
    [335, 120, 16, 154, "#e9f8ff"],
  ]) {
    a.fillStyle = col;
    a.fillRect(x, y, w, h);
  }
  const tex = new T.CanvasTexture(c);
  tex.mapping = T.EquirectangularReflectionMapping;
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
};
function setup() {
  if (ready) return ready;
  ready = (async () => {
    const make = async (force) => {
      const dev = new T.WebGPURenderer({
        alpha: true,
        antialias: true,
        forceWebGL: force,
      });
      dev.setSize(1920, 1080, false);
      await dev.init();
      return dev;
    };
    try {
      renderer = await make(
        new URLSearchParams(location.search).get("renderer") === "webgl",
      );
    } catch {
      renderer = await make(true);
    }
    backend = renderer.backend.isWebGPUBackend ? "WebGPU" : "WebGL 2";
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.3;
    stage.environment = lightbox();
    stage.environmentIntensity = 1.45;
    stage.add(new T.HemisphereLight(0xc2dcff, 0x544532, 0.84));
    for (const [x, y, z, color, power] of [
      [-4, 6, 5, 0xffedcb, 3.3],
      [4, 2, -4, 0x94e2ff, 4.3],
      [-2, -5, 2, 0xffbd83, 1.4],
    ]) {
      const a = new T.DirectionalLight(color, power);
      a.position.set(x, y, z);
      stage.add(a);
    }
    gyro = (await new GLTFLoader().loadAsync("/gyro.glb")).scene;
    for (let j = 0; j < 3; j++) {
      const item = gyro.getObjectByName("Gimbal" + j);
      if (!item) throw Error("陀螺仪缺少环形支架");
    }
    impeller = (await new GLTFLoader().loadAsync("/impeller.glb")).scene;
    return backend;
  })();
  return ready;
}
// A paused timeline is sampled at the movie clock, never at wall time.
const pose = { zoom: 1, tilt: 0, turn: 0 };
const sequence = gsap.timeline({ paused: true });
sequence
  .to(pose, {
    zoom: 1.16,
    tilt: 0.3,
    turn: 0.54,
    duration: 0.58,
    lazy: false,
    ease: "power2.inOut",
  })
  .to(pose, {
    zoom: 1.04,
    tilt: 0.12,
    turn: 1,
    duration: 0.42,
    lazy: false,
    ease: "sine.inOut",
  });
const pen = (c, fn, x, y, w, h, fill, r = 6) =>
  fn(c, {
    x,
    y,
    width: w,
    height: h,
    ex: x + w,
    ey: y + h,
    fillStyles: [fill],
    borderRadius: r,
  });
function circuit(c, f) {
  c.save();
  c.lineWidth = 2;
  c.strokeStyle = "#6eabca";
  sequence.time(f, true);
  const cyan = "#65efde",
    amber = "#f5b96b";
  const draw = (fn, x, y, w, h, fill, r) => pen(c, fn, x, y, w, h, fill, r);
  for (let i = 0; i < 4; i++) {
    c.save();
    c.rotate((i * Math.PI) / 2);
    for (let j = -4; j <= 4; j++) {
      const y = j * 21,
        len = i % 2 ? 245 : 422 - Math.abs(j) * 15;
      c.strokeStyle = "#32627b";
      const x = 152 + Math.abs(j) * 9;
      c.beginPath();
      c.moveTo(110, y);
      c.lineTo(x, y);
      c.lineTo(x + 35, y * 1.86);
      c.lineTo(len, y * 1.86);
      c.stroke();
      c.strokeStyle = "#5595ad";
      draw(circle, len - 4, y * 1.86 - 4, 8, 8, "#072334");
      const u = (f * 2 + Math.abs(j) * 0.087 + i * 0.16) % 1,
        px = 110 + (len - 110) * u;
      const py = y * (1 + 0.86 * Math.max(0, Math.min(1, (px - x) / 35)));
      c.save();
      c.shadowColor = j % 3 ? cyan : amber;
      c.shadowBlur = 12;
      c.strokeStyle = c.shadowColor;
      draw(circle, px - 3, py - 3, 6, 6, "#ffffff");
      c.restore();
    }
    c.restore();
  }
  const g = c.createLinearGradient(-100, -135, 128, 180);
  g.addColorStop(0, "#274764");
  g.addColorStop(0.6, "#071629");
  g.addColorStop(1, "#276778");
  c.strokeStyle = "#b1d4d9";
  draw(rectangle, -124, -124, 248, 248, g, 19);
  c.strokeStyle = "#57839b";
  draw(rectangle, -105, -105, 210, 210, "#0c2132", 12);
  for (let j = 0; j < 7; j++)
    for (let i = 0; i < 7; i++) {
      const q = (i + j) * 0.18 + pose.turn * 6;
      c.strokeStyle = "#18485d";
      draw(
        rectangle,
        i * 26 - 90,
        j * 26 - 90,
        23,
        23,
        Math.sin(q) > 0.52 ? "#1a8a93" : "#123d56",
        3,
      );
    }
  c.shadowBlur = 14;
  c.shadowColor = cyan;
  c.strokeStyle = cyan;
  draw(hexagon, -58, -50, 116, 100, "#071523");
  c.rotate((pose.turn * Math.PI) / 3);
  draw(hexagon, -32, -28, 64, 56, "#4cd7cc");
  c.restore();
}
function importModel(nodes) {
  const m = new T.Group();
  for (const n of nodes) {
    const geo =
      n.type === "sphere"
        ? new T.SphereGeometry(0.5, 48, 24)
        : n.type === "plane"
          ? new T.PlaneGeometry(1, 1)
          : new RoundedBoxGeometry(1, 1, 1, 3, 0.025);
    const obj = new T.Mesh(
      geo,
      new T.MeshStandardMaterial({
        color: n.color,
        metalness: n.metalness,
        roughness: n.roughness,
        side: T.DoubleSide,
      }),
    );
    obj.scale.fromArray(n.scale);
    obj.position.fromArray(n.position);
    obj.rotation.set(...n.rotation);
    m.add(obj);
  }
  const bounds = new T.Box3().setFromObject(m);
  const width = bounds.getSize(new T.Vector3()).length();
  m.position.copy(bounds.getCenter(new T.Vector3())).negate();
  const holder = new T.Group();
  holder.add(m);
  holder.scale.setScalar(5.6 / Math.max(width, 0.001));
  return holder;
}
function draw(c, kind, f, model, relay) {
  if (relayKinds.slice(-3).includes(kind))
    return post(c, kind, f, relay?.matrix);
  f = Math.min(1, Math.max(0, f));
  if (kind === "乐吾乐2D") {
    diagram(c, model, f, relay);
    return;
  }
  if (kind === "集成电路") {
    circuit(c, f);
    return;
  }
  if (!gyro) throw Error("三维引擎未就绪");
  if (active !== kind || model !== imported) {
    group.clear();
    if (active === "乐吾乐3D" && custom)
      custom.traverse((o) => {
        if (o.isMesh) {
          o.geometry.dispose();
          o.material.dispose();
        }
      });
    if (kind === "陀螺仪") group.add(gyro);
    else if (kind === "连锁碰撞") group.add(...dice, platform);
    else if (kind === "乐吾乐3D") {
      custom = importModel(model);
      group.add(custom);
    }
    active = kind;
    imported = model;
  }
  sequence.time(f, true);
  if (relayKinds.includes(kind)) {
    relayModel(kind, group, camera, f, impeller);
  } else if (kind === "连锁碰撞") {
    const frame = f * 130,
      idx = Math.floor(frame),
      a = history[idx],
      b = history[idx + 1];
    dice.forEach((tile, i) => {
      tile.position.fromArray(a[i]).lerp(position.fromArray(b[i]), frame - idx);
      tile.quaternion
        .fromArray(a[i], 3)
        .slerp(dummy.fromArray(b[i], 3), frame - idx);
    });
    camera.position.set(-5 + pose.turn * 9, 4.8 - pose.tilt * 4, 10.4);
    camera.lookAt(-1.3 + pose.turn * 2, 0.5, 0);
  } else {
    if (kind === "陀螺仪") {
      gyro.getObjectByName("Gimbal0").rotation.set(1.08, 0.4, -0.17 + f * 0.41);
      gyro
        .getObjectByName("Gimbal1")
        .rotation.set(0.86 + f * 0.44, 0.3, 0.72 + f * 1.62);
      gyro
        .getObjectByName("Gimbal2")
        .rotation.set(1.38, 0.65 + f * 1.86, -0.48 + pose.turn);
      gyro
        .getObjectByName("Rotor")
        .rotation.set(0.84 + f * 0.4, f * 12, 0.61 - f * 1.1);
    }
    const theta = -0.59 + pose.turn * 1.42;
    camera.position
      .set(Math.sin(theta) * 11, 2.8 + pose.tilt * 3, Math.cos(theta) * 11)
      .multiplyScalar(1 / pose.zoom);
    camera.lookAt(0, 0, 0);
  }
  if (kind === "乐吾乐3D" && relay) {
    const buildings = custom.children[0].children;
    buildings.forEach((mesh, i) => {
      const light = Math.min(
        1,
        Math.max(0, (f - 0.06 - (i / buildings.length) * 0.7) * 6),
      );
      mesh.userData.paint ??= mesh.material.color.clone();
      mesh.material.emissive.copy(mesh.userData.paint);
      if (mesh.material.metalness < 0.2)
        mesh.material.color
          .copy(mesh.userData.paint)
          .multiplyScalar(0.015 + light * 0.67);
      mesh.material.emissiveIntensity =
        light * (mesh.material.metalness < 0.2 ? 1.5 : 0.06);
    });
    camera.position.multiplyScalar(0.77);
    camera.lookAt(0, 0, 0);
  }
  renderer.render(stage, camera);
  c.drawImage(renderer.domElement, -640, -360, 1280, 720);
}
let custom;
window.MotionLab = {
  setup,
  draw,
  kinds,
  get backend() {
    return backend;
  },
  get available() {
    return !!gyro;
  },
};

function diagram(c, nodes, f, relay) {
  const x = Math.min(...nodes.map((n) => n.x)),
    y = Math.min(...nodes.map((n) => n.y));
  const w = Math.max(...nodes.map((n) => n.x + n.width)) - x,
    h = Math.max(...nodes.map((n) => n.y + n.height)) - y;
  const scale = Math.min(1000 / w, 450 / h);
  const shapes = { rectangle, square: rectangle, diamond, circle, hexagon };
  c.save();
  c.scale(scale, scale);
  c.translate(-x - w / 2, -y - h / 2);
  nodes.forEach((n, i) => {
    const t = gsap.parseEase("power3.out")(
      Math.max(0, Math.min(1, f * 3.6 - i / nodes.length)),
    );
    c.save();
    c.globalAlpha *= t;
    c.translate(n.x + n.width / 2, n.y + n.height / 2 + (18 * (1 - t)) / scale);
    c.rotate((n.angle * Math.PI) / 180);
    c.lineWidth = 2 / scale;
    c.strokeStyle = n.color;
    if (relay) {
      const q = Math.max(0, 1 - Math.abs((n.x - x) / w - f) * 6);
      c.globalAlpha *= 0.42 + q * 0.58;
      c.scale(1 + q * 0.09, 1 + q * 0.09);
    }
    c.shadowColor = n.color + "66";
    c.shadowBlur = 7;
    pen(
      c,
      shapes[n.type],
      -n.width / 2,
      -n.height / 2,
      n.width,
      n.height,
      n.fill,
      Math.min(n.width, n.height) * 0.09,
    );
    c.restore();
  });
  c.restore();
}
