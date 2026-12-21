"""Compare mid-shot frames locally using the OpenAI CLIP vision encoder."""
import sys, io, base64, json
import numpy as np
from PIL import Image, ImageOps
import onnxruntime as ort

options = ort.SessionOptions()
options.intra_op_num_threads = 4
session = ort.InferenceSession("models/clip-vision.onnx", options, providers=["CPUExecutionProvider"])
request = json.load(sys.stdin)
images = request["frames"]
features = []
for i in range(0,len(images),4):
    batch = []
    for data in images[i:i+4]:
        image = Image.open(io.BytesIO(base64.b64decode(data, validate=True)))
        if image.size != (320,180) or image.format != 'JPEG':
            raise ValueError("Expected 320x180 JPEG frames")
        image = ImageOps.pad(image.convert("RGB"), (224,224), Image.Resampling.BICUBIC, color="#0a1424")
        x = np.asarray(image, dtype=np.float32)/255
        batch.append(((x-[.48145466,.4578275,.40821073])/[.26862954,.26130258,.27577711]).transpose(2,0,1))
    features.extend(session.run(["image_embeds"], {"pixel_values": np.array(batch,dtype=np.float32)})[0])
matrix=np.stack(features)
matrix/=np.maximum(np.linalg.norm(matrix,axis=1,keepdims=True),1e-8)
scores=matrix@matrix.T
pairs=sorted(((float(scores[i,j]),i,j) for i in range(len(images)) for j in range(min(i,request["limit"]))),reverse=True)
print(json.dumps(pairs[:5]))
