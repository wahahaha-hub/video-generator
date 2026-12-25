const assert = require("node:assert/strict");
const fs = require("node:fs");
const lib = require("./library.cjs");
const V = require("./public/visuals.js");
async function test() {
  const p = {
    id: "one",
    name: "初稿",
    director: { model: "local" },
    theme: 9,
    scenes: [["原子", "原子", "电子云", "环绕"]],
    sound: { music: "/score1.mp3" },
  };
  const db = { projects: [p], pages: {}, owners: {} };
  const second = { ...structuredClone(p), id: "two" };
  assert.throws(() => lib.check(db, second), /素材/);
  const local = require("./director.cjs");
  const previous = local.illustrate;
  const art = {
    subject: "能级跃迁",
    layers: ["M100 150 L250 200", "M460 100 L500 90", "M500 80 L500 240"],
  };
  local.illustrate = async () => [art];
  try {
    second.sound.music = "";
    const steps = [];
    const generated = await lib.allocate(db, second, undefined, msg => steps.push(msg));
    assert.match(steps[0], /等待模型重绘第 1 镜 · 第 1\/1 批/);
    assert.match(steps[1], /校验第 1 镜的重绘结果/);
    assert.equal(generated.scenes[0][0], "原创·能级跃迁");
    assert.equal(lib.check(db, generated).length, 2);
    V.arrange(generated);
    assert.ok(generated.artwork[generated.scenes[0][0]]);
    const duplicate = structuredClone(generated);
    duplicate.id = "three";
    duplicate.scenes[0][0] = "原创·改名";
    duplicate.artwork = {
      "原创·改名": {
        subject: "改名",
        layers: art.layers
          .slice()
          .reverse()
          .map((x) => x.replaceAll(" ", ",")),
      },
    };
    assert.throws(
      () => lib.check({ ...db, projects: [generated] }, duplicate),
      /素材/,
    );
    assert.deepEqual(lib.check(db, p), [
      "visual:原子",
      lib.fingerprint(p.sound.music),
    ]);
    for (const key of lib.check(db, p)) db.owners[key] = p.id;
    const reloaded = JSON.parse(JSON.stringify({ ...db, projects: [] }));
    assert.throws(() => lib.check(reloaded, { ...p, id: "four" }), /素材/);
    const sound = require("./sound.cjs");
    const audio = fs.readFileSync("public/score1.mp3");
    const req = require("node:stream").Readable.from([audio]);
    req.headers = { "content-length": String(audio.length) };
    const upload = await sound.upload(req);
    try {
      assert.throws(
        () =>
          lib.check(db, { ...generated, sound: { music: "/audio/" + upload } }),
        /音频/,
      );
    } finally {
      fs.unlinkSync(sound.cache + upload);
    }
    assert.throws(
      () =>
        lib.check({ projects: [], pages: { one: p } }, { ...p, id: "clone" }),
      /素材/,
    );
    console.log("跨片、复制重绘、改名上传、已发布快照和历史占用检查通过");
  } finally {
    local.illustrate = previous;
  }
}
test().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
