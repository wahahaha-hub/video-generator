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
const assets = {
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
      if (path === "/state")
        return json({
          projects: db.projects,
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
        if (body.length > 2000000) throw Error("数据过大");
      }
      const d = JSON.parse(body);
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
      if (path === "/speech") return json(await sound.produce(path, d));
      if (path === "/save") {
        if (!Array.isArray(d.projects) || !d.projects[0]?.id)
          throw Error("缺少作品");
        const latest = d.projects[0];
        for (const p of [latest, d.publish])
          if (p?.director && !Visuals.valid(p.scenes))
            throw Error("分镜素材重复，请换用未使用的画面");
        db.projects = [
          latest,
          ...(db.projects || []).filter((x) => x.id !== latest.id),
        ];
        if (d.publish) db.pages[d.publish.id] = d.publish;
        if (d.offline) delete db.pages[d.offline];
        save();
        return json(true);
      }
      if (path === "/generate") return json(await director.direct(d));
      json(null, 404);
    } catch (e) {
      json(e.message, 400);
    }
  })
  .listen(Number(env.PORT || 3210), env.HOST || "127.0.0.1", () =>
    console.log("http://localhost:" + (env.PORT || 3210)),
  );
