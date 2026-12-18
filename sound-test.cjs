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
      await r.fulfill({
        json: {
          ...state,
          occupiedMusic: [],
          visualOwners: {},
          projects: [
            {
              name: "配音检查",
              id: "fixture",
              theme: 7,
              director: { seed: 2026 },
              scenes: [
                ["星球", "看见过去", "星光来自远方。", "环绕", "光年"],
                ["星系", "星光", "看见过去。", "拉远", "过去"],
              ],
              times: [4, 3],
              sec: 6,
              date: Date.now(),
              captionColor: "#ffffff",
              fontSize: 38,
              subtitles: true,
            },
          ],
        },
      });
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
    await p.locator("article").filter({ hasText: "配音检查" }).first().click();
    await p.click("#mix");
    await p.selectOption("#speaker", "0");
    await p.fill("#len", "2");
    await p.selectOption("#score", "/score0.mp3");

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
