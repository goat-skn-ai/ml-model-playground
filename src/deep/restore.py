from copy import deepcopy
import torch
from torch import nn

epochs, keep, extra = 300, True, 100
torch.manual_seed(42)
X = torch.randn(200, 2)
y = 2 * X[:, :1] - X[:, 1:] + 0.5
probe = torch.tensor([[1., 2.], [-1., 0.5]])

class SimpleNet(nn.Module):
    def __init__(self):
        super().__init__()
        self.fc1 = nn.Linear(2, 8)
        self.fc2 = nn.Linear(8, 1)

    def forward(self, x):
        return self.fc2(torch.relu(self.fc1(x)))

def train(net, opt, count):
    losses = []
    for _ in range(count):
        opt.zero_grad()
        loss = nn.functional.mse_loss(net(X), y)
        loss.backward()
        opt.step()
        with torch.no_grad():
            losses.append(nn.functional.mse_loss(net(X), y).item())
    return losses

model = SimpleNet()
optimizer = torch.optim.Adam(model.parameters(), lr=0.03)
losses = train(model, optimizer, epochs)
checkpoint = {'model': deepcopy(model.state_dict())}
if keep:
    checkpoint.update(epoch=epochs, loss=losses[-1], optimizer=deepcopy(optimizer.state_dict()))
loaded_model = SimpleNet()
loaded_model.load_state_dict(checkpoint['model'])
resumed_optimizer = torch.optim.Adam(loaded_model.parameters(), lr=0.03)
if keep:
    resumed_optimizer.load_state_dict(checkpoint['optimizer'])
new_model = SimpleNet()
with torch.no_grad():
    predictions = [m.eval()(probe).flatten().tolist() for m in (model, loaded_model, new_model)]
print('저장 손실과 세 모델 예측', losses[-1], predictions)
continuous = train(model, optimizer, extra)
resumed = train(loaded_model, resumed_optimizer, extra)
print('계속', continuous[0], continuous[-1])
print('복원', resumed[0], resumed[-1])
