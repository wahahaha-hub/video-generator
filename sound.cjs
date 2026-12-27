const fs = require("node:fs"),
  crypto = require("node:crypto"),
  { spawn } = require("node:child_process");
const cache = "audio-cache/";
fs.mkdirSync(cache, { recursive: true });
const ready = {
  voice: fs.existsSync(
    (process.env.KOKORO_DIR || "kokoro-multi-lang-v1_1") + "/model.onnx",
  ),
};
let pending = Promise.resolve();
function run(exe, args, input, signal) {
  const work = pending.then(
    () =>
      new Promise((resolve, reject) => {
        const proc = spawn(exe, args, {
          signal,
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
                    " 镜文案较长，请缩短文案或把本镜时长调到 " +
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
async function produce(path, d, signal, track = () => {}) {
  const { lines, sid, sec, speed, times } = d;
  if (
    !ready.voice ||
    !Array.isArray(lines) ||
    (times !== undefined &&
      (!Array.isArray(times) ||
        times.length !== lines.length ||
        times.some((v) => !Number.isInteger(v) || v < 2 || v > 30))) ||
    lines.length < 1 ||
    lines.length > 24 ||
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
  const text = JSON.stringify({ lines, sid, sec, speed, times });
  const file = crypto.createHash("sha256").update(text).digest("hex") + ".mp3";
  if (!fs.existsSync(cache + file)) {
    const temp = crypto.randomUUID() + ".tmp.mp3";
    track(temp);
    await run(process.execPath, ["voice.cjs", cache + temp], text, signal);
    track(file);
    fs.renameSync(cache + temp, cache + file);
  } else track(file, true);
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
function removeJobFiles(db, job) {
  if (!job.files?.length) return;
  const keep = new Set();
  for (const other of db.jobs)
    if (other.id !== job.id)
      for (const name of other.files || []) keep.add("/audio/" + name);
  for (const project of [...db.projects, ...Object.values(db.pages)]) {
    for (const version of [project, project.live]) {
      keep.add(version?.sound?.voice);
      keep.add(version?.sound?.music);
    }
  }
  // Only server-generated basenames in the real cache directory can be removed.
  const generated = /^(?:[a-f0-9]{64}|[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}(?:\.tmp)?)\.mp3$/;
  if (fs.lstatSync("audio-cache").isSymbolicLink())
    throw Error("缓存目录为链接，已停止清理");
  for (const name of job.files) {
    if (typeof name !== "string" || !generated.test(name) || keep.has("/audio/" + name))
      continue;
    const file = cache + name;
    if (fs.lstatSync(file, { throwIfNoEntry: false })?.isFile()) fs.unlinkSync(file);
  }
}
module.exports = { ready, produce, upload, cache, removeJobFiles };
