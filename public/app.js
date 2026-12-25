const $ = (q) => document.querySelector(q),
  main = $("main"),
  dlg = $("dialog");
const icon = (n) => '<i data-lucide="' + n + '"></i>',
  icons = () => lucide.createIcons();
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;");
const time = (s) =>
  String(Math.floor(s / 60)).padStart(2, "0") +
  ":" +
  String(Math.floor(s % 60)).padStart(2, "0");
const duration = (p) => shotStart(p, p.scenes.length) + (p.endSeconds || 0);
let state,
  items,
  tab = 0,
  list = false,
  pub = false,
  timer,
  stop = () => {};
function toast(msg) {
  let a = $("aside");
  (dlg.open ? dlg : document.body).append(a);
  a.hidden = false;
  a.textContent = msg;
  clearTimeout(timer);
  timer = setTimeout(() => (a.hidden = true), 3000);
}
function dialog(title, html, width = 570) {
  stop();
  document.body.append($("aside"));
  $("aside").hidden = true;
  dlg.style.width = "min(95%," + width + "px)";
  dlg.innerHTML =
    '<div class="bar"><h2>' +
    esc(title) +
    '</h2><button id="close" aria-label="关闭">' +
    icon("x") +
    "</button></div>" +
    html;
  $("#close").onclick = () => dlg.close();
  dlg.showModal();
  dlg.scrollTop = 0;
  icons();
}
dlg.onclose = () => {
  stop();
  if (dlg.querySelector("aside")) document.body.append($("aside"));
};
async function api(route, data, signal) {
  const r = await fetch(
    "/" + route,
    data
      ? {
          method: "POST",
          signal,
          headers: { "X-Token": state.token },
          body: JSON.stringify(data),
        }
      : {},
  );
  const result = await r.json();
  if (!r.ok) throw Error(result);
  return result;
}
const examples = [
  [
    "山野之间",
    "INTO THE WILD",
    "去远方，听见自然的声音",
    "晨光越过山脊|薄雾在松林间缓缓散去",
    "沿溪而行|让流水替脚步打拍子",
    "慢下来|把这片宁静带回生活",
  ],
  [
    "未来已来",
    "AI FRONTIERS",
    "人工智能如何改变我们的生活",
    "看见世界|用图像识别读懂眼前的物体",
    "听懂语言|实时字幕连接不同语言的交流",
    "辅助创作|从一个想法到第一版分镜",
  ],
  [
    "设计的秩序",
    "DESIGN NOTES",
    "探索几何与色彩的视觉平衡",
    "对比|用大小差异建立视觉层次",
    "重复|相似的元素创造节奏",
    "留白|给重点留出呼吸的空间",
  ],
  [
    "落日余晖",
    "AFTERGLOW",
    "在黄昏，收藏一天的温柔",
    "霞光|晚风吹过山谷",
    "入夜|星星亮了起来",
  ],
  [
    "数据之美",
    "DATA STORIES",
    "从数字中发现规律",
    "趋势|用时间串联变化",
    "分布|寻找最集中的区间",
  ],
  [
    "灵感实验室",
    "CREATIVE LAB",
    "让创意自由生长",
    "观察|从日常提取形状",
    "重组|用新组合打破惯性",
  ],
];
function age(date) {
  let m = Math.floor((Date.now() - date) / 60000);
  return m < 1
    ? "刚刚"
    : m < 60
      ? m + " 分钟前"
      : m < 1440
        ? Math.floor(m / 60) + " 小时前"
        : Math.floor(m / 1440) + " 天前";
}
const jobsTab = 4;
function render() {
  const viewingJobs = !pub && tab === jobsTab;
  $("#home").className = pub ? "" : "active";
  $("#pub").className = pub ? "active" : "";
  main.innerHTML =
    (pub
      ? ""
      : '<section class="hero"><h1>一句话生成视频</h1><p>GPT-6.3 Astra 联网查证，自动编排画面、字幕与配乐</p><form id="quick"><input id="prompt" required maxlength="500" aria-label="视频创意" placeholder="白天为什么能看到月亮？"><button class="primary">' +
        icon("sparkles") +
        '生成视频</button></form><div class="quickOptions"><button id="create">' +
        icon("sliders-horizontal") +
        "高级设置</button><small>90 秒 · 自动选景 · 来源放片尾</small></div></section>") +
    '<div class="bar"><h2>' +
    (pub ? "发布管理" : "我的作品") +
    " <small>" +
    items.filter((p) => (pub ? p.live : p.director)).length +
    '</small></h2><div class="row"><div class="search">' +
    icon("search") +
    '<input id="find" placeholder="搜索作品" type="search"></div><div class="switch">' +
    ["grid-2x2", "list"]
      .map(
        (n, i) =>
          '<button title="' +
          (i ? "列表" : "网格") +
          '" class="' +
          (i === +list ? "active" : "") +
          '">' +
          icon(n) +
          "</button>",
      )
      .join("") +
    "</div></div></div>" +
    (pub
      ? ""
      : '<div class="bar"><div class="tabs">' +
        ["全部", "草稿", "已发布", "历史作品", "生成任务"]
          .map(
            (n, i) =>
              '<button ' + (i === jobsTab ? 'id="jobs" ' : '') + 'class="' +
              (i === tab ? "active" : "") +
              '">' +
              n + (i === jobsTab ? '<span id="jobCount" hidden></span>' : "") +
              "</button>",
          )
          .join("") +
        '</div><select id="sort"><option>最近更新</option><option>时长最长</option></select></div>') +
    (viewingJobs
      ? '<section id="jobList"></section><small id="listNotice"></small>'
      : '<section id="cards"></section>');
  if (viewingJobs) {
    $("#find").placeholder = "搜索生成任务";
    $(".switch").remove();
    $("#sort").options[0].textContent = "最近提交";
  }
  if (!pub) {
    $("#create").onclick = () => create($("#prompt").value, false, true);
    $("#quick").onsubmit = (e) => {
      e.preventDefault();
      const topic = $("#prompt").value.trim();
      if (topic) create(topic, true);
      else toast("请先输入一句话");
    };
    $("#sort").onchange = cards;
    document.querySelectorAll(".tabs button").forEach(
      (b, i) =>
        (b.onclick = () => {
          const idea = $("#prompt").value;
          tab = i;
          render();
          $("#prompt").value = idea;
          if (i === jobsTab) pollJobs();
        }),
    );
  }
  document.querySelectorAll(".switch button").forEach(
    (b, i) =>
      (b.onclick = () => {
        list = !!i;
        document.querySelector(".switch .active").className = "";
        b.className = "active";
        cards();
      }),
  );
  updateJobCount();
  $("#find").oninput = cards;
  cards();
}
function cards() {
  if ($("#jobList")) return paintJobRows($("#jobList"), true);
  const wrap = $("#cards");
  wrap.className = list ? "list" : "grid";
  wrap.innerHTML = "";
  const projects = items
    .filter((p) =>
      pub
        ? p.live
        : tab === 3
          ? !p.director
          : !!p.director && (!tab || !!p.live === (tab === 2)),
    )
    .map((p) => (pub ? p.live : p))
    .filter((p) =>
      p.name.toLowerCase().includes($("#find").value.trim().toLowerCase()),
    )
    .sort((a, b) =>
      $("#sort")?.selectedIndex ? duration(b) - duration(a) : b.date - a.date,
    );
  if (!projects.length)
    wrap.innerHTML =
      "<p>" +
      (pub && !$("#find").value
        ? "暂无发布记录，在作品预览中点击发布即可生成链接。"
        : "暂无作品，请新建 AI 视频或查看历史作品") +
      "</p>";
  for (const p of projects) {
    const el = document.createElement("article"),
      live = pub || p.live;
    el.innerHTML =
      '<div class="cover"><canvas width="800" height="450"></canvas><span class="' +
      (live ? "live" : "") +
      '">' +
      (live ? "已发布" : "草稿") +
      "</span><time>" +
      time(duration(p)) +
      '</time></div><div class="row info"><div><h3>' +
      esc(p.name) +
      "</h3><small>" +
      (pub ? "发布于 " : "更新于 ") +
      age(p.date) +
      '</small></div><button title="更多操作">' +
      icon("ellipsis") +
      "</button></div>";
    wrap.append(el);
    frame(
      el.querySelector("canvas"),
      p,
      p.director ? p.times[0] * 0.58 : p.theme === 6 ? 1.6 : 1,
    );
    el.onclick = () => preview(p);
    el.querySelector("button").onclick = (e) => {
      e.stopPropagation();
      const was = el.querySelector(".menu");
      hideMenu();
      if (was) return;
      const menu = document.createElement("div");
      menu.className = "menu";
      el.append(menu);
      const actions = pub
        ? { 分享链接: () => share(p), 取消发布: () => offline(p) }
        : {
            编辑分镜: () => edit(p),
            ...(p.director
              ? {
                  复制并重绘: async () => {
                    const draft = structuredClone(p);
                    draft.name += " 副本";
                    draft.id = crypto.randomUUID();
                    draft.live = null;
                    draft.director.seed = crypto.getRandomValues(
                      new Uint32Array(1),
                    )[0];
                    draft.sound = soundSettings(draft);
                    draft.sound.voice = "";
                    draft.sound.sid = 0;
                    const cancel = new AbortController();
                    dialog(
                      "复制并重绘",
                      "<p>正在生成独立画面与配乐。副本不复用原旁白，可在编辑时选择其他音色。关闭窗口将取消任务。</p>",
                    );
                    stop = () => cancel.abort();
                    try {
                      const copy = await api("allocate", draft, cancel.signal);
                      if (!cancel.signal.aborted) edit(copy);
                    } catch (e) {
                      if (!cancel.signal.aborted) {
                        dlg.close();
                        toast(e.message);
                      }
                    }
                  },
                }
              : {}),
            发布视频: () => publish(p),
          };
      for (const [label, fn] of Object.entries(actions)) {
        const b = document.createElement("button");
        b.textContent = label;
        b.onclick = (e) => {
          e.stopPropagation();
          hideMenu();
          fn();
        };
        menu.append(b);
      }
    };
  }
  icons();
}
function hideMenu() {
  document.querySelector(".menu")?.remove();
}
document.addEventListener("click", hideMenu);
async function save(p, extra = {}) {
  if (p.models)
    for (const name of Object.keys(p.models))
      if (!p.scenes.some((s) => s[0] === name)) delete p.models[name];
  if (p.artwork)
    for (const name of Object.keys(p.artwork))
      if (!p.scenes.some((s) => s[0] === name)) delete p.artwork[name];
  const response = await api("save", { projects: [p], ...extra });
  if (response?.visualOwners) Object.assign(state, response);
  items = [p, ...items.filter((x) => x.id !== p.id)];
  render();
}
const styles = (i) =>
  '<select id="theme">' +
  themes
    .map(
      (n, j) =>
        "<option " + (i === j ? "selected" : "") + ">" + n + "</option>",
    )
    .join("") +
  "</select>";
function edit(source) {
  const p = structuredClone(source);
  dialog(
    "编辑分镜",
    '<canvas width="960" height="540"></canvas><div class="row"><div><label>作品名称</label><input id="name" maxlength="48" value="' +
      esc(p.name) +
      '"></div><div><label>视觉风格</label>' +
      styles(p.theme) +
      '</div><div><label>每镜秒数</label><input id="len" type="number" min="2" max="30" value="' +
      p.sec +
      '"></div></div><div class="row controls"><select id="scene"></select><button id="add">＋ 添加分镜</button><button id="less">移除当前镜</button></div><div class="row"><input id="tag" maxlength="36" placeholder="栏目"><input id="title" maxlength="14" placeholder="标题"></div><input style="margin-top:8px" id="desc" maxlength="38" placeholder="补充文案"><div class="bar"><small>保存后可预览完整动画</small><button class="primary" id="save">保存并预览</button></div>',
    640,
  );
  const help = document.createElement("p");
  if (p.director) filmControls(p, () => draw());
  else
    for (const opt of Array.from($("#theme").options).slice(7))
      opt.disabled = true;
  $("#desc").after(help);
  const draw = () => {
    if (p.director) $("#movement").value = p.scenes[index][3];
    help.textContent =
      !p.director && p.theme === 6
        ? "左侧填写 镜头|左名称|右名称|左值|右值，例如 人|甲公司|乙公司|80|20。镜头可填门、楼、人、柱。人数上限各 100。"
        : "";
    frame(
      $("dialog canvas"),
      p,
      shotStart(p, index) + (p.times?.[index] || p.sec) * 0.6,
    );
  };
  let index = 0;
  const fields = ["#tag", "#title", "#desc"];
  function show(i) {
    index = i;
    if (p.director) {
      const used = new Set(
        p.scenes.filter((_, j) => i !== j).map((s) => Visuals.id(s[0])),
      );
      for (const project of items)
        for (const film of [project, project.live]) {
          if (!film?.director || film.id === p.id) continue;
          for (const row of film.scenes) used.add(Visuals.id(row[0]));
        }
      for (const [k, owner] of Object.entries(state.visualOwners || {}))
        if (owner !== p.id) used.add(k);
      for (const opt of $("#tag").options) {
        opt.disabled = used.has(Visuals.id(opt.value));
        opt.textContent = opt.value + (opt.disabled ? " · 已使用" : "");
      }
    }
    if (p.times) $("#len").value = p.times[i];
    $("#scene").innerHTML = p.scenes
      .map((_, j) => "<option>分镜 " + (j + 1) + "</option>")
      .join("");
    $("#scene").selectedIndex = i;
    fields.forEach((q, j) => {
      $(q).value = p.scenes[i][j];
      $(q).oninput = () => {
        p.scenes[index][j] = $(q).value;
        draw();
      };
    });
    $("#less").disabled = p.director || p.scenes.length === 1;
    $("#add").disabled = p.director || p.scenes.length >= 12;
    draw();
  }
  if (p.director)
    $("#movement").onchange = (e) => {
      p.scenes[index][3] = e.target.value;
      draw();
    };
  if (p.times)
    $("#len").oninput = (e) => {
      if (e.target.checkValidity() && +e.target.value >= 2)
        p.times[index] = +e.target.value;
    };
  show(0);
  $("#scene").onchange = (e) => show(e.target.selectedIndex);
  $("#theme").onchange = (e) => {
    p.theme = e.target.selectedIndex;
    draw();
  };
  $("#add").onclick = () => {
    p.scenes.splice(index + 1, 0, [p.scenes[index][0], "新分镜", ""]);
    show(index + 1);
  };
  $("#less").onclick = () => {
    p.scenes.splice(index, 1);
    show(Math.max(0, index - 1));
  };
  const prepare = soundEditor(p);
  const saveButton = $("#save");
  saveButton.onclick = async () => {
    p.name = $("#name").value.trim();
    if (!p.times) p.sec = +$("#len").value;
    if (
      !p.name ||
      p.scenes.some((s) => !s[1].trim()) ||
      !$("#len").value ||
      p.sec < 2 ||
      !$("#len").checkValidity()
    )
      return toast("请填写名称、所有标题和 2 至 30 的整数秒数");
    saveButton.disabled = true;
    saveButton.textContent = "正在保存…";
    try {
      if (p.director) {
        if (!Visuals.valid(p.scenes))
          throw Error("分镜素材重复，请换用未使用的画面");
        const source = readSources($("#editSources"));
        if (source !== p.source) adjustCredits(p, source);
      }
      if (
        p.director?.research &&
        p.scenes.some((s, i) => s[2] !== source.scenes[i][2])
      )
        p.director.research.edited = true;
      await prepare();
      if (!saveButton.isConnected || !dlg.open) return;
      p.date = Date.now();
      tab = p.director ? 0 : 3;
      await save(p);
      if (saveButton.isConnected && dlg.open) preview(p);
    } catch (e) {
      toast(e.message);
    } finally {
      saveButton.disabled = false;
      saveButton.textContent = "保存并预览";
    }
  };
}
const player =
  '<canvas width="1920" height="1080"></canvas><div class="row controls"><button id="play" title="播放或暂停"></button><input type="range" min="0" step=".01" value="0" id="seek" style="flex:1"><small id="clock"></small><button id="full" title="全屏">' +
  icon("maximize") +
  "</button></div>";
function preview(p) {
  dialog(
    p.name,
    player +
      '<div class="bar"><button id="mp4" title="按时长自动压缩，文件不超过 40 MB">' +
      icon("download") +
      '导出 MP4</button><button id="export" title="适合浏览器播放">' +
      icon("download") +
      "导出 WebM</button>" +
      (pub
        ? '<button id="share" class="primary">分享链接</button>'
        : '<button id="mix" class="push">配音与音乐</button><button id="edit">编辑分镜</button><button class="primary" id="publish">' +
          icon("send") +
          (p.live ? "更新发布" : "发布视频") +
          "</button>") +
      "</div>",
    860,
  );
  if (pub) $("#share").onclick = () => share(p);
  else {
    $("#mix").onclick = () => {
      edit(p);
      $(".sound").scrollIntoView({ block: "center" });
    };
    $("#edit").onclick = () => edit(p);
    $("#publish").onclick = () => publish(p);
  }
  if (p.director) {
    const strip = document.createElement("div");
    strip.className = "cutstrip";
    const seek = $("#seek");
    p.scenes.forEach(([kind, title], i) => {
      const btn = document.createElement("button");
      btn.title = time(shotStart(p, i)) + " · " + title;
      btn.textContent =
        String(i + 1).padStart(2, "0") + " " + (p.models?.[kind]?.kind || kind);
      btn.onclick = () => {
        if (!seek.disabled) {
          seek.value = shotStart(p, i) + 0.96;
          seek.dispatchEvent(new Event("input"));
        }
      };
      strip.append(btn);
    });
    if (p.endSeconds) {
      const end = document.createElement("button");
      end.textContent = "片尾来源";
      end.onclick = () => {
        if (!seek.disabled) {
          seek.value = shotStart(p, p.scenes.length) + 1;
          seek.dispatchEvent(new Event("input"));
        }
      };
      strip.append(end);
    }
    dlg.querySelector(".controls").after(strip);
    if (p.director.relay) {
      const details = document.createElement("div");
      details.id = "toolNote";
      strip.after(details);
    }
  }
  evidencePanel(p, dlg);
  if (p.director) comparisonPanel(p);
  playback(p, dlg);
}
function playback(p, root) {
  const canvas = root.querySelector("canvas"),
    seek = $("#seek"),
    play = $("#play"),
    total = duration(p);
  let t = 0,
    start,
    raf,
    running = false,
    rec;
  const track = soundtrack(p),
    mixer = track?.context,
    output = track?.output;
  seek.max = total;
  function paint() {
    frame(canvas, p, t);
    seek.value = t;
    p.onShot?.(atShot(p, t));
    const tool = root.querySelector("#toolNote");
    if (tool) {
      const i = atShot(p, t);
      if (tool.dataset.index !== String(i)) {
        tool.dataset.index = i;
        const strip = root.querySelector(".cutstrip");
        const item = strip.children[i];
        if (item)
          strip.scrollLeft = Math.max(
            0,
            item.offsetLeft -
              strip.offsetLeft -
              strip.clientWidth / 2 +
              item.clientWidth / 2,
          );
        const shot = p.scenes[i],
          note = p.director.relay.notes[i];
        const label =
          shot && note?.kind === shot[0]
            ? note.label
            : shot
              ? shot[1]
              : "片尾 · 资料与信息来源";
        tool.textContent =
          time(shotStart(p, i)) +
          "　" +
          label.replace("{GPU}", MotionLab.backend);
      }
    }
    if (p.director) {
      const buttons = root.querySelectorAll(".cutstrip button");
      buttons.forEach((b, i) =>
        b.classList.toggle("active", i === atShot(p, t)),
      );
    }
    $("#clock").textContent = time(t) + " / " + time(total);
  }
  function toggle(run) {
    cancelAnimationFrame(raf);
    running = run;
    if (!run) track?.pause();
    play.innerHTML = icon(run ? "pause" : "play");
    icons();
    if (run) {
      if (t >= total) t = 0;
      track?.play(t);
      start = performance.now() - 1000 * t;
      raf = requestAnimationFrame(step);
    }
  }
  function step(now) {
    t = Math.min(total, Math.max(0, (now - start) / 1000));

    paint();
    if (t >= total) {
      toggle(false);
      if (rec?.state === "recording") rec.stop();
    } else raf = requestAnimationFrame(step);
  }
  play.onclick = () => toggle(!running);
  seek.oninput = () => {
    toggle(false);
    t = +seek.value;
    paint();
  };
  $("#full").onclick = () => canvas.requestFullscreen();
  const abort = new AbortController();
  stop = () => {
    abort.abort();
    track?.pause();
    if (mixer && mixer.state !== "closed") mixer.close();
    cancelAnimationFrame(raf);
    if (rec?.state === "recording") {
      rec.onstop = null;
      rec.stop();
      rec.stream.getTracks().forEach((x) => x.stop());
    }
  };
  paint();
  if (track) {
    const disabled = [play, seek, ...root.querySelectorAll("#export,#mp4")];
    disabled.forEach((b) => (b.disabled = true));
    play.textContent = "加载音频…";
    mixer.resume();
    track.ready
      .then(() => {
        if (mixer.state === "closed") return;
        disabled.forEach((b) => (b.disabled = false));
        toggle(mixer.state === "running");
      })
      .catch(() => {
        if (mixer.state !== "closed") {
          play.textContent = "音频不可用";
          toast("音频读取失败，请重新选择配乐或旁白");
        }
      });
  } else toggle(true);
  const webm = root.querySelector("#export"),
    mp4 = root.querySelector("#mp4");
  if (!webm) return;
  const controls = [
    mp4,
    webm,
    play,
    seek,
    ...root.querySelectorAll("#mix,#edit,#publish,#share,#compare,#tryImport"),
  ];
  function record(
    button,
    format,
    rate = mp4Budget(total, !!output).video,
    attempt = 0,
  ) {
    const mimeType =
      format === "mp4"
        ? "video/mp4;codecs=avc1.420028" + (output ? ",mp4a.40.2" : "")
        : "video/webm";
    if (!window.MediaRecorder || !MediaRecorder.isTypeSupported(mimeType)) {
      toast("当前浏览器不支持该格式，请使用新版 Edge 或 Chrome");
      return;
    }
    const label = button.innerHTML;
    let stream,
      failed = false;
    function reset() {
      stream?.getTracks().forEach((track) => track.stop());
      controls.forEach((el) => (el.disabled = false));
      button.innerHTML = label;
    }
    function fail() {
      failed = true;
      reset();
      toast("录制失败，请尝试另一种格式或更新浏览器");
    }
    try {
      const chunks = [];
      stream = canvas.captureStream(30);
      if (output) stream.addTrack(output.stream.getAudioTracks()[0].clone());
      rec = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: format === "mp4" ? rate : 12000000,
        ...(format === "mp4" && output ? { audioBitsPerSecond: 128000 } : {}),
      });
      rec.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      rec.onerror = fail;
      rec.onstop = () => {
        if (failed) return;
        if (!chunks.length) return fail();
        const file = new Blob(chunks, { type: "video/" + format });
        if (format === "mp4" && file.size > MP4_LIMIT) {
          reset();
          if (abort.signal.aborted) return;
          if (attempt >= 2)
            return toast("无法压缩到 40 MB 以内，请缩短视频或更换浏览器");
          return record(button, format, nextRate(rate, file.size), attempt + 1);
        }
        const a = document.createElement("a");
        a.href = URL.createObjectURL(file);
        a.download = p.name + "." + format;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 30000);
        reset();
      };
      toggle(false);
      t = 0;
      paint();
      rec.start();
      controls.forEach((el) => (el.disabled = true));
      button.textContent = attempt
        ? "重新压缩中，请保持页面可见"
        : "导出中，请保持页面可见";
      toggle(true);
    } catch {
      fail();
    }
  }
  mp4.onclick = async () => {
    const label = mp4.innerHTML;
    toggle(false);
    controls.forEach((b) => (b.disabled = true));
    mp4.textContent = "准备音轨…";
    let realtime = false;
    try {
      const file = await renderMaster(
        canvas,
        p,
        abort.signal,
        (ratio, attempt) => {
          t = ratio * total;
          seek.value = t;
          $("#clock").textContent = time(t) + " / " + time(total);
          mp4.textContent =
            (attempt ? "重新压缩 " : "逐帧导出 ") +
            Math.floor(ratio * 100) +
            "%";
        },
      );
      if (abort.signal.aborted) return;
      if (!file) {
        realtime = true;
        return;
      }
      const link = document.createElement("a");
      link.href = URL.createObjectURL(file);
      link.download = p.name + ".mp4";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    } catch (error) {
      if (!abort.signal.aborted) {
        console.error(error);
        toast("导出失败：" + error.message);
      }
    } finally {
      if (!abort.signal.aborted) {
        controls.forEach((b) => (b.disabled = false));
        mp4.innerHTML = label;
        if (realtime) record(mp4, "mp4");
        else {
          t = 0;
          paint();
        }
      }
    }
  };
  webm.onclick = () => record(webm, "webm");
}
async function publish(p) {
  const { live, ...snapshot } = p;
  snapshot.date = Date.now();
  await save({ ...p, live: snapshot }, { publish: snapshot });
  share(p);
}
function share(p) {
  const url = location.origin + "/watch/" + p.id;
  dialog(
    "视频已发布",
    '<p>独立播放页已生成。默认链接仅本机可访问，需要保持服务运行。</p><label>播放链接</label><input readonly id="url" value="' +
      url +
      '"><div class="bar"><button id="open">打开播放页</button><button id="copy" class="primary">复制链接</button></div>',
  );
  $("#open").onclick = () => window.open(url, "_blank", "noopener");
  $("#copy").onclick = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast("已复制");
    } catch {
      $("#url").select();
      toast("请按 Ctrl+C 复制");
    }
  };
}
async function offline(p) {
  const current = items.find((x) => x.id === p.id);
  await save({ ...current, live: null }, { offline: p.id });
  toast("已取消发布，草稿仍保留");
}
async function init() {
  await MotionLab.setup().catch((e) => console.warn("三维引擎初始化失败", e));
  if (location.pathname.startsWith("/watch/")) {
    document.body.className = "watch";
    const p = await api(location.pathname.slice(1).replace("watch/", "page/"));
    if (!p) {
      main.textContent = "该作品已下线或不存在";
      return;
    }
    main.innerHTML = '<h2 class="bar">' + esc(p.name) + "</h2>" + player;
    evidencePanel(p, main);
    playback(scheduleCredits(p), main);
    return;
  }
  state = await api("state");
  items = state.projects || [];
  for (const project of items) {
    scheduleCredits(project);
    scheduleCredits(project.live);
  }
  $("#home").onclick = () => {
    pub = false;
    tab = 0;
    render();
  };
  $("#pub").onclick = () => {
    pub = true;
    render();
  };
  $("#lab").onclick = previewLab;
  document.querySelectorAll("nav button").forEach((b) => (b.disabled = false));
  $("#settings").onclick = settings;
  initJobs();
  render();
  const id = new URLSearchParams(location.search).get("draft");
  if (id) {
    const draft = items.find((p) => p.id === id);
    if (draft) preview(draft);
    else toast("未找到该草稿");
  }
}
window.onunhandledrejection = (e) => toast(e.reason.message);
init();
