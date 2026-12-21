const fs = require("node:fs"),
  path = require("node:path"),
  { spawn } = require("node:child_process");
const python =
  process.env.CLIP_PYTHON || path.resolve(".venv/Scripts/python.exe");
const ready = () =>
  fs.existsSync(python) && fs.existsSync("models/clip-vision.onnx");
let busy = false;
async function compare({ frames, limit }) {
  if (!ready()) throw Error("未安装本地 CLIP，请参考 README");
  if (
    !Number.isInteger(limit) ||
    limit < 1 ||
    !Array.isArray(frames) ||
    frames.length < 2 ||
    frames.length > 100 ||
    frames.some((x) => typeof x !== "string" || x.length > 120000)
  )
    throw Error("请选择 2 到 100 个分镜");
  if (busy) throw Error("已有画面比对任务，请稍后再试");
  busy = true;
  try {
    return await new Promise((resolve, reject) => {
      const child = spawn(python, ["engine/compare.py"], {
        windowsHide: true,
        timeout: 120000,
      });
      let raw = "";
      child.stdout.on("data", (b) => (raw += b));
      child.stderr.resume();
      child.on("error", reject);
      child.stdin.on("error", () => {});
      child.on("close", (code) => {
        if (code !== 0)
          return reject(
            Error("画面比对失败，请检查 ONNX Runtime 和 CLIP 权重"),
          );
        try {
          resolve(JSON.parse(raw));
        } catch {
          reject(Error("CLIP 返回数据异常"));
        }
      });
      child.stdin.end(JSON.stringify({ frames, limit }));
    });
  } finally {
    busy = false;
  }
}
module.exports = { ready, compare };
