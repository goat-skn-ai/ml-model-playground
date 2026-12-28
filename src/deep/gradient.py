import torch
from torch import nn
from torch.utils.data import DataLoader, TensorDataset

batch_size, lr, epochs = 100, 0.01, 200
torch.manual_seed(42)
X = torch.linspace(0, 10, 100).unsqueeze(1)
y = 3 * X + 1 + torch.randn_like(X) * 0.5
torch.manual_seed(42)
initial_state = nn.Linear(1, 1).state_dict()
torch.manual_seed(42)
model = nn.Linear(1, 1)
model.load_state_dict(initial_state)
loader = DataLoader(TensorDataset(X, y), batch_size=batch_size,
                    shuffle=True, drop_last=batch_size == 16)
optimizer = torch.optim.SGD(model.parameters(), lr=lr)
criterion = nn.MSELoss()
losses = []
for epoch in range(epochs):
    for X_batch, y_batch in loader:
        optimizer.zero_grad()
        loss = criterion(model(X_batch), y_batch)
        losses.append(loss.item())
        loss.backward()
        optimizer.step()
with torch.no_grad():
    mse = criterion(model(X), y).item()
print('처음 세 손실', losses[:3], '갱신', len(losses))
if torch.isfinite(torch.tensor(mse)):
    print('전체 MSE, 가중치, 편향', mse, model.weight.item(), model.bias.item())
else:
    print('발산으로 계산 범위 초과')
