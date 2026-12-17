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
  c.scale(1, 0.025);
  halo(c, 0, 0, r * 16, ink, 0.95);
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
  const c = canvas.getContext("2d"),
    last = p.scenes.length - 1,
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
  const space = surface("sky" + seed + accent, 1500, 900, (b) => {
    b.fillStyle = gold ? "#0a0b18" : green ? "#04121b" : "#020712";
    b.fillRect(0, 0, 1500, 900);
    const rand = rng(seed);
    halo(
      b,
      975,
      350,
      730,
      gold ? "#3c384e" : green ? "#0b514f" : "#133569",
      0.74,
    );
    for (let j = 0; j < 150; j++) {
      let x = rand() * 1550,
        y = 780 - x * 0.42 + (rand() + rand() - 1) * 440;
      halo(b, x, y, rand() * 180 + 20, j % 4 ? accent : other, rand() * 0.044);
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
        gold ? rand() * 7 + 0.5 : rand() ** 6 * 1.55 + 0.32,
        j % 3 ? "#eaf3ff" : other,
      );
    }
  });
  c.drawImage(
    space,
    -100 + 25 * Math.sin(t * 0.088),
    -90 + 22 * Math.cos(t * 0.071),
  );
  const rand = rng(seed);
  for (let j = 0; j < 135; j++) {
    const x = ((rand() * 1380 + t * (2 + rand() * 6)) % 1380) - 50,
      y = ((rand() * 810 + 810 - ((t * (1 + rand() * 4)) % 810)) % 810) - 50;
    disk(c, x, y, rand() * 2.1, j % 2 ? accent + "56" : "#ffffff42");
  }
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
    const [kind, title, , camera, focus] = p.scenes[index],
      r = rng(seed + index),
      s = t * 0.46;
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
        : [title, focus];
      const spec = [
        { 拱门: "门", 立楼: "楼", 展台: "柱" }[kind],
        ...marks,
      ].join("|");
      c.save();
      c.globalAlpha *= alpha;
      const sceneTime = p.times?.[index] || p.sec;
      studio(
        c,
        { director: true, scenes: [[spec, title, ""]], sec: sceneTime },
        Math.min(f, 0.999) * sceneTime,
      );
      c.restore();
      return;
    }
    const wide = [
      "星图",
      "光路",
      "折线",
      "柱形",
      "差值",
      "城市",
      "星系",
      "波动",
      "网络",
      "星云",
      "光谱",
      "人群",
    ].includes(kind);
    const chart = ["折线", "柱形", "差值"].includes(kind);
    const center = wide ? 640 : 843,
      cy = chart ? 368 : wide ? 360 : 336;
    const zoom = chart
      ? 0.95 + 0.03 * smooth(f)
      : camera === "拉远"
        ? 1.14 - 0.21 * f
        : camera === "推近"
          ? 0.85 + 0.28 * f
          : camera === "俯冲"
            ? 0.82 + 0.34 * smooth(f)
            : 1;
    c.save();
    c.globalAlpha *= alpha;
    c.save();
    c.translate(
      center + (!chart && camera === "侧移" ? 180 * (f - 0.5) : 0),
      cy + (!chart && camera === "俯冲" ? 90 * (f - 0.5) : 0),
    );
    c.scale(zoom, zoom);
    if (
      camera === "环绕" &&
      !["折线", "柱形", "差值", "账本", "堆叠"].includes(kind)
    )
      c.rotate((f - 0.5) * 0.38);
    const glow = (x, y, n, color) => flare(c, x, y, n, color);
    const progress = smooth(f * 1.35);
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
            0.015 + random() * 0.058,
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
      const g = c.createRadialGradient(-60, -30, 10, 0, 0, R);
      g.addColorStop(0, "#fffce5");
      g.addColorStop(0.76, "#ffdf82");
      g.addColorStop(1, "#f98026");
      disk(c, 0, 0, R, g);
      for (let j = 0; j < 5300; j++) {
        const a = r() * tau + s * 0.04,
          d = Math.sqrt(r()) * R;
        disk(c, d * Math.cos(a), d * Math.sin(a), r() * 5, "#ff952c23");
      }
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
    } else if (kind === "光路") {
      const pulse = (t * 1.3) % tau;
      halo(c, -445, 0, 310, other, 0.71);
      disk(c, -445, 0, 88, "#ffdd95");
      halo(c, -467, -14, 104, "#fff4cc");
      for (let j = 0; j < 180; j++) {
        const a = r() * tau,
          d = 86 + Math.sin(3 * a + t) * 5 + r() * 15;
        line(
          -445 + Math.cos(a) * 85,
          Math.sin(a) * 85,
          -445 + Math.cos(a) * d,
          Math.sin(a) * d,
          other + "70",
          1.5,
        );
      }
      c.drawImage(planetTexture(seed), 312, -100, 200, 200);
      for (let j = -3; j <= 3; j++) {
        const y = j * 16;
        line(-370, y, 330, y, other + "39");
        const x = -372 + ((f * 1.52 + j * 0.064 + 2) % 1) * 700;
        const g = c.createLinearGradient(x - 110, y, x, y);
        g.addColorStop(0, other + "00");
        g.addColorStop(1, other);
        line(Math.max(-372, x - 110), y, x, y, g, 2);
        glow(x, y, j === 0 ? 5 : 2, other);
      }
      line(-348, 134, 314, 134, accent + "76");
      for (let j = 0; j <= 24; j++) {
        let x = -348 + (j * 662) / 24;
        line(x, 134, x, 134 - (j % 4 === 0 ? 15 : 7), accent);
      }
      glow(-348 + progress * 662, 134, 4, accent);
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
    } else if (["星球", "轨道", "日食"].includes(kind)) {
      const radius = kind === "轨道" ? 144 : kind === "日食" ? 192 : 238;
      const eclipse = kind === "日食",
        dx = eclipse ? -225 + f * 190 : -radius * 0.83;
      halo(c, dx, -109, 360, other, 0.63);
      if (eclipse) disk(c, dx, -61, 164, "#ffdc9b");
      c.save();
      c.shadowBlur = 40;
      c.shadowColor = accent;
      disk(c, 0, 0, radius, accent);
      c.restore();
      c.save();
      c.rotate(-0.28 + f * 0.22);
      c.drawImage(
        planetTexture(seed),
        -radius * 1.01,
        -radius * 1.01,
        radius * 2.02,
        radius * 2.02,
      );
      c.restore();
      if (eclipse) disk(c, 0, 0, radius - 1, "#060814ed");
      for (let j = 0; j < (eclipse ? 0 : 4); j++) {
        c.save();
        c.rotate(-0.39 + j * 0.075);
        const a = radius + 84 + j * 34,
          b = radius * 0.48 + j * 14,
          phase = s * 0.45 + j * 2;
        c.strokeStyle = accent + "55";
        c.lineWidth = j === 0 ? 1.4 : 0.7;
        c.beginPath();
        c.ellipse(0, 0, a, b, 0, 0, Math.PI);
        c.stroke();
        if (Math.sin(phase) > 0)
          glow(
            a * Math.cos(phase),
            b * Math.sin(phase),
            j === 0 ? 7 : 3,
            other,
          );
        c.restore();
      }
      glow(-radius * 0.82, -radius * 0.572, 12, other);
    } else if (kind === "引力井" || kind === "星系") {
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
            g.addColorStop(1, color + "28");
            c.fillStyle = g;
            c.fillRect(x, top, w, Y(0) - top);
            line(x, top, x + w, top, color, 3);
          });
        } else {
          c.save();
          c.beginPath();
          c.moveTo(X(0), Y(values[0]));
          for (let m = 1; m <= j; m++) c.lineTo(X(m), Y(values[m]));
          c.lineTo(X(pos), Y(v));
          c.strokeStyle = color;
          c.lineWidth = 3.5;
          c.shadowBlur = 16;
          c.shadowColor = color;
          c.stroke();
          c.lineTo(X(pos), Y(0));
          c.lineTo(X(0), Y(0));
          c.closePath();
          c.fillStyle = color + "16";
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
              stacks === 1 ? title : v ? v.name : focus,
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
                v ? v.values.at(-1) + " " + p.data.unit : title,
                -w * 0.42,
                y + 74,
                32,
                "#81592b",
                w * 0.85,
              );
            if (stacks === 1) {
              const rows =
                p.data?.labels || p.scenes.slice(0, 7).map((item) => item[1]);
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
        const a = 0.29 * Math.cos(f * 4);
        line(0, 203, 0, -94, accent, 5);
        line(-100, 204, 100, 204, accent, 5);
        c.translate(0, -94);
        c.rotate(a);
        line(-266, 0, 266, 0, accent, 5);
        for (const side of [-1, 1]) {
          c.save();
          c.translate(side * 238, 0);
          c.rotate(-a);
          line(0, 0, 90, 167, other, 2);
          line(0, 0, -90, 167, other, 2);
          line(-96, 168, 96, 168, other, 7);
          glow(0, 0, 5, accent);
          c.restore();
        }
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
    } else if (["波动", "光谱", "信号"].includes(kind)) {
      for (let j = 0; j < 64; j++) {
        c.beginPath();
        for (let x = -740; x < 741; x += 5) {
          const y =
            kind === "光谱"
              ? Math.cos(0.021 * x + j * 0.018 + s) *
                Math.sin(s + x * 0.005) *
                155
              : Math.sin(x * 0.011 + j * 0.05 - s * 2) *
                Math.cos(x * 0.004 + j * 0.011 + s) *
                163;
          c.lineTo(x, y + j * 1.35 - 40);
        }
        c.strokeStyle = j % 8 ? accent + "4a" : other + "bf";
        c.lineWidth = j % 8 ? 1 : 1.7;
        c.stroke();
      }
      glow(200 * Math.sin(s), 0, 8, other);
    } else {
      const helix = kind === "双螺旋",
        atom = kind === "原子",
        net = kind === "网络";
      if (helix) c.rotate(-0.58);
      const pts = [];
      for (let j = 0; j < (helix ? 124 : net ? 93 : atom ? 390 : 590); j++) {
        const a =
          (helix ? Math.floor(j / 2) * 0.18 + (j % 2) * Math.PI : r() * tau) +
          s;
        const lat = Math.acos(2 * r() - 1),
          R =
            kind === "细胞" ? 225 + Math.sin(a * 5 + t) * 12 : r() * 125 + 130;
        let x = Math.cos(a) * Math.sin(lat) * R,
          y = Math.cos(lat) * R,
          z = Math.sin(a) * Math.sin(lat);
        if (helix) {
          x = Math.cos(a) * 128;
          y = Math.floor(j / 2) * 12 - 366;
          z = Math.sin(a);
        }
        if (atom) {
          const b = ((j % 3) * Math.PI) / 3;
          x = 235 * Math.cos(a) * Math.cos(b) - 80 * Math.sin(a) * Math.sin(b);
          y = 235 * Math.cos(a) * Math.sin(b) + 80 * Math.sin(a) * Math.cos(b);
        }
        if (net) {
          x *= 2.3;
          y *= 0.94;
        }
        pts.push([x, y, z]);
        if (helix && j % 2) line(pts[j - 1][0], y, x, y, accent + "86", 2);
        if (net)
          for (let k = 0; k < j; k++) {
            const [xx, yy] = pts[k];
            if (Math.hypot(x - xx, y - yy) < 145)
              line(x, y, xx, yy, accent + "40");
          }
        disk(
          c,
          x,
          y,
          (helix ? 6 : 2.4) * (1 + z * 0.67),
          j % 6 ? accent : other,
        );
        if (j % 27 === 0) glow(x, y, 3, other);
      }
      if (!helix && !net) glow(0, 0, atom ? 25 : 12, other);
    }
    c.restore();
    const left = wide ? 105 : 94,
      y = wide ? 94 : 292;
    if (!wide) {
      const g = c.createLinearGradient(0, 0, 660, 0);
      g.addColorStop(0, "#030818df");
      g.addColorStop(0.54, "#0409189c");
      g.addColorStop(1, "#03081800");
      c.fillStyle = g;
      c.fillRect(0, 0, 660, 720);
    }
    c.globalAlpha *= smooth(f * 6 + 0.05) * (1 - smooth((f - 0.8) * 5));
    c.translate(0, 18 * (1 - smooth(f * 5)));
    c.shadowColor = "#000";
    c.shadowBlur = 9;
    text(
      title,
      left,
      y,
      wide ? 44 : Math.min(75, 470 / Math.max(1, title.length)),
      "#fff9eb",
      wide ? 650 : 465,
    );
    if (focus && focus !== title) {
      if (wide) text(focus, 1170, 116, 31, accent, 380, "right", "sans");
      else {
        line(left, y + 61, left + 96 * progress, y + 61, accent, 2);
        text(focus, left, y + 113, 37, accent, 430, "left", "sans");
      }
    }
    c.restore();
  }
  const cross = i ? smooth(u / (p.scenes[i][3] === "俯冲" ? 0.35 : 0.78)) : 1;
  if (cross < 1) draw(i - 1, 1 + u / sec, 1 - cross);
  draw(i, u / sec, cross);
  if (i && u < 0.92 && p.scenes[i][3] === "俯冲") {
    c.save();
    c.globalCompositeOperation = "lighter";
    c.globalAlpha = 0.29 * Math.sin((Math.PI * u) / 0.92);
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
  if (p.source) text(p.source, 70, 685, 15, "#c1cfdeb0", 1100, "left", "sans");
  caption(c, p.scenes[i][2], u, sec, p);
  c.globalAlpha = Math.max(
    1 - smooth(t / 0.58),
    1 - smooth((duration(p) - t) / 0.64),
  );
  c.fillStyle = "#030714";
  c.fillRect(0, 0, 1280, 720);
  c.restore();
}
