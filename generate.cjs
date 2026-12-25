const { scheduleCredits, shotLengths, shotStart } = require("./public/timing.js");
const director = require("./director.cjs");
const researcher = require("./research.cjs");
const library = require("./library.cjs");
const sound = require("./sound.cjs");

module.exports = async function generate(db, job, input, signal, track) {
  const { brief, engine, manual, sid, color } = input;
  const { count, data, topic } = brief;
  let { theme } = brief;
  let { soundtrackId } = input;
  const online = engine === "astra";
  let source = manual;
  function step(stage, message) {
    signal.throwIfAborted();
    Object.assign(job, { stage, message, operation: message });
  }
  let outline, scenes, model, seed, research;
  if (online) {
    step(1, "GPT-6.3 Astra 正在检索公开资料");
    const plan = await researcher.online(
      brief,
      signal,
      ({ searches, links }) => {
        if (searches)
          step(
            2,
            "已进行 " +
              searches +
              " 次检索与查阅，打开 " +
              links +
              " 个网页，正在核对资料并编排分镜",
          );
      },
    );
    ({ outline, scenes, model, seed, research, theme } = plan);
    if (soundtrackId === "auto")
      soundtrackId = /无配乐|不加音乐|不要配乐/.test(topic)
        ? ""
        : String(plan.music);
    const user = manual ? manual.split("\n") : [];
    const titles = research.sources.map((x) => x.title);
    const labels = [...new Set([...user, ...titles])];
    source = labels
      .slice(0, 4)
      .map((s) => s.slice(0, Math.floor(216 / Math.min(labels.length, 4))))
      .join("\n");
    step(
      3,
      "已核对 " +
        research.sources.length +
        " 个来源，生成 " +
        count +
        " 个镜头",
    );
  } else {
    const generate = (extra) =>
      director.direct({ ...brief, engine, ...extra }, signal);
    step(1, "梳理资料，构建叙事");
    outline = await generate();
    step(2, "编写逐镜解说，核算对照数据");
    const script = await generate({ outline });
    step(3, "安排分镜和运镜");
    ({ scenes, model, seed } = await generate({ outline, script }));
    if (soundtrackId === "auto")
      soundtrackId = { 6: "3", 7: "0", 8: "3", 9: "2" }[theme];
  }
  job.outline = outline.question + "　" + outline.arc;

  const p = {
    id: job.id,
    name: outline.title || topic,
    theme,
    sec: 6,
    times: shotLengths(scenes),
    scenes,
    source,
    data,
    captionColor: color || "#fffdf4",
    fontSize: 38,
    subtitles: !!color,
    director: { seed, model, outline, research },
    date: Date.now(),
    sound: {
      sid,
      voice: "",
      speed: 1.1,
      level: sid ? 35 : 62,
      gain: 94,
      fade: true,
      duck: true,
      music: soundtrackId === "" ? "" : "/score" + soundtrackId + ".mp3",
    },
  };
  step(4, "检查作品库中的重复画面");
  await library.allocate(db, p, signal, message => step(4, message), track);
  step(4, "校验分镜时长和片尾时间");
  scheduleCredits(p);
  if (p.scenes.length !== count || shotStart(p, count) + p.endSeconds !== count * 6)
    throw Error("时间轴校验失败");
  step(5, sid ? "合成分镜旁白" : "检查配乐");
  if (sid) {
    const file = await sound.produce("/speech", {
      lines: scenes.map(s => s[2]), sid, sec: 6, times: p.times, speed: p.sound.speed,
    }, signal, track);
    p.sound.voice = "/audio/" + file;
  }
  step(6, "校验音轨并保存影片");
  for (const url of [p.sound.voice, p.sound.music]) {
    if (!url) continue;
    const file = url.startsWith("/audio/") ? sound.cache + url.slice(7) : "public" + url;
    if (!require("node:fs").statSync(file, { throwIfNoEntry: false })?.size)
      throw Error("音轨文件缺失，请检查配乐或旁白");
  }
  p.date = Date.now();
  return p;
};
