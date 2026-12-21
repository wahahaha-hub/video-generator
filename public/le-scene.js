// Read only primitive shape data from Le5le documents. Never load project scripts or external assets.
const LeScene = (() => {
  const bounded = (v, def = 0) =>
    Number.isFinite(v) && Math.abs(v) < 1e6 ? v : def;
  const rgb = (s, def) => {
    if (typeof s !== "string") return def;
    if (/^#[0-9a-f]{6}$/i.test(s)) return s.toLowerCase();
    const m = s.match(/^rgba?\(\s*(\d+),\s*(\d+),\s*(\d+)/);
    return m
      ? "#" +
          m
            .slice(1)
            .map((n) => Math.min(+n, 255).toString(16).padStart(2, "0"))
            .join("")
      : def;
  };
  const unit = (v, d) => Math.min(1, Math.max(0, bounded(v, d)));
  const xyz = (p, k, d) =>
    ["X", "Y", "Z"].map((axis) => bounded(p[k + axis], d));
  function parse(document) {
    const scene = document?.scenes?.[0],
      source = scene?.nodes || document?.pens;
    if (!Array.isArray(source) || source.length > 5000)
      throw Error("请提供含基础图元的乐吾乐 .l3d 或 Meta2D JSON 文件");
    const nodes = [];
    for (const p of source) {
      if (
        !p ||
        p.enabled === false ||
        p.visible === false ||
        p.visibility === 0
      )
        continue;
      if (scene) {
        const type = p.__initOption?.type;
        if (!["sphere", "box", "plane"].includes(type)) continue;
        const mat =
          scene.materials?.[String(p.material).replace(/^id:/, "")] || {};
        const position = xyz(p, "customPosition", 0);
        const offset = xyz(p, "offsetPosition", 0);
        const scale = xyz(p, "scaling", 1).map((v, i) =>
          Math.max(0.001, Math.abs(v * bounded(p.size?.["xyz"[i]], 1))),
        );
        const rotation = xyz(p, "customRotation", 0).map(
          (n) => (n * Math.PI) / 180,
        );
        nodes.push({
          type,
          position: position.map(
            (v, i) => (v + offset[i]) * (i === 2 ? -1 : 1),
          ),
          scale,
          rotation,
          color: rgb(mat.albedoColor, "#94c4db"),
          metalness: unit(mat.metallic, 0.45),
          roughness: unit(mat.roughness, 0.36),
        });
      } else {
        const type = p.name || p.type;
        if (
          !["rectangle", "circle", "diamond", "hexagon", "square"].includes(
            type,
          )
        )
          continue;
        const width = bounded(p.width),
          height = bounded(p.height);
        if (width <= 0 || height <= 0) continue;
        nodes.push({
          type,
          x: bounded(p.x),
          y: bounded(p.y),
          width,
          height,
          color: rgb(p.color, "#9ddcf0"),
          fill: rgb(p.background, "#193f57"),
          angle: bounded(p.rotate),
        });
      }
    }
    if (!nodes.length || nodes.length > 160)
      throw Error("仅支持 1 至 160 个基础图元。请检查格式和场景内容。");
    return {
      kind: scene ? "乐吾乐3D" : "乐吾乐2D",
      nodes,
      skipped: source.length - nodes.length,
    };
  }
  function key(asset) {
    const dim = asset?.kind === "乐吾乐3D" ? 3 : 2;
    if (
      !Array.isArray(asset?.nodes) ||
      asset.nodes.length < 1 ||
      asset.nodes.length > 160
    )
      throw Error("无效的乐吾乐场景");
    const parts = asset.nodes.map((n) => {
      if (
        dim === 3 &&
        (![n.position, n.rotation, n.scale].every(
          (v) => Array.isArray(v) && v.length === 3,
        ) ||
          ![n.metalness, n.roughness].every(
            (v) => Number.isFinite(v) && v >= 0 && v <= 1,
          ))
      )
        throw Error("无效的空间变换或材质");
      if (
        !/^#[0-9a-f]{6}$/i.test(n.color) ||
        (dim === 2 && !/^#[0-9a-f]{6}$/i.test(n.fill))
      )
        throw Error("颜色无效");
      const coords =
        dim === 3
          ? [...n.position, ...n.scale, ...n.rotation]
          : [n.x, n.y, n.width, n.height, n.angle];
      const types =
        dim === 3
          ? ["box", "sphere", "plane"]
          : ["rectangle", "square", "circle", "hexagon", "diamond"];
      if (
        !types.includes(n.type) ||
        coords.length !== (dim === 3 ? 9 : 5) ||
        !coords.every((v) => Number.isFinite(v) && Math.abs(v) <= 1e7)
      )
        throw Error("场景坐标或图元无效");
      return JSON.stringify([n.type, ...coords]);
    });
    return parts.sort().join("|");
  }
  return { parse, key };
})();
if (typeof module !== "undefined") module.exports = LeScene;
