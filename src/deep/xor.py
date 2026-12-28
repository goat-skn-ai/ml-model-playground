import torch
from torch import nn

lr, clear, steps = 0.05, True, 1000
torch.manual_seed(42)
X_xor = torch.tensor([[0., 0.], [0., 1.], [1., 0.], [1., 1.]])
y_xor = torch.tensor([[0.], [1.], [1.], [0.]])
model = nn.Sequential(nn.Linear(2, 4), nn.Tanh(), nn.Linear(4, 1))
criterion = nn.BCEWithLogitsLoss()
optimizer = torch.optim.Adam(model.parameters(), lr=lr)
losses = []
for i in range(steps + 1):
    if clear:
        optimizer.zero_grad()
    logits = model(X_xor)
    loss = criterion(logits, y_xor)
    losses.append(loss.item())
    if i % 200 == 0 or i == steps:
        print(i, loss.item())
    if i < steps:
        loss.backward()
        optimizer.step()
probabilities = logits.detach().sigmoid().flatten()
print(probabilities.tolist(), (probabilities >= 0.5).int().tolist())
