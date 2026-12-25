const fs = require("node:fs");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { setTimeout: delay } = require("node:timers/promises");
const path = require("node:path");
const temp = fs.mkdtempSync(path.join(require("node:os").tmpdir(), "job-media-"));
process.chdir(temp);
const jobs = require("./jobs.cjs");
const sound = require("./sound.cjs");
const library = require("./library.cjs");
const file = () => randomUUID() + ".mp3";
const audio = name => "/audio/" + name;
const exists = name => fs.existsSync(sound.cache + name);
const created = new Set();
function create(name) {
  fs.writeFileSync(sound.cache + name, "test", { flag: "wx" });
  created.add(name);
  return name;
}
async function test() {
  let db = { projects: [], pages: {} }, disk;
  const save = () => { disk = JSON.stringify(db); };
  const setup = () => jobs(db, save, () => assert.fail("unexpected save"));
  const input = {
    engine: "local", manual: "", sid: 0, color: "", soundtrackId: "",
    brief: { topic: "测试缓存", count: 5, theme: 7 },
  };
  const director = require("./director.cjs");
  director.direct = async d => !d.outline ? { title: "测试" } :
    !d.script ? ["解说"] : { scenes: [["星球", "星球", "解说", "推近"]], model: "local" };
  const music = file(), voice = "a".repeat(64) + ".mp3";
  const partial = randomUUID() + ".tmp.mp3";
  library.allocate = async (db, p, signal, report, track) => {
    for (const name of [music, voice, partial]) {
      track(name);
      create(name);
    }
    throw Error("模拟中途失败");
  };
  let service = setup();
  const job = service.submit(input);
  await delay(10);
  assert.equal(job.status, "failed");
  assert.ok([music, voice, partial].every(exists));
  db = JSON.parse(disk);
  const other = { id: randomUUID(), status: "cancelled", files: [voice] };
  db.jobs.push(other);
  const draft = create(file()), published = create(file()), snapshot = create(file());
  const untracked = create(file());
  db.projects.push({ sound: { music: audio(draft) }, live: { sound: { voice: audio(snapshot) } } });
  db.pages.page = { sound: { voice: audio(published) } };
  db.jobs[0].files.push(draft, published, snapshot, "../unrelated.mp3");
  service = setup();
  service.action({ id: job.id, action: "remove" });
  assert.ok(!exists(music) && !exists(partial));
  assert.ok([draft, published, snapshot, voice, untracked].every(exists));
  service.action({ id: other.id, action: "remove" });
  assert.ok(!exists(voice));
  assert.ok([draft, published, snapshot, untracked].every(exists));
  console.log("任务文件保留、重启、按任务删除和共享引用保护通过");
}
test().finally(() => {
  for (const name of created) if (exists(name)) fs.unlinkSync(sound.cache + name);
  fs.rmdirSync(sound.cache);
  process.chdir(__dirname);
  fs.rmdirSync(temp);
});
