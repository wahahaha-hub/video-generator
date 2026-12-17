"""Offline MusicGen worker. Model weights stay outside the repository."""
import sys
import wave
import torch
from transformers import AutoProcessor, MusicgenForConditionalGeneration

model_dir, destination = sys.argv[1:3]
prompt = sys.stdin.buffer.read().decode("utf-8").strip()
device = "cuda" if torch.cuda.is_available() else "cpu"
processor = AutoProcessor.from_pretrained(model_dir, local_files_only=True)
model = MusicgenForConditionalGeneration.from_pretrained(
    model_dir, local_files_only=True, use_safetensors=True,
    torch_dtype=torch.float16 if device == "cuda" else torch.float32,
).to(device).eval()
inputs = processor(text=[prompt], padding=True, return_tensors="pt").to(device)
with torch.inference_mode():
    sound = model.generate(**inputs, do_sample=True, max_new_tokens=1000)[0, 0].float().cpu()
if not torch.isfinite(sound).all() or sound.abs().max() < 0.0001:
    raise ValueError("No usable audio")
pcm = (sound / sound.abs().max() * 25500).short().numpy().tobytes()
with wave.open(destination, "wb") as out:
    out.setnchannels(1)
    out.setsampwidth(2)
    out.setframerate(model.config.audio_encoder.sampling_rate)
    out.writeframes(pcm)
