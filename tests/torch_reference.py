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
