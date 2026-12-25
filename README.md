# 帧序

本地 AI 短片工作台。默认生成一分半钟的 16:9 视频，可选 30、60、90、120 秒。支持中文旁白、纯音乐、静音、发布快照与浏览器导出。

## 本地启动

在 Windows x64、Node.js 24 和 Edge 上测试。默认用本机登录的 Codex CLI 调用 GPT-6.3 Astra 联网查证并编排分镜。创作描述、观众、要点和对照数据会发送至云端，使用当前账户额度。敏感内容请在高级设置选择本地离线引擎。

1. 执行 `npm ci --omit=optional --ignore-scripts`。已直接声明 Windows CPU 和 Vulkan 推理依赖，无需下载 CUDA 工具包。
2. 联网模式需要安装 [Codex CLI](https://developers.openai.com/codex/cli/) 并执行 codex login，账户须能使用 gpt-6.3-astra 和实时搜索。若未自动识别，可在 .env 设置 CODEX_BIN 为 codex.exe 的完整路径。本机实测 CLI 0.178.0。可选的离线模式从 [Qwen3-4B-Instruct-2507 GGUF](https://huggingface.co/unsloth/Qwen3-4B-Instruct-2507-GGUF) 下载 `Qwen3-4B-Instruct-2507-Q4_K_M.gguf`。文件可放在项目根目录，或在 `.env` 中设置 `QWEN_FILE` 为权重的绝对路径。首次加载时会核验 SHA-256，预期为 `3605803b982cb64aead44f6c1b2ae36e3acdb41d8e46c8a94c6533bc4c67e597`。
3. 执行 `npm start`，打开 http://127.0.0.1:3210 。首次启动可播放两条由本地模型生成、经人工审校的样片。本地 Qwen 权重仅用于离线模式。
4. 如需旁白，请安装 FFmpeg，确保命令行能调用。下载 [Kokoro 中文模型包](https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/kokoro-multi-lang-v1_1.tar.bz2)，解压到项目根目录，或用 `KOKORO_DIR` 指定含 model.onnx、词典和音色的目录，然后重启服务。

## 可选的智谱 GLM Coding Plan

安装 Codex CLI 后，在项目根目录新建 `model/glm.json`，将下方占位符换为智谱编程套餐密钥。整个 `model/` 目录由 Git 忽略，请勿强制提交。密钥仅由后端读取，通过环境变量交给本次 Codex CLI 进程。

```json
{ "apiKey": "替换为智谱编程套餐密钥" }
```

首页点「高级设置」，在生成引擎中选择 GLM-5.4、GLM-5.3、GLM-5.3-Flash 或 GLM-5.2。生成大纲、解说、分镜及必要的矢量重绘会把相关资料发送至智谱，消耗套餐额度。此模式不联网查证，请手动填写来源。具体可用型号取决于套餐权限。失败时不会切换到其他模型。首页直接回车仍使用原默认引擎。

使用[智谱官方 Codex 接入方式](https://docs.bigmodel.cn/cn/coding-plan/tool/codex)的 Responses 端点，提供商设置仅对本次子进程生效，无需修改全局 Codex 配置。

## 后台生成任务

提交后可点「后台运行」或直接关闭弹窗、浏览器。保持本地服务运行。「我的作品」下的「生成任务」标签页可查看排队情况、当前步骤和失败原因。多个任务按提交先后逐个生成，完成后从「生成任务」列表移出，作品自动保存到「我的作品」的「草稿」中。在详情页可取消排队或正在生成的任务，再删除任务。删除任务不会删除作品。已发出的模型请求可能仍会计费。

生成任务会记录专属配乐、合成旁白及其临时文件。只要任务存在，即使失败或取消也会保留这些缓存。删除任务时仅清理该任务名下、且未被其他任务、草稿或发布版本引用的缓存。旧任务没有文件清单，不按时间猜测归属。浏览器下载的成片不受影响。

本机data.json保存任务摘要和创作参数（含填写的资料和数据）。仅失败任务显示「重新开始」。可沿用上次参数或修改后确认，系统会从第一步重新生成，沿用原任务ID和已有文件归属。旧任务缺少的参数使用默认值。服务重启会将未完成的任务标记为中断，不会自动再次调用模型。浏览器负责预览、播放及导出，导出期间仍需保持页面打开。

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
- 系统按旁白长度和镜头内容分配时长。AI 影片在整个作品库内按主体类别去重，镜头运动和颜色变化不算新素材。新片与草稿、已发布版本或历史占用冲突时，平台会请原文本引擎为对应分镜设计独立矢量图层，导入音频按文件内容校验。新画面由浏览器 Path2D 绘制，不执行模型生成的脚本。资料核对和矢量绘图可能用到多次模型调用。编辑器会禁用其他镜头已用的主体。镜头名只供编辑和导航使用，正文只显示字幕和读图所需的数据标签。保存后可在预览中跳转分镜，调整主体、运镜、时长、文案、字幕颜色和大小。修改单镜时长会改变总长。旧版项目在历史作品中保留。
- 默认只播放内置器乐。可选择 Kokoro 中文旁白、关闭音乐或导入有权使用的 MP3、WAV（32 MB 以内）。旁白优先读取每镜的补充文案。内置配乐已使用时会用 Node.js 和 FFmpeg 按新和弦与旋律生成专属曲目。复制并重绘会重新分配画面和配乐，副本默认关闭原旁白。支持独立音量、淡入淡出、循环和人声自动压低背景音乐。发布页可能需要手动点击播放。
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

## 镜头实验室

首页选择「镜头实验室」可直接试播及导出独立技术测试片。默认包含 3 个 6 秒无声镜头。选择「试载乐吾乐方案」可以在测试片中追加一份 3D 和一份 2D 文件，同类型再次导入会替换试载内容。要在自己的作品里使用，请在「编辑分镜」选择画面或导入文件后保存。正常作品仍经过素材去重检查。

- 陀螺仪使用 Blender Python 制作的 GLB、Three.js 物理材质与环境光照。GSAP 时间轴按影片时间取样。优先使用 WebGPU，无法初始化时尝试 WebGL 2。用 `?renderer=webgl` 可手动测试后者。
- 连锁碰撞使用 Rapier 预计算刚体位置和四元数，每秒模拟 120 步，每 4 步保存一次。浏览器播放时插值，支持倒拖。模型和轨迹已包含在仓库，无需安装 Blender 即可播放。
- 集成电路使用 [乐吾乐 Meta2D](https://github.com/le5le-com/meta2d.js) 核心包的圆形、六边形和矩形图元，在 Canvas 中按时间绘制。支持导入含 pens 数组的 JSON，识别 rectangle、square、circle、diamond、hexagon。连线、文字、交互、图片和数据绑定不参与还原。
- [乐吾乐 3D](https://3d.le5le.com/) 的「文件 → 下载方案文件」可导出 .l3d。当前为兼容性导入，只读取首场景中的 box、sphere、plane，以及基本位置、缩放、旋转、颜色、金属度和粗糙度。用平台自身的相机和 Three.js 重新渲染。不会运行第三方脚本或联网加载外部模型，不支持私有部署包、地理坐标、层级、贴图及原生动画。请使用有权使用的方案。单文件最多 8 MB，最多 160 个可见基础图元。engine/examples 为本项目编写的最小导入示例，非完整编辑器工程。
- 在预览中点「检查相似画面」，会将当前影片和本地其他 AI 作品的最多 100 个无字幕关键帧提交到本机 CLIP 服务，展示与当前影片最相近的五对。余弦相似度不能证明重复、权属或授权，不替代库内的精确去重。每镜只抽取一帧，不能识别全部片段。

### 可选工具与复现

```powershell
uv venv --python 3.11 .venv
uv pip install --python .venv/Scripts/python.exe -r engine/requirements.txt
npm run setup:clip
# 只在需要重新建模时安装 bpy
uv pip install --python .venv/Scripts/python.exe bpy==4.3.0
.venv/Scripts/python.exe engine/gyro.py
npm run bake:physics
npm run test:motion
# 以下脚本需先启动工作台
node engine/demo.cjs
```

CLIP 下载脚本从 [Xenova CLIP ViT-B/32](https://huggingface.co/Xenova/clip-vit-base-patch32) 获取量化图像编码器并校验 SHA-256。可通过 CLIP_PYTHON 指定解释器。视频测试输出在 lab-output/five-scenes.mp4。

Remotion Player 仅做独立跳帧试验，未引入产品依赖。确认满足 [Remotion 授权条件](https://www.remotion.dev/docs/license/pricing) 后可在 lab-output/remotion 下安装 remotion@4.0.550、@remotion/player@4.0.550、react@19 和 react-dom@19，然后执行 node engine/remotion-probe.cjs。后台导出仍用 WebCodecs。GSAP 使用条件见 [标准许可](https://gsap.com/community/standard-license/)。
