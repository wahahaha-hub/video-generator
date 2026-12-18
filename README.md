# 帧序

本地 AI 短片工作台。默认生成一分半钟的 16:9 视频，可选 30、60、90、120 秒。支持中文旁白、纯音乐、静音、发布快照与浏览器导出。

## 本地启动

在 Windows x64、Node.js 24 和 Edge 上测试。默认用本机登录的 Codex CLI 调用 GPT-6.3 Astra 联网查证并编排分镜。创作描述、观众、要点和对照数据会发送至云端，使用当前账户额度。敏感内容请在高级设置选择本地离线引擎。

1. 执行 `npm ci --omit=optional --ignore-scripts`。已直接声明 Windows CPU 和 Vulkan 推理依赖，无需下载 CUDA 工具包。
2. 联网模式需要安装 [Codex CLI](https://developers.openai.com/codex/cli/) 并执行 codex login，账户须能使用 gpt-6.3-astra 和实时搜索。若未自动识别，可在 .env 设置 CODEX_BIN 为 codex.exe 的完整路径。本机实测 CLI 0.178.0。可选的离线模式从 [Qwen3-4B-Instruct-2507 GGUF](https://huggingface.co/unsloth/Qwen3-4B-Instruct-2507-GGUF) 下载 `Qwen3-4B-Instruct-2507-Q4_K_M.gguf`。文件可放在项目根目录，或在 `.env` 中设置 `QWEN_FILE` 为权重的绝对路径。首次加载时会核验 SHA-256，预期为 `3605803b982cb64aead44f6c1b2ae36e3acdb41d8e46c8a94c6533bc4c67e597`。
3. 执行 `npm start`，打开 http://127.0.0.1:3210 。首次启动可播放两条由本地模型生成、经人工审校的样片。本地 Qwen 权重仅用于离线模式。
4. 如需旁白，请安装 FFmpeg，确保命令行能调用。下载 [Kokoro 中文模型包](https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/kokoro-multi-lang-v1_1.tar.bz2)，解压到项目根目录，或用 `KOKORO_DIR` 指定含 model.onnx、词典和音色的目录，然后重启服务。

## 创作流程

在首页输入一句话，按回车直接制作。默认 90 秒，支持在句子中指定 30、60、90 或 120 秒。其他参数在高级设置中选填。联网模式要求实际工具检索记录和至少两个与原文访问记录匹配的 HTTPS 链接。预览里可以展开查证面板，核对原文、事实摘要及分镜序号。搜索记录与网址校验不保证每句内容都正确，发布前仍需核对。联网失败不会自动改走离线模式。资料栏可以每镜一行，默认 15 镜。添加数据时粘贴带表头的三列数据，第一列为横轴，后两列用同一单位，支持 2 到 12 行。在「片尾资料与信息来源」中每行填写一条来源，最多四条。系统在总时长内预留 4 至 7 秒集中展示，离线模式未填写时不生成片尾。已有固定旁白的旧作品首次加载时，来源页追加在旁白结束后。预览时可点击「片尾来源」检查排版。示例数据为假设值。

```csv
年份,方案甲,方案乙
第一年,10,2
第二年,22,16
第三年,34,38
第四年,46,63
```

- 离线模式由 Qwen 分轮生成大纲、逐镜解说和摄影方案。程序根据输入值计算部分关键差值与领先关系，并检查重复、镜头数量、文案长度和时长。模型可能遗漏事实或生成错误解说，发布前请核对数字、单位和结论。
- 画面由 HTML Canvas 和 Three.js 渲染。导演可选择深空观测、光影纪实、微观世界、立体剧场中的程序化视觉元素和镜头运动。当前素材范围适合概念科普和双序列数据分析，无法按任意描述生成实拍画面。
- 系统按旁白长度和镜头内容分配时长。每部 AI 影片的主体按素材类型去重，镜头运动和颜色变化不算新素材。编辑器会禁用其他镜头已用的主体。镜头名只供编辑和导航使用，正文只显示字幕和读图所需的数据标签。保存后可在预览中跳转分镜，调整主体、运镜、时长、文案、字幕颜色和大小。修改单镜时长会改变总长。旧版项目在历史作品中保留。
- 默认只播放内置器乐。可选择 Kokoro 中文旁白、关闭音乐或导入有权使用的 MP3、WAV（32 MB 以内）。旁白优先读取每镜的补充文案。支持独立音量、淡入淡出、循环和人声自动压低背景音乐。发布页可能需要手动点击播放。
- 预览里可导出 1920×1080 的 MP4（H.264，有声时 AAC）和 WebM。MP4 按视频时长与音轨自动分配码率，下载前检查大小，超过 40,000,000 字节会降低码率重试。WebM 不受此限制。在支持 H.264 和 AAC WebCodecs 的浏览器中，MP4 以固定 30 帧/秒逐帧渲染，并离线混音。若浏览器不支持，MP4 回退到实时录制。WebM 使用实时录制。导出期间请保持窗口打开，实时录制需保持页面可见。
- 默认仅本机管理，作品及发布快照存于 data.json，导入和合成音频位于 audio-cache/。备份时需同时保存两者。可配置 HOST 和 PORT 供可信局域网访问播放页；切勿直接将管理接口暴露到公网。分享播放链接会同时提供作品引用的音频。

## 模型与素材

[Qwen3-4B-Instruct-2507](https://huggingface.co/Qwen/Qwen3-4B-Instruct-2507) 和 [Kokoro v1.1 中文版](https://huggingface.co/hexgrad/Kokoro-82M-v1.1-zh) 模型标注为 Apache 2.0。模型权重不随仓库分发。配乐来自 score.js 合成的四首原创器乐或用户导入。旧版 AI 作曲入口与推理路径已停用。模型许可不代替对脚本和其他素材进行权利核查。

深空示例的科普资料参考 [NASA Hubble · Observing Cosmic History](https://science.nasa.gov/mission/hubble/science/science-behind-the-discoveries/time-travel-observing-cosmic-history/)。星图和轨道为概念示意。

## 测试

- 启动服务后运行 node online-test.cjs 会真实调用本机 Codex 账户，使用额度并新增一条 90 秒联网草稿。普通 npm test 不会调用在线模型。

- `npm test` 使用临时数据库和 Edge 测试渲染、时间轴、编辑、发布和下线。
- 启动服务后执行 `node sound-test.cjs`，验证音乐和旁白混音的 MP4 导出。需要 Kokoro、FFmpeg 和 FFprobe。
- `node check.cjs science` 和 `node check.cjs data` 会调用真实模型并在当前工作台创建样片。前者还会导出 film-master.mp4。
