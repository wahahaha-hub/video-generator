const fs = require("node:fs"),
  crypto = require("node:crypto");
const url =
  "https://huggingface.co/Xenova/clip-vit-base-patch32/resolve/main/onnx/vision_model_quantized.onnx";
const dest = "models/clip-vision.onnx",
  sum = "583fd1110a514667812fee7d684952aaf82a99b959760c8d7dca7e0ab9839299";
(async () => {
  fs.mkdirSync("models", { recursive: true });
  const hash = (b) => crypto.createHash("sha256").update(b).digest("hex");
  if (fs.existsSync(dest) && hash(fs.readFileSync(dest)) === sum) return;
  const buf = Buffer.alloc(89117001),
    step = 2097152;
  let n = 0;
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      while (n < buf.length) {
        const x = n;
        n += step;
        const y = Math.min(n, buf.length) - 1;
        for (let i = 0; i < 6; i++)
          try {
            const r = await fetch(url, {
              headers: { range: "bytes=" + x + "-" + y },
              signal: AbortSignal.timeout(95000),
            });
            if (r.status !== 206) throw Error("HTTP " + r.status);
            const b = Buffer.from(await r.arrayBuffer());
            if (b.length !== y - x + 1) throw Error("Incomplete download");
            b.copy(buf, x);
            break;
          } catch (e) {
            if (i === 5) throw e;
          }
      }
    }),
  );
  if (hash(buf) !== sum) throw Error("CLIP checksum mismatch");
  fs.writeFileSync(dest, buf);
  console.log("CLIP verified");
})();
