// The fixture runs the real server and renderer without using paid calls.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { fork } = require("node:child_process");
const { once } = require("node:events");
const { setTimeout: delay } = require("node:timers/promises");
const fs = require("node:fs");

if (process.argv[2] === "fixture") {
  const research = require("./research.cjs");
  research.illustrate = async () => { throw Error("unexpected illustration"); };
  research.online = async ({ topic }, signal, report) => {
    report({ searches: 2, links: 2 });
    await delay(topic.includes("完成") ? 2200 : 60000, null, { signal });
    return {
      theme: 7, model: research.model, seed: 1, music: 0,
      outline: { title: topic, question: "月相", arc: "月亮的变化" },
      scenes: ["昼月", "月相", "月面", "月升", "星球"].map(x => [x, x, "观察" + x, "推近"]),
      research: { searches: 2, checkedAt: Date.now(), sources: [], refs: [] },
    };
  };
  let attempts = 0;
  require("./director.cjs").direct = async d => {
    assert.equal(d.engine, "glm-5.2");
    if (!d.outline && ++attempts <= 2) throw Error("模拟失败");
    if (!d.outline) return { title: "模拟分镜", question: "太阳系", arc: "探索" };
    if (!d.script) return ["甲", "乙", "丙", "丁", "戊"];
    return {
      model: d.engine, seed: 2,
      scenes: ["星图", "汇光", "波动", "恒星", "轨道"].map(x => [x, x, "观察" + x, "侧移"]),
    };
  };
  require("./server.js");
} else {
  test().catch(e => { console.error(e); process.exitCode = 1; });
}

async function test() {
  const file = require("node:path").join(require("node:os").tmpdir(), crypto.randomUUID() + ".json");
  fs.writeFileSync(file, JSON.stringify({ projects: [], pages: {} }));
  const url = "http://127.0.0.1:33212";
  const child = fork(__filename, ["fixture"], {
    silent: true, env: { ...process.env, DATA_FILE: file, PORT: "33212", HOST: "127.0.0.1" },
  });
  child.stderr.pipe(process.stderr);
  let browser;
  try {
    await once(child.stdout, "data");
    browser = await chromium.launch({ channel: "msedge" });
    const errors = [];
    async function open() {
      const p = await browser.newPage();
      p.setDefaultTimeout(12000);
      p.on("pageerror", e => errors.push(e.message));
      p.on("dialog", d => d.accept());
      await p.goto(url);
      await p.waitForSelector("#prompt");
      return p;
    }
    let p = await open();
    async function submit(name) {
      await p.fill("#prompt", name + " 30秒 无配乐");
      await p.press("#prompt", "Enter");
      await p.waitForSelector("#processing");
    }
    await submit("取消运行");
    assert.equal(await p.locator("#restartJob,#reviseJob").count(), 0);
    await p.click("#close");
    await submit("取消排队");
    assert.match(await p.textContent("#stepName"), /排队/);
    assert.equal(await p.locator("#restartJob,#reviseJob").count(), 0);
    await p.click("#cancelJob");
    await p.waitForSelector("#removeJob");
    await p.click("#removeJob");
    await p.waitForSelector("main #jobList .jobRow");
    assert.equal(await p.locator("nav #jobs, dialog[open]").count(), 0);
    assert.equal(await p.locator(".tabs #jobs.active").count(), 1);
    await p.reload();
    await p.click("#jobs");
    await p.click(".jobRow");
    assert.match(await p.textContent("#stepName"), /2 次检索/);
    await p.click("#cancelJob");
    await p.waitForSelector("#removeJob");
    await p.click("#close");
    await submit("离线完成");
    await p.click("#hideJob");
    await browser.close();
    await delay(3000);
    const db = JSON.parse(fs.readFileSync(file));
    assert.deepEqual(db.jobs.map(j => j.status), ["done", "cancelled"]);
    assert.equal(db.projects.length, 1);
    browser = await chromium.launch({ channel: "msedge" });
    p = await open();
    await p.click("#jobs");
    await p.waitForSelector(".jobRow");
    assert.equal(await p.locator(".jobRow").count(), 1);
    assert.match(await p.textContent(".jobRow"), /已取消/);
    await p.locator(".tabs button").filter({ hasText: "草稿" }).click();
    await p.locator("#cards article").filter({ hasText: "离线完成" }).click();
    await p.waitForSelector("#mp4");
    await p.click("#close");
    await p.click("#jobs");
    await p.waitForSelector("#jobList");
    assert.equal(await p.locator(".jobRow").filter({ hasText: "离线完成" }).count(), 0);
    assert.equal(JSON.parse(fs.readFileSync(file)).projects.length, 1);
    await p.waitForSelector("dialog[open]", { state: "hidden" });
    await p.click("#create");
    await p.fill("#idea", "太阳系");
    await p.selectOption("#engine", "glm-5.2");
    await p.selectOption("#seconds", "30");
    await p.selectOption("#track", "");
    await p.fill("#facts", "保留原始资料");
    await p.fill("#who", "初中生");
    await p.selectOption("#subtitle", "#ffe09c");
    await p.click("#go");
    await p.waitForSelector("#restartJob");
    const snapshot = () => JSON.parse(fs.readFileSync(file));
    const original = snapshot().jobs[0];
    const countBeforeRestart = snapshot().jobs.length;
    await p.reload();
    await p.click("#jobs");
    await p.locator(".jobRow").filter({ hasText: "太阳系" }).click();
    await p.click("#restartJob");
    assert.equal(await p.inputValue("#engine"), "glm-5.2");
    assert.equal(await p.inputValue("#seconds"), "30");
    assert.equal(await p.inputValue("#facts"), "保留原始资料");
    assert.equal(await p.inputValue("#who"), "初中生");
    assert.equal(await p.inputValue("#subtitle"), "#ffe09c");
    assert.equal(await p.inputValue("#track"), "");
    await p.click("#close");
    assert.deepEqual(snapshot().jobs[0], original);
    await p.locator(".jobRow").filter({ hasText: "太阳系" }).click();
    await p.click("#restartJob");
    await p.click("#go");
    await p.waitForSelector("#restartJob");
    assert.deepEqual(snapshot().jobs[0].params, original.params);
    await p.click("#restartJob");
    await p.fill("#idea", "太阳系新主题");
    await p.click("#go");
    await p.waitForSelector("#mp4");
    assert.equal(snapshot().jobs.length, countBeforeRestart);
    assert.equal(snapshot().jobs[0].id, original.id);
    assert.equal(snapshot().jobs[0].created, original.created);
    assert.equal(snapshot().jobs[0].topic, "太阳系新主题");
    assert.equal(snapshot().projects[0].id, original.id);
    assert.equal(await p.textContent(".tabs .active"), "草稿");
    await p.click("#close");
    assert.equal(await p.locator("#cards article").count(), 2);
    await p.click("#jobs");
    assert.equal(await p.locator(".jobRow").filter({ hasText: "太阳系新主题" }).count(), 0);
    assert.equal(JSON.parse(fs.readFileSync(file)).projects[0].director.model, "glm-5.2");
    assert.deepEqual(errors, []);
    console.log("后台任务、刷新恢复、取消、关闭浏览器、草稿预览及记录删除通过");
  } finally {
    child.kill();
    await browser?.close();
  }
}
