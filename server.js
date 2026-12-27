const http = require("node:http"),
  fs = require("node:fs"),
  crypto = require("node:crypto");
process.loadEnvFile && fs.existsSync(".env") && process.loadEnvFile();
const env = process.env,
  file = env.DATA_FILE || "data.json";
const db = fs.existsSync(file)
  ? JSON.parse(fs.readFileSync(file, "utf8"))
  : { projects: null, pages: {} };
const save = () => fs.writeFileSync(file, JSON.stringify(db));
if (db.projects === null) {
  db.projects = require("./examples.json").map((draft, index) => ({
    ...draft,
    id: crypto.randomUUID(),
    date: Date.now() - index * 60000,
  }));
  save();
}
const token = crypto.randomUUID();
const sound = require("./sound.cjs");
const director = require("./director.cjs");
const research = require("./research.cjs");
let researching = false;
const Visuals = require("./public/visuals.js");
const library = require("./library.cjs");
function usage() {
  const visualOwners = {};
  for (const [k, owner] of Object.entries(db.owners || {}))
    if (k.startsWith("visual:")) visualOwners[k.slice(7)] = owner;
  for (const record of db.projects)
    if (!record.director && record.theme === 6) {
      for (const row of record.scenes) {
        const subject = { 门: "拱门", 楼: "立楼", 柱: "立楼", 人: "人群" }[
          row[0].split("|")[0]
        ];
        if (subject) visualOwners[subject] = record.id;
      }
    }
  const occupiedMusic = [0, 1, 2, 3].map((i) => {
    const path = "/score" + i + ".mp3",
      owner = db.owners?.[library.fingerprint(path)];
    return [
      ...new Set(
        [...db.projects, ...Object.values(db.pages)]
          .filter((p) => library.musicOf(p) === path)
          .map((p) => p.id)
          .concat(owner ? [owner] : []),
      ),
    ];
  });
  return { visualOwners, occupiedMusic };
}
function saveProject(d) {
  if (!Array.isArray(d.projects) || !d.projects[0]?.id)
    throw Error("缺少作品");
  const latest = d.projects[0];
  for (const p of [latest, d.publish])
    if (p?.director && !Visuals.valid(p.scenes))
      throw Error("分镜素材重复，请换用未使用的画面");
  if (d.publish && d.publish.id !== latest.id)
    throw Error("发布版本与草稿不匹配");
  if (
    d.publish &&
    Boolean(d.publish.director) !== Boolean(latest.director)
  )
    throw Error("发布类型不匹配");
  const old = db.projects.find((x) => x.id === latest.id);
  if (!latest.director && (!old || old.director))
    throw Error("新影片必须由 AI 生成");
  const claims = [
    ...library.check(db, latest),
    ...library.check(db, d.publish),
  ];
  if (old?.director) {
    const prev = Visuals.arrange(structuredClone(old));
    for (const row of prev.scenes)
      claims.push(...library.keys(prev, row));
    for (const url of [prev.sound?.music, prev.sound?.voice])
      if (url) claims.push(library.fingerprint(url));
  }
  db.owners ??= {};
  for (const key of claims) db.owners[key] ??= latest.id;
  db.projects = [
    latest,
    ...(db.projects || []).filter((x) => x.id !== latest.id),
  ];
  if (d.publish) db.pages[d.publish.id] = d.publish;
  if (d.offline) delete db.pages[d.offline];
  save();
  return usage();
}
const jobs = require("./jobs.cjs")(db, save, saveProject);
const visualsBundle = require("./engine/bundle.cjs")();
const compare = require("./engine/compare.cjs");
const assets = {
  "/timing.js": "public/timing.js",
  "/jobs.js": "public/jobs.js",
  "/impeller.glb": "public/impeller.glb",
  "/gyro.glb": "public/gyro.glb",
  "/le-scene.js": "public/le-scene.js",
  "/lab-ui.js": "public/lab-ui.js",
  "/visuals.js": "public/visuals.js",
  "/master.js": "public/master.js",
  "/mux.js": "node_modules/mp4-muxer/build/mp4-muxer.js",
  "/workflow.js": "public/workflow.js",
  "/cinema.js": "public/cinema.js",
  "/sound.js": "public/sound.js",
  ...Object.fromEntries(
    [0, 1, 2, 3].map((i) => [
      "/score" + i + ".mp3",
      "public/score" + i + ".mp3",
    ]),
  ),
  "/features.js": "public/features.js",
  "/three.js": "node_modules/three/build/three.min.js",
  "/studio.js": "public/studio.js",
  ...Object.fromEntries(
    [0, 1, 2].map((i) => ["/voice" + i + ".mp3", "public/voice" + i + ".mp3"]),
  ),
  "/": "public/index.html",
  "/app.js": "public/app.js",
  "/style.css": "public/style.css",
  "/film.js": "public/film.js",
  "/icons.js": "node_modules/lucide/dist/umd/lucide.min.js",
  "/hero.svg": "public/hero.svg",
};
http
  .createServer(async (req, res) => {
    const path = req.url.split("?")[0];
    if (path === "/engine-bundle.js") {
      res.setHeader("Content-Type", "text/javascript;charset=utf-8");
      return res.end(visualsBundle);
    }
    const json = (data, status = 200) => {
      res.writeHead(status, {
        "Content-Type": "application/json;charset=utf-8",
        "Cache-Control": "no-store",
      });
      res.end(JSON.stringify(data));
    };
    try {
      const watch = /^\/watch\/[a-f0-9-]{36}$/.test(path);
      const local =
        ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(
          req.socket.remoteAddress,
        ) && /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host);
      if (
        watch ||
        (Object.hasOwn(assets, path) && path !== "/") ||
        (local && Object.hasOwn(assets, path))
      ) {
        const f = watch ? assets["/"] : assets[path];
        res.setHeader(
          "Content-Type",
          {
            glb: "model/gltf-binary",
            html: "text/html",
            js: "text/javascript",
            mp3: "audio/mpeg",
            svg: "image/svg+xml",
            css: "text/css",
          }[f.split(".").pop()] + ";charset=utf-8",
        );
        return res.end(fs.readFileSync(f));
      }
      if (/^\/page\/[a-f0-9-]{36}$/.test(path))
        return json(db.pages[path.slice(6)] || null);
      if (/^\/audio\/[a-f0-9-]{36,64}\.(mp3|wav)$/.test(path)) {
        const name = path.slice(7),
          file = sound.cache + name;
        if (
          !fs.existsSync(file) ||
          (!local &&
            !Object.values(db.pages).some(
              (p) => p.sound?.voice === path || p.sound?.music === path,
            ))
        )
          return json(null, 404);
        res.setHeader(
          "Content-Type",
          name.endsWith(".wav") ? "audio/wav" : "audio/mpeg",
        );
        res.setHeader("X-Content-Type-Options", "nosniff");
        res.setHeader("Content-Length", fs.statSync(file).size);
        fs.createReadStream(file)
          .on("error", () => res.destroy())
          .pipe(res);
        return;
      }
      if (!local) return json("仅支持本机管理", 403);
      if (path === "/jobs" && req.method === "GET") return json(jobs.list());
      if (path === "/state")
        return json({
          projects: db.projects,
          ...usage(),
          sound: sound.ready,
          token,
          online: { model: research.model, installed: !!research.binary() },
          model: director.name,
          ready: director.ready(),
        });
      if (req.method !== "POST" || req.headers["x-token"] !== token)
        return json("请刷新页面", 403);
      if (path === "/upload") return json(await sound.upload(req));
      req.setEncoding("utf8");
      let body = "";
      for await (const part of req) {
        body += part;
        if (body.length > (path === "/compare" ? 12500000 : 2000000))
          throw Error("数据过大");
      }
      const d = JSON.parse(body);
      if (path === "/jobs") return json(jobs.submit(d));
      if (path === "/jobs/action") return json(jobs.action(d));
      if (path === "/compare") return json(await compare.compare(d));
      if (path === "/research") {
        if (researching) return json("已有影片正在联网生成，请稍后再试", 409);
        researching = true;
        const controller = new AbortController();
        res.on("close", () => controller.abort());
        res.writeHead(200, {
          "Content-Type": "application/x-ndjson;charset=utf-8",
          "Cache-Control": "no-store",
        });
        const send = (event) => {
          if (!res.destroyed) res.write(JSON.stringify(event) + "\n");
        };
        try {
          send({ searches: 0, links: 0 });
          const plan = await research.online(d, controller.signal, send);
          send({ plan });
        } catch (e) {
          send({ error: e.message });
        } finally {
          researching = false;
          res.end();
        }
        return;
      }
      if (path === "/allocate") {
        const ctl = new AbortController();
        res.on("close", () => ctl.abort());
        return json(await library.allocate(db, d, ctl.signal));
      }
      if (path === "/speech") return json(await sound.produce(path, d));
      if (path === "/save") return json(saveProject(d));
      if (path === "/generate") {
        const ctl = new AbortController();
        res.on("close", () => ctl.abort());
        return json(await director.direct(d, ctl.signal));
      }
      json(null, 404);
    } catch (e) {
      json(e.message, 400);
    }
  })
  .listen(Number(env.PORT || 3210), env.HOST || "127.0.0.1", () =>
    console.log("http://localhost:" + (env.PORT || 3210)),
  );
