let studio;
function buildStudio() {
  const T = THREE,
    renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setSize(1920, 1080);
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-10, 10, 5.625, -5.625, 0.1, 100);
  const key = new T.DirectionalLight(0xfff3df, 2.25);

  key.position.set(-8, 14, 6);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, {
    left: -12,
    right: 12,
    top: 12,
    bottom: -12,
    near: 0.1,
    far: 50,
  });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.bias = -0.00045;
  key.shadow.normalBias = 0.018;
  const floor = new T.Mesh(
    new T.PlaneGeometry(100, 100),
    new T.ShadowMaterial({ color: 0x502f24, opacity: 0.245 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  scene.add(key, new T.HemisphereLight(0xe4f0ff, 0xffdcc6, 1.48));
  const rim = new T.DirectionalLight(0xffe2bd, 2.2);
  rim.position.set(2, 7, -5);
  scene.add(rim);
  const fill = new T.DirectionalLight(0xc1d8ff, 0.76);
  fill.position.set(5, 3, 4);
  scene.add(fill);
  const obj = new T.Object3D(),
    color = new T.Color(),
    batches = [];
  function batch(geo, mat = new T.MeshStandardMaterial({ roughness: 0.46 })) {
    const mesh = new T.InstancedMesh(geo, mat, 3600);
    mesh.castShadow = !mat.transparent;
    mesh.receiveShadow = !mat.transparent;
    mesh.frustumCulled = false;
    scene.add(mesh);
    batches.push(mesh);
    return (x, y, z, w, h, d, tint, rx = 0, ry = 0, rz = 0) => {
      obj.position.set(x, y, z);
      obj.scale.set(w, h, d);
      obj.rotation.set(rx, ry, rz);
      obj.updateMatrix();
      mesh.setMatrixAt(mesh.count, obj.matrix);
      mesh.setColorAt(mesh.count++, color.set(tint));
    };
  }
  // Rounded hard-surface edges catch the key and rim lights.
  const bevel = new T.BoxGeometry(1, 1, 1, 4, 4, 4);
  const { position, normal } = bevel.attributes;
  const v = new T.Vector3(),
    core = new T.Vector3();
  for (let k = 0; k < position.count; k++) {
    v.fromBufferAttribute(position, k);
    for (const d of ["x", "y", "z"]) if (Math.abs(v[d]) === 0.25) v[d] *= 1.87;
    core.copy(v).clampScalar(-0.456, 0.456);
    v.sub(core).normalize();
    normal.setXYZ(k, v.x, v.y, v.z);
    v.multiplyScalar(0.044).add(core);
    position.setXYZ(k, v.x, v.y, v.z);
  }
  const box = batch(bevel),
    orb = batch(new T.SphereGeometry(0.5, 20, 15)),
    tube = batch(new T.CylinderGeometry(0.44, 0.5, 1, 24));
  const shadow = batch(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0.115,
      depthWrite: false,
    }),
  );
  const shade = (x, z, w, d) =>
    shadow(x, 0.006, z, w, d, 1, 0x603623, -Math.PI / 2);
  const palette = [
    0x263e61, 0xd9523f, 0x079688, 0xf6ab26, 0x4875b7, 0xe58a64, 0x776195,
  ];
  let gesture = 0;
  function person(x, y, z, s, n, step, back = false) {
    const skin = [0xffc49c, 0xe9a67d, 0xbc7951][n % 3],
      hair = [0x231c21, 0x4b3028, 0x211b18][n % 3],
      shirt = n === 0 ? 0xffb000 : palette[n % 7];
    if (!y) shade(x + 0.08 * s, z, 0.57 * s, 0.36 * s);
    const a = step * 0.37,
      dir = back ? -1 : 1;
    y += Math.abs(step) * s * 0.045;
    for (const side of [-1, 1]) {
      const b = side * a;
      box(
        x + side * 0.091 * s,
        y + 0.24 * s,
        z + b * 0.21 * s,
        0.145 * s,
        0.43 * s,
        0.155 * s,
        0x263044,
        b,
      );
      box(
        x + side * 0.091 * s,
        y + 0.056 * s,
        z + (b * 0.42 + 0.034 * dir) * s,
        0.156 * s,
        0.1 * s,
        0.245 * s,
        0x27202a,
        b,
      );
      if (!n && side * gesture > 0) {
        const angle = side * (0.12 + Math.abs(gesture) * 1.98);
        const ax = x + side * 0.195 * s,
          ay = y + 0.784 * s;
        tube(
          ax + Math.sin(angle) * 0.185 * s,
          ay - Math.cos(angle) * 0.185 * s,
          z,
          0.143 * s,
          0.38 * s,
          0.15 * s,
          shirt,
          0,
          0,
          angle,
        );
        orb(
          ax + Math.sin(angle) * 0.387 * s,
          ay - Math.cos(angle) * 0.387 * s,
          z,
          0.15 * s,
          0.17 * s,
          0.16 * s,
          skin,
        );
      } else {
        tube(
          x + side * 0.232 * s,
          y + 0.635 * s,
          z - b * 0.19 * s,
          0.123 * s,
          0.34 * s,
          0.133 * s,
          shirt,
          -b,
          0,
          0.12 * side,
        );
        orb(
          x + side * 0.255 * s,
          y + 0.46 * s,
          z - b * 0.37 * s,
          0.138 * s,
          0.16 * s,
          0.14 * s,
          skin,
        );
      }
    }
    tube(x, y + 0.631 * s, z, 0.46 * s, 0.47 * s, 0.37 * s, shirt);
    orb(x, y + 0.835 * s, z, 0.414 * s, 0.147 * s, 0.34 * s, shirt);
    orb(x, y + 1.08 * s, z, 0.525 * s, 0.558 * s, 0.505 * s, skin);
    orb(
      x,
      y + 1.207 * s,
      z - 0.047 * s * dir,
      0.564 * s,
      0.41 * s,
      0.55 * s,
      hair,
    );
    orb(
      x - 0.14 * s,
      y + 1.308 * s,
      z + 0.075 * s * dir,
      0.318 * s,
      0.233 * s,
      0.324 * s,
      hair,
    );
    if (back)
      orb(x, y + 1.09 * s, z + 0.09 * s, 0.54 * s, 0.49 * s, 0.44 * s, hair);
    else
      for (const side of [-1, 1])
        orb(
          x + 0.112 * s * side,
          y + 1.07 * s,
          z + 0.228 * s,
          0.05 * s,
          0.073 * s,
          0.045 * s,
          0x271916,
        );
    if (n % 4 === 2)
      orb(
        x + 0.2 * s,
        y + 1.315 * s,
        z - 0.14 * s,
        0.27 * s,
        0.28 * s,
        0.28 * s,
        hair,
      );
  }
  const ease = (v) => 1 - (1 - Math.min(1, Math.max(0, v))) ** 3;
  return (c, p, t) => {
    batches.forEach((m) => (m.count = 0));
    const index = Math.min(p.scenes.length - 1, Math.floor(t / p.sec)),
      u = t - index * p.sec,
      f = u / p.sec;
    const [spec, title, sub] = p.scenes[index],
      parts = spec.split("|");
    const mode =
      parts.length >= 3 ? parts[0] : ["门", "楼", "柱", "门"][index % 4];
    const names =
      parts.length >= 3
        ? parts.slice(1, 3)
        : [title.slice(0, 4), title.slice(4) || spec.slice(0, 4)];
    const values = parts.slice(3, 5),
      nums = [0, 1].map((i) => Math.max(0, parseFloat(values[i]) || 0)),
      max = Math.max(...nums, 1);
    gesture = Math.sin(f * 6.283) * 1.01;
    const rail = mode === "门" && /快线|普线|列车|地铁/.test(spec);
    const crowd = mode === "人",
      gate = mode === "门",
      building = mode === "楼",
      marks = [];
    const pitch = rail
      ? 0.225
      : crowd
        ? 0.66 + 0.12 * f
        : gate
          ? 0.13 + 0.065 * f
          : 0.29 - 0.09 * f;
    const glide = 0.18 * f + 0.82 * f * f * (3 - 2 * f);
    const yaw = (index % 2 ? -1 : 1) * (0.16 - 0.32 * glide);
    camera.zoom = 0.946 + 0.09 * glide;
    camera.position.set(
      32 * Math.sin(yaw),
      32 * Math.tan(pitch) + 2.8,
      32 * Math.cos(yaw),
    );
    camera.lookAt(0, 2.8, 0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const inks = [0xb84430, 0x087b70],
      edges = [0xffba78, 0x73ddbf];
    for (let b = 0; b < 2; b++) {
      const x = b ? 4.3 : -4.3,
        col = inks[b],
        light = edges[b],
        growth = ease((u - b * 0.18) * 0.85),
        ratio = values.length ? nums[b] / max : 1;
      const mark = (y, z, str, size, fill = "#fff", width = 298) =>
        marks.push({ x, y, z, str, size, fill, width });
      if (rail) {
        const z = 1.35 - 6 * (1 - ease(u / (b ? 2.5 : 1.6)));
        for (const side of [-1, 1])
          box(x + side * 0.89, 0.11, 0, 0.13, 0.15, 27, 0x665958);
        for (let j = 0; j < 19; j++)
          box(x, 0.053, j * 1.22 - 13, 2.73, 0.083, 0.25, 0x98735b);
        for (let k = 0; k < 3; k++) {
          const pos = z - k * 5.56;
          box(x, 1.63, pos, 3.35, 2.48, 5.38, 0xfff6dd);
          box(x, 0.69, pos, 3.39, 0.46, 5.42, col);
          box(x, 2.85, pos, 3.32, 0.28, 5.37, col);
          box(x, 2.97, pos, 2.32, 0.28, 4, 0xae9b83);
          for (const side of [-1, 1]) {
            for (let j = 0; j < 4; j++)
              box(
                x + side * 1.683,
                1.99,
                pos + j * 1.22 - 1.84,
                0.08,
                0.83,
                0.96,
                0x283b50,
              );
            for (const d of [-1, 1])
              orb(
                x + side * 1.12,
                0.48,
                pos + d * 1.7,
                0.45,
                0.91,
                0.9,
                0x262329,
              );
            box(x + side * 0.75, 2.03, pos + 2.72, 1.39, 1.16, 0.13, 0x273646);
            orb(x + side * 1.19, 1.15, pos + 2.74, 0.4, 0.4, 0.17, 0xffc851);
            orb(x + side * 1.19, 1.15, pos + 2.82, 0.24, 0.24, 0.12, 0xfff4bc);
          }
        }
        mark(2, z + 2.89, names[b], 47);
        mark(4.85, 0, values[b] || "", 75, b ? "#9bffcd" : "#ffb087");
      } else if (gate) {
        const y = 0.09 * Math.sin(t * 2 + b);
        shade(x, -0.65, 5.93, 2.65);
        for (const side of [-1, 1]) {
          const dx = x + side * 1.99;
          box(dx, 1.45, -1, 1.56, 2.9, 0.9, col);
          box(dx, 0.145, -1, 1.75, 0.29, 1.12, 0xa66032);
          box(dx, 0.315, -1, 1.74, 0.07, 1.12, 0xffce74);
          box(dx + side * 0.62, 1.55, -0.53, 0.046, 2.4, 0.055, light);
        }
        box(x, 4.25 + y, -1, 5.66, 3.37, 1, col);
        for (const s of [-1, 1]) {
          box(x, 4.25 + y + s * 1.56, -0.46, 5.4, 0.055, 0.06, light);
          box(x + s * 2.69, 4.25 + y, -0.46, 0.055, 3.16, 0.06, light);
        }
        box(x, 2.53 + y, -1, 5.84, 0.17, 1.18, 0xffc668);
        for (let j = 0; j < 13; j++)
          orb(
            x + (j - 6) * 0.415,
            5.6 + y,
            -0.42,
            0.113,
            0.113,
            0.113,
            0xffecab,
          );
        mark(4.82 + y, -0.38, names[b], 60);
        if (values[b]) mark(3.57 + y, -0.38, values[b], 84, "#ffef9c");
        for (let j = 0; j < 24; j++) {
          const z =
            ((Math.floor(j / 4) * 1.03 + 6.18 - ((u * 1.03) % 6.18)) % 6.18) -
            1.75;
          person(
            x + ((j % 4) - 1.5) * (0.55 + Math.max(0, z) * 0.22),
            0,
            z,
            0.87 + (j % 3) * 0.055,
            j + b * 24 + 1,
            Math.sin(t * 10 + j * 3),
            true,
          );
        }
      } else if (crowd) {
        const count = Math.min(100, Math.round(nums[b]));
        for (let j = 0; j < count; j++) {
          const row = Math.floor(j / 10),
            arrive = ease((u - j * 0.013) * 2.3);
          if (!arrive) continue;
          person(
            x + ((j % 10) - 4.5) * 0.695,
            0,
            row * 0.74 - 4.4 + (1 - arrive) * 7,
            0.837,
            j + 1,
            Math.sin(t * 9 + j) * (1 - arrive),
          );
        }
        mark(
          1.8,
          -4.84,
          names[b] + "  " + values[b],
          48,
          b ? "#85ffca" : "#ffab82",
          442,
        );
      } else {
        const h = building
          ? 0.55 + 4.15 * growth * ratio
          : 0.14 + 4.56 * growth * ratio;
        shade(x, -0.48, 4.94, 3.86);
        box(x, h / 2, -0.45, 4.35, h, 2.7, building ? 0xffe0b8 : col);
        box(x, h, -0.45, 4.54, 0.14, 2.87, light);
        if (building) {
          for (let j = 0; j < 6; j++)
            for (let l = 0; l < 6; l++) {
              const wy = j * 0.605 + 1.48;
              if (wy < h - 0.26) {
                box(
                  x + (l - 2.5) * 0.657,
                  wy,
                  0.94,
                  0.532,
                  0.44,
                  0.11,
                  0x634e48,
                );
                box(
                  x + (l - 2.5) * 0.657,
                  wy,
                  1.01,
                  0.465,
                  0.369,
                  0.07,
                  (l + j) % 3 ? 0xffda73 : 0x6199aa,
                );
              }
            }
          box(x, 0.59, 1, 1.17, 1.18, 0.21, 0x453a38);
          box(x, 1.13, 1.18, 1.66, 0.17, 0.79, col);
        } else
          for (let j = 1; j < 9; j++)
            if (j * 0.5 < h - 0.12)
              box(x - 1.88, j * 0.5, 0.93, 0.48, 0.036, 0.05, light);
        mark(
          Math.max(1.65, h + 0.97),
          0,
          values[b]?.replace(
            /[\d.]+/,
            growth === 1 ? nums[b] : Math.round(nums[b] * growth),
          ) || "",
          75,
          b ? "#9bffcd" : "#ffb087",
        );
        box(x, 0.54, 1.56, 4.75, 1.03, 0.29, 0x403531);
        mark(0.53, 1.77, names[b], 43);
      }
    }
    person(
      (glide - 0.5) * 1.75,
      0,
      crowd ? 1.28 : rail ? 3 : gate ? 3.78 : 2.21,
      1.43,
      0,
      Math.sin(glide * Math.PI * 5) * 0.54,
      gate && !rail,
    );
    for (const mesh of batches) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    renderer.render(scene, camera);
    const bg = c.createRadialGradient(640, 318, 40, 640, 320, 810);
    bg.addColorStop(0, "#fffcf2");
    bg.addColorStop(0.66, "#f0e7dc");
    bg.addColorStop(1, "#bfb1a6");
    c.fillStyle = bg;
    c.fillRect(0, 0, 1280, 720);
    c.drawImage(renderer.domElement, 0, 0, 1280, 720);
    function print(str, x, y, size, color, width, stroke = 0) {
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.lineJoin = "round";
      c.font = "1000 " + size + 'px "Microsoft YaHei",sans-serif';
      c.strokeStyle = "#352822";
      c.lineWidth = stroke;
      if (stroke) c.strokeText(str, x, y, width);
      c.fillStyle = color;
      c.fillText(str, x, y, width);
      c.lineWidth = size * 0.025;
      c.strokeStyle = color;
      c.strokeText(str, x, y, width);
    }
    for (const m of marks) {
      const a = new T.Vector3(m.x, m.y, m.z).project(camera);
      print(
        m.str,
        (1 + a.x) * 640,
        (1 - a.y) * 360,
        m.size,
        m.fill,
        m.width,
        m.fill === "#fff" ? 0 : 8,
      );
    }
    if (!p.director)
      print(title, 640, 74 - 12 * (1 - ease(u * 2)), 55, "#3a302c", 940, 0);
    if (!p.director)
      print(
        (p.director ? "" : "假设  ") +
          String(index + 1).padStart(2, "0") +
          " / " +
          p.scenes.length,
        1130,
        57,
        21,
        "#6e6057",
        126,
      );
    if (sub) caption(c, sub, u, p.sec, p);
    if (p.director) return;
    c.fillStyle = "#e7aa36";
    c.fillRect(0, 713, (1280 * t) / (p.scenes.length * p.sec), 7);
    if (index < p.scenes.length - 1 && p.sec - u < 0.22) {
      c.fillStyle = "#f7d16a";
      c.fillRect((1280 * (p.sec - u)) / 0.22, 0, 1280, 720);
    }
    if (index && u < 0.27) {
      c.fillStyle = "#f7d16a";
      c.fillRect(0, 0, 1280 * (1 - ease(u / 0.27)), 720);
    }
  };
}
