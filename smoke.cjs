const { chromium } = require("playwright");
const { fork } = require("node:child_process");
const assert = require("node:assert/strict");
const mock = require("node:http").createServer((req, res) => {
  req.resume();
  res.end(
    JSON.stringify({
      choices: [
        {
          message: {
            content:
              "<section><small>TEST</small><h1>模型分镜</h1><p>测试文案</p></section>",
          },
        },
      ],
    }),
  );
});
(async () => {
  const browser = await chromium.launch({ channel: "msedge" });
  mock.listen(33212, "127.0.0.1");
  const service = fork("./server.js", [], {
    env: {
      ...process.env,
      DATA_FILE: require("node:path").join(
        require("node:os").tmpdir(),
        crypto.randomUUID() + ".json",
      ),
      HOST: "127.0.0.1",
      PORT: "33211",
      BASE_URL: "http://127.0.0.1:33212",
      API_KEY: "mock",
    },
    silent: true,
  });
  try {
    await require("node:events").once(service.stdout, "data");
    const page = await browser.newPage({
      viewport: { width: 1440, height: 960 },
      deviceScaleFactor: 0.65,
    });
    page.setDefaultTimeout(9000);
    page.on("pageerror", console.error);
    await page.goto("http://127.0.0.1:33211");
    await page.waitForSelector("article");
    await page.screenshot({ path: "preview.png" });
    await page.click("#create");
    await page.fill("#idea", "测试视频");
    await page.click("#go");
    assert.equal(await page.inputValue("#title"), "模型分镜");
    await page.fill("#len", "2");
    await page.click("#save");
    for (const [selector, ext] of [
      ["#export", "webm"],
      ["#mp4", "mp4"],
    ]) {
      const dl = page.waitForEvent("download");
      await page.click(selector);
      const download = await dl;
      assert.equal(await download.failure(), null);
      assert.ok(download.suggestedFilename().endsWith("." + ext));
      const bytes = require("node:fs").readFileSync(await download.path());
      assert.ok(bytes.length > 1024);
      if (ext === "mp4") assert.equal(bytes.toString("ascii", 4, 8), "ftyp");
      else assert.equal(bytes.readUInt32BE(), 0x1a45dfa3);
    }
    await page.click("#publish");
    const url = await page.inputValue("#url");
    const view = await browser.newPage();
    await view.goto(url);
    await view.waitForSelector("#play");
    assert.equal(await view.textContent("h2"), "模型分镜");
    await page.click("#close");
    await page.reload();
    await page.click("#pub");
    await page.click("article button");
    await page.getByText("取消发布").click();
    await page.waitForSelector("article", { state: "detached" });
    await view.reload();
    await view.getByText("该作品已下线或不存在").waitFor();
    console.log("OK");
  } finally {
    service.kill();
    mock.close();
    await browser.close();
  }
})();
