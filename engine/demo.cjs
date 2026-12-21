const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("fs");
(async () => {
  fs.mkdirSync("lab-output", { recursive: true });
  const b = await chromium.launch({ channel: "msedge" });
  try {
    const p = await b.newPage({ viewport: { width: 1360, height: 900 } });
    const errors = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.log(e.message);
    });
    p.on("console", (m) => {
      if (m.type() === "error") console.log(m.text().slice(0, 200));
    });
    await p.goto("http://127.0.0.1:3210");
    await p.click("#lab");
    console.log(await p.evaluate(() => MotionLab.backend));
    const snap = async (name) => {
      await p.waitForTimeout(610);
      await p.screenshot({ path: "lab-output/" + name + ".jpg" });
    };
    const pick = async (file) => {
      const pending = p.waitForEvent("filechooser");
      await p.click("#tryImport");
      await (await pending).setFiles(file);
      await p.waitForFunction(() =>
        document.querySelector("#tech").innerText.includes("载入"),
      );
    };
    await snap("gyro");
    await pick("engine/examples/city.l3d");
    await p.waitForTimeout(1100);
    await snap("city");
    await pick("engine/examples/pulse.json");
    await p.waitForFunction(() =>
      document.querySelector("#tech").innerText.includes("2D"),
    );
    await p.waitForTimeout(2200);
    await snap("pulse");
    assert.equal((await p.inputValue("#seek").then(Number)) > 24, true);
    const dl = p.waitForEvent("download", { timeout: 200000 });
    await p.click("#mp4");
    const file = await dl;
    await file.saveAs("lab-output/five-scenes.mp4");
    console.log("exported", fs.statSync("lab-output/five-scenes.mp4").size);
    assert.ok(fs.statSync("lab-output/five-scenes.mp4").size <= 40000000);
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})();
