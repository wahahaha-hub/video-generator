const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  { execFileSync } = require("node:child_process");
(async () => {
  const browser = await chromium.launch({ channel: "msedge" });
  try {
    const p = await browser.newPage({ viewport: { width: 1200, height: 900 } });
    p.setDefaultTimeout(30000);
    p.on("pageerror", console.error);
    await p.route("**/state", async (r) => {
      const res = await r.fetch();
      const state = await res.json();
      await r.fulfill({ json: { ...state, projects: [] } });
    });
    await p.route("**/save", (r) => r.fulfill({ json: true }));
    await p.goto("http://127.0.0.1:3210");
    await p.waitForSelector("article");
    console.log(await p.evaluate(() => state.sound));
    let draft;
    await p.route("**/save", (r) => {
      draft = r.request().postDataJSON().projects[0];
      return r.fulfill({ json: true });
    });
    await p.locator("article").filter({ hasText: "岗位多" }).first().click();
    await p.click("#mix");
    await p.selectOption("#speaker", "0");
    await p.fill("#len", "2");

    await p.click("#save");
    async function check(name) {
      await p.waitForSelector("#mp4:enabled");
      await p.click("#play");
      await p.locator("#seek").evaluate((s) => {
        s.value = 1;
        s.dispatchEvent(new Event("input"));
      });
      await p.click("#play");
      const dl = p.waitForEvent("download", { timeout: 65000 });
      await p.click("#mp4");
      const file = await (await dl).path();
      const result = execFileSync("ffprobe", [
        "-v",
        "error",
        "-show_entries",
        "stream=codec_name",
        "-of",
        "csv=p=0",
        file,
      ]).toString();
      assert.match(result, /aac/);
      const stats = execFileSync("ffmpeg", [
        "-v",
        "error",
        "-i",
        file,
        "-vn",
        "-ar",
        "8000",
        "-ac",
        "1",
        "-f",
        "s16le",
        "pipe:1",
      ]);
      const samples = new Int16Array(
        stats.buffer,
        stats.byteOffset,
        stats.byteLength / 2,
      );
      assert.ok(samples.some((x) => x > 1000));
      console.log(name, result, samples.length);
    }
    assert.equal(draft.sound.voice, "");
    await check("music");
    await p.click("#mix");
    await p.selectOption("#speaker", "7");
    for (let i = 0; i < 5; i++) await p.click("#less");
    await p.fill("#len", "5");
    await p.fill("#desc", "一起来看看。");
    await p.setInputFiles("#song", "public/score2.mp3");
    await p.waitForFunction(() =>
      document.querySelector("#score").value.startsWith("/audio/"),
    );
    await p.click("#hear");
    await p.waitForFunction(
      () => document.querySelector("#hear").textContent === "停止试听",
    );
    await p.fill("#desc", "这是一条重新生成的解说。");
    await p.click("#save");
    await p.waitForSelector("#mp4:enabled", { timeout: 60000 });
    assert.match(draft.sound.voice, /audio/);
    await check("both");
  } finally {
    await browser.close();
  }
})();
