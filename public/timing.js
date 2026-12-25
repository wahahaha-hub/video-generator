function citations(p) {
  return [
    ...new Set(
      (p.source || "")
        .split(/\r?\n/)
        .map((x) => x.trim().replace(/^资料\s*[/：:]\s*/, ""))
        .filter(Boolean),
    ),
  ];
}
function scheduleCredits(p) {
  const visuals = typeof module === "undefined" ? Visuals : require("./visuals.js");
  visuals.arrange(p);
  if (!p?.director || !p.times || p.endSeconds !== undefined) return p;
  return adjustCredits(p, p.source || "");
}
function adjustCredits(p, source) {
  const old = p.endSeconds || 0;
  p.source = source;
  const rows = citations(p);
  p.endSeconds = rows.length ? Math.min(8, 3 + rows.length) : 0;
  // Preserve the timing of previously synthesized dialogue in older snapshots.
  if (!p.sound?.voice)
    for (let n = old; n < p.endSeconds; n++) {
      const weights = p.times.map((v, i) =>
        v < 4 ? -Infinity : v - p.scenes[i][2].length / 5,
      );
      const j = weights.indexOf(Math.max(...weights));
      if (weights[j] === -Infinity) break;
      p.times[j]--;
    }
  if (!p.sound?.voice)
    for (let n = p.endSeconds; n < old; n++) {
      const min = Math.min(...p.times);
      if (min >= 30) break;
      p.times[p.times.indexOf(min)]++;
    }
  return p;
}
function shotLengths(scenes) {
  const lengths = scenes.map((s) => {
    const len = s[2].replace(/[，。、！？]/g, "").length;
    return (
      len / 3 +
      (s[3] === "俯冲" ? -0.85 : s[3] === "环绕" ? 0.7 : 0) +
      (["折线", "差值", "账本"].includes(s[0]) ? 1.1 : 0)
    );
  });
  const times = scenes.map(() => 4);
  for (let n = 0; n < 2 * scenes.length; n++) {
    const scores = lengths.map((len, i) => len - times[i]);
    times[scores.indexOf(Math.max(...scores))]++;
  }
  return times;
}
function shotStart(p, i) {
  return p.times ? p.times.slice(0, i).reduce((a, b) => a + b, 0) : p.sec * i;
}

if (typeof module !== "undefined") module.exports = { scheduleCredits, shotLengths, shotStart };
