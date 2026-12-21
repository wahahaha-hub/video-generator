const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("fs");
const { fork } = require("child_process");
const path = require("path");
const scene = require("../public/le-scene.js");
const file = path.join(require("os").tmpdir(), crypto.randomUUID() + ".json");
const box = {
  __initOption: { type: "box" },
  customPositionX: -1,
  material: "id:mat",
};
const sphere = { __initOption: { type: "sphere" }, customPositionX: 1 };
const doc3 = {
  scenes: [
    {
      nodes: [
        box,
        sphere,
        {
          __initOption: { type: "gltf" },
          url: "https://example.invalid/asset.glb",
        },
      ],
      materials: { mat: { albedoColor: "rgb(239, 162, 69)" } },
    },
  ],
};
const doc2 = {
  pens: [
    { name: "hexagon", x: 10, y: 110, width: 100, height: 90 },
    { name: "rectangle", x: 150, y: 110, width: 90, height: 90 },
    { name: "circle", x: 290, y: 110, width: 90, height: 90 },
  ],
};
const asset = scene.parse(doc3);
assert.equal(asset.skipped, 1);
assert.equal(asset.nodes[0].color, "#efa245");
assert(!JSON.stringify(asset).includes("example.invalid"));
assert.throws(() => scene.parse({ pens: [{ name: "iframe" }] }));
assert.equal(
  scene.key(asset),
  scene.key({ ...asset, nodes: asset.nodes.slice().reverse() }),
);
(async () => {
  const b = await chromium.launch({ channel: "msedge" });
  const child = fork("./server.js", [], {
    silent: true,
    env: { ...process.env, HOST: "127.0.0.1", PORT: "33218", DATA_FILE: file },
  });
  child.stderr.pipe(process.stderr);
  try {
    await require("events").once(child.stdout, "data");
    const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
    const errors = [];
    p.on("pageerror", (e) => {
      console.error(e);
      errors.push(e.message);
    });
    const url = "http://127.0.0.1:33218";
    await p.goto(url);
    await p.waitForSelector("article");
    // WebGPU/WebGL antialiasing may vary by sub-pixel; compare mean channel error, not PNG bytes.
    const check = async () => {
      const info = await p.evaluate(() => {
        const cv = document.createElement("canvas");
        cv.width = 480;
        cv.height = 270;
        const c = cv.getContext("2d");
        function render(kind, t) {
          c.clearRect(0, 0, 480, 270);
          c.save();
          c.translate(240, 135);
          c.scale(0.375, 0.375);
          MotionLab.draw(c, kind, t);
          c.restore();
          return c.getImageData(0, 0, 480, 270).data;
        }
        return {
          backend: MotionLab.backend,
          shots: MotionLab.kinds.map((k) => {
            const a = render(k, 0.22),
              b = render(k, 0.66),
              d = render(k, 0.22);
            const diff = (x, y) =>
              x.reduce((acc, v, i) => acc + Math.abs(v - y[i]), 0) / x.length;
            return [
              // A matrix and similar reveal animations are intentionally sparse at the start.
              Math.max(
                ...[a, b].map(
                  (frame) =>
                    frame.filter((v, i) => i % 4 === 3 && v > 10).length,
                ),
              ),
              diff(a, b),
              diff(a, d),
            ];
          }),
        };
      });
      console.log(info);
      for (const [size, animated, stable] of info.shots) {
        assert.ok(size > 5000);
        assert.ok(animated > 0.05);
        assert.ok(stable < 0.5 && stable < animated / 50);
      }
      return info.backend;
    };
    await check();
    if (require("./compare.cjs").ready()) {
      const result = await p.evaluate(async () => {
        const c = document.createElement("canvas");
        c.width = 320;
        c.height = 180;
        const frames = items[0].scenes.slice(0, 2).map((_, i) => {
          frame(
            c,
            { ...items[0], subtitles: false },
            shotStart(items[0], i) + 2,
          );
          return c.toDataURL("image/jpeg", 0.85).split(",")[1];
        });
        frames.push(frames[0]);
        return await api("compare", { frames, limit: 2 });
      });
      assert.deepEqual(result[0].slice(1), [2, 0]);
      assert.ok(result[0][0] > 0.999);
      console.log("CLIP matched duplicated frame", result[0][0]);
    }
    await p.locator("article").first().click();
    await p.click("#edit");
    async function load(i, data, ext) {
      await p.selectOption("#scene", { index: i });
      const pick = p.waitForEvent("filechooser");
      await p.click("#loadScene");
      await (
        await pick
      ).setFiles({
        name: "scene." + ext,
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(data)),
      });
      await p.waitForFunction(
        (ext) =>
          document
            .querySelector("#tag")
            .value.startsWith(ext === "l3d" ? "乐吾乐3D" : "乐吾乐2D"),
        ext,
      );
    }
    await load(0, doc3, "l3d");
    await load(1, doc2, "json");
    await p.click("#save");
    await p.waitForSelector("#mp4:enabled");
    await p.reload();
    await p.waitForSelector("article");
    const visible = await p.evaluate(() => {
      const project = items.find((p) => p.models);
      const c = document.createElement("canvas");
      c.width = 480;
      c.height = 270;
      const a = c.getContext("2d");
      return project.scenes.slice(0, 2).map(([kind]) => {
        a.clearRect(0, 0, 480, 270);
        a.save();
        a.translate(240, 135);
        a.scale(0.375, 0.375);
        const shape = project.models[kind];
        MotionLab.draw(a, shape.kind, 0.68, shape.nodes);
        a.restore();
        return a
          .getImageData(0, 0, 480, 270)
          .data.filter((v, i) => i % 4 === 3 && v > 0).length;
      });
    });
    console.log("Visible pixels after reload", visible);
    assert.ok(visible.every((n) => n > 500));
    await p.locator("article").first().click();
    await p.click("#publish");
    const watch = await p.inputValue("#url");
    await p.goto(watch);
    await p.waitForSelector("#play:enabled");
    await p.goto(url + "/?renderer=webgl");
    await p.waitForSelector("article");
    assert.equal(await check(), "WebGL 2");
    assert.deepEqual(errors, []);
  } finally {
    child.kill();
    await b.close();
  }
})();
