const { chromium } = require("playwright");
const { fork } = require("node:child_process");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
(async () => {
  const b = await chromium.launch({ channel: "msedge" });
  const child = fork("./server.js", [], {
    env: {
      ...process.env,
      HOST: "127.0.0.1",
      PORT: "33211",
      DATA_FILE: path.join(os.tmpdir(), crypto.randomUUID() + ".json"),
    },
    silent: true,
  });
  child.stderr.pipe(process.stderr);
  try {
    await require("node:events").once(child.stdout, "data");
    const p = await b.newPage({ viewport: { width: 1440, height: 920 } });
    p.setDefaultTimeout(15000);
    const errors = [];
    p.on("pageerror", (e) => {
      errors.push(e);
      console.error(e);
    });
    await p.goto("http://127.0.0.1:33211");
    await p.waitForSelector("#create");
    // The quick path must submit one idea, retain input on errors and never fall back to local generation.
    let submitted;
    await p.route("**/jobs", (r) => {
      if (r.request().method() === "GET") return r.continue();
      submitted = r.request().postDataJSON().brief;
      return r.fulfill({
        status: 400,
        contentType: "application/json",
        body: JSON.stringify("未检测到联网检索"),
      });
    });
    await p.fill("#prompt", "为什么能看见月亮");
    await p.press("#prompt", "Enter");
    await p.getByText("未检测到联网检索", { exact: true }).waitFor();
    assert.equal(submitted.count, 15);
    assert.equal(submitted.theme, 0);
    assert.equal(await p.inputValue("#idea"), submitted.topic);
    assert.equal(await p.locator("#advanced").evaluate((x) => x.open), false);
    await p.click("#close");
    await p.click("#create");
    assert.equal(await p.inputValue("#engine"), "astra");
    assert.equal(await p.inputValue("#idea"), submitted.topic);
    for (const model of require("./glm.cjs").models) {
      await p.selectOption("#engine", model);
      assert.equal(await p.inputValue("#engine"), model);
      assert.match(await p.textContent("#privacy"), /智谱 Coding Plan.*不联网查证/);
    }
    await p.selectOption("#engine", "local");
    assert.match(await p.textContent("#privacy"), /不进行网络查证/);
    const { result } = require("./research.cjs");
    const json = JSON.stringify({
      theme: 7,
      title: "查证",
      music: 1,
      sources: ["a", "b"].map((key) => ({
        url: "https://example.org/" + key,
        title: key,
        fact: key,
      })),
      shots: [1, 2].map((source, i) => ({
        title: "测试",
        line: "字幕" + i,
        source,
        visual: "星图",
        camera: "推近",
      })),
    });
    const urls = ["https://example.org/a", "https://example.org/b"];
    assert.throws(() => result(json, 2, 0, urls, 7, null), /检索/);
    assert.throws(() => result(json, 2, 1, urls.slice(0, 1), 7, null), /原文/);
    const verified = result(json, 2, 3, urls, 7, null);
    assert.deepEqual(verified.research.refs, [1, 2]);
    assert.equal(verified.research.sources.length, 2);
    assert.equal(await p.inputValue("#seconds"), "90");
    const sheet = await p.evaluate(() => {
      const surface = document.createElement("canvas"),
        canvas = document.createElement("canvas");
      surface.width = 1200;
      surface.height = 900;
      canvas.width = 400;
      canvas.height = 225;
      const data = parseSeries(
        "年份,路径甲,路径乙\n第一年,10,2\n第二年,22,16\n第三年,34,38\n第四年,46,63",
        "万元",
      );
      const kinds = [
        "星球",
        "引力井",
        "星系",
        "账本",
        "折线",
        "城市",
        "原子",
        "双螺旋",
        "波动",
        "柱形",
        "天平",
        "网络",
      ];
      for (let i = 0; i < kinds.length; i++) {
        const project = {
          sec: 6,
          scenes: [
            [
              kinds[i],
              "时间的另一面",
              "为什么光也无法逃离这片区域？",
              "推近",
              "宇宙深处",
            ],
          ],
          theme: [7, 8, 9, 8][Math.floor(i / 3)],
          director: { seed: 12345 },
          data,
        };
        frame(canvas, project, 3.5);
        surface
          .getContext("2d")
          .drawImage(canvas, (i % 3) * 400, Math.floor(i / 3) * 225);
      }
      return surface.toDataURL("image/jpeg", 0.95).split(",")[1];
    });
    fs.writeFileSync(
      path.join(os.tmpdir(), "film-review.jpg"),
      Buffer.from(sheet, "base64"),
    );
    const noFallback = await p.evaluate(async () => {
      const r = await fetch("/music", {
        method: "POST",
        headers: { "X-Token": state.token },
        body: "{}",
      });
      return r.status;
    });
    assert.equal(noFallback, 404);
    const cap = await p.evaluate(async () => {
      const budgets = [30, 60, 90, 120, 720].flatMap((seconds) =>
        [true, false].map((audio) => {
          const b = mp4Budget(seconds, audio);
          return b.video > 0 && ((b.video + b.audio) * seconds) / 8 < 40000000;
        }),
      );
      const initial = window.encodeMaster;
      const rates = [];
      let refused = false;
      try {
        window.encodeMaster = async (_, project, signal, update, budget) => {
          rates.push(budget.video);
          return { size: rates.length === 2 ? 40000000 : 40000001 };
        };
        const encode = () =>
          renderMaster(null, items[0], new AbortController().signal, () => {});
        const exact = await encode();
        try {
          await encode();
        } catch (e) {
          refused = e.message.includes("40 MB");
        }
        return [
          budgets.every(Boolean),
          exact.size,
          rates[0] > rates[1],
          refused,
          rates.length,
        ];
      } finally {
        window.encodeMaster = initial;
      }
    });
    assert.deepEqual(cap, [true, 40000000, true, true, 5]);
    assert.equal(
      await p.evaluate(async () => {
        const duplicate = structuredClone(items[0]);
        duplicate.scenes[1][0] = duplicate.scenes[0][0];
        const response = await fetch("/save", {
          method: "POST",
          headers: { "X-Token": state.token },
          body: JSON.stringify({ projects: [duplicate] }),
        });
        return response.status;
      }),
      400,
    );
    const crossChecks = await p.evaluate(async () => {
      const saveCheck = async (draft, publish) => {
        const r = await fetch("/save", {
          method: "POST",
          headers: { "X-Token": state.token },
          body: JSON.stringify({ projects: [draft], publish }),
        });
        return r.status;
      };
      const clone = structuredClone(items[0]);
      clone.id = crypto.randomUUID();
      clone.sound.music = "";
      const music = structuredClone(items[1]);
      music.sound.music = items[0].sound.music;
      const snapshot = { ...clone, id: items[1].id };
      return [
        await saveCheck(clone),
        await saveCheck(music),
        await saveCheck(items[1], snapshot),
      ];
    });
    assert.deepEqual(crossChecks, [400, 400, 400]);
    const validate = await p.evaluate(() => {
      const counts = [6, 7, 8, 9].map((theme) => {
        const film = Visuals.arrange({
          theme,
          director: true,
          scenes: Array.from({ length: 20 }, () => [
            "网络",
            "标题",
            "普通解说",
            "侧移",
          ]),
        });
        return new Set(film.scenes.map((s) => Visuals.id(s[0]))).size;
      });
      const canvas = document.createElement("canvas");
      canvas.width = 480;
      canvas.height = 270;
      const c = canvas.getContext("2d"),
        labels = [];
      const paint = c.fillText.bind(c);
      c.fillText = (...args) => {
        labels.push(args[0]);
        paint(...args);
      };
      for (const kind of Visuals.choices(7, true, true)) {
        const film = {
          ...items[1],
          scenes: [[kind, "标题不渲染", "字幕保留", "推近", "标注不渲染"]],
          times: [6],
        };
        frame(canvas, film, 3);
      }
      return {
        counts,
        noLabels:
          !labels.includes("标题不渲染") && !labels.includes("标注不渲染"),
        caption: labels.includes("字幕保留"),
      };
    });
    assert.deepEqual(validate, {
      counts: [20, 20, 20, 20],
      noLabels: true,
      caption: true,
    });
    const check = await p.evaluate(() => {
      const draft = items[0],
        lengths = shotLengths(draft.scenes);
      const canvas = document.createElement("canvas");
      canvas.width = 480;
      canvas.height = 270;
      for (const kind of [
        "拱门",
        "立楼",
        "展台",
        "汇光",
        "星图",
        "恒星",
        "星云",
        "透镜",
        "日食",
        "差值",
      ]) {
        const project = {
          ...items[1],
          scenes: [[kind, "时间", "这是一条字幕。", "环绕", "关键词"]],
          times: [6],
        };
        frame(canvas, project, 3);
        if (kind === "拱门") {
          const pixels = canvas
            .getContext("2d")
            .getImageData(0, 0, 480, 270).data;
          function tint(x) {
            let sum = 0;
            for (let row = 70; row < 126; row++)
              for (let col = x; col < x + 80; col++) {
                const i = (row * 480 + col) * 4;
                sum += pixels[i] - pixels[i + 1];
              }
            return sum / (56 * 80);
          }
          if (tint(96) < 15 || tint(302) > -15)
            throw Error("立体场景左右两组模型未完整入镜");
        }
      }
      const context = canvas.getContext("2d"),
        labels = [];
      const paint = context.fillText.bind(context);
      context.fillText = (value, ...args) => {
        labels.push(String(value));
        paint(value, ...args);
      };
      const multi = scheduleCredits({
        ...draft,
        endSeconds: undefined,
        source: "来源甲\n来源乙\n来源甲",
        times: [...lengths],
      });
      frame(canvas, multi, 3);
      const bodyClean = !labels.some((s) => s.includes("来源"));
      labels.length = 0;
      frame(canvas, multi, 88);
      const creditsOnly =
        labels.includes("来源甲") &&
        labels.includes("来源乙") &&
        !labels.includes(multi.scenes.at(-1)[2]);
      const empty = scheduleCredits({
        ...draft,
        endSeconds: undefined,
        source: "",
        times: [...lengths],
      });
      const old = scheduleCredits({
        ...draft,
        endSeconds: undefined,
        times: [...lengths],
        sound: { voice: "/voice0.mp3" },
      });
      return [
        bodyClean,
        creditsOnly,
        multi.endSeconds,
        duration(multi),
        empty.endSeconds,
        duration(old),
        lengths.reduce((a, b) => a + b, 0),
        atShot(draft, draft.times[0]),
      ];
    });
    assert.deepEqual(check, [true, true, 5, 90, 0, 94, 90, 1]);
    await p.click("#close");
    assert.equal(await p.locator("article").count(), 2);
    await p.locator("article").first().click();
    assert.equal(await p.locator(".cutstrip button").count(), 16);
    await p.click("#mp4:enabled", { trial: true });
    await p.getByText("片尾来源", { exact: true }).click();
    assert.equal(await p.inputValue("#seek"), "87");
    await p.click("#edit");
    await p.selectOption("#scene", { index: 3 });
    await p.selectOption("#movement", "环绕");
    assert.ok((await p.locator("#tag option:disabled").count()) >= 15);
    assert.equal(
      await p.locator('#tag option[value="天平"]').isDisabled(),
      true,
    );
    await p.fill("#title", "检查镜头");
    await p.click("#save");
    await p.click("#publish");
    const url = await p.inputValue("#url");
    const view = await b.newPage();
    await view.goto(url);
    await view.waitForSelector("#play:enabled");
    assert.equal(await view.locator("#seek").getAttribute("max"), "90");
    await p.click("#close");
    await p.reload();
    await p.click("#pub");
    await p.click("article button");
    await p.getByText("取消发布").click();
    await p.waitForSelector("article", { state: "detached" });
    await view.reload();
    await view.getByText("该作品已下线或不存在").waitFor();
    assert.deepEqual(errors, []);
    console.log("render and module checks passed");
  } finally {
    child.kill();
    await b.close();
  }
})();
