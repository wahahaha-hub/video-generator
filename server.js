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
const token = crypto.randomUUID();
const sound = require("./sound.cjs");
const assets = {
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
          model: env.MODEL || "gpt-4o-mini",
          ready: !!env.API_KEY,
          base: env.BASE_URL || "https://api.openai.com/v1",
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
      if (path === "/speech" || path === "/music")
        return json(await sound.produce(path, d));
      if (path === "/save") {
        db.projects = d.projects;
        if (d.publish) db.pages[d.publish.id] = d.publish;
        if (d.offline) delete db.pages[d.offline];
        save();
        return json(true);
      }
      if (path === "/generate") {
        const key = d.key || env.API_KEY;
        if (
          !key ||
          (!d.key && d.base !== (env.BASE_URL || "https://api.openai.com/v1"))
        )
          throw Error("请配置对应接口的密钥");
        const r = await fetch(d.base.replace(/\/$/, "") + "/chat/completions", {
          method: "POST",
          headers: {
            Authorization: "Bearer " + key,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: d.model,
            messages: [
              {
                role: "system",
                content:
                  "你是短视频导演。仅输出 HTML 分镜，严格生成 " +
                  Number(d.count) +
                  " 个 <section><small>英文栏目名</small><h1>中文短标题</h1><p>具体文案</p></section>。标题最多9字，英文栏目名20字符内，文案最多32字。首屏点题，后续有具体信息和连贯叙事，末屏收束。禁止脚本、样式、其他标签。" +
                  (d.studio
                    ? "用双对象对比叙事。small 改成 镜头|左对象|右对象|左值|右值 。镜头从门、楼、人、柱中选择，门开篇收束，楼展示规模，人展示人数（各为100以内整数），柱比较数量。对象各4字内，数值最多5字符，可含单位。只用用户给出的数字及其推算，禁止编造。无数据时仅用 门|左对象|右对象 。"
                    : ""),
              },
              { role: "user", content: d.prompt },
            ],
          }),
          signal: AbortSignal.timeout(90000),
        });
        if (!r.ok) throw Error("模型接口返回 " + r.status + "，请检查配置");
        return json((await r.json()).choices[0].message.content);
      }
      json(null, 404);
    } catch (e) {
      json(e.message, 400);
    }
  })
  .listen(Number(env.PORT || 3210), env.HOST || "127.0.0.1", () =>
    console.log("http://localhost:" + (env.PORT || 3210)),
  );
