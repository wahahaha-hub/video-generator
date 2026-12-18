const { chromium } = require("playwright");
const assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({ channel: "msedge" });
  try {
    const p = await b.newPage({
      viewport: { width: 1440, height: 980 },
      deviceScaleFactor: 0.72,
    });
    p.on("pageerror", console.error);
    await p.goto("http://127.0.0.1:3210");
    await p.waitForSelector("#prompt");
    const snap = async (n) =>
      p.screenshot({ path: process.env.TEMP + "/film-" + n + ".jpg" });
    await snap("astra");
    await p.fill(
      "#prompt",
      "为什么白天有时也能看到月亮？请做一条适合普通观众的科普短片。",
    );
    await p.press("#prompt", "Enter");
    await p.waitForSelector("#processing:visible");
    await p.waitForFunction(
      () =>
        document.querySelector("#failure")?.textContent ||
        document.querySelector("#mp4"),
      null,
      { timeout: 330000 },
    );
    const err = await p.locator("#failure").allTextContents();
    if (err.length) throw Error(err[0]);
    const project = await p.evaluate(() => items[0]);
    assert.equal(project.director.model, "gpt-6.3-astra");
    assert.equal(project.scenes.length, 15);
    assert.equal(await p.getAttribute("#seek", "max"), "90");
    assert.ok(project.director.research.searches > 0);
    await p.click(".evidence summary");
    console.log(
      project.name,
      project.director.research,
      project.scenes.map((s) => s[2]),
    );
    await snap("proof");
    await p.click("#close");
    await p.reload();
    await p.locator("article").first().click();
    assert.ok((await p.locator(".evidence a").count()) >= 2);
  } finally {
    await b.close();
  }
})();
