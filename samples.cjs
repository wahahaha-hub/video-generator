const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const demos = require("node:vm").runInNewContext(
  fs.readFileSync("public/features.js", "utf8") + ";featured()",
  { Date },
);
for (const [i, p] of demos.entries()) {
  const input = JSON.stringify({
    lines: p.scenes.map((s) => s[2]),
    sid: [5, 62, 8][i],
    speed: 1,
    sec: 6,
  });
  execFileSync(process.execPath, ["voice.cjs", "public/voice" + i + ".mp3"], {
    input,
    stdio: ["pipe", "inherit", "inherit"],
  });
  console.log("Ready", i);
}
