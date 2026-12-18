// Four original seamless instrumental loops. Render with node score.js and FFmpeg.
const { execFileSync } = require("node:child_process");
const tracks = [
  [92, [0, 7, 9, 5], [0, 2, 1, 4, 3, 1, 2, 1], 0.22],
  [116, [9, 5, 0, 7], [1, 2, 4, 2, 3, 1, 2, 4], 0.76],
  [74, [5, 4, 9, 7], [3, 2, 1, 2, 4, 3, 1, 0], 0],
  [104, [2, 7, 0, 9], [0, 3, 2, 1, 3, 2, 4, 2], 0.48],
];
const output = process.argv[2];
const style = Number(process.argv[3]);
tracks.forEach(([tempo, roots, melody, beat], id) => {
  if (output && id !== style) return;
  if (output) {
    const pick = (items) =>
      items[require("node:crypto").randomInt(items.length)];
    tempo += require("node:crypto").randomInt(-7, 8);
    roots = [
      pick([0, 5, 9]),
      pick([2, 4, 7]),
      pick([5, 9, 2]),
      pick([0, 4, 7]),
      pick([5, 9]),
      pick([4, 7]),
      pick([2, 5]),
      0,
    ];
    melody = Array.from({ length: 32 }, () => pick([0, 1, 2, 3, 4]));
  }
  const rate = 44100,
    q = 60 / tempo,
    len = Math.round(q * 64 * rate),
    out = new Float32Array(len * 2);
  let seed = 33;
  const noise = () =>
    ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 2;
  const tau = 2 * Math.PI,
    s = Math.sin;
  function sound(kind, note, at, duration, level, pan = 0) {
    const freq = 440 * 2 ** ((note - 69) / 12),
      begin = Math.round(at * q * rate),
      N = Math.round(duration * q * rate);
    let prev = 0;
    for (let i = 0; i < N; i++) {
      const t = i / rate,
        x = t * tau * freq,
        r = i / N;
      let a;
      if (kind === "pad")
        a =
          (s(x) + s(x * 1.004) + 0.25 * s(2 * x)) * 0.5 * s(Math.PI * r) ** 1.6;
      if (kind === "bell")
        a =
          (s(x) + 0.28 * s(x * 2.002) + 0.12 * s(3 * x) * Math.exp(-8 * t)) *
          Math.exp(-5 * r) *
          (1 - Math.exp(-120 * t));
      if (kind === "bass")
        a = (s(x) + 0.24 * s(2 * x)) * Math.min(1, t * 50) * (1 - r) ** 0.65;
      if (kind === "kick")
        a = s(310 * t + 28 * (1 - Math.exp(-26 * t))) * Math.exp(-6 * r);
      if (kind === "hat") {
        let raw = noise();
        a = (raw - prev) * Math.exp(-6 * r);
        prev = raw;
      }
      const j = ((begin + i) % len) * 2;
      a *= level * Math.min(1, (N - i) / 180);
      out[j] += a * (1 - pan);
      out[j + 1] += a * (1 + pan);
    }
  }
  for (let bar = 0; bar < 16; bar++) {
    const base = roots[bar % roots.length],
      minor = [2, 4, 9].includes(base),
      start = bar * 4;
    const notes = [
      48 + base,
      48 + base + (minor ? 3 : 4),
      55 + base,
      59 + base - (minor || base === 7 ? 1 : 0),
      62 + base,
    ];
    notes.forEach((n, j) =>
      sound("pad", n, start - 0.35 + 64, 5.1, 0.063, j % 2 ? 0.34 : -0.34),
    );
    sound("bass", 36 + base, start, beat ? 2.8 : 4, 0.18);
    if (beat) sound("bass", 36 + base, start + 3, 0.9, 0.12);
    for (let j = 0; j < 8; j++) {
      const pos = start + j * 0.5 + (j % 2 && id === 3 ? 0.055 : 0);
      if ((j % 2 === 0 || id === 1 || bar % 4 === 3) && !(id === 2 && j % 4)) {
        const pitch =
          notes[melody[(j + bar * (output ? 5 : 2)) % melody.length]] +
          (bar % 8 >= 4 ? 12 : 0);
        sound(
          "bell",
          pitch,
          pos,
          2.8,
          0.12 + (j % 4 === 0 ? 0.035 : 0),
          j % 4 ? 0.2 : -0.2,
        );
        sound("bell", pitch, pos + 0.75, 2, 0.036, -0.37);
      }
      if (beat && bar % 8 < 7) {
        if (j === 0 || j === 4 || (id === 1 && j % 2 === 0))
          sound("kick", 0, pos, 0.65, beat * 0.49);
        if (j % 2) sound("hat", 0, pos, 0.22, 0.068 * beat, 0.24);
        if (j === 2 || j === 6) sound("hat", 0, pos, 0.4, 0.115 * beat, -0.14);
      }
    }
  }
  execFileSync(
    "ffmpeg",
    [
      "-v",
      "error",
      "-y",
      "-f",
      "f32le",
      "-ar",
      String(rate),
      "-ac",
      "2",
      "-i",
      "pipe:0",
      "-af",
      "loudnorm=I=-17:TP=-1.5:LRA=8",
      "-ar",
      "44100",
      "-b:a",
      "160k",
      output || "public/score" + id + ".mp3",
    ],
    { input: Buffer.from(out.buffer) },
  );
});
