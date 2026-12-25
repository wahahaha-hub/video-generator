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
  Visuals.arrange(p);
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
    "<h3>GPT-6.3 Astra · 默认联网</h3><p>" +
      (state.online.installed
        ? "已检测到 Codex CLI。生成时使用本机登录账号的额度。"
        : "未找到 Codex CLI，请安装后登录或设置 CODEX_BIN。") +
      "联网模式会把创作描述和填写的资料提交给模型，公开资料通过搜索核对。请勿填写敏感内容。</p><br><h3>本地离线模式</h3><p>" +
      esc(state.model) +
      " · " +
      (state.ready ? "已就绪" : "未安装") +
      "。可在高级设置中选择，不联网查证。</p><p>Kokoro 旁白 · " +
      (state.sound.voice ? "可用" : "未安装") +
      "</p>",
  );
}
async function researchPlan(brief, signal, report) {
  const response = await fetch("/research", {
    method: "POST",
    headers: { "X-Token": state.token, "Content-Type": "application/json" },
    body: JSON.stringify(brief),
    signal,
  });
  if (!response.ok) throw Error(await response.json());
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += value;
    const lines = buffer.split("\n");
    buffer = lines.pop();
    for (const line of lines) {
      if (!line) continue;
      const event = JSON.parse(line);
      if (event.error) throw Error(event.error);
      if (event.plan) return event.plan;
      report(event);
    }
  }
  throw Error("联网会话中断，请重试");
}
function evidencePanel(p, root) {
  const info = p.director?.research;
  if (!info) return;
  const details = document.createElement("details");
  details.className = "evidence";
  const head = document.createElement("summary");
  head.textContent =
    "联网查证 · " +
    info.sources.length +
    " 条来源 · " +
    new Date(info.checkedAt).toLocaleDateString();
  details.append(head);
  for (const [index, source] of info.sources.entries()) {
    let url;
    try {
      url = new URL(source.url);
    } catch {
      continue;
    }
    if (url.protocol !== "https:") continue;
    const a = document.createElement("a");
    a.href = url.href;
    a.rel = "noopener noreferrer";
    a.target = "_blank";
    a.textContent = index + 1 + ". " + source.title + " · " + url.hostname;
    const body = document.createElement("p");
    body.textContent = source.fact;
    const links = document.createElement("small");
    const ids = info.refs.flatMap((v, i) => (v === index + 1 ? [i + 1] : []));
    links.textContent = ids.length ? "相关分镜 " + ids.join("、") : "背景资料";
    details.append(a, body, links);
  }
  if (info.edited) {
    const note = document.createElement("p");
    note.textContent = "解说已修改，引用对应初稿，发布前请重新核对。";
    details.append(note);
  }
  root.append(details);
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
    ...(p.director.relay ? ["帧间比对", "定位刻度"] : []),
    ...Object.keys(p.models || {}),
    ...Object.keys(p.artwork || {}),
    ...Visuals.choices(p.theme, p.data, true),
  ];
  const picker = document.createElement("select");
  picker.id = "tag";
  for (const kind of visuals) picker.add(new Option(kind, kind));
  $("#tag").replaceWith(picker);
  importIntoShot(p);
  $("#title").placeholder = "镜头名（仅剪辑可见）";
  $("#title").parentElement.insertAdjacentHTML(
    "beforebegin",
    "<small>同一画面主体不能跨作品复用。镜头名称仅供编辑，解说文字通过字幕呈现。</small>",
  );
  $("#title").title = "仅供分镜管理，不显示在成片中";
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
function create(initial = "", immediate = false, expanded = false) {
  dialog(
    "一句话生成视频",
    `
 <form id="brief">
 <textarea id="idea" required maxlength="500" aria-label="视频主题" placeholder="用一句话描述你想拍的内容，例如：用 90 秒解释为什么白天也能看到月亮。"></textarea>
 <div class="modeRow"><select id="engine" aria-label="生成引擎">
 <option value="astra">GPT-6.3 Astra · 联网查证</option>
 <option value="local">Qwen3 · 本地离线</option>
 <optgroup label="智谱 Coding Plan">
 <option value="glm-5.4">GLM-5.4</option>
 <option value="glm-5.3">GLM-5.3</option>
 <option value="glm-5.3-flash">GLM-5.3-Flash</option>
 </optgroup></select><small id="privacy">使用本机 Codex 登录，提示词和资料将发送到云端</small></div>
 <details id="advanced"><summary>高级设置 · 选填</summary>
 <div class="row"><label>视觉方向<select id="look"><option value="0">AI 自动选择</option><option value="7">深空观测 · 科幻</option><option value="8">光影纪实 · 数据</option><option value="9">微观世界 · 科普</option><option value="6">立体剧场 · 人物</option></select></label>
 <label>片长<select id="seconds"><option>30</option><option>60</option><option selected>90</option><option>120</option></select></label>
 <label>目标观众<input id="who" maxlength="80" value="普通观众"></label></div>
 <label>资料与创作要求</label>
 <textarea id="facts" maxlength="1800" placeholder="填写关键事实，也可按每镜一行提供要点。"></textarea>
 <details><summary>数据与来源 · 选填</summary>
 <textarea id="series" placeholder="粘贴三列数据，用逗号或制表符分隔，例如&#10;年份,方案甲,方案乙&#10;第一年,10,8&#10;第二年,13,15"></textarea>
 <input id="unit" placeholder="单位" maxlength="10"></details>${sourceField("source")}
 <div class="row"><label>旁白<select id="narrator"><option value="0">无人声</option><option value="5">Kokoro · 女声</option><option value="62">Kokoro · 男声</option></select></label>
 <label>配乐<select id="track"><option value="auto">AI 自动配乐</option>${scores.map((n, i) => '<option value="' + i + '">' + n + "</option>").join("")}<option value="">无配乐</option></select></label>
 <label>字幕<select id="subtitle"><option value="#fffdf4">暖白</option><option value="#ffe09c">浅金</option><option value="#b5edff">冰蓝</option><option value="">不显示</option></select></label></div>
 </details><div class="bar"><small id="estimate">90 秒 · 15 镜 · 16:9</small><button class="primary" id="go">${icon("sparkles")}生成影片</button></div>
 </form>
 <section id="processing" hidden><p id="stepName"></p><progress max="6" value="0"></progress><p id="treatment"></p><div id="reel"></div></section>
 <p role="alert" id="failure"></p>`,
    680,
  );
  const form = $("#brief"),
    panel = $("#processing"),
    fail = $("#failure");
  for (const opt of $("#track").options)
    if (/^[0-3]$/.test(opt.value) && state.occupiedMusic?.[opt.value]?.length)
      opt.textContent += " · 重新编曲";
  $("#idea").value = initial;
  $("#advanced").open = expanded;
  $("#idea").focus();
  $("#idea").onkeydown = (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      form.requestSubmit();
    }
  };
  $("#engine").onchange = () => {
    $("#privacy").textContent =
      $("#engine").value === "astra"
        ? "使用本机 Codex 登录，提示词和资料将发送到云端"
        : $("#engine").value === "local"
          ? "仅在本机处理，不进行网络查证"
          : "通过 Codex CLI 使用智谱 Coding Plan，资料将发送到智谱，不联网查证";
  };
  $("#seconds").onchange = (e) =>
    ($("#estimate").textContent =
      e.target.value + " 秒 · " + e.target.value / 6 + " 镜 · 16:9");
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
        engine = $("#engine").value,
        online = engine === "astra";
      const requested = topic.match(/(?:^|[^0-9])(30|60|90|120)\s*秒/)?.[1];
      const count =
        Number(immediate && requested ? requested : $("#seconds").value) / 6;
      let theme = +$("#look").value,
        sid = +$("#narrator").value;
      if (engine === "local" && topic.length > 150)
        throw Error("离线模式主题最多 150 字，请将详细内容放入资料栏");
      if (!online && !theme)
        theme = /星|宇宙|太空|月球|天文/.test(topic)
          ? 7
          : /细胞|基因|分子|物理/.test(topic)
            ? 9
            : 8;
      if (
        immediate &&
        state.sound.voice &&
        !/不要|不用|无需|无旁白|纯音乐/.test(topic) &&
        /旁白|配音/.test(topic)
      )
        sid = /男声/.test(topic) ? 62 : 5;
      if (!topic) throw Error("请输入主题");
      const data = parseSeries($("#series").value, $("#unit").value.trim()),
        manual = readSources($("#source"));
      let source = manual;

      const brief = {
        topic,
        theme,
        count,
        data,
        audience: $("#who").value.trim(),
        notes: $("#facts").value.trim(),
        voice: !!sid,
      };
      let soundtrackId = $("#track").value,
        color = $("#subtitle").value;
      form.hidden = true;
      panel.hidden = false;
      $("#reel").replaceChildren();
      $("#treatment").textContent = "";
      let outline, scenes, model, seed, research;
      if (online) {
        const controller = new AbortController();
        stop = () => controller.abort();
        step(1, "GPT-6.3 Astra 正在检索公开资料");
        const plan = await researchPlan(
          brief,
          controller.signal,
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
        const controller = new AbortController();
        stop = () => controller.abort();
        const generate = (extra) =>
          api("generate", { ...brief, engine, ...extra }, controller.signal);
        step(1, "梳理资料，构建叙事");
        outline = await generate();
        step(2, "编写逐镜解说，核算对照数据");
        const script = await generate({ outline });
        step(3, "安排分镜和运镜");
        ({ scenes, model, seed } = await generate({ outline, script }));
        if (soundtrackId === "auto")
          soundtrackId = { 6: "3", 7: "0", 8: "3", 9: "2" }[theme];
      }
      $("#treatment").textContent = outline.question + "　" + outline.arc;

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
      step(4, "检查全库素材，重绘重复主体并匹配专属配乐");
      const drawing = new AbortController();
      stop = () => drawing.abort();
      Object.assign(p, await api("allocate", p, drawing.signal));
      if (!alive()) return;
      scheduleCredits(p);
      if (p.scenes.length !== count || duration(p) !== count * 6)
        throw Error("时间轴校验失败");
      step(4, "合成场景，检查字幕和关键帧");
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
  if (immediate) form.requestSubmit();
}
