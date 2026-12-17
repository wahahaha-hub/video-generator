# 帧序

使用 Node.js 24。执行 npm ci 和 npm start 后访问 http://127.0.0.1:3210 。npm test 使用本机 Edge、模拟文本模型和独立临时数据文件进行端到端验证。

在模型设置填写兼容 Chat Completions 的接口根地址、模型名和密钥。也可以在项目根目录创建 .env，设置 BASE_URL、MODEL、API_KEY。无密钥时可在本地按行或句号拆分内容。

模型输出 section、small、h1、p 组成的 HTML 分镜。仅取文本，以 Canvas 渲染六种平面主题和 Three.js 立体数据剧场。可在预览中选择 MP4（H.264，有声时使用 AAC）或 WebM。两种格式均由浏览器以 1280×720 实时录制，请使用支持相应编码的新版 Edge 或 Chrome，导出期间请保持页面可见。

作品与发布快照存放于 data.json。默认仅本机可用，适合单用户单窗口编辑。若要局域网分享，可设置 HOST=0.0.0.0 后重启，从本机管理页面复制链接，将主机名替换为本机局域网地址。任何能访问链接的人都能观看。请勿直接向公网暴露服务或通过反向代理转发管理接口。

立体数据剧场支持门、楼、人、柱。选择本地模板后按提示逐行输入，例如 人|甲公司|乙公司|80|20|报名人数|甲公司的报名人数是乙公司的四倍。数据应使用同一单位，人数每组最多 100。门镜头中含有快线、普线、列车或地铁时显示列车。

## 声音设计

打开作品预览，选择「配音与音乐」。新作品在编辑分镜时即可设置。旁白优先读取每镜补充文案，留空时读取标题。选中「关闭旁白」即可制作纯音乐视频。背景音乐支持内置曲目、本地 MP3 或 WAV（32 MB 以内），也可以关闭。两条音轨独立调节音量，音乐可循环、淡入淡出，并根据实际人声强度自动压低。公开播放页可能需要手动点击播放以允许浏览器发声。

- 四首内置器乐由 score.js 合成。三条立体样片使用 Kokoro 预生成的中文语音，播放、混音和导出无需安装模型。
- 新旁白使用 [Kokoro v1.1 中文版](https://huggingface.co/hexgrad/Kokoro-82M-v1.1-zh) 和 sherpa-onnx，需安装 FFmpeg 并确保命令行可访问。下载 [模型压缩包](https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/kokoro-multi-lang-v1_1.tar.bz2) 后解压到项目根目录，保证 kokoro-multi-lang-v1_1/model.onnx 和配套文件存在。也可在 .env 中设置 KOKORO_DIR。模型包 SHA-256 为 B78E1AC42B852E839CCEAAFBE88F66806BF5860992D1D7B9A3F2AD1198427AED。重启服务后可逐镜试听，保存时合成并缓存整条旁白。语音超长时请按提示修改每镜时长或文案。
- 可选的 [MusicGen Small](https://huggingface.co/facebook/musicgen-small) 权重按 CC BY-NC 4.0 授权，限非商用。使用本地 safetensors 和支持 Transformers 的 Python 环境，在 .env 中将 MUSIC_PYTHON 设为解释器完整路径、MUSIC_MODEL 设为模型目录，再重启服务。已测试 PyTorch 2.7.1+cu128、Transformers 4.56.2。建议用英文描述乐器和节奏。模型按需加载，生成约 20 秒的曲目，完成后释放进程。
- 自定义音频、上传文件和生成缓存存放于 audio-cache/，请连同 data.json 一并备份。导入音乐时请确认有相应使用权。发布后，持有链接的人可以访问所用音频。
- 启动服务并配置好 Kokoro 后运行 node sound-test.cjs 可检查纯音乐和混音导出。需要 Edge、FFmpeg 和 FFprobe。
