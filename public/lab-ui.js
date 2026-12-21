// The lab is a preview, not an AI project. Imported geometry is stored in the chosen shot.
function labProject() {
  const scenes = [
    ["陀螺仪", "精密陀螺仪", "", "环绕"],
    ["连锁碰撞", "刚体传递", "", "侧移"],
    ["集成电路", "信号流动", "", "推近"],
  ];
  return {
    name: "镜头实验室",
    theme: 9,
    director: { seed: 37061 },
    sec: 6,
    times: [6, 6, 6],
    scenes,
    sound: { voice: "", music: "" },
    subtitles: false,
  };
}
function previewLab() {
  const p = labProject();
  if (!MotionLab.available)
    return toast("当前浏览器未能启动 WebGPU 或 WebGL 2，请启用硬件加速。");
  dialog(
    "镜头实验室",
    player +
      '<div class="row cutstrip"></div><p id="tech"></p><div class="bar"><button id="mp4">导出 MP4</button><button id="export">导出 WebM</button><button class="primary" id="tryImport">试载乐吾乐方案</button></div><small>试载只在本页预览。要保存到影片，请在编辑分镜中导入。</small>',
    850,
  );
  const strip = dlg.querySelector(".cutstrip");
  const tech = $("#tech");
  const descriptions = [
    "Blender 机械模型 · PBR 金属材质 · GSAP 运镜 · " + MotionLab.backend,
    "Rapier 刚体模拟 · 每秒 120 次物理计算 · " + MotionLab.backend,
    "乐吾乐 Meta2D 核心图元 · GSAP 信号动画",
  ];
  function run() {
    stop();
    strip.replaceChildren();
    p.scenes.forEach(([kind], i) => {
      const btn = document.createElement("button");
      btn.textContent = p.models?.[kind]?.kind || kind;
      btn.onclick = () => {
        const seek = $("#seek");
        if (seek.disabled) return;
        seek.value = 6 * i + 0.85;
        seek.dispatchEvent(new Event("input"));
        $("#play").click();
      };
      strip.append(btn);
    });
    playback(p, dlg);
  }
  p.onShot = (i) => {
    if (tech.textContent !== descriptions[i])
      tech.textContent = descriptions[i];
  };
  $("#tryImport").onclick = () =>
    readProject(async (asset, name) => {
      if (!tech.isConnected || !dlg.open || $("#seek").disabled) return;
      p.models ??= {};
      const old = p.scenes.findIndex(
        (row) => p.models[row[0]]?.kind === asset.kind,
      );
      const i = old < 0 ? p.scenes.length : old;
      if (old >= 0) delete p.models[p.scenes[i][0]];
      p.models[name] = asset;
      p.scenes[i] = [name, "乐吾乐方案", "", "推近"];
      p.times[i] = 6;
      descriptions[i] =
        asset.kind +
        " · 载入 " +
        asset.nodes.length +
        " 个基础图元，跳过 " +
        asset.skipped +
        " 个不支持的节点";
      run();
      strip.children[i].click();
    });
  run();
}
function readProject(receive) {
  const file = document.createElement("input");
  file.type = "file";
  file.accept = ".l3d,.json";
  file.onchange = async () => {
    try {
      const src = file.files[0];
      if (!src) return;
      if (src.size > 8 * 1024 * 1024)
        throw Error("仅支持 8 MB 以内的 JSON 方案");
      const asset = LeScene.parse(
        JSON.parse((await src.text()).replace(/^\ufeff/, "")),
      );
      const key = LeScene.key(asset);
      const hash = new Uint8Array(
        await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key)),
      );
      await receive(
        asset,
        asset.kind +
          "·" +
          Array.from(hash.slice(0, 5), (v) =>
            v.toString(16).padStart(2, "0"),
          ).join(""),
      );
    } catch (e) {
      toast(
        e instanceof SyntaxError
          ? "无法读取，请导入 JSON 格式的方案"
          : e.message,
      );
    }
  };
  file.click();
}
function importIntoShot(p) {
  const tag = $("#tag");
  const b = document.createElement("button");
  b.id = "loadScene";
  b.textContent = "导入乐吾乐 .l3d / 2D JSON";
  b.onclick = () =>
    readProject((asset, name) => {
      if (!tag.isConnected || !dlg.open) return;
      const index = $("#scene").selectedIndex;
      if (p.scenes.some((s, i) => s[0] === name && i !== index))
        throw Error("其他镜头已使用这个场景");
      if (asset.kind === "乐吾乐3D" && !MotionLab.available)
        throw Error("当前设备未能初始化三维引擎");
      p.models ??= {};
      p.models[name] = asset;
      if (!Array.from(tag.options).some((o) => o.value === name))
        tag.add(new Option(name, name));
      tag.value = name;
      tag.dispatchEvent(new Event("input"));
      toast(
        "已导入 " +
          asset.nodes.length +
          " 个图元，跳过 " +
          asset.skipped +
          " 个节点。仅保留首场景静态几何。",
      );
    });
  tag.parentNode.after(b);
}
async function compareShots(project, host) {
  const queue = [];
  for (const film of [
    project,
    ...items.filter((x) => x.id !== project.id && x.director),
  ]) {
    for (let i = 0; i < film.scenes.length && queue.length < 100; i++)
      queue.push({ film, i });
  }
  if (queue.length < 2) return toast("至少需要两个分镜");
  const canvas = document.createElement("canvas");
  canvas.width = 320;
  canvas.height = 180;
  const frames = [];
  host.replaceChildren();
  for (const { film, i } of queue) {
    if (!host.isConnected || !dlg.open) return;
    host.textContent =
      "提取无字幕关键帧 " + (frames.length + 1) + " / " + queue.length;
    frame(
      canvas,
      { ...film, subtitles: false },
      shotStart(film, i) + (film.times?.[i] || film.sec) * 0.54,
    );
    frames.push(canvas.toDataURL("image/jpeg", 0.88).split(",")[1]);
    await new Promise(requestAnimationFrame);
  }
  host.textContent = "CLIP 正在本机比对 " + frames.length + " 个镜头…";
  const pairs = await api("compare", { frames, limit: project.scenes.length });
  host.textContent = "按画面相似度排序 · 余弦值越高越相似，仅供复核";
  for (const [score, i, j] of pairs) {
    const row = document.createElement("div");
    row.className = "pair";
    for (const k of [j, i]) {
      const item = queue[k],
        box = document.createElement("div"),
        image = new Image();
      image.src = "data:image/jpeg;base64," + frames[k];
      box.append(
        image,
        document.createTextNode(item.film.name + " · 镜头 " + (item.i + 1)),
      );
      row.append(box);
    }
    const value = document.createElement("b");
    value.textContent = score.toFixed(3);
    row.append(value);
    host.append(row);
  }
}
function comparisonPanel(p) {
  const button = document.createElement("button"),
    panel = document.createElement("section");
  button.id = "compare";
  button.textContent = "检查相似画面";
  button.title = "本机 CLIP 比对当前作品和作品库中的最多 100 个关键帧";
  panel.className = "comparison";
  button.onclick = async () => {
    if ($("#seek").disabled) return;
    if (panel.childElementCount) {
      panel.hidden = !panel.hidden;
      return;
    }
    if ($("#play svg.lucide-pause")) $("#play").click();
    button.disabled = true;
    try {
      await compareShots(p, panel);
    } catch (e) {
      panel.textContent = e.message;
    } finally {
      button.disabled = false;
    }
  };
  dlg.append(button, panel);
}
