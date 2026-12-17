function citations(p) {
  return [
    ...new Set(
      (p.source || "")
        .split(/\r?\n/)
        .map((x) => x.trim().replace(/^资料\s*[/：:]\s*/, ""))
        .filter(Boolean),
    ),
  ];
}
function scheduleCredits(p) {
  if (!p?.director || !p.times || p.endSeconds !== undefined) return p;
  return adjustCredits(p, p.source || "");
}
function adjustCredits(p, source) {
  const old = p.endSeconds || 0;
  p.source = source;
  const rows = citations(p);
  p.endSeconds = rows.length ? Math.min(8, 3 + rows.length) : 0;
  // Preserve the timing of previously synthesized dialogue in older snapshots.
  if (!p.sound?.voice)
    for (let n = old; n < p.endSeconds; n++) {
      const weights = p.times.map((v, i) =>
        v < 4 ? -Infinity : v - p.scenes[i][2].length / 5,
      );
      const j = weights.indexOf(Math.max(...weights));
      if (weights[j] === -Infinity) break;
      p.times[j]--;
    }
  if (!p.sound?.voice)
    for (let n = p.endSeconds; n < old; n++) {
      const min = Math.min(...p.times);
      if (min >= 30) break;
      p.times[p.times.indexOf(min)]++;
    }
  return p;
}
function sourceField(id) {
  return (
    '<label for="' +
    id +
    '">片尾资料与信息来源</label><textarea id="' +
    id +
    '" maxlength="220" placeholder="每行一条，最多四条。可填写机构、报告名或链接。"></textarea>'
  );
}
function readSources(field) {
  const rows = citations({ source: field.value });
  if (rows.length > 4 || rows.some((r) => Array.from(r).length > 90))
    throw Error("请将资料整理为最多四条，每条不超过 90 字");
  return rows.join("\n");
}
function shotLengths(scenes) {
  const lengths = scenes.map((s) => {
    const len = s[2].replace(/[，。、！？]/g, "").length;
    return (
      len / 3 +
      (s[3] === "俯冲" ? -0.85 : s[3] === "环绕" ? 0.7 : 0) +
      (["折线", "差值", "账本"].includes(s[0]) ? 1.1 : 0)
    );
  });
  const times = scenes.map(() => 4);
  for (let n = 0; n < 2 * scenes.length; n++) {
    const scores = lengths.map((len, i) => len - times[i]);
    times[scores.indexOf(Math.max(...scores))]++;
  }
  return times;
}
function shotStart(p, i) {
  return p.times ? p.times.slice(0, i).reduce((a, b) => a + b, 0) : p.sec * i;
}
function atShot(p, t) {
  if (!p.times) return Math.min(p.scenes.length - 1, Math.floor(t / p.sec));
  let i = 0;
  while (i < p.times.length - 1 && t >= p.times[i]) t -= p.times[i++];
  return p.endSeconds && i === p.times.length - 1 && t >= p.times[i]
    ? i + 1
    : i;
}
function settings() {
  dialog(
    "生成引擎",
    "<p>本地文本导演 · " +
      esc(state.model) +
      "</p><p>" +
      (state.ready
        ? "已找到模型，首次推理时校验权重。"
        : "请在 .env 配置 QWEN_FILE 后重启。") +
      "</p><br><p>Kokoro 中文旁白 · " +
      (state.sound.voice ? "可用" : "未安装") +
      "</p><p>配乐使用内置原创曲目或自行授权的音频。提示词和资料在本机处理。</p>",
  );
}
const motions = ["推近", "拉远", "环绕", "侧移", "俯冲"];
function filmControls(p, redraw) {
  $("#len").previousElementSibling.textContent = "本镜秒数";
  $("#desc").insertAdjacentHTML("afterend", sourceField("editSources"));
  $("#editSources").value = p.source || "";
  const select = $("#theme");
  for (const opt of select.options) opt.disabled = true;
  select.disabled = true;
  $("#add").hidden = true;
  $("#less").hidden = true;
  const visuals = [
    "拱门",
    "立楼",
    "展台",
    "星球",
    "恒星",
    "光路",
    "星图",
    "轨道",
    "日食",
    "星云",
    "引力井",
    "星系",
    "原子",
    "光谱",
    "透镜",
    "信号",
    "波动",
    "双螺旋",
    "网络",
    "粒子",
    "细胞",
    "城市",
    "人群",
    "账本",
    "天平",
    "时钟",
    "堆叠",
    "进度",
    ...(p.data ? ["折线", "柱形", "差值"] : []),
  ];
  const picker = document.createElement("select");
  picker.id = "tag";
  picker.innerHTML = visuals.map((x) => "<option>" + x + "</option>").join("");
  $("#tag").replaceWith(picker);
  const focus = document.createElement("input");
  focus.id = "focus";
  focus.placeholder = "画面标注";
  focus.maxLength = 14;
  $("#title").after(focus);

  $("#tag").title = "AI 导演选取的画面主体";
  $("#desc").placeholder = "字幕与旁白";
  $("#scene").after(
    Object.assign(document.createElement("select"), {
      id: "movement",
      innerHTML: motions.map((m) => "<option>" + m + "</option>").join(""),
    }),
  );
  const line = document.createElement("div");
  line.className = "row captionTools";
  line.innerHTML =
    '<label>字幕颜色<input id="tone" type="color" value="' +
    esc(p.captionColor) +
    '"></label><label>字幕大小<input id="pt" type="range" min="30" max="46" value="' +
    p.fontSize +
    '"></label><label><input id="captions" type="checkbox" ' +
    (p.subtitles ? "checked" : "") +
    "> 显示字幕</label>";
  $("#desc").after(line);
  line.oninput = () => {
    p.captionColor = $("#tone").value;
    p.fontSize = +$("#pt").value;
    p.subtitles = $("#captions").checked;
    redraw();
  };
}
function parseSeries(value, unit) {
  if (!value.trim()) return null;
  const rows = value
    .trim()
    .split(/\r?\n/)
    .map((line) => line.split(/[,，\t]/).map((x) => x.trim()));
  if (
    rows.length < 3 ||
    rows.length > 13 ||
    rows.some((row) => row.length !== 3 || row.some((v) => !v)) ||
    rows
      .slice(1)
      .some((row) => row.slice(1).some((v) => !Number.isFinite(Number(v))))
  )
    throw Error("数据应为表头和 2 至 12 行数据，每行三列，后两列填数字");
  const series = (i) => ({
    name: rows[0][i],
    values: rows.slice(1).map((r) => Number(r[i])),
  });
  return {
    a: series(1),
    b: series(2),
    labels: rows.slice(1).map((r) => r[0]),
    unit,
  };
}
function create() {
  dialog(
    "AI 导演工作流",
    `
 <form id="brief">
 <label for="idea">这部短片想回答什么问题？</label>
 <input id="idea" required maxlength="150" placeholder="例如，为什么在月球背面听不到地球的广播？">
 <div class="row"><label>视觉方向<select id="look"><option value="7">深空观测 · 科幻</option><option value="8">光影纪实 · 数据</option><option value="9">微观世界 · 科普</option><option value="6">立体剧场 · 人物</option></select></label>
 <label>片长<select id="seconds"><option>30</option><option>60</option><option selected>90</option><option>120</option></select></label>
 <label>目标观众<input id="who" maxlength="80" value="普通观众"></label></div>
 <label>资料与创作要求</label>
 <textarea id="facts" maxlength="1800" placeholder="填写关键事实，也可按每镜一行提供要点。模型不会自动联网查证。"></textarea>
 <details><summary>数据与来源 · 选填</summary>
 <textarea id="series" placeholder="粘贴三列数据，用逗号或制表符分隔，例如&#10;年份,方案甲,方案乙&#10;第一年,10,8&#10;第二年,13,15"></textarea>
 <input id="unit" placeholder="单位" maxlength="10"></details>${sourceField("source")}
 <div class="row"><label>旁白<select id="narrator"><option value="0">无人声</option><option value="5">Kokoro · 女声</option><option value="62">Kokoro · 男声</option></select></label>
 <label>配乐<select id="track">${scores.map((n, i) => '<option value="' + i + '">' + n + "</option>").join("")}<option value="">无配乐</option></select></label>
 <label>字幕<select id="subtitle"><option value="#fffdf4">暖白</option><option value="#ffe09c">浅金</option><option value="#b5edff">冰蓝</option><option value="">不显示</option></select></label></div>
 <div class="bar"><small id="estimate">90 秒 · 15 镜 · 16:9</small><button class="primary" id="go">${icon("sparkles")}生成影片</button></div>
 </form>
 <section id="processing" hidden><p id="stepName"></p><progress max="6" value="0"></progress><p id="treatment"></p><div id="reel"></div></section>
 <p role="alert" id="failure"></p>`,
    680,
  );
  const form = $("#brief"),
    panel = $("#processing"),
    fail = $("#failure");
  $("#seconds").onchange = (e) =>
    ($("#estimate").textContent =
      e.target.value + " 秒 · " + e.target.value / 6 + " 镜 · 16:9");
  $("#look").onchange = (e) =>
    ($("#track").value = { 6: "3", 7: "0", 8: "3", 9: "2" }[e.target.value]);
  if (!state.sound.voice) $("#narrator").disabled = true;
  const alive = () => form.isConnected && dlg.open;
  function step(n, msg) {
    if (!alive()) throw Error("已停止");
    $("#stepName").textContent = n + " / 6　" + msg;
    $("progress").value = n - 0.5;
  }
  form.onsubmit = async (e) => {
    e.preventDefault();
    fail.textContent = "";
    try {
      const topic = $("#idea").value.trim(),
        theme = +$("#look").value,
        count = +$("#seconds").value / 6,
        sid = +$("#narrator").value;
      if (!topic) throw Error("请输入主题");
      const data = parseSeries($("#series").value, $("#unit").value.trim()),
        source = readSources($("#source"));
      const brief = {
        topic,
        theme,
        count,
        data,
        audience: $("#who").value.trim(),
        notes: $("#facts").value.trim(),
        voice: !!sid,
      };
      const soundtrackId = $("#track").value,
        color = $("#subtitle").value;
      form.hidden = true;
      panel.hidden = false;
      $("#reel").replaceChildren();
      $("#treatment").textContent = "";
      step(1, "梳理资料，构建叙事");
      const outline = await api("generate", brief);
      step(2, "编写逐镜解说，核算对照数据");
      $("#treatment").textContent = outline.question + "　" + outline.arc;
      const script = await api("generate", { ...brief, outline });
      step(3, "编排 " + count + " 个镜头与摄影机运动");
      const { scenes, model, seed } = await api("generate", {
        ...brief,
        outline,
        script,
      });
      step(4, "合成场景，检查字幕和关键帧");
      const p = {
        id: crypto.randomUUID(),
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
        director: { seed, model, outline },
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
      scheduleCredits(p);
      if (p.scenes.length !== count || duration(p) !== count * 6)
        throw Error("时间轴校验失败");
      for (let j = 0; j < count; j++) {
        if (!alive()) return;
        const canvas = document.createElement("canvas");
        canvas.width = 416;
        canvas.height = 234;
        frame(canvas, p, shotStart(p, j) + p.times[j] * 0.62);
        $("#reel").append(canvas);
        await new Promise(requestAnimationFrame);
      }
      step(5, sid ? "合成分镜旁白并混音" : "检查音乐与淡入淡出");
      if (sid)
        p.sound.voice =
          "/audio/" +
          (await api("speech", {
            lines: scenes.map((s) => s[2]),
            sid,
            sec: 6,
            times: p.times,
            speed: p.sound.speed,
          }));
      step(6, "校验音轨并保存影片");
      const track = soundtrack(p);
      if (track) {
        try {
          await track.ready;
        } finally {
          await track.context.close();
        }
      }
      if (!alive()) return;
      p.date = Date.now();
      tab = 0;
      await save(p);
      if (alive()) preview(p);
    } catch (err) {
      if (!alive()) return;
      form.hidden = false;
      panel.hidden = true;
      fail.textContent = err.message;
    }
  };
}
