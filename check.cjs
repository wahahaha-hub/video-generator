const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch({ channel: "msedge" });
  try {
    const page = await b.newPage();
    page.on("pageerror", console.error);
    await page.goto("http://127.0.0.1:3210");
    await page.waitForSelector("article", { timeout: 5000 });
    console.log(await page.locator("article").count());
    const buf = await page.evaluate(() => {
      const cv = document.createElement("canvas"),
        one = document.createElement("canvas");
      cv.width = 960;
      cv.height = 810;
      one.width = 480;
      one.height = 270;
      for (let i = 0; i < 6; i++) {
        frame(one, featured()[0], 6 * i + 3);
        cv.getContext("2d").drawImage(
          one,
          (i % 2) * 480,
          Math.floor(i / 2) * 270,
        );
      }
      return cv.toDataURL().split(",")[1];
    });
    require("fs").writeFileSync("story.png", Buffer.from(buf, "base64"));
    if (!process.argv[2]) return;
    await page.locator("article").first().click();
    const download = page.waitForEvent("download", { timeout: 65000 });
    await page.click("#export");
    await (await download).saveAs("sample.webm");
  } finally {
    await b.close();
  }
})();
