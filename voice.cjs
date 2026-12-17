const fs = require("node:fs"),
  { execFileSync } = require("node:child_process");
const dir = process.env.KOKORO_DIR || "kokoro-multi-lang-v1_1";
const {
  lines,
  sec: defaultSec,
  sid,
  speed,
  times,
} = JSON.parse(fs.readFileSync(0, "utf8"));
const tts = new (require("sherpa-onnx-node").OfflineTts)({
  ruleFsts: ["date", "phone", "number"]
    .map((n) => dir + "/" + n + "-zh.fst")
    .join(","),
  model: {
    kokoro: {
      model: dir + "/model.onnx",
      voices: dir + "/voices.bin",
      tokens: dir + "/tokens.txt",
      lexicon: dir + "/lexicon-us-en.txt," + dir + "/lexicon-zh.txt",
    },
    numThreads: 4,
    provider: "cpu",
    debug: false,
  },
});
const rate = tts.sampleRate;
let offset = 0;
const pcm = Buffer.alloc(
  rate *
    4 *
    (times ? times.reduce((a, b) => a + b, 0) : lines.length * defaultSec),
);
const raw = ["-f", "f32le", "-ar", String(rate), "-ac", "1"];
for (const [i, text] of lines.entries()) {
  const sec = times?.[i] || defaultSec;
  const { samples } = tts.generate({ text, sid, speed });
  if (!samples.length) throw Error("empty voice");
  let buf = Buffer.from(samples.buffer, samples.byteOffset, samples.byteLength);
  const ratio = samples.length / rate / (sec - 0.24);
  if (ratio > 1.28) {
    console.error(
      "TOO_LONG " + (i + 1) + " " + Math.ceil(samples.length / rate + 0.3),
    );
    process.exit(2);
  }
  if (ratio > 1)
    buf = execFileSync(
      "ffmpeg",
      [
        "-v",
        "error",
        ...raw,
        "-i",
        "pipe:0",
        "-af",
        "atempo=" + ratio,
        ...raw,
        "pipe:1",
      ],
      { input: buf, maxBuffer: 4000000 },
    );
  buf.copy(
    pcm,
    4 * (offset * rate + Math.round(rate * 0.12)),
    0,
    Math.floor((sec - 0.13) * rate) * 4,
  );
  offset += sec;
}
execFileSync(
  "ffmpeg",
  [
    "-v",
    "error",
    "-y",
    ...raw,
    "-i",
    "pipe:0",
    "-af",
    "highpass=f=65,loudnorm=I=-16:TP=-2:LRA=9",
    "-ar",
    "24000",
    "-b:a",
    "96k",
    process.argv[2],
  ],
  { input: pcm },
);
