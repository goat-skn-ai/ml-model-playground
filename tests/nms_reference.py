"""Store torchvision's retained indices. The test replays the same integer generator."""
import json
from pathlib import Path
import torch
from torchvision.ops import nms, box_iou

state = 42
def draw(n):
    global state
    state = (1664525*state + 1013904223) % 2**32
    return state % n

runs = []
for i in range(100):
    boxes = []
    for _ in range(50):
        x,y = draw(200), draw(130)
        boxes.append([x,y,x+1+draw(250-x),y+1+draw(180-y)])
    b = torch.tensor(boxes, dtype=torch.float32)
    scores = torch.tensor([draw(1000)*100+j for j in range(50)],dtype=torch.float32)
    threshold = (i%9+1)/10
    if (abs(box_iou(b,b)-threshold)<1e-6).any():
        runs.append(None)
    else:
        runs.append(nms(b,scores,threshold).tolist())
Path('tests/nms.json').write_text(json.dumps(runs,separators=(',',':'))+'\n')
print(sum(x is not None for x in runs))
