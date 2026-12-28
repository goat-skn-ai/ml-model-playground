"""Run from the repository root. No notebook or network access needed."""
import json
from pathlib import Path
import torch
from torch import nn

torch.set_num_threads(1)
root = Path('src/deep')
reg = (root/'optimizer.py').read_text()
moon = (root/'moons.py').read_text()


def execute(src):
    scope = {'torch':torch}
    exec(src, scope)
    return scope


def flat(ts):
    return torch.cat([v.detach().flatten() for v in ts]).tolist()


def save(path, obj):
    path.write_text(json.dumps(obj, separators=(',', ':')) + '\n')


d = execute(reg.split('def loss')[0])
save(root/'linear.json', dict(x=flat([d['X']]), y=flat([d['y']]), w=flat(d['params'])))
m = execute(moon.split('class Moon')[0])
save(root/'points.json', {k: flat([m[k]]) for k in ('X_train','y_train','X_val','y_val')})
sizes = [4,8,16,32,64,128]
weights = []
for h in sizes:
    d = execute(moon.replace('64, 0.0',f'{h}, 0.0').split('optimizer =')[0])
    weights.append(flat(d['model'].parameters()))
cases = [[0,0,64,400],[.3,.001,64,400],[.3,0,64,400],
         *[[0,v,64,400] for v in [.001,.01,.1]],
         *[[0,0,h,400] for h in sizes if h != 64],
         [0,0,64,50],[0,0,64,800],[.7,0,64,400]]
rows = []
for p,wd,h,n in cases:
    d = execute(moon.replace('64, 0.0, 0.0, 400',f'{h}, {p}, {wd}, {n}'))
    rows.append([p,wd,h,n,*d['history'][-1][1:],d['best'][0],d['best'][3]])
batch = torch.tensor([[1.,10,100],[2.,20,110],[3.,30,120],[4.,40,130]])
bn = nn.BatchNorm1d(3)
train = bn(batch)
bn.eval()
norm = flat([train,bn.running_mean,bn.running_var,bn(batch)])
layer = nn.LayerNorm(4)(torch.tensor([[1.,2,3,4],[10.,20,30,40],[-3.,-1,1,3]]))
drop = []
for p in [.1,.3,.5]:
    torch.manual_seed(42)
    drop.append(nn.Dropout(p)(torch.ones(5120)).tolist())
updates = []
for method in ['SGD','Momentum','Adagrad','RMSProp','Adam','Adam']:
    o = execute('from torch import optim\nparams=[torch.tensor([1.,-2.],requires_grad=True)]\n' + f'method="{method}"\nlr=0.05\n' + reg[reg.index('def make_optimizer'):reg.index('losses =')].replace('optim.Adam(params, lr=lr)',f'optim.Adam(params, lr=lr, weight_decay={.01 if len(updates)==5 else 0})'))
    w=o['params'][0]
    for _ in range(10):
        w.grad=torch.tensor([.4,-.3])
        o['optimizer'].step()
    updates.append(w.tolist())
x=torch.tensor([[-1.,2],[3.,-4]],requires_grad=True)
w=torch.tensor([[1.,2.],[3.,4.]],requires_grad=True)
b=torch.tensor([.1,.2],requires_grad=True)
z=nn.functional.linear(x,w,b)
z.sum().backward()
linear=flat([z,x.grad,w.grad,b.grad])
losses=[]
for loss in [nn.functional.cross_entropy(x,torch.tensor([0,1])),nn.functional.mse_loss(x,torch.ones_like(x)),torch.relu(x).sum()]:
    losses.append(flat([loss,*torch.autograd.grad(loss,x)]))
regression = []
for name in ['SGD', 'Momentum', 'Adagrad', 'RMSProp', 'Adam']:
    result = execute(reg.replace('"SGD", 0.05', f'"{name}", 0.05'))
    regression.append([result['losses'][i] for i in (0, 10, 40, 100)])
save(Path('tests/torch-reference.json'),dict(regression=regression,weights=weights,rows=rows,norm=norm,layer=flat([layer]),drop=drop,updates=updates,linear=linear,losses=losses))

# 출력층의 입력과 정답만 내보낸다. 모델은 각 실행에서 새로 만든다.
from contextlib import redirect_stdout
from io import StringIO
output = []
for problem, epochs in enumerate([3000, 300, 100]):
    for lr in [0.001, 0.01, 0.1]:
        source = (root/'output.py').read_text().replace('0, 0.01, 3000, 0.5', f'{problem}, {lr}, {epochs}, 0.5')
        with redirect_stdout(StringIO()):
            scope = execute(source)
        data = {k:scope[k].flatten().tolist() for k in ['X_train','y_train','X_test','y_test']}
        save(root/f'output{problem}.json', data)
        output.append(dict(problem=problem, lr=lr, epochs=epochs,
            loss={i:scope['losses'][i-1] for i in [1,10,100,300,1000,3000] if i<=epochs},
            pred=scope['pred'].tolist()))
save(Path('tests/output-reference.json'), output)

import warnings
from itertools import product
shapes = [(3,), (1,3), (2,1), (2,3), (3,2), (3,3), ()]
arrays = []
for i,j in product(range(7), repeat=2):
    a = torch.arange(1, 1 + torch.Size(shapes[i]).numel()).float().reshape(shapes[i])
    b = torch.arange(7, 7 + torch.Size(shapes[j]).numel()).float().reshape(shapes[j])
    for op in ['+', '-', '*', '/', '@', 'sum', 'mean', 'reshape', '.T']:
        for k in range(7 if op == 'reshape' else 3 if op in ['sum','mean'] else 1):
            dim = [0,1,None][k%3]
            with warnings.catch_warnings(record=True) as caught:
                warnings.simplefilter('always')
                try:
                    v = {'+':lambda:a+b, '-':lambda:a-b, '*':lambda:a*b,
                         '/':lambda:a/b, '@':lambda:a@b, '.T':lambda:a.T,
                         'sum':lambda:a.sum(dim), 'mean':lambda:a.mean(dim),
                         'reshape':lambda:a.reshape(shapes[k])}[op]()
                    result = [list(v.shape),v.flatten().tolist()]
                except (IndexError,RuntimeError):
                    result = None
            arrays.append(dict(i=i,j=j,op=op,k=k,result=result))
activation = []
for i,x,alpha in product(range(1,5), [-5.,-2.,0.,1.,2.,5.], [.01,.05,.1,.2,.3]):
    value = torch.tensor(x,dtype=torch.float64,requires_grad=True)
    y = value
    for depth in range(1,11):
        y = [None,torch.sigmoid,torch.tanh,torch.relu,lambda t:nn.functional.leaky_relu(t,alpha)][i](y)
        grad = torch.autograd.grad(y,value,retain_graph=True)[0]
        activation.append([i,x,alpha,depth,y.item(),grad.item()])
gates=[]
for w in [[[.4,.5,-.5]],[[.7,.3,-.2]],[[-.5,-.5,.8]],[[1.,1.,-.5],[-1.,-1.,1.5],[1.,1.,-1.5]]]:
    W=torch.tensor(w,dtype=torch.float64)
    for x in product([0.,1.],repeat=2):
        v=torch.tensor(x,dtype=torch.float64)
        if len(w)>1:
            v=((W[:-1,:2]@v+W[:-1,2]).round(decimals=10)>0).double()
        z=(W[-1,:2]@v+W[-1,2]).round(decimals=10)
        gates.append(dict(w=w,x=x,z=z.item(),out=int(z>0)))
costs = []
for n,d in product([4,6],[.5,1,2,5,10]):
    y=torch.tensor([3.,-.5,2.,7.,50.5,60.],dtype=torch.float64)[:n]
    p=torch.tensor([2.5,0.,2.1,7.8,15.,7.7],dtype=torch.float64)[:n]
    costs.append([n,d,*[fn(p,y).item() for fn in [nn.MSELoss(),nn.L1Loss(),nn.HuberLoss(delta=d)]]])
ce=[]
for z,k in product([[2.,1.,.1],[-5.,0.,5.],[5.,5.,-5.]],range(3)):
    logits=torch.tensor(z,dtype=torch.float64)
    ce.append(dict(z=z,k=k,p=logits.softmax(0).tolist(),loss=nn.CrossEntropyLoss()(logits,torch.tensor(k)).item()))
bce=[[p,y,nn.BCELoss()(torch.tensor(p,dtype=torch.float64),torch.tensor(y,dtype=torch.float64)).item()] for p,y in product([.01,.5,.7,.99],[0.,1.])]
save(Path('tests/basic-reference.json'),dict(arrays=arrays,activation=activation,gates=gates,costs=costs,ce=ce,bce=bce))

# 06, 07, 10의 복사용 코드와 같은 순서로 기준값을 구한다.
import math
def lesson(name, values):
    source = (root / (name + '.py')).read_text()
    with redirect_stdout(StringIO()):
        return execute(source.replace(*values))

lines, xors, resumes = [], [], []
for batch, rate, count in [(100,.01,200),(100,.001,20),(100,.03,20),(16,.01,200),(16,.03,20),
                           (1,.01,200),(1,.01,20),(1,.02,20),(1,.03,20)]:
    s = lesson('gradient', ('100, 0.01, 200', f'{batch}, {rate}, {count}'))
    model = s['model']
    metrics = [s['mse'], model.weight.item(), model.bias.item()] if math.isfinite(s['mse']) else []
    lines.append([batch, rate, count, *s['losses'][:3], *metrics])
save(root/'line.json', [flat([s['X']]),flat([s['y']])])
for clear, rate in product([True, False], [.01,.05,.1,.5]):
    s = lesson('xor', ('0.05, True, 1000', f'{rate}, {clear}, 1000'))
    xors.append(dict(clear=clear,lr=rate,loss=[s['losses'][i] for i in [0,200,400,1000]],p=s['probabilities'].tolist()))
for epoch, keep in product([20,50,100,300],[True, False]):
    s = lesson('restore', ('300, True, 100', f'{epoch}, {keep}, 100'))
    resumes.append(dict(epoch=epoch,keep=keep,loss=[s['losses'][-1],s['resumed'][0],s['resumed'][-1]],pred=s['predictions']))
save(root/'save-data.json', [flat([s['X']]),flat([s['y']])])
steps = []
for clear in [True, False]:
    w = torch.tensor([.5,.1,.8,.2],dtype=torch.float64,requires_grad=True)
    for i in range(2):
        if clear:
            w.grad = None
        loss = (w[2]*torch.relu(2*w[0]+w[1])+w[3]-1)**2
        loss.backward()
        with torch.no_grad():
            w -= .1*w.grad
        steps.append([loss.item(),*w.grad.tolist(),*w.tolist()])
reviews = []
for x,lr in product([-5.,0.,2.,5.],[.01,.1,1.]):
    w = torch.tensor(3.,dtype=torch.float64,requires_grad=True)
    loss = (x*w-10)**2
    loss.backward()
    with torch.no_grad():
        w -= lr*w.grad
        reviews.append([x,lr,loss.item(),w.grad.item(),w.item(),(x*w-10).square().item()])
images = []
for n,c,h,w,k in product([1,4,32],[1,3],[6,8,28,32],[6,8,28,32],[2,8,32]):
    layer = nn.Conv2d(c,k,3,padding=1,device='meta')
    out = layer(torch.empty(n,c,h,w,device='meta'))
    images.append([n,c,h,w,k,*out.shape,*nn.MaxPool2d(2)(out.relu()).shape,layer.weight[0].numel()])
curve = []
for start, lr in product([-5., 0., 4., 5.], [.01, .1, .5, 1., 1.1]):
    x = torch.tensor(start, requires_grad=True, dtype=torch.float64)
    for i in range(51):
        x.grad = None
        y = x.square()
        y.backward()
        if i in [0, 1, 20, 50]:
            curve.append([start, lr, i, x.item(), y.item(), x.grad.item()])
        with torch.no_grad():
            x -= lr * x.grad
save(Path('tests/advanced-reference.json'),dict(curve=curve,lines=lines,xors=xors,resumes=resumes,steps=steps,reviews=reviews,images=images))
