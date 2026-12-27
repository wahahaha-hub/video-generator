const { randomUUID } = require("node:crypto");
const generate = require("./generate.cjs");
const sound = require("./sound.cjs");
const engines = ["astra", "local", ...require("./glm.cjs").models];

module.exports = function jobs(db, save, saveProject) {
  const history = db.jobs ??= [];
  // Keep media references across restarts without replaying paid requests.
  for (const job of history) {
    if (["queued", "running"].includes(job.status)) {
      job.status = "failed";
      job.message = "服务已重启，生成中断，请重新提交";
    }
  }
  const queue = [];
  let current;

  async function pump() {
    if (current || !queue.length) return;
    const { job, input } = queue.shift();
    const controller = new AbortController();
    current = { job, controller };
    job.status = "running";
    try {
      // Register outputs before writing so even interrupted jobs keep their files.
      function track(file, reused = false) {
        controller.signal.throwIfAborted();
        if (reused && !history.some(j => j.files?.includes(file))) return;
        const files = job.files ??= [];
        if (files.includes(file)) return;
        files.push(file);
        save();
      }
      const project = await generate(db, job, input, controller.signal, track);
      controller.signal.throwIfAborted();
      Object.assign(job, { status: "done", message: "已保存到我的作品", stage: 6 });
      saveProject({ projects: [project] });
    } catch (err) {
      if (!controller.signal.aborted) {
        job.status = "failed";
        job.message = err.message || "生成失败";
        save();
      }
    } finally {
      current = null;
      start();
    }
  }
  function start() {
    pump().catch(err => console.error("任务状态保存失败", err.message));
  }
  function submit(input, previous = null) {
    const { engine, brief, manual, sid, soundtrackId, color } = input;
    if (!engines.includes(engine) || typeof brief?.topic !== "string" ||
        !brief.topic.trim() || brief.topic.length > 500 ||
        ![5, 10, 15, 20].includes(brief.count) ||
        typeof manual !== "string" || manual.length > 1000 ||
        ![0, 5, 62].includes(sid) || !["", "auto", "0", "1", "2", "3"].includes(soundtrackId) ||
        !["", "#fffdf4", "#ffe09c", "#b5edff"].includes(color))
      throw Error("请检查生成参数");
    const job = previous ?? { id: randomUUID(), created: Date.now() };
    const before = { ...job };
    // Keep the original ID, creation time and media ownership across attempts.
    Object.assign(job, {
      topic: brief.topic, engine, seconds: brief.count * 6,
      stage: 0, status: "queued", message: "等待前面的任务完成",
      params: {
        look: input.look ?? brief.theme, who: brief.audience, facts: brief.notes,
        series: input.series ?? "", unit: input.unit ?? "", source: manual,
        narrator: sid, track: soundtrackId, subtitle: color,
      },
    });
    delete job.operation;
    delete job.outline;
    if (!previous) history.unshift(job);
    try { save(); } catch (err) {
      if (previous) history[history.indexOf(job)] = before;
      else history.shift();
      throw err;
    }
    queue.push({ job, input });
    start();
    return job;
  }
  function action({ id, action, input }) {
    const job = history.find(j => j.id === id);
    if (!job) throw Error("任务不存在");
    if (action === "restart") {
      if (job.status !== "failed") throw Error("仅生成失败的任务可以重新开始");
      return submit(input, job);
    }
    const active = ["queued", "running"].includes(job.status);
    if (action === "cancel" && active) {
      const index = queue.findIndex(entry => entry.job === job);
      if (index >= 0) queue.splice(index, 1);
      Object.assign(job, { status: "cancelled", message: "已取消生成" });
      if (current?.job === job) current.controller.abort();
    } else if (action === "remove" && !active) {
      if (current?.job === job) throw Error("任务正在停止，请稍后再删除");
      sound.removeJobFiles(db, job);
      history.splice(history.indexOf(job), 1);
    } else throw Error("任务状态已变化，请刷新后重试");
    save();
    return history;
  }
  return { submit: input => submit(input), action, list: () => history };
};
