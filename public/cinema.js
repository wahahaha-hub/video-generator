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
        gold ? rand() * 1.65 + 0.25 : rand() ** 6 * 1.55 + 0.32,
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
    const center = wide ? 640 : index === 0 && kind === "星球" ? 928 : 843,
      cy = chart ? 368 : wide ? 360 : 336;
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
    c.scale(zoom, zoom);
    if (
      camera === "环绕" &&
      !["折线", "柱形", "差值", "账本", "堆叠"].includes(kind)
    )
      c.rotate((dolly - 0.5) * 0.28);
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
    } else if (kind === "光路") {
      halo(c, -445, 0, 310, other, 0.71);
      world(c, -445, 0, 88, seed, t, true);
      world(c, 412, 0, 100, seed, t);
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
      const radius =
        kind === "轨道" ? 172 : kind === "日食" ? 209 : index === 0 ? 322 : 261;
      const eclipse = kind === "日食",
        dx = eclipse ? -225 + f * 190 : -radius * 0.83;
      halo(c, dx, -109, 360, other, 0.63);
      if (eclipse) disk(c, dx, -61, 164, "#ffdc9b");
      halo(c, 0, 0, radius * 1.46, accent, 0.24);
      if (eclipse) disk(c, 0, 0, radius, "#050912");
      else world(c, 0, 0, radius, seed, t);
      for (let j = 0; j < (kind === "轨道" ? 3 : 0); j++) {
        c.save();
        c.rotate(-0.39 + j * 0.075);
        const a = radius + 84 + j * 34,
          b = radius * 0.48 + j * 14,
          phase = s * 0.72 + j * 2;
        c.strokeStyle = accent + "49";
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
    c.globalAlpha *= smooth((f - 0.035) * 5.8) * (1 - smooth((f - 0.68) * 4));
    c.translate(0, 18 * (1 - smooth(f * 5)));
    c.shadowColor = "#000";
    c.shadowBlur = 9;
    c.letterSpacing = "3px";
    text(
      title,
      left,
      y,
      wide
        ? 42
        : Math.min(index === 0 ? 84 : 68, 460 / Math.max(1, title.length)),
      "#fff9eb",
      wide ? 650 : 465,
    );
    if (focus && focus !== title) {
      c.globalAlpha *= smooth((f - 0.12) * 5);
      c.letterSpacing = "1px";
      if (wide) {
        if (focus.length <= 8)
          text(focus, 1170, 94, 25, accent, 350, "right", "sans");
      } else {
        line(left, y + 61, left + 96 * progress, y + 61, accent, 2);
        text(focus, left, y + 113, 30, accent, 430, "left", "sans");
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
