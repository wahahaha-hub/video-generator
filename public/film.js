const themes = [
  "山野日出",
  "数字浪潮",
  "现代构成",
  "暮色山河",
  "翡翠流光",
  "蓝调海报",
  "立体数据剧场",
  "深空观测",
  "光影纪实",
  "微观世界",
];
function frame(canvas, p, t) {
  if (p.director) return cinema(canvas, p, t);
  if (p.theme === 6) {
    const ctx = canvas.getContext("2d");
    ctx.save();
    ctx.scale(canvas.width / 1280, canvas.height / 720);
    try {
      if (!studio) {
        try {
          studio = buildStudio();
        } catch {
          studio = (ctx, p, t) =>
            frame(
              ctx.canvas,
              {
                ...p,
                theme: 1,
                scenes: p.scenes.map(([, title, desc]) => [
                  "WEBGL 不可用",
                  title,
                  desc,
                ]),
              },
              t,
            );
        }
      }
      studio(ctx, p, t);
    } finally {
      ctx.restore();
    }
    return;
  }
  const c = canvas.getContext("2d"),
    W = 1280,
    H = 720,
    k = p.theme % 3,
    alt = p.theme >= 3;
  c.save();
  c.scale(canvas.width / W, canvas.height / H);
  const { sin, cos, PI } = Math;
  function grad(...colors) {
    const g = c.createLinearGradient(0, 0, 0, H);
    colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
    return g;
  }
  function dot(x, y, r, color) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, 2 * PI);
    c.fill();
  }
  function box(x, y, w, h, color) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  let seed = 23;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  if (k === 0) {
    box(
      0,
      0,
      W,
      H,
      alt
        ? grad("#243367", "#eb8478", "#ffcb98", "#504175")
        : grad("#5192ab", "#fce1b6", "#ffb35b", "#285257"),
    );
    const x = 929 + 22 * sin(t * 0.15),
      y = 265 + 20 * cos(t * 0.17);
    c.shadowColor = "#ffda88";
    c.shadowBlur = canvas.width * 0.06;
    dot(x, y, 77, "#fff7cf");
    c.shadowBlur = 0;
    for (let j = 0; j < 8; j++) {
      const color = (
        alt
          ? [
              "#d28b92",
              "#bb7489",
              "#955c7e",
              "#734769",
              "#523857",
              "#382948",
              "#241e3c",
              "#161530",
            ]
          : [
              "#edb483",
              "#cd9272",
              "#a77968",
              "#696467",
              "#39555c",
              "#20434b",
              "#11323b",
              "#08232a",
            ]
      )[j];
      c.beginPath();
      c.moveTo(0, H);
      let n = 0;
      for (let i = 0; i <= W; i += 2) {
        const u = i + sin(t * 0.22) * j * 6;
        n = n * 0.94 + (rand() - 0.5) * 6;
        const v =
          322 +
          j * 54 +
          sin(u * 0.006 + j * 2) * 57 +
          sin(u * 0.014 + j) * 19 +
          sin(u * 0.031 + j) * 8 +
          n -
          110 * Math.abs(i / W - 0.5);
        c.lineTo(i, v);
        if (j > 4 && rand() > 0.4) {
          let h = rand() ** 3 * (j - 4) * 24;
          c.lineTo(i + 2, v - h);
          c.lineTo(i + 6, v);
        }
      }
      c.lineTo(W, H);
      c.fillStyle = color;
      c.fill();
    }
    for (let i = 0; i < 7; i++) {
      let a = 700 + rand() * 430 + t * 4,
        b = 120 + rand() * 100;
      c.beginPath();
      c.moveTo(a - 12, b);
      c.quadraticCurveTo(a, b + 2, a, b + 8);
      c.quadraticCurveTo(a + 4, b, a + 13, b - 2);
      c.strokeStyle = "#3f464e";
      c.lineWidth = 2;
      c.stroke();
    }
  } else if (k === 1) {
    box(
      0,
      0,
      W,
      H,
      alt
        ? grad("#021d25", "#044439", "#021d25")
        : grad("#080e25", "#101c4d", "#06071b"),
    );
    c.globalCompositeOperation = "lighter";
    for (let i = 0; i < 330; i++)
      dot(rand() * W, (rand() * H + t * 5) % H, rand() * 2, "#96deff66");
    for (let j = 0; j < 54; j++) {
      c.beginPath();
      for (let i = 0; i <= W; i += 5) {
        let y =
          530 +
          j * 3 +
          sin(i * 0.004 + j * 0.048 + t * 0.67) * 118 +
          sin(i * 0.008 - j * 0.024 + t * 0.35) * 53;
        c.lineTo(i, y);
        if (i % 15 === 0) c.fillRect(i, y, 2, 2);
      }
      c.fillStyle = c.strokeStyle = alt
        ? "#31ffa943"
        : j < 25
          ? "#239bfe59"
          : "#7055ff66";
      c.lineWidth = 1.6;
      c.stroke();
    }
    c.globalCompositeOperation = "source-over";
  } else {
    const ink = alt ? "#2448de" : "#ff5625";
    box(0, 0, W, H, alt ? "#cee7ff" : "#f7edda");
    c.save();
    c.translate(1080, 373);
    c.rotate(t * 0.16 - 0.4);
    for (let i = 0; i < 10; i++) {
      c.rotate(PI / 5);
      box(-68, 40, 136, 345, ink);
    }
    dot(0, 0, 165, "#15161b");
    dot(0, 0, 78, alt ? "#daf74e" : "#ffc046");
    c.restore();
    box(82, 574, 500, 4, "#17171a");
    for (let i = 0; i < 54; i++)
      box(82 + i * 5, 602, rand() * 4, 35, "#17171a");
  }
  const idx = Math.min(p.scenes.length - 1, Math.floor(t / p.sec)),
    u = t - idx * p.sec;
  const [tag, title, desc] = p.scenes[idx],
    a = Math.min(
      1,
      idx ? u * 1.8 : 1,
      idx === p.scenes.length - 1 ? 1 : (p.sec - u) * 3,
    );
  const center = k === 1,
    xx = center ? 640 : 80;
  c.globalAlpha = Math.max(0, 1 - (1 - a) ** 3);
  c.translate(0, 30 * (1 - a) ** 3);
  c.textAlign = center ? "center" : "left";
  function line(str, y, size, max, weight = 600) {
    c.font = weight + " " + size + 'px "Microsoft YaHei",sans-serif';
    if (c.measureText(str).width > max)
      c.font =
        weight +
        " " +
        Math.floor((size * max) / c.measureText(str).width) +
        'px "Microsoft YaHei",sans-serif';
    c.fillText(str, xx, y);
  }
  c.fillStyle = k === 2 ? "#15161b" : center ? "white" : "#102e38";
  if (alt && k === 0) c.fillStyle = "white";
  if (center) ((c.shadowColor = "#091743"), (c.shadowBlur = 10));
  c.letterSpacing = "6px";
  line(tag.toUpperCase(), center ? 210 : 175, 25, 540);
  c.letterSpacing = "2px";
  line(
    title,
    center ? 362 : 328,
    118,
    k === 2 ? 575 : center ? 1110 : 803,
    800,
  );
  c.letterSpacing = "1px";
  if (k === 0) {
    c.fillStyle = "white";
    c.shadowColor = "#132537";
    c.shadowBlur = 5;
  }
  const width = k === 2 ? 520 : center ? 1040 : 785;
  const chars = Array.from(desc),
    limit = Math.floor(width / 34);
  for (let i = 0; i < chars.length; i += limit)
    line(
      chars.slice(i, i + limit).join(""),
      (center ? 420 : k === 0 ? 530 : 410) + (i / limit) * 47,
      33,
      width,
      500,
    );
  c.restore();
}
