import torch
from torch import nn, optim

method, lr, steps = "SGD", 0.05, 100
torch.manual_seed(42)
X = torch.randn(200, 3)
true_weight = torch.tensor([[2.0], [-1.0], [0.5]])
y = X @ true_weight + 0.3 + 0.1 * torch.randn(200, 1)
base_model = nn.Linear(3, 1)
params = list(base_model.parameters())


def loss():
    # 발산할 때도 제곱과 합을 표시할 수 있도록 큰 오차는 배정밀도로 계산합니다.
    pred = base_model(X)
    value = nn.functional.mse_loss(pred, y)
    if not torch.isfinite(value):
        return nn.functional.mse_loss(pred.double(), y.double())
    return value


def make_optimizer():
    if method == "SGD":
        return optim.SGD(params, lr=lr)
    if method == "Momentum":
        return optim.SGD(params, lr=lr, momentum=0.9)
    if method == "Adagrad":
        return optim.Adagrad(params, lr=lr, eps=1e-10)
    if method == "RMSProp":
        return optim.RMSprop(params, lr=lr, alpha=0.9)
    return optim.Adam(params, lr=lr)


optimizer = make_optimizer()
losses = [loss().item()]
for step in range(steps):
    optimizer.zero_grad()
    loss().backward()
    optimizer.step()
    losses.append(loss().item())
print("마지막 값", [p.detach().tolist() for p in params])
print("처음과 마지막 손실", losses[0], losses[-1])
