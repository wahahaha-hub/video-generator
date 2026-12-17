const scores = ["微光 · 科普", "脉冲 · 科技", "远山 · 舒缓", "午后 · 轻快"];
function soundSettings(p) {
  const i = voiced(p),
    demo = p.theme < 6 && p.name === examples[p.theme][0];
  return (
    p.sound || {
      sid: i < 0 ? 0 : [5, 62, 8][i],
      speed: 1,
      voice: i < 0 ? "" : "/voice" + i + ".mp3",
      music: demo
        ? "/score" + [2, 1, 3, 2, 0, 3][p.theme] + ".mp3"
        : i < 0
          ? ""
          : "/score" + [0, 1, 3][i] + ".mp3",
      level: 36,
      gain: 92,
      duck: true,
      fade: true,
    }
  );
}
function soundtrack(p) {
  const settings = soundSettings(p),
    total = duration(p);
  if (!settings.music && !settings.voice) return null;
  const context = new AudioContext(),
    output = context.createMediaStreamDestination();
  const bus = context.createDynamicsCompressor();
  bus.threshold.value = -5;
  bus.ratio.value = 8;
  bus.connect(output);
  bus.connect(context.destination);
  const load = async (url) => {
    if (!url) return null;
    if (
      !/^\/(?:score[0-3]\.mp3|voice[0-2]\.mp3|audio\/[a-f0-9-]+\.(?:mp3|wav))$/.test(
        url,
      )
    )
      throw Error("音频路径无效");
    const r = await fetch(url);
    if (!r.ok) throw Error("找不到作品音频");
    return context.decodeAudioData(await r.arrayBuffer());
  };
  let nodes = [],
    voice,
    music,
    curve;
  const ready = Promise.all([load(settings.voice), load(settings.music)]).then(
    (buffers) => {
      [voice, music] = buffers;
      const signal = voice?.getChannelData(0);
      curve = new Float32Array(total * 20 + 1);
      let depth = 1;
      for (let i = 0; i < curve.length; i++) {
        const t = i / 20;
        let speaking = false;
        if (signal && settings.duck) {
          for (
            let j = Math.floor(t * voice.sampleRate);
            j < Math.min(signal.length, (t + 0.18) * voice.sampleRate);
            j += 12
          ) {
            if (Math.abs(signal[j]) > 0.037) {
              speaking = true;
              break;
            }
          }
        }
        depth += ((speaking ? 0.27 : 1) - depth) * (speaking ? 0.62 : 0.064);
        const fade = settings.fade
          ? Math.min(1, t / 0.75, (total - t) / 1.2)
          : 1;
        curve[i] = (settings.level / 100) * depth * fade;
      }
    },
  );
  function pause() {
    for (const node of nodes) {
      node.stop();
      node.disconnect();
    }
    nodes = [];
  }
  function play(t) {
    pause();
    context.resume();
    const when = context.currentTime + 0.025;
    function source(buffer, isMusic) {
      if (!buffer || (!isMusic && t >= buffer.duration)) return;
      const node = context.createBufferSource(),
        amp = context.createGain();
      node.buffer = buffer;
      node.loop = isMusic;
      if (isMusic) {
        const points = curve.slice(Math.floor(t * 20));
        if (points.length > 1)
          amp.gain.setValueCurveAtTime(points, when, total - t);
        else amp.gain.value = 0;
      } else amp.gain.value = settings.gain / 100;
      node.connect(amp);
      amp.connect(bus);
      node.start(when, t % buffer.duration, total - t);
      nodes.push(node);
    }
    source(voice, false);
    source(music, true);
  }
  return { context, output, ready, play, pause };
}
function soundEditor(p) {
  const s = structuredClone(soundSettings(p));
  const lines = () =>
    p.scenes.map((scene) => scene[2].trim() || scene[1].trim());
  const fingerprint = () =>
    JSON.stringify([s.sid, s.speed, Number($("#len").value), lines()]);
  let key = fingerprint();
  const pane = document.createElement("section");
  pane.className = "sound";
  pane.innerHTML =
    '<div class="row"><b>声音设计</b><small class="push">旁白和音乐可单独关闭</small></div>' +
    '<div class="row"><div><label>中文旁白</label><select id="speaker"><option value="0">关闭旁白</option>' +
    Array.from(
      { length: 100 },
      (_, i) =>
        '<option value="' +
        (i + 3) +
        '">Kokoro · ' +
        (i < 55 ? "女声 " + (i + 1) : "男声 " + (i - 54)) +
        "</option>",
    ).join("") +
    '</select></div><div><label>语速</label><select id="pace">' +
    [0.85, 0.95, 1, 1.1, 1.2, 1.3]
      .map((x) => '<option value="' + x + '">' + x + " 倍</option>")
      .join("") +
    '</select></div><button id="hear">试听本镜</button></div>' +
    '<label>旁白音量 <output id="gainValue"></output></label><input id="gain" type="range" min="0" max="100">' +
    '<div class="row"><div><label>背景音乐</label><select id="score"><option value="">关闭音乐</option>' +
    scores
      .map((n, i) => '<option value="/score' + i + '.mp3">' + n + "</option>")
      .join("") +
    '</select></div><button id="listen">试听音乐</button><button id="import">导入音频</button></div>' +
    '<input id="song" hidden type="file" accept=".mp3,.wav"><label>音乐音量 <output id="levelValue"></output></label><input id="level" type="range" min="0" max="100">' +
    '<div class="row"><label><input id="duck" type="checkbox"> 旁白时压低音乐</label><label><input id="fade" type="checkbox"> 淡入淡出</label></div>' +
    "<details><summary>本地 AI 作曲 · MusicGen Small</summary><p>模型权重限非商用。生成约 20 秒音乐，自动循环。" +
    (state.sound.music ? "" : "未检测到本地模型或 Python 环境。") +
    '</p><input id="musicPrompt" maxlength="350" value="instrumental documentary, warm piano, gentle synth, soft drums, no vocals"><button id="compose">生成并试听</button></details><small id="status"></small>';
  $("#save").parentNode.before(pane);
  const el = (id) => pane.querySelector("#" + id);
  let audio,
    seq = 0;
  function silence() {
    seq++;
    audio?.pause();
    audio = null;
    el("listen").textContent = "试听音乐";
    el("hear").textContent = "试听本镜";
  }
  stop = silence;
  function listen(file, music) {
    silence();
    if (!file) return;
    const button = el(music ? "listen" : "hear");
    button.textContent = "停止试听";
    audio = new Audio(file);
    audio.volume = (music ? s.level : s.gain) / 100;
    audio.onended = silence;
    audio.play().catch((e) => {
      if (e.name !== "AbortError") {
        silence();
        toast("音频播放失败");
      }
    });
  }
  function add(file, name) {
    el("score").add(new Option(name, file));
    el("score").value = s.music = file;
  }
  if (s.music.startsWith("/audio/")) add(s.music, s.label || "作品配乐");
  for (const [id, prop] of Object.entries({
    speaker: "sid",
    pace: "speed",
    score: "music",
    level: "level",
    gain: "gain",
    duck: "duck",
    fade: "fade",
  })) {
    const input = el(id),
      check = input.type === "checkbox";
    if (check) input.checked = s[prop];
    else input.value = s[prop];
    input.oninput = () => {
      s[prop] = check
        ? input.checked
        : id === "score"
          ? input.value
          : Number(input.value);
      if (el(id + "Value")) {
        el(id + "Value").textContent = s[prop] + "%";
        if (
          audio &&
          el(id === "level" ? "listen" : "hear").textContent === "停止试听"
        )
          audio.volume = s[prop] / 100;
      } else silence();
    };
    if (el(id + "Value")) input.oninput();
  }
  el("listen").onclick = () => {
    if (!s.music) return toast("请先选择音乐");
    if (audio && el("listen").textContent === "停止试听") silence();
    else listen(s.music, true);
  };
  const busy = async (message, task) => {
    silence();
    const ticket = seq;
    el("status").textContent = message;
    const buttons = [el("hear"), el("compose"), el("import"), $("#save")];
    buttons.forEach((b) => (b.disabled = true));
    try {
      await task(() => pane.isConnected && dlg.open && seq === ticket);
    } catch (e) {
      if (pane.isConnected) toast(e.message);
    } finally {
      buttons.forEach((b) => (b.disabled = false));
      el("compose").disabled = !state.sound.music;
      el("status").textContent = "";
    }
  };
  async function speech(texts) {
    if (!state.sound.voice) throw Error("未安装 Kokoro 模型，请参考 README");
    return (
      "/audio/" +
      (await api("speech", {
        lines: texts,
        sec: Number($("#len").value),
        sid: s.sid,
        speed: s.speed,
      }))
    );
  }
  el("hear").onclick = () => {
    if (!s.sid) return toast("请先选择音色");
    if (audio && el("hear").textContent === "停止试听") return silence();
    busy("正在合成本镜旁白…", async (active) => {
      const file = await speech([lines()[$("#scene").selectedIndex]]);
      if (active()) listen(file, false);
    });
  };
  el("compose").disabled = !state.sound.music;
  el("compose").onclick = () =>
    busy("正在本地作曲，可能需要几分钟…", async (active) => {
      const file =
        "/audio/" + (await api("music", { prompt: el("musicPrompt").value }));
      if (active()) {
        add(file, (s.label = "MusicGen · 非商用"));
        listen(file, true);
      }
    });
  el("import").onclick = () => el("song").click();
  el("song").onchange = () =>
    busy("正在导入…", async (active) => {
      const file = el("song").files[0];
      if (!file) return;
      if (file.size > 33554432) throw Error("音频须小于 32 MB");
      const probe = new AudioContext();
      try {
        await probe.decodeAudioData(await file.arrayBuffer());
      } catch {
        throw Error("无法解码这段音频，请更换 MP3 或 WAV 文件");
      } finally {
        await probe.close();
      }
      const res = await fetch("/upload", {
        method: "POST",
        headers: { "X-Token": state.token },
        body: file,
      });
      const name = await res.json();
      if (!res.ok) throw Error(name);
      if (active()) {
        add("/audio/" + name, (s.label = file.name));
        listen(s.music, true);
      }
    });
  return async () => {
    silence();
    if (!s.sid) s.voice = "";
    else if (key !== fingerprint() || !s.voice) {
      const before = fingerprint();
      el("status").textContent = "正在合成全部分镜…";
      try {
        s.voice = await speech(lines());
        key = before;
      } finally {
        el("status").textContent = "";
      }
      if (key !== fingerprint()) throw Error("分镜或语音已修改，请再次保存");
    }
    p.sound = structuredClone(s);
  };
}
