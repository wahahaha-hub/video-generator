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
const duration = (p) => p.sec * p.scenes.length;
let state,
  items,
  tab = 0,
  list = false,
  pub = false,
  config,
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
async function api(route, data) {
  const r = await fetch(
    "/" + route,
    data
      ? {
          method: "POST",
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
function initial() {
  return examples.map(([name, tag, desc, ...rest], theme) => ({
    name,
    id: crypto.randomUUID(),
    theme,
    sec: [6, 8, 5, 6, 10, 5][theme],
    date: Date.now() - [5, 36, 125, 350, 1500, 2800][theme] * 60000,
    scenes: [[tag, name, desc], ...rest.map((s) => [tag, ...s.split("|")])],
  }));
}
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
function render() {
  $("#home").className = pub ? "" : "active";
  $("#pub").className = pub ? "active" : "";
  main.innerHTML =
    (pub
      ? ""
      : '<section class="hero"><h1>AI 视频创作工作台</h1><p>输入你的想法，让 AI 生成精美的动态视频</p><button class="primary" id="create">' +
        icon("plus") +
        "新建视频</button></section>") +
    '<div class="bar"><h2>' +
    (pub ? "发布管理" : "我的作品") +
    " <small>" +
    items.filter((p) => !pub || p.live).length +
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
        ["全部", "草稿", "已发布"]
          .map(
            (n, i) =>
              '<button class="' +
              (i === tab ? "active" : "") +
              '">' +
              n +
              "</button>",
          )
          .join("") +
        '</div><select id="sort"><option>最近更新</option><option>时长最长</option></select></div>') +
    '<section id="cards"></section>';
  if (!pub) {
    $("#create").onclick = create;
    $("#sort").onchange = cards;
    document.querySelectorAll(".tabs button").forEach(
      (b, i) =>
        (b.onclick = () => {
          tab = i;
          render();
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
  $("#find").oninput = cards;
  cards();
}
function cards() {
  const wrap = $("#cards");
  wrap.className = list ? "list" : "grid";
  wrap.innerHTML = "";
  const projects = items
    .filter((p) => (pub ? p.live : !tab || !!p.live === (tab === 2)))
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
        : "没有符合条件的作品") +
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
    frame(el.querySelector("canvas"), p, p.theme === 6 ? 1.6 : 1);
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
            复制作品: () =>
              edit({
                ...p,
                name: p.name + " 副本",
                id: crypto.randomUUID(),
                live: null,
              }),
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
  const next = [p, ...items.filter((x) => x.id !== p.id)];
  await api("save", { projects: next, ...extra });
  items = next;
  render();
}
function settings() {
  dialog(
    "模型设置",
    '<p>支持兼容 Chat Completions 的文本模型。密钥仅在当前页面使用，也可在服务端配置。</p><label>接口地址</label><input id="base" value="' +
      esc(config.base) +
      '"><label>模型名称</label><input id="model" value="' +
      esc(config.model) +
      '"><label>API 密钥</label><input type="password" id="key" placeholder="' +
      (state.ready ? "已配置服务端密钥" : "未配置，默认使用本地模板") +
      '"><div class="bar"><small>刷新页面后恢复服务端设置</small><button class="primary" id="ok">应用设置</button></div>',
  );
  $("#key").value = config.key;
  $("#ok").onclick = () => {
    config = {
      base: $("#base").value.trim(),
      model: $("#model").value.trim(),
      key: $("#key").value.trim(),
    };
    dlg.close();
  };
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
function create() {
  const ai = config.key || state.ready;
  dialog(
    "新建视频",
    '<label>创作内容</label><textarea maxlength="1500" id="idea" placeholder="第一行填写主题，后续每行写一个分镜，例如&#10;春日旅行&#10;清晨出发，沿着小径走进山林&#10;日落之前，在山顶看云海"></textarea><div class="row"><div><label>视觉风格</label>' +
      styles(6) +
      '</div><div><label>每镜时长</label><select id="sec"><option value="5">5 秒</option><option value="8">8 秒</option><option value="10">10 秒</option></select></div></div><label>生成方式</label><select id="mode"><option ' +
      (!ai ? "disabled" : "") +
      ">AI 分镜 · " +
      esc(config.model) +
      (ai ? "" : "（需配置密钥）") +
      "</option><option " +
      (!ai ? "selected" : "") +
      '>本地模板 · 按内容拆分</option></select><div class="bar"><small>横屏 16:9 · 可继续编辑分镜</small><button class="primary" id="go">' +
      icon("sparkles") +
      "生成视频</button></div>",
  );
  const idea = $("#idea"),
    original = idea.placeholder;
  function hint() {
    idea.placeholder =
      $("#theme").selectedIndex !== 6
        ? original
        : $("#mode").selectedIndex
          ? "每行一镜，格式为 镜头|左名|右名|左值|右值|标题|旁白文案。例如\n楼|甲公司|乙公司|20|10|岗位数量|甲的岗位多一倍\n人|甲公司|乙公司|80|20|报名人数|看看有多少人报名"
          : "提供两个比较对象、数字和单位，例如甲有20个岗位、80人报名，乙有10个岗位、20人报名。比较入选概率。";
  }
  $("#theme").onchange = $("#mode").onchange = hint;
  hint();
  const btn = $("#go");
  btn.onclick = async () => {
    const prompt = $("#idea").value.trim(),
      theme = $("#theme").selectedIndex,
      sec = +$("#sec").value;
    if (!prompt) return toast("请填写创作内容");
    btn.disabled = true;
    btn.textContent = "生成中…";
    try {
      let scenes = [];
      if (!$("#mode").selectedIndex) {
        const html = await api("generate", {
          ...config,
          prompt,
          studio: theme === 6,
          count: theme === 6 ? 6 : 4,
        });
        const tpl = document.createElement("template");
        tpl.innerHTML = html;
        scenes = [...tpl.content.querySelectorAll("section")]
          .slice(0, 12)
          .map((s) =>
            ["small", "h1", "p"].map(
              (q, i) =>
                s
                  .querySelector(q)
                  ?.textContent.trim()
                  .slice(0, [36, 10, 36][i]) || "",
            ),
          )
          .filter((s) => s[1]);
        if (!scenes.length) throw Error("模型未返回有效分镜，请重试");
      } else {
        if (theme === 6 && prompt.includes("|")) {
          scenes = prompt.split(/\n+/).map((line) => {
            const fields = line.trim().split("|");
            if (
              fields.length !== 7 ||
              !fields[5] ||
              !["门", "人", "楼", "柱"].includes(fields[0])
            )
              throw Error("请按示例填写七个字段，使用半角竖线分隔");
            return [
              fields.slice(0, 5).join("|"),
              fields[5].slice(0, 10),
              fields[6].slice(0, 36),
            ];
          });
          if (scenes.length > 12) throw Error("最多支持12镜");
        } else {
          const lines = prompt
            .split(/[\n。！？]+/)
            .map((x) => x.trim())
            .filter(Boolean)
            .flatMap((x) => x.match(/.{1,36}/gu) || []);
          if (!lines.length || lines.length > 12)
            throw Error("本地模板支持 1 到 12 个分镜，请调整内容");
          scenes = lines.map((s, i) => [
            theme === 6 ? "门|观点一|观点二" : examples[theme][1],
            Array.from(s).slice(0, 9).join(""),
            Array.from(s).slice(9).join(""),
          ]);
        }
      }
      if (dlg.open && btn.isConnected)
        edit({
          id: crypto.randomUUID(),
          name: scenes[0][1],
          theme,
          sec,
          scenes,
        });
    } catch (e) {
      toast(e.message);
      btn.disabled = false;
      btn.textContent = "重新生成";
    }
  };
}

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
      '"></div></div><div class="row controls"><select id="scene"></select><button id="add">＋ 添加分镜</button><button id="less">移除当前镜</button></div><div class="row"><input id="tag" maxlength="36" placeholder="栏目"><input id="title" maxlength="10" placeholder="标题"></div><input style="margin-top:8px" id="desc" maxlength="36" placeholder="补充文案"><div class="bar"><small>保存后可预览完整动画</small><button class="primary" id="save">保存并预览</button></div>',
    640,
  );
  const help = document.createElement("p");
  $("#desc").after(help);
  const draw = () => {
    help.textContent =
      p.theme === 6
        ? "左侧填写 镜头|左名称|右名称|左值|右值，例如 人|甲公司|乙公司|80|20。镜头可填门、楼、人、柱。人数上限各 100。"
        : "";
    frame($("dialog canvas"), p, index * p.sec + 1.6);
  };
  let index = 0;
  const fields = ["#tag", "#title", "#desc"];
  function show(i) {
    index = i;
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
    $("#less").disabled = p.scenes.length === 1;
    $("#add").disabled = p.scenes.length >= 12;
    draw();
  }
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
    p.sec = +$("#len").value;
    if (
      !p.name ||
      p.scenes.some((s) => !s[1].trim()) ||
      p.sec < 2 ||
      !$("#len").checkValidity()
    )
      return toast("请填写名称、所有标题和 2 至 30 的整数秒数");
    saveButton.disabled = true;
    saveButton.textContent = "正在保存…";
    try {
      await prepare();
      if (!saveButton.isConnected || !dlg.open) return;
      p.date = Date.now();
      tab = 0;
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
  '<canvas width="1280" height="720"></canvas><div class="row controls"><button id="play" title="播放或暂停"></button><input type="range" min="0" step=".01" value="0" id="seek" style="flex:1"><small id="clock"></small><button id="full" title="全屏">' +
  icon("maximize") +
  "</button></div>";
function preview(p) {
  dialog(
    p.name,
    player +
      '<div class="bar"><button id="mp4" title="适合手机播放、剪辑和发布">' +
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
  stop = () => {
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
    ...root.querySelectorAll("#mix,#edit,#publish,#share"),
  ];
  function record(button, format) {
    const mimeType =
      format === "mp4"
        ? "video/mp4;codecs=avc1.42001f" + (output ? ",mp4a.40.2" : "")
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
        videoBitsPerSecond: 6000000,
      });
      rec.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      rec.onerror = fail;
      rec.onstop = () => {
        if (failed) return;
        if (!chunks.length) return fail();
        const a = document.createElement("a");
        a.href = URL.createObjectURL(
          new Blob(chunks, { type: "video/" + format }),
        );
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
      button.textContent = "导出中，请保持页面可见";
      toggle(true);
    } catch {
      fail();
    }
  }
  mp4.onclick = () => record(mp4, "mp4");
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
  if (location.pathname.startsWith("/watch/")) {
    document.body.className = "watch";
    const p = await api(location.pathname.slice(1).replace("watch/", "page/"));
    if (!p) {
      main.textContent = "该作品已下线或不存在";
      return;
    }
    main.innerHTML = '<h2 class="bar">' + esc(p.name) + "</h2>" + player;
    playback(p, main);
    return;
  }
  state = await api("state");
  config = { base: state.base, model: state.model, key: "" };
  items = state.projects || initial();
  const added = featured().filter((p) => !items.some((x) => x.id === p.id));
  if (added.length) {
    items.unshift(...added);
    await api("save", { projects: items });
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
  $("#settings").onclick = settings;
  render();
}
window.onunhandledrejection = (e) => toast(e.reason.message);
init();
