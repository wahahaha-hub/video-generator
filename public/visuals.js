// Both generation and editing identify a shot by its rendered subject, not its camera.
const Visuals = (() => {
  const collections = {
    6: "黄铜发射台 飞轮拆解 质感试片 落球轨道 滚珠钉板 光感开关 编码栅格 拱门 连锁碰撞 陀螺仪 集成电路 立楼 展台 天平 人群 城市 时钟 进度 轨道 网络 汇光 山脊 信号 年轮 路口 沙漏 传动 桥梁 台阶 棋盘",
    7: "昼月 月相 月面 月升 星球 星图 汇光 波动 恒星 轨道 星云 光尺 穿梭 爆发 望远镜 星系 深场 透镜 山脊 日食 引力井 光谱 信号 粒子",
    8: "城市 天平 人群 时钟 进度 年轮 路口 沙漏 传动 桥梁 台阶 棋盘 展台 立楼 拱门 网络 信号 汇光 山脊 穿梭",
    9: "细胞 陀螺仪 集成电路 连锁碰撞 双螺旋 原子 网络 光谱 粒子 波动 透镜 信号 汇光 光尺 传动 年轮 棋盘 穿梭 爆发 深场 轨道 星云 进度",
  };
  const charts = ["账本", "堆叠", "折线", "柱形", "差值"];
  const names = [...new Set(Object.values(collections).join(" ").split(" "))];
  const groups = { 堆叠: "账本", 展台: "立楼" };
  const id = (n) => (Object.hasOwn(groups, n) ? groups[n] : n);
  function choices(theme, data, all = false) {
    const first = collections[theme].split(" ");
    const preferred = data ? [...charts, ...first] : first;
    return [
      ...new Set([
        ...preferred,
        ...(all ? names : ["桥梁", "沙漏", "信号", "光尺", "时钟"]),
      ]),
    ];
  }
  const cues = {
    昼月: /白天.*月亮|白昼/,
    月升: /满月|月升|日落/,
    月相: /弦月|月相/,
    月面: /月面|月球表面/,
    星球: /地球|行星/,
    星图: /星空|星座/,
    恒星: /阳光|太阳/,
    星云: /恒星|星云/,
    星系: /星系|宇宙早期/,
    汇光: /抵达|同时|汇聚/,
    轨道: /绕|轨道|日地/,
    光尺: /光年|距离单位/,
    穿梭: /百年|远方|穿越/,
    爆发: /变亮|爆发|闪耀/,
    望远镜: /哈勃|望远镜/,
    透镜: /透镜|折射|镜头/,
    深场: /同框|一张照片|星群/,
    山脊: /过去|夜空|许多个/,
    时钟: /时间|时钟/,
    信号: /通信|消息|广播/,
    年轮: /历史|年代|生长/,
    波动: /频率|传播|波/,
    天平: /对比|领先|平衡/,
    城市: /城市|工作/,
    人群: /人口|人群|就业/,
    桥梁: /连接|交通/,
    台阶: /增加|提升/,
    沙漏: /等待|流逝/,
    传动: /动力|效率/,
    光谱: /颜色|色彩/,
    细胞: /生物|细胞/,
    双螺旋: /遗传|基因/,
    网络: /连接|网络|节点/,
  };
  function valid(scenes) {
    return new Set(scenes.map((s) => id(s[0]))).size === scenes.length;
  }
  function arrange(p) {
    if (!p?.director) return p;
    // Old releases used several labels for the same rendered subject.
    for (const row of p.scenes) {
      if (row.length > 4 && row[0] === "星系" && /百年前/.test(row[2]))
        row[0] = "穿梭";
      if (row[0] === "光路") row[0] = /光年/.test(row[2]) ? "光尺" : "汇光";
      if (row[0] === "对照") row[0] = p.data ? "差值" : "天平";
      if (row.length > 4 && row[0] === "轨道" && row[2].includes("望远镜"))
        row[0] = "望远镜";
      if (row.length > 4 && row[0] === "信号" && row[2].includes("变亮"))
        row[0] = "爆发";
      if (row.length > 4) row.length = 4;
    }
    const moon = p.scenes.some((s) =>
      /月球|月亮|月光|月面|弦月|满月/.test(s[2]),
    );
    const pool = choices(p.theme, p.data, true).filter(
        (k) =>
          moon ||
          !["昼月", "月相", "月面", "月升"].includes(k) ||
          p.scenes.some((s) => s[0] === k),
      ),
      used = new Set(),
      missing = [];
    for (const row of p.scenes) {
      if (p.director.relay && ["帧间比对", "定位刻度"].includes(row[0])) {
        used.add(row[0]);
        continue;
      }
      const key = id(row[0]);
      if (
        (!pool.includes(row[0]) &&
          !Object.hasOwn(p.artwork || {}, row[0]) &&
          !Object.hasOwn(p.models || {}, row[0])) ||
        used.has(key)
      )
        missing.push(row);
      else used.add(key);
    }
    // Reserve all unique AI selections before assigning alternatives to repeats.
    while (missing.length) {
      let best = null;
      for (const row of missing)
        for (const [i, kind] of pool.entries()) {
          if (used.has(id(kind))) continue;
          const score =
            (i < collections[p.theme].split(" ").length + (p.data ? 5 : 0)
              ? 20
              : 0) +
            (cues[kind]?.test(row[1] + row[2]) ? 90 : 0) +
            (kind === "穿梭" && /百年/.test(row[2]) ? 40 : 0) +
            (kind === "深场" && /同框/.test(row[1]) ? 40 : 0) +
            (kind === "山脊" && row === p.scenes.at(-1) ? 30 : 0) -
            i;
          if (!best || score > best.score) best = { row, kind, score };
        }
      if (!best) throw Error("缺少未使用的画面素材，请缩短影片");
      best.row[0] = best.kind;
      used.add(id(best.kind));
      missing.splice(missing.indexOf(best.row), 1);
    }
    return p;
  }
  return { collections, choices, valid, arrange, id };
})();
if (typeof module !== "undefined") module.exports = Visuals;
