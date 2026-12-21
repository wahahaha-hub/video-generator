const { buildSync } = require("esbuild");
module.exports = function engineBundle() {
  return buildSync({
    entryPoints: ["engine/lab.js"],
    target: "es2022",
    bundle: true,
    minify: true,
    write: false,
    legalComments: "inline",
    banner: {
      js: ["engine/META2D-LICENSE.txt", "node_modules/three-next/LICENSE"]
        .map((file) => "/*!\n" + require("node:fs").readFileSync(file, "utf8") + "\n*/")
        .join("\n"),
    },
    alias: { three: "three-next" },
  }).outputFiles[0].contents;
};
if (require.main === module)
  console.log("Engine bytes:", module.exports().length);
