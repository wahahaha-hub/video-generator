const fs = require("node:fs"),
  crypto = require("node:crypto"),
  { spawn } = require("node:child_process");
const cache = "audio-cache/";
fs.mkdirSync(cache, { recursive: true });
const python = process.env.MUSIC_PYTHON || "";
const model = process.env.MUSIC_MODEL || "musicgen-small";
const ready = {
  voice: fs.existsSync(
    (process.env.KOKORO_DIR || "kokoro-multi-lang-v1_1") + "/model.onnx",
  ),
  music: fs.existsSync(model + "/model.safetensors") && fs.existsSync(python),
};
let pending = Promise.resolve();
function run(exe, args, input) {
  const work = pending.then(
    () =>
      new Promise((resolve, reject) => {
        const proc = spawn(exe, args, {
          windowsHide: true,
          timeout: 300000,
          stdio: ["pipe", "ignore", "pipe"],
        });
        let log = "";
        proc.stderr.on("data", (s) => (log = (log + s).slice(-4000)));
        proc.stdin.on("error", () => {});
        proc.stdin.end(input);
        proc.on("error", reject);
        proc.on("close", (code) => {
          if (code === 0) return resolve();
          console.error(log);
          const match = log.match(/TOO_LONG (\d+) (\d+)/);
          reject(
            Error(
              match
                ? "第 " +
                    match[1] +
                    " 镜文案较长，请缩短文案或把每镜时长调到 " +
                    match[2] +
                    " 秒"
                : "音频生成失败，请检查模型和 FFmpeg",
            ),
          );
        });
      }),
  );
  pending = work.catch(() => {});
  return work;
}
async function produce(path, d) {
  if (path === "/music") {
    if (
      !ready.music ||
      typeof d.prompt !== "string" ||
      !d.prompt.trim() ||
      d.prompt.length > 350
    )
      throw Error("请检查 MusicGen 配置和提示词");
    const file = crypto.randomUUID() + ".wav";
    await run(python, ["musicgen.py", model, cache + file], d.prompt);
    return file;
  }
  const { lines, sid, sec, speed } = d;
  if (
    !ready.voice ||
    !Array.isArray(lines) ||
    lines.length < 1 ||
    lines.length > 12 ||
    lines.some((x) => typeof x !== "string" || !x.trim() || x.length > 100) ||
    !Number.isInteger(sec) ||
    sec < 2 ||
    sec > 30 ||
    !Number.isInteger(sid) ||
    sid < 3 ||
    sid > 102 ||
    typeof speed !== "number" ||
    speed < 0.8 ||
    speed > 1.3
  )
    throw Error("请检查语音模型、语速和文案");
  const text = JSON.stringify({ lines, sid, sec, speed });
  const file = crypto.createHash("sha256").update(text).digest("hex") + ".mp3";
  if (!fs.existsSync(cache + file))
    await run(process.execPath, ["voice.cjs", cache + file], text);
  return file;
}
async function upload(req) {
  const size = Number(req.headers["content-length"]);
  if (!Number.isInteger(size) || size < 12 || size > 32 * 1024 * 1024)
    throw Error("音频大小须在 32 MB 以内");
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const bytes = Buffer.concat(chunks);
  const wav =
    bytes.toString("ascii", 0, 4) === "RIFF" &&
    bytes.toString("ascii", 8, 12) === "WAVE";
  if (
    !wav &&
    bytes.toString("ascii", 0, 3) !== "ID3" &&
    !(bytes[0] === 255 && (bytes[1] & 224) === 224)
  )
    throw Error("请选择 MP3 或 WAV 音频");
  const file = crypto.randomUUID() + (wav ? ".wav" : ".mp3");
  fs.writeFileSync(cache + file, bytes);
  return file;
}
module.exports = { ready, produce, upload, cache };
