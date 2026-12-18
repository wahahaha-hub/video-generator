const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
(async () => {
  const b = await chromium.launch({ channel: "msedge" });
  try {
    const p = await b.newPage({ viewport: { width: 1440, height: 960 } });
    p.on("pageerror", console.error);
    p.on("console", (msg) => {
      if (msg.type() === "error") console.log(msg.text());
    });
    p.on("response", async (res) => {
      if (res.url().endsWith("/generate")) console.log(await res.text());
    });
    await p.goto("http://127.0.0.1:3210");
    await p.waitForSelector("#create");
    const mode = process.argv[2];
    if (mode === "export") await p.locator("article").first().click();
    else {
      await p.click("#create");
      await p.selectOption("#engine", "local");
      if (mode === "data") {
        await p.selectOption("#look", "8");
        await p.selectOption("#seconds", "30");
        await p.fill("#idea", "起步快就能一直领先吗？");
        await p.fill(
          "#facts",
          "虚构的两个项目，比较每年的累计收入，甲在第三年被乙反超，标题和解说需明确是假设。",
        );
        await p.click("#advanced details summary");
        await p.fill(
          "#series",
          "年份,项目甲,项目乙\n第一年,10,2\n第二年,22,16\n第三年,34,38\n第四年,46,63",
        );
        await p.fill("#unit", "万元");
        await p.fill("#source", "假设案例  /  累计收入（万元）");
      } else {
        await p.fill("#idea", "为什么望向深空就是看见过去？");
        await p.fill(
          "#facts",
          [
            "一张星空照片，拍下的是同一刻吗？",
            "我们在地球上收到的光，出发时间各不相同。",
            "光传播需要时间，距离越远，等待越久。",
            "阳光从太阳出发，约八分钟后才抵达地球。",
            "因此我们接收到的是约八分钟前的太阳光。",
            "把太阳换成一颗更远的恒星，会怎样？",
            "先认识距离单位光年。",
            "光在真空中走一年的距离就是一光年。",
            "假设有一颗恒星，距离我们一百光年。",
            "它现在抵达地球的光，在百年前就出发了。",
            "如果恒星今天变亮，地球上的人能立刻知道吗？",
            "光带来的消息，同样要走一百年。",
            "哈勃望远镜收集的星系光线，旅途更加漫长。",
            "看得越远，我们能看到越早的宇宙。",
            "同一张照片里，装着不同年代的星光。",
          ].join("\n"),
        );
        await p.click("#advanced details summary");
        await p.fill(
          "#source",
          "资料  /  NASA · Hubble, Observing Cosmic History",
        );
      }
      await p.click("#go");
      await p.waitForFunction(
        () =>
          document.querySelector("#failure")?.textContent ||
          document.querySelector("#mp4"),
        null,
        { timeout: 480000 },
      );
      const error = await p.locator("#failure").allTextContents();
      if (error.length) throw Error(error[0]);
    }
    await p.waitForSelector("#mp4:enabled");
    const project = await p.evaluate(
      () => items.slice().sort((a, b) => b.date - a.date)[0],
    );
    console.log(project.name, project.times);
    assert.equal(
      project.times.reduce((a, b) => a + b, project.endSeconds || 0),
      mode === "data" ? 30 : 90,
    );
    const buf = await p.evaluate((p) => {
      const cv = document.createElement("canvas"),
        one = document.createElement("canvas");
      cv.width = 1080;
      cv.height = Math.ceil(p.scenes.length / 3) * 203;
      one.width = 360;
      one.height = 203;
      p.scenes.forEach((s, i) => {
        frame(one, p, shotStart(p, i) + p.times[i] * 0.58);
        cv.getContext("2d").drawImage(
          one,
          (i % 3) * 360,
          Math.floor(i / 3) * 203,
        );
      });
      return cv.toDataURL("image/jpeg", 0.96).split(",")[1];
    }, project);
    fs.writeFileSync(
      process.env.TEMP + "/film-" + mode + ".jpg",
      Buffer.from(buf, "base64"),
    );
    if (mode === "data") return;
    await p.waitForSelector("#mp4:enabled");
    const dl = p.waitForEvent("download", { timeout: 480000 });
    await p.click("#mp4");
    const dest = process.env.EXPORT_FILE || "film-master.mp4";
    await (await dl).saveAs(dest);
    assert.ok(fs.statSync(dest).size <= 40000000, "MP4 over 40 MB");
    console.log("MP4 exported");
  } finally {
    await b.close();
  }
})();
