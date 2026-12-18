// Decimal MB. Leave headroom for the container and encoder rate variation.
const MP4_LIMIT = 40_000_000;
function mp4Budget(seconds, withAudio) {
  const audio = withAudio ? 128000 : 0;
  const video = Math.min(
    12000000,
    Math.floor((MP4_LIMIT * 0.94 * 8) / seconds) - audio,
  );
  return { video, audio };
}
function nextRate(rate, size) {
  if (size <= MP4_LIMIT) return rate;
  return Math.floor(((rate * MP4_LIMIT) / size) * 0.88);
}
async function renderMaster(canvas, project, signal, progress) {
  const sound = soundSettings(project);
  const budget = mp4Budget(duration(project), !!(sound.voice || sound.music));
  for (let attempt = 0; attempt < 3; attempt++) {
    signal.throwIfAborted();
    const file = await encodeMaster(
      canvas,
      project,
      signal,
      (f) => progress(f, attempt),
      budget,
    );
    if (!file || file.size <= MP4_LIMIT) return file;
    budget.video = nextRate(budget.video, file.size);
  }
  throw Error("无法压缩到 40 MB 以内，请缩短视频或更换浏览器");
}
// Advance the scene clock by frame index, independently of display refresh or GPU load.
async function encodeMaster(canvas, project, signal, progress, budget) {
  const fps = 30,
    rate = 48000,
    channels = 2;
  const videoConfig = {
    codec: "avc1.640028",
    width: canvas.width,
    height: canvas.height,
    bitrate: budget.video,
    framerate: fps,
    avc: { format: "avc" },
    latencyMode: "realtime",
  };
  const audioConfig = {
    codec: "mp4a.40.2",
    numberOfChannels: channels,
    sampleRate: rate,
    bitrate: budget.audio,
  };
  const sound = soundSettings(project),
    hasSound = !!(sound.voice || sound.music);
  if (
    !window.VideoEncoder ||
    !(await VideoEncoder.isConfigSupported(videoConfig)).supported ||
    (hasSound &&
      (!window.AudioEncoder ||
        !(await AudioEncoder.isConfigSupported(audioConfig)).supported))
  )
    return null;
  const target = new Mp4Muxer.ArrayBufferTarget();
  const mux = new Mp4Muxer.Muxer({
    target,
    fastStart: "in-memory",
    firstTimestampBehavior: "offset",
    video: {
      codec: "avc",
      width: canvas.width,
      height: canvas.height,
      frameRate: fps,
    },
    ...(hasSound
      ? {
          audio: { codec: "aac", sampleRate: rate, numberOfChannels: channels },
        }
      : {}),
  });
  let failed,
    audio,
    numFrames = 0;
  const error = (e) => {
    failed = e;
  };
  const video = new VideoEncoder({
    output: (chunk, meta) => {
      mux.addVideoChunk(chunk, meta);
      numFrames++;
    },
    error,
  });
  const checkpoint = async (encoder) => {
    signal.throwIfAborted();
    while (encoder.encodeQueueSize > 5) {
      await new Promise((resolve) => setTimeout(resolve, 5));
      signal.throwIfAborted();
      if (failed) throw failed;
    }
    if (failed) throw failed;
  };
  try {
    if (hasSound) {
      const track = soundtrack(project, true);
      await track.ready;
      track.play(0);
      const pcm = await track.context.startRendering();
      audio = new AudioEncoder({
        output: (chunk, meta) => mux.addAudioChunk(chunk, meta),
        error,
      });
      audio.configure(audioConfig);
      for (let start = 0; start < pcm.length; start += 8192) {
        await checkpoint(audio);
        const frames = Math.min(8192, pcm.length - start),
          data = new Float32Array(frames * channels);
        for (let ch = 0; ch < channels; ch++)
          pcm.copyFromChannel(
            data.subarray(ch * frames, (ch + 1) * frames),
            ch,
            start,
          );
        const block = new AudioData({
          format: "f32-planar",
          sampleRate: rate,
          numberOfChannels: channels,
          numberOfFrames: frames,
          timestamp: Math.round((start * 1e6) / rate),
          data,
        });
        try {
          audio.encode(block);
        } finally {
          block.close();
        }
      }
      await audio.flush();
    }
    video.configure(videoConfig);
    const total = duration(project) * fps;
    for (let i = 0; i < total; i++) {
      await checkpoint(video);
      const timestamp = Math.round((i * 1e6) / fps);
      frame(canvas, project, i / fps);
      const image = new VideoFrame(canvas, {
        timestamp,
        duration: Math.round(((i + 1) * 1e6) / fps) - timestamp,
        alpha: "discard",
      });
      try {
        video.encode(image, { keyFrame: i % (fps * 2) === 0 });
      } finally {
        image.close();
      }
      if (i % 6 === 0) {
        progress(i / total);
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
    }
    await video.flush();
    if (failed) throw failed;
    if (numFrames !== total) throw Error("编码器未输出完整帧");
    mux.finalize();
    return new Blob([target.buffer], { type: "video/mp4" });
  } finally {
    if (video.state !== "closed") video.close();
    if (audio && audio.state !== "closed") audio.close();
  }
}
