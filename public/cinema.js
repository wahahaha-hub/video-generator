// Film coordinates are independent of the preview and export resolutions.
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (v) => {
  v = clamp01(v);
  return v * v * (3 - 2 * v);
};
const tau = Math.PI * 2;
function caption(c, words, u, sec, p) {
  if (!words || p.subtitles === false) return;
  const letters = Array.from(words),
    middle = letters.length / 2;
  let lines = [words];
  if (letters.length > 24) {
    let i = Math.round(middle);
    for (let k = 0; k < 6; k++) {
      let cut = [i - k, i + k].find((j) =>
        /[，。；、？！]/.test(letters[j - 1]),
      );
      if (cut) {
        i = cut;
        break;
      }
    }
    lines = [letters.slice(0, i).join(""), letters.slice(i).join("")];
  }
  const fade = smooth(u / 0.37) * smooth((sec - u) / 0.38);
  c.save();
  c.globalAlpha *= fade;
  c.font = "600 " + (p.fontSize || 38) + 'px "Microsoft YaHei",sans-serif';
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.lineJoin = "round";
  c.shadowColor = "#000";
  c.shadowBlur = 7;
  c.shadowOffsetY = 2;
  c.strokeStyle = "#0c111e90";
  c.lineWidth = 2.8;
  c.fillStyle = p.captionColor || "#fffdf4";
  lines.forEach((line, i) => {
    let y = 648 + (i - lines.length + 1) * 51 + (1 - fade) * 9;
    c.strokeText(line, 640, y, 1110);
    c.fillText(line, 640, y, 1110);
  });
  c.restore();
}
function rng(seed) {
  let n = seed >>> 0;
  return () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    return n / 4294967296;
  };
}
const surfaces = new Map();
function surface(key, w, h, draw) {
  if (!surfaces.has(key)) {
    const a = document.createElement("canvas");
    a.width = w;
    a.height = h;
    draw(a.getContext("2d"));
    surfaces.set(key, a);
    if (surfaces.size > 12) surfaces.delete(surfaces.keys().next().value);
  }
  return surfaces.get(key);
}
function halo(c, x, y, r, col, alpha = 1) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, col);
  g.addColorStop(1, col.slice(0, 7) + "00");
  c.save();
  c.globalAlpha *= alpha;
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
  c.restore();
}
function disk(c, x, y, r, col) {
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  c.fillStyle = col;
  c.fill();
}
function flare(c, x, y, r, ink) {
  c.save();
  c.globalCompositeOperation = "lighter";
  halo(c, x, y, r * 6, ink, 0.38);
  halo(c, x, y, r * 2, ink, 0.95);
  disk(c, x, y, r * 0.57, "#fffdf6");
  c.translate(x, y);
  c.scale(1, 0.018);
  halo(c, 0, 0, r * 11, ink, 0.59);
  c.restore();
}
function planetTexture(seed) {
  return surface("sphere" + seed, 820, 820, (c) => {
    const rand = rng(seed),
      arr = Float32Array.from({ length: 65536 }, rand);
    function noise(x, y) {
      const i = Math.floor(x),
        j = Math.floor(y),
        a = smooth(x - i),
        b = smooth(y - j);
      const n = (x, y) => arr[(x & 255) + ((y & 255) << 8)];
      return (
        (n(i, j) * (1 - a) + n(i + 1, j) * a) * (1 - b) +
        (n(i, j + 1) * (1 - a) + n(i + 1, j + 1) * a) * b
      );
    }
    const im = c.createImageData(820, 820);
    for (let j = 0; j < 820; j++)
      for (let i = 0; i < 820; i++) {
        const x = (i - 410) / 406,
          y = (j - 410) / 406,
          r = x * x + y * y;
        if (r > 1) continue;
        const z = Math.sqrt(1 - r),
          k = (j * 820 + i) * 4;
        let nx = Math.atan2(x, z) * 3 + 18,
          ny = Math.asin(y) * 3 + 24,
          f = 0;
        for (let m = 1; m < 130; m *= 2)
          f += (noise(nx * m, ny * m + f * 1.7) - 0.49) / m ** 0.72;
        const lit = Math.max(0, -x * 0.77 - y * 0.48 - z * 0.34);
        const edge = Math.pow(1 - z, 3) * (0.35 + lit),
          cloud = smooth((f - 0.12) * 8) * 0.74;
        const v = lit * (0.52 + f * 0.4 + cloud),
          city =
            f > -0.1 && f < 0.02 && rand() > 0.964 && lit === 0
              ? rand() * 140
              : 0;
        im.data[k] = 5 + v * 112 + edge * 105 + city;
        im.data[k + 1] = 11 + v * 176 + edge * 192 + city * 0.67;
        im.data[k + 2] = 26 + v * 232 + edge * 320 + city * 0.3;
        im.data[k + 3] = 255;
      }
    c.putImageData(im, 0, 0);
  });
}
function cinema(canvas, p, t) {
  if (p.endSeconds && t >= shotStart(p, p.scenes.length))
    return endTitles(canvas, p, t - shotStart(p, p.scenes.length));
  const c = canvas.getContext("2d"),
    i = atShot(p, t),
    u = t - shotStart(p, i),
    sec = p.times?.[i] || p.sec;
  c.save();
  c.scale(canvas.width / 1280, canvas.height / 720);
  const gold = p.theme === 8 || p.theme === 6,
    green = p.theme === 9,
    seed = p.director.seed;
  const accent = gold ? "#ffc67d" : green ? "#68ffd5" : "#7cdbff",
    other = gold ? "#96beff" : green ? "#ffb781" : "#ffc88c";
  const cross = i ? smooth(u / (p.scenes[i][3] === "俯冲" ? 0.35 : 0.78)) : 1;
  function backdrop(index, opacity) {
    const skySeed = (seed + index * 7919) >>> 0;
    const space = surface("sky" + skySeed + accent, 1500, 900, (b) => {
      b.fillStyle = gold ? "#0a0b18" : green ? "#04121b" : "#020712";
      b.fillRect(0, 0, 1500, 900);
      const rand = rng(skySeed);
      halo(
        b,
        315 + rand() * 865,
        115 + rand() * 454,
        590 + rand() * 265,
        gold ? "#3c384e" : green ? "#0b514f" : "#133569",
        0.74,
      );
      for (let j = 0; j < 150; j++) {
        let x = rand() * 1550,
          y = 780 - x * 0.42 + (rand() + rand() - 1) * 440;
        halo(
          b,
          x,
          y,
          rand() * 180 + 20,
          j % 4 ? accent : other,
          rand() * 0.044,
        );
      }
      for (let j = 0; j < 2400; j++) {
        let x = rand() * 1500,
          y = rand() * 900;
        if (gold && j % 12) continue;
        b.globalAlpha = rand() ** 3 * 0.83;
        disk(
          b,
          x,
          y,
          gold ? rand() * 1.65 + 0.25 : rand() ** 6 * 1.55 + 0.32,
          j % 3 ? "#eaf3ff" : other,
        );
      }
    });
    c.save();
    c.globalAlpha = opacity;
    c.drawImage(
      space,
      -100 + 25 * Math.sin(t * 0.088),
      -90 + 22 * Math.cos(t * 0.071),
    );
    const rand = rng(skySeed);
    for (let j = 0; j < 135; j++) {
      const x = ((rand() * 1380 + t * (2 + rand() * 6)) % 1380) - 50,
        y = ((rand() * 810 + 810 - ((t * (1 + rand() * 4)) % 810)) % 810) - 50;
      disk(c, x, y, rand() * 2.1, j % 2 ? accent + "56" : "#ffffff42");
    }
    c.restore();
  }
  if (cross < 1) backdrop(i - 1, 1);
  backdrop(i, cross);
  const rand = rng(seed + i);
  function text(
    str,
    x,
    y,
    size,
    ink,
    max = 1100,
    align = "left",
    font = "serif",
  ) {
    c.save();
    c.textAlign = align;
    c.textBaseline = "middle";
    c.fillStyle = ink;
    c.font =
      (font === "serif" ? "600 " : "500 ") +
      size +
      "px " +
      (font === "serif"
        ? '"Times New Roman","SimSun",serif'
        : '"Microsoft YaHei",sans-serif');
    c.fillText(str, x, y, max);
    c.restore();
  }
  function line(x, y, X, Y, color, width = 1) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(X, Y);
    c.stroke();
  }
  function draw(index, f, alpha) {
    if (alpha < 0.001) return;
    const [kind, , , camera] = p.scenes[index],
      r = rng(seed + index),
      s = t * 0.46;
    const imported = p.models?.[kind];
    if (imported || MotionLab.kinds.includes(kind)) {
      if (
        !MotionLab.available &&
        kind !== "集成电路" &&
        imported?.kind !== "乐吾乐2D"
      ) {
        c.restore();
        throw Error("三维引擎不可用，请启用硬件加速或切换 WebGL 2");
      }
      c.save();
      c.globalAlpha *= alpha;
      c.translate(640, 334);
      halo(c, 0, 0, 530, accent, 0.13);
      MotionLab.draw(
        c,
        imported?.kind || kind,
        clamp01(f),
        imported?.nodes,
        p.director.relay,
      );
      c.restore();
      return;
    }
    if (["拱门", "立楼", "展台"].includes(kind)) {
      if (!studio) studio = buildStudio();
      const row =
        p.data?.labels.findIndex((l) => p.scenes[index][2].includes(l)) ?? -1;
      const n =
        row >= 0 ? row : index === 0 ? 0 : (p.data?.labels.length ?? 1) - 1;
      const marks = p.data
        ? [
            p.data.a.name,
            p.data.b.name,
            p.data.a.values[n] + p.data.unit,
            p.data.b.values[n] + p.data.unit,
          ]
        : ["", ""];
      const spec = [
        { 拱门: "门", 立楼: "楼", 展台: "柱" }[kind],
        ...marks,
      ].join("|");
      c.save();
      c.globalAlpha *= alpha;
      const sceneTime = p.times?.[index] || p.sec;
      studio(
        c,
        { director: true, scenes: [[spec, "", ""]], sec: sceneTime },
        Math.min(f, 0.999) * sceneTime,
      );
      c.restore();
      return;
    }
    const chart = ["折线", "柱形", "差值"].includes(kind);
    const offAxis = {
      星球: 540,
      恒星: 732,
      引力井: 570,
      星云: 712,
      星系: 614,
      日食: 695,
      透镜: 663,
    };
    const center = offAxis[kind] ?? 640,
      cy = chart ? 368 : kind === "星球" ? 295 : 328;
    const dolly = 0.22 * f + 0.78 * smooth(f);
    const zoom = chart
      ? 0.95 + 0.03 * smooth(f)
      : camera === "拉远"
        ? 1.17 - 0.26 * dolly
        : camera === "推近"
          ? 0.91 + 0.23 * dolly
          : camera === "俯冲"
            ? 0.82 + 0.34 * smooth(f)
            : 1;
    c.save();
    c.globalAlpha *= alpha;
    c.save();
    c.translate(
      center + (!chart && camera === "侧移" ? 144 * (dolly - 0.5) : 0),
      cy + (!chart && camera === "俯冲" ? 90 * (f - 0.5) : 0),
    );
    const crop =
      {
        天平: 1.24,
        原子: 1.2,
        时钟: 1.2,
        沙漏: 1.18,
        账本: 1.26,
        传动: 1.18,
        透镜: 1.1,
        爆发: 1.2,
        星图: 1.12,
        星系: 1.14,
      }[kind] || 1;
    c.scale(zoom * crop, zoom * crop);
    if (
      camera === "环绕" &&
      !["折线", "柱形", "差值", "账本", "堆叠"].includes(kind)
    )
      c.rotate((dolly - 0.5) * 0.28);
    const glow = (x, y, n, color) => flare(c, x, y, n, color);
    const progress = smooth(f * 1.35);
    if (kind.startsWith("原创·") && p.artwork?.[kind]) {
      drawIllustration(c, p.artwork[kind], f, s, accent, other);
      c.restore();
      c.restore();
      return;
    }
    if (
      drawUnique(c, kind, {
        seed,
        t,
        f,
        s,
        r,
        accent,
        other,
        line,
        glow,
        data: p.data,
        text,
      })
    ) {
      c.restore();
      c.restore();
      return;
    }
    if (kind === "星云") {
      const cloud = surface("cloud" + seed + "-" + index, 1460, 920, (b) => {
        const random = rng(seed + index);
        b.globalCompositeOperation = "lighter";
        for (let j = 0; j < 7300; j++) {
          const h = random() * tau,
            a = h + Math.sin(3 * h) * 0.23,
            d = (random() + random() + random() - 1.5) * 120;
          const x = 730 + Math.cos(a) * (420 + d),
            y =
              460 +
              Math.sin(a * 2 + 0.34) * (135 + d * 0.8) +
              Math.sin(a * 5) * 83;
          halo(
            b,
            x,
            y,
            random() * 36 + 4,
            j % 3 === 0 ? other : j % 4 ? "#4d96f7" : "#ae86f2",
            0.006 + random() * 0.019,
          );
        }
        for (let j = 0; j < 2500; j++)
          disk(
            b,
            random() * 1460,
            random() * 920,
            random() ** 5 * 1.4 + 0.2,
            "#cce4ff8a",
          );
      });
      c.save();
      c.globalCompositeOperation = "screen";
      c.rotate(index * 0.82 + f * 0.14);
      c.drawImage(cloud, -730, -460);
      for (let m = 0; m < 11; m++) {
        const a = (m * tau) / 11;
        glow(
          Math.cos(a) * 410,
          Math.sin(a * 2 + 0.34) * 150 + Math.sin(a * 5) * 83,
          1.6 + Math.sin(a + s),
          other,
        );
      }
      c.restore();
    } else if (kind === "恒星") {
      const R = 184 + Math.sin(s) * 4;
      halo(c, 0, 0, 438, "#ff861e", 0.77);
      for (let j = 0; j < 350; j++) {
        const a = r() * tau,
          d = R + 20 * Math.sin(17 * a + t * 0.7) + r() * 44;
        c.strokeStyle = "#ffcd702c";
        c.beginPath();
        c.moveTo(Math.cos(a) * R, Math.sin(a) * R);
        c.quadraticCurveTo(
          Math.cos(a + 0.08) * d * 1.13,
          Math.sin(a + 0.08) * d * 1.13,
          Math.cos(a + 0.17) * R,
          Math.sin(a + 0.17) * R,
        );
        c.stroke();
      }
      world(c, 0, 0, R, seed, t, true);
      glow(-R * 0.77, -R * 0.63, 13, "#ffe79f");
    } else if (kind === "星图") {
      const pts = [];
      for (let j = 0; j < 56; j++) {
        const x = r() * 922 - 461,
          y = r() * 315 - 157;
        pts.push({ x, y });
        glow(x, y, 1 + r() ** 4 * 6, j % 2 ? accent : other);
      }
      for (let j = 0; j < pts.length - 1; j++) {
        const { x, y } = pts[j],
          near = pts
            .slice(j + 1)
            .sort(
              (a, b) =>
                Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y),
            )[0];
        if (Math.hypot(near.x - x, near.y - y) > 174) continue;
        const q = smooth(f * 2.3 - j / 52);
        line(
          x,
          y,
          x + (near.x - x) * q,
          y + (near.y - y) * q,
          accent + "90",
          1,
        );
      }
    } else if (kind === "透镜") {
      const shift = Math.sin(s) * 64;
      halo(c, 0, 0, 260, accent, 0.4);
      c.beginPath();
      c.ellipse(-50, 0, 48, 229, 0, 0, tau);
      c.fillStyle = accent + "35";
      c.fill();
      c.strokeStyle = accent;
      c.lineWidth = 2;
      c.stroke();
      for (let j = -6; j <= 6; j++) {
        const y = j * 29,
          end = 204 + shift;
        line(-476, y, -50, y, accent + "98", 1.5);
        line(-50, y, end, 0, other + "bb", 1.5);
        line(end, 0, 402, (-y * (402 - end)) / (end + 50), other + "46");
        const h = (f * 2 + j * 0.03 + 1) % 1;
        glow(
          h < 0.55
            ? -476 + (h / 0.55) * 426
            : -50 + ((h - 0.55) / 0.45) * (end + 50),
          h < 0.55 ? y : (y * (1 - h)) / 0.45,
          2.5,
          accent,
        );
      }
      glow(204 + shift, 0, 13, other);
    } else if (["星球", "日食"].includes(kind)) {
      const radius = kind === "日食" ? 209 : index === 0 ? 322 : 261;
      const eclipse = kind === "日食",
        dx = eclipse ? -225 + f * 190 : -radius * 0.83;
      halo(c, dx, -109, 360, other, 0.63);
      if (eclipse) disk(c, dx, -61, 164, "#ffdc9b");
      halo(c, 0, 0, radius * 1.46, accent, 0.24);
      if (eclipse) disk(c, 0, 0, radius, "#050912");
      else world(c, 0, 0, radius, seed, t);
      if (!eclipse)
        glow(-radius * 0.854, -radius * 0.52, 7 + Math.sin(s) * 1.4, other);
    } else if (kind === "星系") {
      spiralDisk(c, seed, t, index);
    } else if (kind === "引力井") {
      const hole = kind === "引力井";
      c.rotate(hole ? -0.27 : ((index % 4) - 1.5) * 0.36);
      c.scale(1, hole ? 0.43 : 0.38 + 0.13 * (index % 5));
      halo(c, 0, 0, 405, accent, 0.55);
      for (let j = 0; j < 7600; j++) {
        const d = hole ? 120 + r() ** 2 * 356 : r() ** 0.78 * 560;
        const a =
          ((j % 3) * tau) / 3 +
          d * 0.014 +
          s * (0.25 + 92 / (d + 70)) +
          (r() - 0.5) * (hole ? 6 : 1.24);
        const x = d * Math.cos(a),
          y = d * Math.sin(a) + (r() - 0.5) * (hole ? 20 : 54);
        if (hole && y < 0 && x * x + y * y < 38000) continue;
        c.fillStyle = j % 4 ? accent + "8c" : "#ffdfb9bf";
        c.fillRect(x, y, r() * 2.35 + 0.35, r() * 3 + 0.3);
      }
      c.scale(1, hole ? 1 / 0.43 : 1 / (0.38 + 0.13 * (index % 5)));
      if (hole) {
        halo(c, 0, 0, 170, other, 0.96);
        disk(c, 0, 0, 101, "#ffedcb");
        disk(c, 0, 0, 98, "#010105");
        c.save();
        c.scale(1, 0.062);
        halo(c, 0, 440, 390, other, 0.9);
        c.restore();
        glow(102, -12, 7, other);
      } else glow(0, 0, 23, other);
    } else if (["折线", "柱形", "差值"].includes(kind) && p.data) {
      const { a, b, labels, unit } = p.data,
        delta = kind === "差值";
      const series = delta
        ? [
            {
              name: a.name + " − " + b.name,
              values: a.values.map((x, j) => +(x - b.values[j]).toFixed(5)),
            },
          ]
        : [a, b];
      const vals = series.flatMap((v) => v.values),
        lo = Math.min(0, ...vals),
        hi = Math.max(0, ...vals);
      const highlight = labels.findIndex((l) => p.scenes[index][2].includes(l));
      const X = (j) => -437 + (j * 850) / (labels.length - 1),
        Y = (v) => 142 - (287 * (v - lo)) / (hi - lo || 1);
      if (highlight >= 0) {
        const x = X(highlight),
          w = Math.min(140, 740 / labels.length);
        const g = c.createLinearGradient(0, -167, 0, 163);
        g.addColorStop(0, accent + "00");
        g.addColorStop(0.5, accent + "27");
        g.addColorStop(1, accent + "09");
        c.fillStyle = g;
        c.fillRect(x - w / 2, -167, w, 330);
        c.setLineDash([4, 6]);
        line(x, -155, x, 147, accent + "77");
        c.setLineDash([]);
      }
      for (let j = 0; j < 5; j++) {
        let v = lo + (j * (hi - lo)) / 4;
        line(-460, Y(v), 452, Y(v), "#ffffff22");
        text(+v.toFixed(2), -478, Y(v), 17, "#c0cadd", 86, "right", "sans");
      }
      line(-460, Y(0), 452, Y(0), "#ffffff87", 1.4);
      labels.forEach((label, j) =>
        text(
          label,
          X(j),
          181,
          j === highlight ? 23 : 18,
          j === highlight ? accent : "#d3ddf3",
          Math.min(125, 810 / (labels.length - 1)),
          "center",
          "sans",
        ),
      );
      series.forEach(({ name, values }, k) => {
        const color = k ? other : accent;
        text(
          name + (unit ? "   /   " + unit : ""),
          -441 + k * 370,
          -191,
          22,
          color,
          350,
          "left",
          "sans",
        );
        const pos = progress * (labels.length - 1),
          j = Math.min(labels.length - 2, Math.floor(pos)),
          v = values[j] + (values[j + 1] - values[j]) * (pos - j);
        if (kind === "柱形") {
          const w = Math.min(48, 236 / labels.length);
          values.forEach((num, m) => {
            const top = Y(num * smooth((f - m * 0.014) * 2.3)),
              x = X(m) + (k ? 2 : -w - 2);
            const g = c.createLinearGradient(0, top, 0, Y(0));
            g.addColorStop(0, color);
            g.addColorStop(0.26, color + "ba");
            g.addColorStop(1, color + "21");
            c.fillStyle = g;
            c.fillRect(x, top, w, Y(0) - top);
            line(x, top, x + w, top, color, 2);
            line(x, top, x, Y(0), color + "77", 1.5);
          });
        } else {
          c.save();
          c.beginPath();
          c.moveTo(X(0), Y(values[0]));
          for (let m = 1; m <= j; m++) c.lineTo(X(m), Y(values[m]));
          c.lineTo(X(pos), Y(v));
          c.strokeStyle = color;
          c.lineWidth = 2.7;
          c.lineJoin = "round";
          c.shadowBlur = 16;
          c.shadowColor = color;
          c.stroke();
          c.lineTo(X(pos), Y(0));
          c.lineTo(X(0), Y(0));
          c.closePath();
          const fill = c.createLinearGradient(0, -155, 0, 151);
          fill.addColorStop(0, color + "42");
          fill.addColorStop(1, color + "02");
          c.fillStyle = fill;
          c.fill();
          c.restore();
          glow(X(pos), Y(v), 7, color);
        }
        if (
          highlight >= 0 &&
          (pos >= highlight || (kind === "柱形" && f > 0.56))
        ) {
          const bar = kind === "柱形",
            x =
              X(highlight) +
              (bar
                ? (k ? 1 : -1) * (Math.min(48, 236 / labels.length) / 2 + 2)
                : 0),
            y = Y(values[highlight]);
          glow(x, y, 5, color);
          text(
            values[highlight],
            x + (bar ? 0 : 16),
            y + (bar ? -18 : k ? 21 : -21),
            22,
            color,
            bar ? 42 : 90,
            bar ? "center" : "left",
            "sans",
          );
        } else if (highlight < 0 && f > 0.72)
          text(values.at(-1), 477, Y(values.at(-1)) + k * 23, 24, color, 94);
      });
    } else if (kind === "账本" || kind === "堆叠") {
      const stacks = kind === "账本" ? 1 : 2;
      for (let k = 0; k < stacks; k++) {
        const v = p.data && (k ? p.data.b : p.data.a),
          n = v ? Math.abs(v.values.at(-1)) : 0;
        const count =
          stacks === 1
            ? 1
            : Math.ceil(
                progress *
                  (v
                    ? (50 * n) /
                      Math.max(
                        1,
                        ...[p.data.a, p.data.b].map((d) =>
                          Math.abs(d.values.at(-1)),
                        ),
                      )
                    : 30 + k * 13),
              );
        c.save();
        c.translate((k - 0.5 * (stacks - 1)) * 284, stacks === 1 ? 140 : 180);
        c.rotate(stacks === 1 ? -0.08 + f * 0.09 : 0);
        const w = stacks === 1 ? 488 : 250,
          h = stacks === 1 ? 348 : 110;
        for (let m = 0; m < count; m++) {
          const y = -m * 5.4 - h;
          c.fillStyle =
            m === count - 1 ? "#fff4da" : m % 3 ? "#b4a68b" : "#ede3c9";
          c.fillRect(-w / 2 + r() * 3, y, w, h);
          if (m === count - 1) {
            text(
              stacks === 1 ? "" : v ? v.name : "",
              -w * 0.42,
              y + 33,
              22,
              "#503c2b",
              w * 0.8,
            );
            if (stacks === 1 && p.data) {
              text(p.data.unit, -190, y + 74, 19, "#81592b", 105);
              text(p.data.a.name, 50, y + 74, 18, "#81592b", 94);
              text(p.data.b.name, 154, y + 74, 18, "#81592b", 66);
            } else
              text(
                v ? v.values.at(-1) + " " + p.data.unit : "",
                -w * 0.42,
                y + 74,
                32,
                "#81592b",
                w * 0.85,
              );
            if (stacks === 1) {
              const rows = p.data?.labels || [];
              rows.forEach((label, j) => {
                const y1 = y + 112 + (j * 210) / rows.length;
                if (
                  j === Math.min(rows.length - 1, Math.floor(f * rows.length))
                ) {
                  c.fillStyle = "#edaf5777";
                  c.fillRect(-204, y1 - 11, 410, 23);
                }
                line(-204, y1 + 12, 205, y1 + 12, "#31271c40");
                text(label, -195, y1, 16, "#342514", 167);
                if (p.data) {
                  text(p.data.a.values[j], 50, y1, 16, "#342514", 100);
                  text(p.data.b.values[j], 154, y1, 16, "#342514", 66);
                }
              });
            }
          }
        }
        c.restore();
      }
    } else if (kind === "城市" || kind === "人群") {
      halo(c, 90, 70, 445, other, 0.31);
      for (let layer = 0; layer < 4; layer++)
        for (let j = 0; j < 34; j++) {
          const x = -730 + j * 46 + (layer + 1) * 22 * (0.5 - f),
            y = 125 + layer * 25;
          if (kind === "人群") {
            const h = (40 + layer * 23) * (1 + Math.sin(s + j) * 0.06),
              dy = y - 165 + layer * 46;
            disk(c, x, dy - h, 10 + layer, layer === 3 ? accent : "#7797ad");
            c.fillStyle = layer === 3 ? accent + "aa" : "#4d637d";
            c.beginPath();
            c.roundRect(x - 15, dy - h + 17, 30, h, 14);
            c.fill();
          } else {
            const h = (r() * 326 + 20) * (1 - layer * 0.14),
              w = r() * 48 + 24;
            c.fillStyle = ["#424b63", "#30354b", "#192439", "#0a1324"][layer];
            c.fillRect(x, y - h, w, h);
            for (let k = 0; k < h - 16; k += 12)
              for (let z = 6; z < w - 5; z += 9)
                if (r() > 0.61) {
                  c.fillStyle = r() > 0.6 ? other + "b0" : accent + "85";
                  c.fillRect(x + z, y - h + 8 + k, 4, 5);
                }
          }
        }
    } else if (["时钟", "进度", "天平"].includes(kind)) {
      if (kind === "天平") {
        brassBalance(c, f, p.data);
      } else {
        for (let j = 0; j < 120; j++) {
          c.rotate(tau / 120);
          line(
            0,
            -202,
            0,
            j % 5 ? -216 : -240,
            j / 120 < f ? accent : "#727d94",
            j % 5 ? 1 : 3,
          );
        }
        const a = f * tau;
        line(0, 0, Math.sin(a) * 184, -Math.cos(a) * 184, other, 3);
        glow(0, 0, 10, other);
        glow(Math.sin(a) * 213, -Math.cos(a) * 213, 8, accent);
      }
    } else if (kind === "波动") {
      for (let j = 0; j < 64; j++) {
        c.beginPath();
        for (let x = -740; x < 741; x += 5) {
          const y =
            Math.sin(x * 0.011 + j * 0.05 - s * 2) *
            Math.cos(x * 0.004 + j * 0.011 + s) *
            163;
          c.lineTo(x, y + j * 1.35 - 40);
        }
        c.strokeStyle = j % 8 ? accent + "4a" : other + "bf";
        c.lineWidth = j % 8 ? 1 : 1.7;
        c.stroke();
      }
      glow(200 * Math.sin(s), 0, 8, other);
    } else if (kind === "双螺旋" || kind === "原子") {
      molecule(c, kind === "双螺旋", s);
    } else {
      const net = kind === "网络";

      const pts = [];
      for (let j = 0; j < (net ? 93 : 590); j++) {
        const a = r() * tau + s;
        const lat = Math.acos(2 * r() - 1),
          R =
            kind === "细胞" ? 225 + Math.sin(a * 5 + t) * 12 : r() * 125 + 130;
        let x = Math.cos(a) * Math.sin(lat) * R,
          y = Math.cos(lat) * R,
          z = Math.sin(a) * Math.sin(lat);
        if (net) {
          x *= 2.3;
          y *= 0.94;
        }
        pts.push([x, y, z]);
        if (net)
          for (let k = 0; k < j; k++) {
            const [xx, yy] = pts[k];
            if (Math.hypot(x - xx, y - yy) < 145)
              line(x, y, xx, yy, accent + "40");
          }
        disk(c, x, y, 2.4 * (1 + z * 0.67), j % 6 ? accent : other);
        if (j % 27 === 0) glow(x, y, 3, other);
      }
      if (!net) glow(0, 0, 12, other);
    }
    c.restore();
    c.restore();
  }
  if (cross < 1) draw(i - 1, 1 + u / sec, 1 - cross);
  draw(i, u / sec, cross);
  if (i && u < 0.92 && p.scenes[i][3] === "俯冲") {
    c.save();
    c.globalCompositeOperation = "lighter";
    c.globalAlpha = 0.14 * Math.sin((Math.PI * u) / 0.92);
    for (let j = 0; j < 180; j++) {
      const a = rand() * tau,
        d = rand() * 500 + u * 360;
      line(
        640 + d * Math.cos(a),
        360 + d * Math.sin(a),
        640 + (d + 120) * Math.cos(a),
        360 + (d + 120) * Math.sin(a),
        accent + "89",
      );
    }
    c.restore();
  }
  const vignette = c.createLinearGradient(0, 500, 0, 720);
  vignette.addColorStop(0, "#02051100");
  vignette.addColorStop(1, "#020511a0");
  c.fillStyle = vignette;
  c.fillRect(0, 500, 1280, 220);
  caption(c, p.scenes[i][2], u, sec, p);
  c.globalAlpha = Math.max(
    1 - smooth(t / 0.58),
    1 - smooth((shotStart(p, p.scenes.length) - t) / 0.64),
  );
  c.fillStyle = "#030714";
  c.fillRect(0, 0, 1280, 720);
  c.restore();
}

// Unit sphere in camera space. Noise samples follow rotating world coordinates,
// while the light stays fixed and the cloud layer turns at its own rate.
let spherePass;
function createSpherePass() {
  const T = THREE;
  if (!document.createElement("canvas").getContext("webgl2")) return null;
  const renderer = new T.WebGLRenderer({
    alpha: true,
    premultipliedAlpha: false,
  });
  renderer.setSize(768, 768, false);
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2);
  const random = rng(641);
  const field = new T.DataTexture(
    Uint8Array.from({ length: 64 ** 3 }, () => random() * 256),
    512,
    512,
    T.RedFormat,
  );
  field.wrapS = field.wrapT = T.RepeatWrapping;
  field.magFilter = field.minFilter = T.LinearFilter;
  field.needsUpdate = true;
  const uniforms = {
    field: { value: field },
    clock: { value: 0 },
    offset: { value: 0 },
    solar: { value: false },
  };
  const material = new T.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: `varying vec2 st; void main(){st=position.xy;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `
 varying vec2 st;
 uniform sampler2D field;
 uniform float clock,offset;
 uniform bool solar;
 float noise3(vec3 v){
   vec3 g=floor(v),f=fract(v);
   f=f*f*(3.-2.*f);
   vec2 uv=g.xy+f.xy+g.z*vec2(31.,83.)+.5;
   return mix(texture2D(field,uv/512.).r,texture2D(field,(uv+vec2(31.,83.))/512.).r,f.z);
 }
 float fractal(vec3 v){
   float a=.51,val=0.;
   for(int j=0;j<7;j++){
    val+=noise3(v)*a; v=v.yzx*2.07+vec3(7.,6.,9.);a*=.508;
   }
   return val;
 }
 mat2 turn(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
 void main(){
   vec2 p=st*1.25;
   float r=length(p);
   vec3 n=vec3(p,sqrt(max(0.,1.-r*r)));
   vec3 L=normalize(vec3(-.86,.52,-.16));
   float l=dot(L,n);
   vec3 w=n;
   w.xy=turn(.30)*w.xy;
   w.xz=turn(clock*.043+offset)*w.xz;
   vec3 color;
   float opacity=1.-smoothstep(.996,1.003,r);
   if(solar){
    vec3 v=w*3.8;
    vec3 bend=vec3(noise3(v),noise3(v.yzx),noise3(v.zxy));
    float gas=fractal(v*3.+bend*3.+clock*.045);
    float cells=fractal(v*24.+bend*9.-clock*.14);
    float heat=.19+gas*.85+cells*.53-.26*pow(1.-n.z,2.);
    float filaments=abs(fractal(v+gas+clock*.04)-.55);
    heat-=.31*exp(-filaments*36.)+.22;
    color=mix(vec3(.6,.06,.01),vec3(1.,.52,.075),smoothstep(.12,.62,heat));
    color=mix(color,vec3(1.,.98,.74),smoothstep(.5,.91,heat));
    if(r>1.){
     float rays=fractal(vec3(p/r*23.,clock*.11)+vec3(0.,0.,r*11.));
     opacity=exp(-(r-1.)*(18.+(1.-rays)*41.))*rays*1.7;
     color=vec3(1.,.53,.08);
    }
   }else{
    float day=smoothstep(-.15,.65,l);
    float land=fractal(w*3.1);
    float coast=smoothstep(.492,.52,land);
    vec3 ocean=vec3(.022,.16,.31)+vec3(.024,.14,.16)*smoothstep(.39,.52,land);
    vec3 rock=mix(vec3(.14,.25,.21),vec3(.52,.45,.31),smoothstep(.47,.72,land));
    vec3 crust=mix(ocean,rock,coast);
    float ice=smoothstep(.76,.98,abs(w.y)+land*.14);
    crust=mix(crust,vec3(.84,.94,1.),ice);
    vec3 q=w;q.xz=turn(.007*clock)*q.xz;
    float swirl=fractal(q*4.);
    q.xz=turn((swirl-.5)*1.55)*q.xz;
    float clouds=smoothstep(.44,.71,fractal(q*vec3(6.,13.,6.)));
    float gloss=pow(max(0.,dot(n,normalize(L+vec3(0.,0.,1.)))),38.);
    float rim=pow(1.-n.z,3.);
    float towns=pow(noise3(w*232.),7.)*smoothstep(.49,.5,land)*(1.-smoothstep(.50,.57,land));
    color=mix(vec3(.006,.021,.052)+vec3(1.,.57,.19)*towns*2.,crust*1.4,day);
    color+=gloss*(1.-coast)*.35;
    color=mix(color,vec3(.045,.069,.12)+day*vec3(.96,.93,.91),clouds);
    color+=vec3(.18,.45,.78)*rim*(.2+day)+vec3(.04,.12,.23)*day;
    if(r>1.){
     opacity=exp(-(r-1.)*59.)*(.23+day);
     color=vec3(.27,.69,1.);
    }
   }
   gl_FragColor=vec4(color,clamp(opacity,0.,1.));
 }`,
  });
  scene.add(new T.Mesh(new T.PlaneGeometry(2, 2), material));
  return (t, seed, solar) => {
    uniforms.clock.value = t;
    uniforms.offset.value = (seed % 619) / 99;
    uniforms.solar.value = solar;
    renderer.render(scene, camera);
    return renderer.domElement;
  };
}
function world(c, x, y, r, seed, t, solar = false) {
  if (spherePass === undefined) spherePass = createSpherePass();
  if (spherePass) {
    c.drawImage(
      spherePass(t, seed, solar),
      x - r * 1.25,
      y - r * 1.25,
      r * 2.5,
      r * 2.5,
    );
  } else if (solar) {
    halo(c, x, y, r * 1.15, "#ff8238");
    disk(c, x, y, r, "#ffb851");
    halo(c, x - r * 0.26, y - r * 0.26, r * 0.82, "#fff9be");
  } else c.drawImage(planetTexture(seed), x - r, y - r, r * 2, r * 2);
}
function endTitles(canvas, p, u) {
  const c = canvas.getContext("2d"),
    rows = citations(p);
  const tone =
    p.theme === 7 ? "#b0d9ff" : p.theme === 9 ? "#83ead2" : "#e6c493";
  c.save();
  c.scale(canvas.width / 1280, canvas.height / 720);
  c.fillStyle = "#030714";
  c.fillRect(0, 0, 1280, 720);
  c.globalAlpha = smooth(u / 0.48) * smooth((p.endSeconds - u) / 0.48);
  const random = rng(p.director.seed);
  halo(c, 1020, 160, 660, tone, 0.1);
  for (let j = 0; j < 135; j++)
    disk(
      c,
      random() * 1280,
      random() * 720 - u * 2,
      random() * 1.4,
      tone + "62",
    );
  c.save();
  c.translate(1070, 355);
  c.rotate(-0.55 + 0.014 * u);
  for (let j = 0; j < 7; j++) {
    c.beginPath();
    c.ellipse(0, 0, 240 + j * 36, 420 + j * 18, j * 0.06, 0, tau);
    c.strokeStyle = tone + "20";
    c.stroke();
  }
  c.restore();
  const lines = [];
  c.font = '27px "Microsoft YaHei",sans-serif';
  for (const [i, row] of rows.entries()) {
    let buffer = "",
      first = true;
    for (const ch of row) {
      if (c.measureText(buffer + ch).width > 928) {
        lines.push([first ? i + 1 : 0, buffer]);
        first = false;
        buffer = "";
      }
      buffer += ch;
    }
    lines.push([first ? i + 1 : 0, buffer]);
  }
  const top = 345 - lines.length * 19;
  c.translate(0, (1 - smooth(u / 0.8)) * 14);
  c.fillStyle = tone;
  c.font = "600 40px SimSun,serif";
  c.fillText("资料与信息来源", 128, top - 52);
  c.fillStyle = tone;
  c.fillRect(130, top - 17, 86 * smooth(u / 0.86), 2);
  lines.forEach(([n, str], i) => {
    const y = top + 44 + i * 38;
    c.save();
    c.globalAlpha *= smooth((u - 0.12 - i * 0.033) / 0.45);
    if (n) {
      c.fillStyle = tone;
      c.font = "22px Georgia,serif";
      c.fillText(String(n).padStart(2, "0"), 130, y);
    }
    c.font = '27px "Microsoft YaHei",sans-serif';
    c.fillStyle = "#f2f5fc";
    c.fillText(str, 190, y, 940);
    c.restore();
  });
  c.restore();
}

function spiralDisk(c, seed, t, index) {
  const arm = surface("spiral" + seed, 1400, 1400, (b) => {
    const r = rng(seed),
      normal = () => r() + r() + r() + r() - 2;
    b.translate(700, 700);
    b.globalCompositeOperation = "lighter";
    for (let j = 0; j < 59000; j++) {
      const d = 600 * r() ** 0.83,
        angle =
          (j % 2) * Math.PI +
          Math.log(1 + d / 150) * 4.48 +
          normal() * (0.21 + d * 0.00055);
      const x = Math.cos(angle) * d + normal() * 17,
        y = Math.sin(angle) * d + normal() * 17;
      const fade = smooth((610 - d) / 180);
      const color =
        d < 122
          ? "#ffdb9f"
          : j % 12 === 0
            ? "#ff819d"
            : j % 3
              ? "#649ce0"
              : "#b2edff";
      if (j % 7 === 0) halo(b, x, y, 7 + r() * 36, color, 0.012 * fade);
      b.globalAlpha = fade * (0.13 + r() * 0.6);
      disk(b, x, y, 0.29 + r() ** 5 * 1.5, color);
      b.globalAlpha = 1;
    }
    halo(b, 0, 0, 310, "#ffd6aa", 0.5);
    halo(b, 0, 0, 134, "#ffc385", 0.66);
    halo(b, 0, 0, 52, "#fffbd4", 0.82);
  });
  c.save();
  c.rotate(((index % 4) - 1.5) * 0.35);
  c.scale(1, 0.5 + (index % 3) * 0.12);
  c.rotate(t * 0.036);
  c.drawImage(arm, -685, -685, 1370, 1370);
  const r = rng(seed + 5);
  for (let n = 0; n < 440; n++) {
    const d = r() * 520,
      a = (t * 18) / (d + 80) + r() * tau;
    disk(c, d * Math.cos(a), d * Math.sin(a), r() * 1.5 + 0.27, "#fff6dac7");
  }
  c.restore();
  halo(c, 0, 0, 102, "#ffdfba", 0.52);
  flare(c, 0, 0, 8, "#ffe6c8");
}
function brassBalance(c, f, data) {
  const metal = (x, y, w, h, round = 4) => {
    const g = c.createLinearGradient(
      x,
      y,
      w < h ? x + w : x,
      w < h ? y : y + h,
    );
    for (const [at, col] of [
      [0, "#623922"],
      [0.15, "#dda862"],
      [0.38, "#fff3c6"],
      [0.53, "#deac67"],
      [0.86, "#815033"],
      [1, "#ffdb96"],
    ])
      g.addColorStop(at, col);
    c.fillStyle = g;
    c.beginPath();
    c.roundRect(x, y, w, h, round);
    c.fill();
  };
  const last = data ? data.b.values.at(-1) - data.a.values.at(-1) : 1;
  const angle =
    Math.sign(last) * (0.17 - 0.38 * Math.exp(-4 * f) * Math.cos(f * 10));
  halo(c, 30, -50, 375, "#edb877", 0.11);
  metal(-12, -165, 24, 372);
  for (const [w, y] of [
    [120, 214],
    [93, 200],
    [55, 188],
    [32, 176],
    [26, -128],
    [23, -150],
  ])
    metal(-w, y, w * 2, 16);
  metal(-17, -187, 34, 35, 16);
  c.save();
  c.translate(0, -104);
  c.rotate(angle);
  metal(-236, -7, 472, 14);
  metal(-22, -22, 44, 44, 22);
  disk(c, 0, 0, 13, "#462f24");
  disk(c, 0, 0, 7, "#ffda93");
  for (const side of [-1, 1]) {
    c.save();
    c.translate(225 * side, 0);
    c.rotate(-angle + 0.045 * Math.sin(15 * f) * Math.exp(-3 * f));
    metal(-11, -11, 22, 22, 11);
    for (const dx of [-92, 0, 92]) {
      c.strokeStyle = dx ? "#edc28e" : "#a57954";
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(0, 4);
      c.lineTo(dx, 177);
      c.stroke();
    }
    if (data) {
      const item = side < 0 ? data.a : data.b;
      c.font = "600 23px Microsoft YaHei";
      c.textAlign = "center";
      c.shadowColor = "#020205";
      c.shadowBlur = 8;
      c.fillStyle = "#fff5dc";
      c.fillText(item.name, 0, 121, 126);
      c.fillText(item.values.at(-1) + data.unit, 0, 156, 154);
      c.shadowBlur = 0;
    }
    const g = c.createLinearGradient(-94, 0, 92, 0);
    g.addColorStop(0, "#885331");
    g.addColorStop(0.32, "#f7cf90");
    g.addColorStop(0.5, "#936342");
    g.addColorStop(1, "#55311f");
    c.beginPath();
    c.ellipse(0, 177, 96, 39, 0, 0, Math.PI);
    c.fillStyle = g;
    c.fill();
    metal(-99, 173, 198, 9);
    flare(c, -51, 175, 3, "#ffdda3");
    c.restore();
  }
  c.restore();
}
function molecule(c, helix, s) {
  const particles = [];
  const add = (x, y, z, w, warm) => particles.push({ x, y, z, w, warm });
  if (helix) {
    c.rotate(-0.53);
    for (let j = 0; j < 51; j++) {
      const a = j * 0.196 + s * 0.85,
        x = 122 * Math.cos(a),
        y = (j - 25) * 15,
        z = Math.sin(a);
      for (let k = 0; k <= 14; k++) {
        const b = k / 7 - 1;
        add(x * b, y, z * b, k === 0 || k === 14 ? 10 : 5, k > 7);
      }
    }
  } else {
    for (let j = 0; j < 60; j++) {
      const a = j * 2.4 + s * 0.32,
        h = 1 - j / 30,
        d = Math.sqrt(1 - h * h);
      add(Math.cos(a) * d * 40, h * 40, Math.sin(a) * d * 0.6, 13, j % 2);
    }
    for (let j = 0; j < 3; j++) {
      const tilt = (j * Math.PI) / 3 + 0.16 * Math.cos(s);
      for (let k = 0; k < 128; k++) {
        const a = (k * tau) / 128 + s * (j % 2 ? -1 : 1) * 1.25,
          x = Math.cos(a) * 235,
          y = Math.sin(a) * 76;
        add(
          x * Math.cos(tilt) - y * Math.sin(tilt),
          x * Math.sin(tilt) + y * Math.cos(tilt),
          Math.sin(a),
          k === 0 ? 11 : 1.2,
          k === 0,
        );
      }
    }
  }
  particles.sort((a, b) => a.z - b.z);
  c.save();
  const alpha = c.globalAlpha;
  for (const { x, y, z, w, warm } of particles) {
    const d = 1 / (1 - 0.17 * z),
      rad = w * d,
      xx = x * d,
      yy = y * d;
    const tone = warm ? "#ffb280" : "#72eedc";
    c.globalAlpha = alpha * (0.67 + 0.33 * z);
    if (w < 2) {
      disk(c, xx, yy, rad, tone);
      continue;
    }
    const sprite = surface("bead" + tone, 96, 96, (b) => {
      halo(b, 48, 48, 47, tone, 0.25);
      const g = b.createRadialGradient(39, 35, 1, 48, 48, 24);
      g.addColorStop(0, "#ffffff");
      g.addColorStop(0.16, tone);
      g.addColorStop(0.58, warm ? "#a54a26" : "#177f89");
      g.addColorStop(0.89, "#0b2231");
      g.addColorStop(1, tone);
      disk(b, 48, 48, 24, g);
    });
    c.drawImage(sprite, xx - 2 * rad, yy - 2 * rad, rad * 4, rad * 4);
  }
  c.restore();
}

function drawUnique(
  c,
  kind,
  { seed, t, f, s, r, accent, other, line, glow, data, text },
) {
  const ellipse = (x, y, a, b, rot, ink, w = 1) => {
    c.strokeStyle = ink;
    c.lineWidth = w;
    c.beginPath();
    c.ellipse(x, y, a, b, rot, 0, tau);
    c.stroke();
  };
  const path = (points, fill) => {
    c.fillStyle = fill;
    c.beginPath();
    points.forEach(([x, y]) => c.lineTo(x, y));
    c.closePath();
    c.fill();
  };
  switch (kind) {
    case "昼月":
    case "月面":
    case "月相":
    case "月升":
      lunarShot(c, kind, seed, f, t);
      break;
    case "汇光": {
      const end = 335 - 90 * f;
      for (let k = 0; k < 5; k++) {
        const x = -535 + Math.abs(2 - k) * 105,
          y = (k - 2) * 119,
          col = k % 2 ? other : accent;
        glow(x, y, k === 2 ? 9 : 5, col);
        const pos = smooth((f - 0.055 * k) * 1.5);
        const g = c.createLinearGradient(x, y, end, 0);
        g.addColorStop(0, col + "05");
        g.addColorStop(0.78, col + "80");
        g.addColorStop(1, "#fffce5");
        line(x, y, end, 0, g, 1.6);
        glow(x + (end - x) * pos, y * (1 - pos), 5, col);
      }
      halo(c, end, 0, 195, other, 0.35);
      glow(end, 0, 5 + smooth(f) * 19, other);
      for (let i = 0; i < 18; i++)
        line(
          end + 38 + i * 9,
          -75 + i * 2,
          end + 38 + i * 9,
          75 - i * 2,
          accent + "8c",
          1.8,
        );
      break;
    }
    case "光尺": {
      const from = -474,
        to = 474,
        beam = from + (to - from) * smooth(f * 1.15);
      for (let j = 0; j <= 120; j++) {
        const x = from + j * 7.9,
          h = j % 10 ? 12 : 44;
        line(x, -h, x, h, x <= beam ? accent : accent + "44", j % 10 ? 1 : 2);
      }
      c.save();
      c.translate(0, -90);
      line(from, 0, to, 0, "#ffffff30");
      line(from, 0, beam, 0, other, 2);
      glow(beam, 0, 9, other);
      for (let j = 0; j < 14; j++)
        ellipse(beam - j * 9, 0, 3 + j * 0.8, 45 + j * 2, 0, other + "4d");
      c.restore();
      line(from, 103, beam, 103, accent, 1.5);
      for (const x of [from, beam]) line(x, 86, x, 120, accent, 2);
      break;
    }
    case "轨道": {
      c.rotate(-0.26);
      halo(c, -82, 0, 186, other, 0.31);
      glow(-82, 0, 13, other);
      for (let j = 0; j < 7; j++) {
        const d = 125 + j * 59,
          ang = j * 2.64 + (s * 1.9) / Math.pow(1 + j * 0.43, 1.5);
        ellipse(0, 0, d, d * 0.57, 0, accent + "59");
        const x = d * Math.cos(ang),
          y = d * 0.57 * Math.sin(ang);
        c.beginPath();
        c.ellipse(0, 0, d, d * 0.57, 0, ang - 0.65, ang);
        c.strokeStyle = accent;
        c.lineWidth = 1.9;
        c.stroke();
        disk(c, x, y, 5 + j * 0.89, j % 3 ? accent : other);
        glow(x, y, 3, accent);
      }
      break;
    }
    case "穿梭": {
      c.rotate(0.1 * f);
      const x0 = -94 + f * 152;
      for (let j = 0; j < 1400; j++) {
        const a = r() * tau,
          z = (r() + t * 0.15) % 1,
          k = 14 / (1.02 - z),
          x = Math.cos(a) * k * 1.6,
          y = Math.sin(a) * k;
        if (k < 23) continue;
        const trail = 1 + Math.min(0.5, k * 0.0009);
        line(
          x0 + x,
          y,
          x0 + x * trail,
          y * trail,
          j % 6 ? accent + "a8" : other,
          Math.min(2, k / 150),
        );
      }
      halo(c, x0, 0, 174, accent, 0.26);
      glow(x0, 0, 6, accent);
      break;
    }
    case "爆发": {
      const q = 1 - Math.exp(-3 * Math.max(0, f - 0.2)),
        burst = Math.exp(-((f - 0.25) ** 2) / 0.004);
      halo(c, 0, 0, 142 + 330 * burst, other, 0.42 + burst * 0.44);
      for (let j = 0; j < 1700; j++) {
        const a = r() * tau,
          d = (r() ** 0.23 * 306 + Math.sin(8 * a + s) * 17) * q;
        const x = Math.cos(a) * d * 1.36,
          y = Math.sin(a) * d;
        line(
          x * 0.76,
          y * 0.76,
          x,
          y,
          j % 2 ? "#f4976c58" : "#83dfff60",
          r() * 1.8,
        );
        disk(c, x, y, r() * 1.5, j % 3 ? other : accent);
      }
      ellipse(0, 0, 15 + q * 462, 9 + q * 189, -0.19, "#ffddab88", 1.4);
      glow(0, 0, 9 + 40 * burst, other);
      break;
    }
    case "望远镜": {
      telescope(c, s, f);
      break;
    }
    case "深场": {
      const deep = surface("deep" + seed, 1600, 980, (b) => {
        const rnd = rng(seed + 412);
        for (let i = 0; i < 1250; i++) {
          const x = rnd() * 1600,
            y = rnd() * 980,
            rad = 1.2 + rnd() ** 7 * 29,
            col = i % 4 === 0 ? "#73bcff" : i % 3 ? "#ffb76d" : "#e4d0ff";
          b.save();
          b.translate(x, y);
          b.rotate(rnd() * tau);
          b.scale(1, 0.15 + rnd() * 0.74);
          halo(b, 0, 0, rad, col, 0.45);
          if (rad > 14)
            for (let j = 0; j < 130; j++) {
              let d = rnd() * rad,
                a = (d / rad) * 4 + (j % 2) * Math.PI + rnd() * 0.9;
              disk(
                b,
                d * Math.cos(a),
                d * Math.sin(a),
                rnd() * 0.85,
                col + "99",
              );
            }
          halo(b, 0, 0, rad * 0.39, "#fff3da", 0.96);
          b.restore();
        }
      });
      c.drawImage(deep, -800, -490);
      for (let j = 0; j < 21; j++)
        glow(r() * 1350 - 675, r() * 600 - 300, 2 + r() * 2, other);
      break;
    }
    case "山脊": {
      c.save();
      c.translate(0, 32);
      c.rotate(-0.55);
      const band = surface("dust" + seed, 1700, 960, (b) => {
        const rand = rng(seed + 28);
        for (let i = 0; i < 19000; i++) {
          const x = rand() * 1700,
            y =
              480 +
              (rand() + rand() + rand() - 1.5) * 174 +
              52 * Math.sin(x * 0.004);
          if (i % 11 === 0)
            halo(
              b,
              x,
              y,
              rand() * 47 + 17,
              x > 740 ? "#7fa2d1" : "#ffd6ad",
              0.026,
            );
          disk(b, x, y, rand() ** 6 * 1.75 + 0.25, "#fff1da8c");
        }
      });
      c.drawImage(band, -840 + f * 42, -535);
      c.restore();
      halo(c, -205, 166, 312, "#ffa565", 0.36);
      for (let k = 0; k < 4; k++) {
        const pts = [[-1000, 730]];
        let noise = 0;
        for (let i = -1000; i <= 1010; i += 5) {
          noise = noise * 0.88 + (r() - 0.5) * 13;
          pts.push([
            i + k * 25 * f,
            113 +
              39 * k +
              Math.cos(i * 0.008 + k * 3) * 51 +
              Math.sin(i * 0.024 + k) * 14 +
              noise,
          ]);
        }
        pts.push([1100, 730]);
        path(pts, ["#273749", "#19283b", "#101a2b", "#060d19"][k]);
      }
      break;
    }
    case "信号": {
      for (let j = 0; j < 9; j++) {
        const radius = 80 + ((j / 9 + t * 0.105) % 1) * 856;
        c.strokeStyle = accent + "88";
        c.lineWidth = 2;
        c.beginPath();
        c.arc(-387, 0, radius, -0.48, 0.48);
        c.stroke();
      }
      for (const side of [-1, 1]) {
        const x = side * 390;
        line(x, 0, x, 175, other, 4);
        line(x, 65, x - 55, 175, other, 2);
        line(x, 65, x + 55, 175, other, 2);
        glow(x, 0, 8, other);
      }
      break;
    }
    case "光谱": {
      const a = 36 * Math.sin(s);
      path(
        [
          [-150, 163],
          [0, -167],
          [155, 163],
        ],
        "#b1f1ff2c",
      );
      line(-590, -92, -74, a, "#fff", 4);
      line(-74, a, 82, 24, accent, 3);
      for (let j = 0; j < 104; j++)
        line(
          82,
          24,
          570,
          (j - 52) * 4,
          "hsla(" + j * 2.8 + ",96%,62%,.72)",
          3.8,
        );
      glow(-74, a, 6, accent);
      glow(82, 24, 7, other);
      break;
    }
    case "进度": {
      for (let j = 0; j < 42; j++) {
        const x = (j - 20.5) * 22,
          y = Math.sin(j * 0.24 + s) * 22;
        const h = 45 + 169 * smooth(f * 2 - j / 40);
        c.fillStyle = j / 42 < f ? other : accent + "46";
        c.fillRect(x - 6, y - h / 2, 12, h);
      }
      glow(-462 + 924 * f, -132, 5, other);
      break;
    }
    case "年轮": {
      for (let j = 0; j < 54; j++) {
        const d = 8 + j * 5.4;
        c.beginPath();
        for (let a = 0; a <= tau + 0.02; a += 0.02) {
          const k =
            d *
            (1 +
              0.08 * Math.sin(a * 4 + d * 0.01) +
              0.022 * Math.cos(11 * a) +
              0.01 * Math.sin(24 * a));
          c.lineTo(Math.cos(a) * k * 1.32, Math.sin(a) * k);
        }
        c.strokeStyle = j / 54 < f ? other : accent + "5c";
        c.lineWidth = j % 6 ? 1.2 : 3;
        c.stroke();
      }
      break;
    }
    case "沙漏": {
      for (const h of [-1, 1]) {
        for (const side of [-1, 1]) {
          c.beginPath();
          c.moveTo(side * 4, 0);
          c.bezierCurveTo(
            side * 41,
            h * 64,
            side * 155,
            h * 67,
            side * 154,
            h * 217,
          );
          c.strokeStyle = accent;
          c.lineWidth = 3;
          c.stroke();
        }
        line(-183, h * 223, 183, h * 223, other, 13);
      }
      for (let i = 0; i < 5200; i++) {
        const phase = r(),
          x = r() - 0.5;
        if (phase > f)
          disk(
            c,
            x * 260,
            -208 + 125 * (phase - f) * (1 - Math.abs(x)),
            1.55,
            other,
          );
        else
          disk(
            c,
            x * 255,
            211 - 150 * (f - phase) * (1 - 1.8 * Math.abs(x)),
            1.55,
            other,
          );
      }
      line(0, -179, 0, 190, other, 2);
      break;
    }
    case "传动": {
      for (const side of [-1, 1]) {
        c.save();
        c.translate(side * 179, 0);
        c.rotate(side * s * 0.4 + (side > 0 ? Math.PI / 24 : 0));
        for (let j = 0; j < 24; j++) {
          c.rotate(tau / 24);
          c.fillStyle = side < 0 ? other : accent;
          c.fillRect(-11, 156, 22, 34);
          if (j % 4 === 0) c.fillRect(-9, 26, 18, 125);
        }
        for (const d of [40, 151])
          ellipse(0, 0, d, d, 0, side < 0 ? other : accent, 19);
        c.restore();
      }
      break;
    }
    case "桥梁": {
      for (let k = 0; k < 2; k++) {
        const y = 94 + k * 42;
        line(-670, y, 670, y, k ? other : accent, 9);
        for (const x of [-283, 283]) {
          line(x, y + 125, x, y - 274, accent, 12);
          for (let j = -12; j <= 12; j++)
            line(x, y - 270, x + j * 22, y, accent + "91", 1.3);
        }
        for (let j = 0; j < 24; j++)
          glow(
            (((j * 73 + s * 130) % 1280) - 640) * (k ? -1 : 1),
            y - 9,
            2,
            other,
          );
      }
      break;
    }
    case "路口": {
      for (let k = -1; k <= 1; k++) {
        c.beginPath();
        c.moveTo(0, 420);
        c.bezierCurveTo(0, 0, k * 40, -30, k * 570, -273);
        c.lineWidth = 28;
        c.strokeStyle = accent + "31";
        c.stroke();
        c.setLineDash([15, 14]);
        c.lineDashOffset = t * 40;
        c.lineWidth = 2;
        c.strokeStyle = k === 1 ? other : accent;
        c.stroke();
        c.setLineDash([]);
      }
      break;
    }
    case "台阶":
    case "棋盘": {
      const grid = kind === "棋盘";
      for (let j = 0; j < (grid ? 8 : 1); j++)
        for (let i = 0; i < (grid ? 8 : 10); i++) {
          const x = grid ? (i - j) * 61 : (i - 4.5) * 91,
            y = grid ? (i + j - 7) * 31 : 170 - 40 * i * smooth(f * 1.5);
          const h = grid ? 15 : 236 - y,
            w = grid ? 61 : 44;
          path(
            [
              [x - w, y],
              [x, y + 30],
              [x + w, y],
              [x + w, y + h],
              [x, y + h + 30],
              [x - w, y + h],
            ],
            "#1d3b52",
          );
          path(
            [
              [x - w, y],
              [x, y - 30],
              [x + w, y],
              [x, y + 30],
            ],
            (i + j) % 2 ? accent + "ad" : other + "b0",
          );
        }
      if (grid) glow(61 * 2, -31, 13, other);
      break;
    }
    case "差值": {
      if (!data) return false;
      const gaps = data.a.values.map(
        (v, i) => +(v - data.b.values[i]).toFixed(5),
      );
      const max = Math.max(1, ...gaps.map(Math.abs));
      line(0, -209, 0, 210, "#ffffff80");
      text(data.b.name + " 较高", -265, -232, 24, other, 310, "center", "sans");
      text(data.a.name + " 较高", 265, -232, 24, accent, 310, "center", "sans");
      gaps.forEach((v, i) => {
        const y = (i - (gaps.length - 1) / 2) * Math.min(76, 360 / gaps.length);
        const x = ((335 * v) / max) * smooth(1.65 * f - i * 0.024);
        const color = v < 0 ? other : accent;
        line(0, y, x, y, color, 13);
        glow(x, y, 4, color);
        text(data.labels[i], -487, y, 19, "#eee", 110, "center", "sans");
        if (f > 0.7)
          text(
            Math.abs(v) + data.unit,
            x + (v < 0 ? -16 : 16),
            y,
            20,
            color,
            92,
            v < 0 ? "right" : "left",
            "sans",
          );
      });
      break;
    }
    default:
      return false;
  }
  return true;
}

let observatory;
function telescope(c, s, f) {
  if (!observatory) {
    const T = THREE;
    const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setSize(1500, 900, false);
    const scene = new T.Scene(),
      body = new T.Group(),
      eye = new T.PerspectiveCamera(32, 5 / 3, 0.1, 100);
    scene.add(body);
    const mat = (color, metalness = 0.3, roughness = 0.35) =>
      new T.MeshStandardMaterial({ color, metalness, roughness });
    const silver = mat(0xd4deec, 0.62),
      gold = mat(0xc79c56, 0.58),
      night = mat(0x0c192f),
      cell = mat(0x193990, 0.35, 0.18);
    function mesh(geom, material, x, y, z) {
      const obj = new T.Mesh(geom, material);
      obj.position.set(x, y, z);
      body.add(obj);
      return obj;
    }
    const box = (x, y, z, w, h, d, m) =>
      mesh(new T.BoxGeometry(w, h, d), m, x, y, z);
    function tube(r, h, y, m) {
      const o = mesh(new T.CylinderGeometry(r, r, h, 64), m, 0, y, 0);
      return o;
    }
    tube(1.05, 4.7, 0, silver);
    tube(1.21, 1.62, -1.8, gold);
    tube(0.915, 0.05, 2.36, night);
    tube(0.51, 0.07, 2.38, mat(0x0c426d, 0.65));
    for (let j = 0; j < 14; j++)
      tube(j < 4 ? 1.24 : 1.08, 0.052, j * 0.36 - 2.52, j % 3 ? silver : gold);
    for (let j = 0; j < 12; j++) {
      const a = (j * tau) / 12;
      box(
        Math.cos(a) * 1.05,
        0.7,
        Math.sin(a) * 1.05,
        0.045,
        3.1,
        0.05,
        silver,
      );
    }
    for (const side of [-1, 1]) {
      box(side * 1.67, -1.3, 0, 2, 0.145, 0.14, silver);
      box(side * 3.58, -1.3, 0, 3.64, 1.81, 0.08, gold);
      for (let j = 0; j < 12; j++)
        for (let k = 0; k < 6; k++)
          box(
            side * (1.93 + j * 0.3),
            -2.05 + k * 0.3,
            0,
            0.28,
            0.275,
            0.11,
            cell,
          );
      box(side * 1.24, 0.38, 0, 0.5, 0.19, 0.15, gold);
      const dish = mesh(
        new T.SphereGeometry(0.47, 32, 14, 0, tau, 0, 1.15),
        silver,
        side * 1.59,
        0.35,
        0,
      );
      dish.rotation.z = -side * 1.4;
    }
    scene.add(new T.HemisphereLight(0xbddeff, 0x283856, 1.36));
    for (const [x, y, z, power, color] of [
      [-4, 4, 3, 3.6, 0xffefdb],
      [3, -2, -3, 5, 0x619eff],
    ]) {
      const light = new T.DirectionalLight(color, power);
      light.position.set(x, y, z);
      scene.add(light);
    }
    observatory = (angle, q) => {
      eye.position.set(5 * Math.sin(angle * 0.33), 5.2, 14.6 - q * 1.2);
      eye.lookAt(0, -0.4, 0);
      body.rotation.set(
        0.4 + 0.06 * Math.sin(angle),
        -0.46 + q * 0.9,
        0.34 + 0.12 * q,
      );
      renderer.render(scene, eye);
      return renderer.domElement;
    };
  }
  halo(c, 94, -100, 460, "#416994", 0.45);
  c.drawImage(observatory(s, f), -594, -365, 1188, 713);
}

// Lit crater field projected onto the lunar disc. Phase is signed for waxing/waning.
function lunarDisc(c, seed, x, y, r, phase) {
  const rock = surface("lunar" + seed, 600, 600, (b) => {
    const rand = rng(seed);
    disk(b, 300, 300, 300, "#d9d9d5");
    b.clip();
    for (let j = 0; j < 3900; j++) {
      const X = rand() * 600,
        Y = rand() * 600,
        R = 1 + rand() ** 5 * (j < 130 ? 106 : 22);
      halo(b, X, Y, R, "#263448", j < 130 ? 0.39 : 0.18);
      b.strokeStyle = "#ffffff39";
      b.lineWidth = R * 0.13;
      b.beginPath();
      b.arc(X, Y, R * 0.85, 0.35, 2.6);
      b.stroke();
    }
    const light = b.createRadialGradient(325, 278, 40, 300, 300, 300);
    light.addColorStop(0, "#fffbe517");
    light.addColorStop(0.87, "#63637413");
    light.addColorStop(1, "#13213470");
    b.fillStyle = light;
    b.fillRect(0, 0, 600, 600);
  });
  c.save();
  c.translate(x, y);
  c.rotate(-0.18);
  if (phase < 0) c.scale(-1, 1);
  c.beginPath();
  c.arc(0, 0, r, -Math.PI / 2, Math.PI / 2);
  const k = 1 - 2 * Math.abs(phase);
  c.ellipse(
    0,
    0,
    Math.max(0.001, Math.abs(k) * r),
    r,
    0,
    Math.PI / 2,
    k > 0 ? -Math.PI / 2 : Math.PI * 1.5,
    k > 0,
  );
  c.closePath();
  c.clip();
  c.drawImage(rock, -r, -r, 2 * r, 2 * r);
  c.restore();
}
function lunarShot(c, kind, seed, f, t) {
  if (kind === "月相") {
    for (let j = 0; j < 7; j++) {
      const q = (j - 3) / 3,
        x = q * 500,
        y = q * q * 135 - 79;
      const focus = Math.exp(-((f * 6 - j) ** 2) * 1.7),
        radius = 58 + 23 * focus;
      halo(c, x, y, radius * 1.7, "#8ac3ff", 0.3 + focus * 0.28);
      disk(c, x, y, radius, "#0c1624");
      lunarDisc(
        c,
        seed,
        x,
        y,
        radius,
        (j > 3 ? -1 : 1) * (1 - Math.abs(q) * 0.86),
      );
    }
    return;
  }
  const dusk = kind === "月升",
    day = kind === "昼月";
  if (!day && !dusk) {
    halo(c, 10, 0, 398, "#bad6ff", 0.34);
    disk(c, 0, 0, 245, "#091524");
    lunarDisc(c, seed, 0, 0, 245, 0.56 + f * 0.32);
    return;
  }
  const sky = c.createLinearGradient(0, -540, 0, 300);
  sky.addColorStop(0, dusk ? "#101839" : "#0e4b90");
  sky.addColorStop(0.65, dusk ? "#624d77" : "#569ad5");
  sky.addColorStop(1, dusk ? "#f4a265" : "#c9e2ec");
  c.fillStyle = sky;
  c.fillRect(-1300, -900, 2600, 1800);
  const x = dusk ? -240 + f * 135 : 95 - 94 * f,
    y = dusk ? 140 - 253 * smooth(f) : -78;
  halo(c, x, y, 287, "#ffebd1", 0.25);
  c.save();
  c.globalCompositeOperation = "screen";
  lunarDisc(c, seed + 23, x, y, dusk ? 123 : 164, dusk ? 1 : 0.71);
  c.restore();
  const haze = surface("horizon" + seed + kind, 1900, 660, (b) => {
    const rand = rng(seed + 101);
    for (let j = 0; j < 450; j++) {
      const X = rand() * 1900,
        Y = 405 + 124 * Math.sin(X * 0.006) + rand() * 75;
      b.save();
      b.translate(X, Y);
      b.scale(1, 0.23);
      halo(
        b,
        0,
        0,
        40 + rand() * 123,
        dusk ? "#fbafaa" : "#ffffff",
        rand() * 0.2,
      );
      b.restore();
    }
  });
  c.drawImage(haze, -950 + Math.sin(t * 0.12) * 90, -348);
  if (dusk)
    for (let layer = 0; layer < 3; layer++) {
      c.beginPath();
      c.moveTo(-1200, 1000);
      for (let i = -1200; i < 1200; i += 5)
        c.lineTo(
          i,
          149 +
            layer * 47 +
            Math.cos(i * 0.01 + layer) * 35 +
            Math.sin(i * 0.029 + layer * 4) * 9,
        );
      c.lineTo(1200, 1000);
      c.fillStyle = ["#4b414f", "#272941", "#101a2a"][layer];
      c.fill();
    }
}

// Only SVG path data is accepted. No generated HTML or JavaScript is executed.
const illustratedPaths = new WeakMap();
function drawIllustration(c, art, f, s, accent, other) {
  let layers = illustratedPaths.get(art);
  if (!layers) {
    layers = art.layers.map((d) => ({
      outline: new Path2D(d),
      closed: /[zZ]\s*$/.test(d),
    }));
    illustratedPaths.set(art, layers);
  }
  halo(c, 0, 0, 490, accent, 0.17);
  c.save();
  c.translate(-480, -270);
  layers.forEach(({ outline, closed }, i) => {
    const depth = (i + 1) / layers.length,
      hue = i % 3 === 1 ? other : accent;
    const a = smooth((f - depth * 0.1) * 4.6);
    c.save();
    c.globalAlpha *= a;
    c.translate(
      (depth - 0.5) * 11 * Math.sin(s),
      18 * (1 - a) + 3 * depth * Math.cos(s * 0.75),
    );
    c.lineJoin = "round";
    c.lineCap = "round";
    c.shadowColor = hue + "80";
    c.shadowBlur = closed ? 4 : 8;
    if (closed) {
      const fill = c.createLinearGradient(260, 50, 660, 480);
      fill.addColorStop(0, hue + "91");
      fill.addColorStop(0.34, hue + "41");
      fill.addColorStop(0.69, "#0b1b32e7");
      fill.addColorStop(1, hue + "72");
      c.fillStyle = fill;
      c.fill(outline, "evenodd");
    }
    c.strokeStyle = hue;
    c.lineWidth = closed ? 1.35 : 2.4;
    c.stroke(outline);
    c.shadowBlur = 0;
    c.strokeStyle = "#ffffffaf";
    c.lineWidth = 1.25;
    c.setLineDash([36, 860]);
    c.lineDashOffset = -f * 896 + i * 113;
    c.stroke(outline);
    c.restore();
  });
  c.restore();
}
