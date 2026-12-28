"""Compare saved cell outputs without executing the notebook."""
import json
import re
import sys
from pathlib import Path

cells = json.loads(Path(sys.argv[1]).read_text())['cells']


def output(index):
    return ''.join(''.join(o.get('text', [])) for o in cells[index]['outputs'])


def numbers(line):
    return [float(x) for x in re.findall(r'\d+\.\d+', line)]


epochs = [numbers(row) for row in output(16).splitlines() if row.startswith('Epoch')]
matrix = [list(map(int,row.split()[1:])) for row in output(20).strip().splitlines()[-10:]]
record = dict(epochs=epochs, matrix=matrix, test=numbers(output(20).strip().splitlines()[0]),
              sizes=list(map(int,re.findall(r': (\d+)',output(14)))),
              best=int(output(16).split('epoch: ')[-1].split()[0]),
              lr=numbers(output(16))[-1], params=int(output(12).split()[-1]))
assert record == json.loads(Path('src/deep/cifar.json').read_text())
