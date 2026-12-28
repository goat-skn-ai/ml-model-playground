"""Read the two saved notebooks from the supplied 02_cnn directory. Never execute cells."""
import json
import re
import sys
from pathlib import Path

def notebook(name):
    return json.loads((Path(sys.argv[1]) / (name + '.ipynb')).read_text())['cells']

def source(cells, i):
    return ''.join(cells[i]['source'])

def output(cells, i):
    return ''.join(''.join(o.get('text', [])) for o in cells[i]['outputs'])

def decimals(text):
    return list(map(float, re.findall(r'\d+\.\d+', text)))

a = notebook('04_pretrained_cnn_models_condensed')
b = notebook('05_yolo_object_detection')
transfer = json.loads(Path('src/deep/transfer.json').read_text())
yolo = json.loads(Path('src/deep/yolo.json').read_text())
assert all(x in output(a,7) for x in ['crop_size=[224]', 'resize_size=[256]', 'mean=[0.485, 0.456, 0.406]', 'std=[0.229, 0.224, 0.225]'])
assert all(x in output(a,15) for x in ['in_features=512, out_features=1000','in_features=512, out_features=10',"'fc.weight': 5120, 'fc.bias': 10", '5130'])
assert dict((k,float(v)) for k,v in re.findall(r'^([A-Za-z ]+): (0\.\d+)',output(a,9),re.M)) == transfer['dogs']
assert [decimals(row) for row in output(a,17).splitlines() if row.startswith('Epoch')] == transfer['epochs']
r = transfer['runs'][0]
assert r['sizes'] == list(map(int,re.findall(r': (\d+)',output(a,11))))
assert r['best'] == int(output(a,17).split()[-1])
assert [r['loss'],r['acc'],r['base']] == decimals(output(a,23))
# 전체 10에폭은 출력 셀 대신 16번 칸의 비교표에만 있다.
rows = [line.split('|')[2:4] for line in source(a,16).splitlines() if line.startswith('|')][2:]
for i,r in enumerate(transfer['runs']):
    col = [row[i].strip() for row in rows]
    assert list(map(int,re.findall(r'\d+',col[0].replace(',','')))) == r['sizes']
    assert list(map(float,col[1:6])) == [r[k] for k in ('best','val','loss','acc','base')]
    assert col[6] == r['time']
assert '(810, 1080)' in output(b,9)
assert '교집합=4900, 합집합=15100, IoU=0.325' in output(b,15)
assert 'IoU: 0.810' in output(b,17) and '통과 인덱스: [0, 2]' in output(b,17)
assert [{'name':name,'score':float(score),'box':json.loads(coords)}
        for name,score,coords in re.findall(r'class=(\w+), confidence=([\d.]+), xyxy=(\[.*\])',output(b,26))] == yolo['detections']
# 28번 칸은 그림만 출력하므로 설정과 주석, 26번 칸의 숫자로 확인한다.
assert 'thresholds = [0.25, 0.90]' in source(b,28) and 'bus 박스 1개' in source(b,28)
assert [sum(d['score'] > t for d in yolo['detections']) for t in [.25,.90]] == [5,1]
assert [0.800,0.667] == decimals(output(b,33))
assert yolo['counts'] == list(map(int,re.findall(r'수: (\d+)',output(b,39))))[:4]
assert yolo['metrics'] == {k:float(v) for k,v in re.findall(r'^([\w-]+): ([\d.]+)',output(b,43),re.M)}
assert all(x in source(b,41) for x in ['epochs=20','imgsz=640','batch=4'])
assert '약 2분 40초' in source(b,40) and '약 1분 45초' in source(a,16)
print('15, 16 OK')
