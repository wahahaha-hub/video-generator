const jobLabels = {
  queued: "排队中", running: "生成中", cancelled: "已取消",
  failed: "生成失败", done: "已完成",
};
let jobRows = [], jobRevision = 0, pollTimer;
const jobForms = new Map();
const isActiveJob = j => j.status === "running" || j.status === "queued";
const jobModel = j => ({ astra: "GPT-6.3 Astra", local: "Qwen3" })[j.engine] || j.engine.toUpperCase();

function initJobs() {
  pollJobs();
  window.addEventListener("focus", pollJobs);
}
async function pollJobs() {
    clearTimeout(pollTimer);
    try {
      await refreshJobs();
    } catch {
      $("#listNotice")?.replaceChildren("连接中断，正在重试…");
      $("#jobNotice")?.replaceChildren("连接中断，正在重试…");
    } finally {
      clearTimeout(pollTimer);
      pollTimer = setTimeout(pollJobs, jobRows.some(isActiveJob) || $("#jobList") ? 1300 : 8000);
    }

}
async function refreshJobs() {
  const rev = ++jobRevision;
  const rows = await api("jobs");
  if (rev !== jobRevision) return;
  const missing = rows.filter(j => j.status === "done" && !items.some(p => p.id === j.id));
  if (missing.length) {
    const fresh = await api("state");
    if (rev !== jobRevision) return;
    state = fresh;
    const added = fresh.projects.filter(p => !items.some(x => x.id === p.id));
    items = [...added.map(scheduleCredits), ...items];
    if (added.length) {
      const idea = $("#prompt")?.value, search = $("#find")?.value;
      const sort = $("#sort")?.selectedIndex;
      render();
      if ($("#prompt")) $("#prompt").value = idea || "";
      if ($("#sort")) $("#sort").selectedIndex = sort || 0;
      if (search) $("#find").value = search;
      cards();
      if (!dlg.open) toast("已保存草稿 · " + added[0].name);
    }
  }
  for (const id of jobForms.keys()) {
    if (!rows.some(j => j.id === id && j.status !== "done")) jobForms.delete(id);
  }
  jobRows = rows;
  paintJobs();
}
function trackJob(job, open, fields) {
  jobForms.set(job.id, fields);
  jobRevision++;
  jobRows = [job, ...jobRows.filter(j => j.id !== job.id)];
  if (open) showJob(job);
  else paintJobs();
  pollJobs();
}
function showJobs() {
  dlg.close();
  if (!$("#jobList")) $("#jobs").click();
}
function showJob(job) {
  dialog("任务进度", '<section id="processing"><div id="jobDetails"></div><small id="jobNotice"></small></section>', 620);
  $("#processing").dataset.id = job.id;
  paintJobs();
}
function updateJobCount() {
  if (!$("#jobCount")) return;
  const count = jobRows.filter(isActiveJob).length;
  $("#jobCount").hidden = !count;
  $("#jobCount").textContent = String(count);
}

function paintJobs() {
  updateJobCount();
  $("#listNotice")?.replaceChildren("");
  if ($("#jobList")) cards();
  if (dlg.open && $("#jobDetails")) {
    $("#jobNotice")?.replaceChildren("");
    paintJobRows($("#jobDetails"), false);
  }
}
function paintJobRows(root, list) {
  const selected = $("#processing")?.dataset.id;
  const query = list ? $("#find").value.trim().toLowerCase() : "";
  const rows = list
    ? jobRows.filter(j => j.topic.toLowerCase().includes(query))
    : jobRows.filter(j => j.id === selected);
  if (list && $("#sort").selectedIndex) rows.sort((a, b) => b.seconds - a.seconds);
  const html = rows.map(j => {
    const active = isActiveJob(j);
    const failed = j.status === "failed";
    const progress = (j.status === "running" || failed) && j.stage ? j.stage + " / 6 · " : "";
    const operation = failed ? j.operation : active ? j.message : "";
    const meta = jobModel(j) + " · " + j.seconds + " 秒 · " +
      new Date(j.created).toLocaleString("zh-CN", { hour12: false });
    const name = '<b>' + esc(j.topic) + '</b><small>' + esc(meta) + '</small>';
    if (list)
      return '<button class="jobRow" data-job="' + j.id + '"><span>' + name +
        (operation ? '<small class="jobOperation">' + esc(operation) + '</small>' : "") +
        '</span><span>' + progress + jobLabels[j.status] + '</span></button>';
    return '<div class="jobInfo">' + name + '</div><p id="stepName">' +
      progress + jobLabels[j.status] + '　' + esc(operation || (j.status === "done" ? j.message : "")) +
      '</p><progress max="6" value="' + (active ? Math.max(0, j.stage - 0.5) : j.stage) +
      '"></progress><p>' + esc(j.outline || "") + '</p>' +
      (j.status === "failed" ? '<p id="failure" role="alert">' + esc(j.message) + '</p>' : "") +
      (active ? '<p>可关闭窗口或浏览器，保持本地服务运行即可。完成后自动保存草稿。</p>' : "") +
      '<div class="row jobActions"><button id="allJobs">全部任务</button>' +
      (active ? '<button id="cancelJob">取消生成</button><button class="primary" id="hideJob">后台运行</button>'
        : '<button id="removeJob">删除任务</button>' +
          (j.status === "done" ? '<button id="openJob" class="primary">查看作品</button>'
            : '<button id="reviseJob">重新填写</button>')) + '</div>';
  }).join("") || (query ? "<p>没有匹配的任务</p>" : "<p>暂无生成任务</p>");
  if (root.jobHTML === html) return;
  root.jobHTML = html;
  root.innerHTML = html;
  for (const btn of root.querySelectorAll("[data-job]"))
    btn.onclick = () => showJob(jobRows.find(j => j.id === btn.dataset.job));
  if (list || !rows.length) return;
  const j = rows[0];
  $("#allJobs").onclick = showJobs;
  async function act(action) {
    if (!confirm(action === "cancel" ? "确定取消生成？已生成的文件会保留到删除任务时。" : "确定删除任务及其未被引用的缓存文件？已保存的作品和仍在使用的文件会保留。")) return;
    const panel = root;
    try {
      await api("jobs/action", { id: j.id, action });
      if (panel.isConnected && dlg.open && action === "remove") showJobs();
      await refreshJobs();
    } catch (e) { toast(e.message); }
  }
  if ($("#cancelJob")) $("#cancelJob").onclick = () => act("cancel");
  if ($("#removeJob")) $("#removeJob").onclick = () => act("remove");
  if ($("#hideJob")) $("#hideJob").onclick = () => dlg.close();
  if ($("#reviseJob")) $("#reviseJob").onclick = () => {
    create(j.topic, false, true);
    for (const [id, value] of jobForms.get(j.id) || []) $("#" + id).value = value;
    $("#engine").value = j.engine;
    $("#engine").onchange();
    $("#seconds").value = String(j.seconds);
    $("#seconds").dispatchEvent(new Event("change"));
  };
  if ($("#openJob")) {
    const open = () => {
      const p = items.find(x => x.id === j.id);
      if (!p) return toast("未找到草稿，请刷新页面");
      pub = false;
      tab = 0;
      render();
      preview(p);
    };
    $("#openJob").onclick = open;
    if (root.wasActive) open();
  }
  root.wasActive = isActiveJob(j);
}
