import * as T from "three-next/webgpu";
import { gsap } from "gsap";
import { RoundedBoxGeometry } from "three-next/addons/geometries/RoundedBoxGeometry.js";

import pins from "./pins.json";
export const kinds = [
  "黄铜发射台",
  "飞轮拆解",
  "质感试片",
  "落球轨道",
  "滚珠钉板",
  "光感开关",
  "帧间比对",
  "定位刻度",
  "编码栅格",
];
const clamp = (x) => Math.max(0, Math.min(1, x));
const ease = (x) => gsap.parseEase("power2.inOut")(clamp(x));
const tau = Math.PI * 2;
function part(g, geom, mat, x = 0, y = 0, z = 0) {
  const obj = new T.Mesh(geom, mat);
  obj.position.set(x, y, z);
  g.add(obj);
  return obj;
}
const steel = new T.MeshStandardMaterial({
  color: 0x93b8c1,
  metalness: 0.85,
  roughness: 0.23,
});
const gold = new T.MeshStandardMaterial({
  color: 0xffaa39,
  metalness: 0.85,
  roughness: 0.19,
});
const graphite = new T.MeshStandardMaterial({
  color: 0x12374a,
  metalness: 0.68,
  roughness: 0.28,
});
const aqua = new T.MeshBasicMaterial({ color: 0x53efe2 });
const amber = new T.MeshBasicMaterial({ color: 0xffb34d });
const sphere = (r) => new T.SphereGeometry(r, 56, 40);
const ring = (r, d) => new T.TorusGeometry(r, d, 12, 96);
const rounded = (a, b, d) => new RoundedBoxGeometry(a, b, d, 3, 0.04);
const cache = new Map();
function make(kind, impeller) {
  const root = new T.Group();
  const look = (cam, x, y, z, ty = 0) => {
    cam.position.set(x, y, z);
    cam.lookAt(0, ty, 0);
  };
  let pose;
  if (kind === "飞轮拆解") {
    root.add(impeller);
    const stages = [0, 1, 2].map((i) => impeller.getObjectByName("Stage" + i));
    pose = (cam, f) => {
      const separation = 1.72 * (1 - ease((f - 0.1) * 1.7));
      stages.forEach((o, j) => (o.position.y = (j - 1) * separation));
      stages[1].rotation.y = f * 0.9 + Math.max(0, f - 0.48) ** 2 * 13;
      impeller.rotation.set(1.15, 0.25, 0.13);
      look(cam, -7 + 9 * ease(f), 3.5 - 2 * f, 10.5 - 1.35 * f);
    };
  } else if (kind === "黄铜发射台") {
    const orb = part(root, sphere(0.9), gold);
    for (let i = 0; i < 9; i++) {
      const o = part(
        root,
        ring(1.15 + i * 0.19, i % 3 === 0 ? 0.068 : 0.022),
        i === 2 || i === 7 ? aqua : steel,
        0,
        -0.65 - i * 0.075,
        0,
      );
      o.rotation.x = Math.PI / 2;
    }
    for (let i = 0; i < 36; i++) {
      const a = (i * tau) / 36;
      const tick = part(
        root,
        rounded(0.08, i % 3 ? 0.16 : 0.38, 0.13),
        i % 3 ? graphite : amber,
        2.82 * Math.cos(a),
        -1.14,
        2.82 * Math.sin(a),
      );
      tick.rotation.y = -a;
    }
    pose = (cam, f) => {
      orb.position.y = 0.23 + 0.35 * Math.sin(f * 3) + ease((f - 0.74) * 4) * 3;
      look(cam, Math.sin(f * 2) * 4, 4 - 2 * ease(f), 8.5 + 2 * ease(f), -0.24);
    };
  } else if (kind === "质感试片") {
    const mat = new T.MeshStandardMaterial({
      color: 0xf4a855,
      metalness: 0.92,
    });
    const knot = part(
      root,
      new T.TorusKnotGeometry(1.43, 0.53, 256, 56, 2, 3),
      mat,
    );
    pose = (cam, f) => {
      mat.roughness = 0.95 - 0.87 * ease(f * 1.27);
      knot.rotation.set(0.35 + f * 0.84, -0.55 + f * 1.1, f * 0.6);
      look(cam, 2 - f * 3, 0.7, 10 - f);
    };
  } else if (kind === "滚珠钉板") {
    part(root, rounded(10.1, 5.85, 0.17), graphite, 0, 0, -0.33);
    for (const [x, y] of pins.pins) {
      const pin = part(
        root,
        new T.CylinderGeometry(0.145, 0.145, 0.52, 24),
        steel,
        x,
        y,
        0,
      );
      pin.rotation.x = Math.PI / 2;
      part(root, ring(0.105, 0.014), aqua, x, y, 0.266);
    }
    for (let i of [-1, 1])
      part(root, rounded(0.16, 5.8, 0.56), gold, i * 4.83, 0, 0);
    part(root, rounded(9.68, 0.18, 0.56), gold, 0, -2.75, 0);
    const ball = part(root, sphere(0.21), amber);
    const trace = Array.from({ length: 20 }, (_, j) =>
      part(root, sphere(0.061 * (1 - j / 21)), gold),
    );
    pose = (cam, f) => {
      const j = clamp(f) * 598;
      function at(obj, k) {
        const n = Math.floor(k),
          a = pins.samples[n],
          b = pins.samples[n + 1];
        obj.position.set(
          a[0] + (k - n) * (b[0] - a[0]),
          a[1] + (k - n) * (b[1] - a[1]),
          0,
        );
      }
      at(ball, j);
      trace.forEach((o, i) => at(o, Math.max(0, j - i * 2)));
      look(cam, 2.3 - 4 * f, 1 - 1.7 * f, 11.2);
    };
  } else if (kind === "落球轨道") {
    const curve = new T.CatmullRomCurve3(
      Array.from({ length: 81 }, (_, i) => {
        const u = i / 80;
        return new T.Vector3(
          -4.2 + 8.4 * u,
          1.65 - 3.2 * u + 0.4 * Math.sin(u * tau * 1.8),
          1.3 * Math.sin(u * tau),
        );
      }),
    );
    for (const side of [-1, 1])
      part(
        root,
        new T.TubeGeometry(curve, 140, 0.08, 12, false),
        steel,
        0,
        0,
        side * 0.22,
      );
    for (let i = 0; i <= 20; i++) {
      const p = curve.getPointAt(i / 20);
      part(
        root,
        rounded(0.075, 0.08, 0.64),
        i % 4 ? graphite : aqua,
        p.x,
        p.y - 0.07,
        p.z,
      );
    }
    const ball = part(root, sphere(0.29), gold);
    pose = (cam, f) => {
      const u = gsap.parseEase("sine.inOut")(f);
      ball.position.copy(curve.getPointAt(u));
      ball.position.y += 0.295;
      const d = 9 - 4 * Math.sin(f * Math.PI);
      cam.position.set(
        ball.position.x * 0.7 + 1,
        ball.position.y + 2,
        d + ball.position.z,
      );
      cam.lookAt(ball.position.x * 0.8, ball.position.y, ball.position.z);
    };
  } else if (kind === "光感开关") {
    const base = part(root, rounded(5.9, 2.35, 1.22), graphite);
    for (const side of [-1, 1]) {
      part(root, rounded(0.52, 2.46, 1.28), steel, side * 2.35, 0, 0);
      for (const y of [-0.82, 0.82])
        part(root, ring(0.09, 0.03), gold, side * 2.35, y, 0.66);
    }
    part(root, rounded(3.86, 1.76, 0.21), steel, 0, 0, 0.65);
    const panel = part(
      root,
      rounded(3.7, 1.6, 0.24),
      new T.MeshStandardMaterial({ color: 0x0b1621 }),
      0,
      0,
      0.69,
    );
    const dial = part(
      root,
      new T.CylinderGeometry(0.69, 0.69, 0.27, 80),
      gold,
      0,
      0,
      0.94,
    );
    dial.rotation.x = Math.PI / 2;
    const light = part(root, ring(0.54, 0.038), aqua, 0, 0, 1.09);
    pose = (cam, f) => {
      dial.position.x = light.position.x =
        -0.97 + 1.94 * ease((f - 0.21) * 2.35);
      panel.material.emissive
        .setRGB(0, 0.48, 0.36)
        .multiplyScalar(ease((f - 0.48) * 6));
      look(cam, -3 + 6 * ease(f), 1.4, 8);
    };
  }
  return { root, pose };
}
export function relayModel(kind, group, camera, f, impeller) {
  if (!cache.has(kind)) cache.set(kind, make(kind, impeller));
  const { root, pose } = cache.get(kind);
  if (root.parent !== group) group.add(root);
  pose(camera, f);
}
export function post(c, kind, f, stats) {
  const baseAlpha = c.globalAlpha,
    cyan = "#68f4e2",
    amber = "#ffb662";
  c.save();
  c.lineCap = "round";
  if (kind === "帧间比对") {
    const scores = stats || [];
    const size = 40;
    const n = scores.length || 10;
    c.translate((-size * (n - 1)) / 2, (-size * (n - 1)) / 2);
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        const v =
          scores[i]?.[j] ?? (i === j ? 1 : Math.sin(5 * i + j) ** 2 * 0.8);
        c.globalAlpha =
          baseAlpha * clamp(0.16 + Math.pow(v, 5)) * clamp(f * 3 - (i + j) / n);
        c.fillStyle = i === j ? "#caedff" : v > 0.86 ? amber : cyan;
        c.beginPath();
        c.roundRect(j * size - 17, i * size - 17, 34, 34, 6);
        c.fill();
      }
    c.globalAlpha = baseAlpha * 0.86;
    c.shadowColor = cyan;
    c.shadowBlur = 14;
    c.fillStyle = cyan;
    c.fillRect(size * (n - 1) * f, -24, 2, size * (n - 1) + 48);
  } else if (kind === "定位刻度") {
    for (let i = 0; i < 3; i++) {
      const y = -147 + i * 147;
      const point = [15, 93, 150][i];
      const v = ease(4 * f - i);
      for (let j = 0; j < 180; j++) {
        c.fillStyle = j === point ? amber : j <= v * point ? cyan : "#375164";
        c.fillRect(-447 + j * 5, y, 2, j % 10 ? 12 : 24);
      }
      const x = -447 + v * point * 5;
      c.fillStyle = amber;
      c.fillRect(x - 1, y - 35, 3, 75);
      c.beginPath();
      c.moveTo(x - 8, y - 40);
      c.lineTo(x + 8, y - 40);
      c.lineTo(x, y - 31);
      c.fill();
      c.font = "500 28px monospace";
      c.fillStyle = "#ffdcaa";
      c.fillText(
        String(Math.floor(v * point)).padStart(3, "0"),
        x - 25,
        y - 51,
      );
    }
  } else {
    c.transform(1, 0.1, -0.22, 1, 0, 0);
    for (let k = 0; k < 7; k++)
      for (let j = 0; j < 14; j++) {
        const d = clamp(2 * f - j * 0.07);
        const x = j * 74 - 485,
          y = (k - 3) * 55;
        c.fillStyle =
          j === Math.floor(14 * f)
            ? amber
            : "rgba(65,232,213," + (0.09 + 0.56 * d) + ")";
        c.fillRect(x - 30, y - 18, 64, 40);
        c.fillStyle = "#0d2029";
        for (let z = 0; z < 5; z++)
          c.fillRect(
            x - 27 + z * 12,
            y - 15,
            8,
            4 + ((k * 7 + j * 3 + z * 9) % 26),
          );
      }
  }
  c.restore();
}
