"""Run from the repository root with the torchvision FashionMNIST/raw directory."""
import gzip
import hashlib
import json
import sys
from contextlib import redirect_stdout
from io import StringIO
from itertools import product
from pathlib import Path

import numpy as np
import torch
from sklearn.model_selection import train_test_split
from torch.nn import functional as F

torch.set_num_threads(1)
raw = Path(sys.argv[1])
folder = Path("public/images/deep/fashion")
packed = folder / "pixels.bin"

def load(prefix):
    def read(name, header):
        return np.frombuffer(gzip.decompress((raw / f"{prefix}-{name}.gz").read_bytes()),
                             dtype=np.uint8, offset=header)
    return read("images-idx3-ubyte", 16).reshape(-1, 784), read("labels-idx1-ubyte", 8)

train, train_labels = load("train")
test, test_labels = load("t10k")
tr, va = train_test_split(np.arange(60000), train_size=1000, test_size=500,
                          random_state=42, stratify=train_labels)
h1, h2 = train_test_split(tr, train_size=500, random_state=42, stratify=train_labels[tr])
tr = np.concatenate([h1, h2])
te, _ = train_test_split(np.arange(10000), train_size=500, random_state=42, stratify=test_labels)
payload = b''.join(a.tobytes() for a in [train[tr], train[va], test[te],
                                         train_labels[tr], train_labels[va], test_labels[te]])
packed.write_bytes(gzip.compress(payload, mtime=0))
answer = dict(sha256=hashlib.sha256(payload).hexdigest(), runs=[], maps=[])
script = Path('src/deep/fashion.py').read_text().replace('FASHION_URL', packed.resolve().as_uri())
for params in [(1000,8,.003,0,10), (1000,8,.003,.3,5), (500,8,.003,0,5),
               (1000,4,.003,0,5), (1000,16,.003,0,5), (1000,8,.001,0,5),
               (1000,8,.01,0,5), (1000,8,.03,0,5), (1000,8,.003,0,5)]:
    scope = {}
    code = script.replace("1000, 8, 0.003, 0, 5", ", ".join(map(str,params)))
    code = code.replace("        optimizer.step()", """        if epoch==1 and 'grad' not in globals():
            first = loss.item()
            grad = torch.cat([p.grad.flatten() for p in model.parameters()]).numpy()
        optimizer.step()""")
    with redirect_stdout(StringIO()):
        exec(code, scope)
    if not answer['runs']:
        Path("tests/fashion-gradient.bin").write_bytes(scope["grad"].tobytes())
    row = {k:scope[k] for k in ['first','history','best_epoch','test_loss','test_acc']}
    print(params, row, flush=True)
    answer['runs'].append(dict(params=params, **row))

v = torch.tensor([[-1.,0,1]]*3)
rng = torch.Generator().manual_seed(42)
kernels = [v,v.T]+[torch.randint(-6,7,(3,3),generator=rng)/2 for _ in range(20)]
x = torch.zeros(7,7)
x[:,4:] = 1
for i,kernel,p,s in product(range(3),kernels,range(2),[1,2]):
    image = [x,x.T,torch.ones(7,7).triu()][i]
    z = F.conv2d(image[None,None], kernel[None,None], stride=s, padding=p)
    pooled = F.max_pool2d(z.relu(),2)
    answer['maps'].append([i,p,s,kernel.flatten().tolist(),z.flatten().tolist(),pooled.flatten().tolist()])
Path("tests/cnn-reference.json").write_text(json.dumps(answer,separators=(',',':'))+'\n')
