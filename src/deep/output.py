import torch
from torch import nn

problem, lr, epochs, threshold = 0, 0.01, 3000, 0.5
torch.manual_seed(42)
if problem == 0:
    X = torch.randn(100, 2)
    W, b = torch.tensor([[3., 2.]]), torch.tensor([5.])
    noise = torch.randn(100, 1) * 2
    y = X @ W.T + b + noise
    X_train, y_train = X_test, y_test = X, y
    model = nn.Sequential(nn.Linear(2, 10), nn.ReLU(), nn.Linear(10, 1))
    criterion = nn.MSELoss()
else:
    from sklearn.datasets import load_breast_cancer, load_iris
    from sklearn.model_selection import train_test_split
    from sklearn.preprocessing import StandardScaler

    loader = load_breast_cancer if problem == 1 else load_iris
    X, y = loader(return_X_y=True)
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y)
    X_scaler = StandardScaler()
    X_train = torch.tensor(X_scaler.fit_transform(X_train), dtype=torch.float32)
    X_test = torch.tensor(X_scaler.transform(X_test), dtype=torch.float32)
    y_train, y_test = torch.tensor(y_train).long(), torch.tensor(y_test).long()
    torch.manual_seed(42)
    if problem == 1:
        y_train = y_train.float().reshape(-1, 1)
        model = nn.Sequential(nn.Linear(30, 32), nn.ReLU(), nn.Linear(32, 16),
                              nn.ReLU(), nn.Linear(16, 1))
        criterion = nn.BCEWithLogitsLoss()
    else:
        model = nn.Sequential(nn.Linear(4, 64), nn.ReLU(), nn.Linear(64, 3))
        criterion = nn.CrossEntropyLoss()

optimizer = torch.optim.Adam(model.parameters(), lr=lr)
losses = []
for epoch in range(epochs):
    optimizer.zero_grad()
    loss = criterion(model(X_train), y_train)
    losses.append(loss.item())
    loss.backward()
    optimizer.step()
    if epoch + 1 in (1, 10, 100, 300, 1000, epochs):
        print(epoch + 1, loss.item())

model.eval()
with torch.no_grad():
    logits = model(X_test)
    if problem == 0:
        pred = logits.flatten()
    elif problem == 1:
        p = logits.sigmoid().flatten()
        pred = (p >= threshold).long()
        print('악성 놓침, 반대', ((pred == 1) & (y_test == 0)).sum().item(),
              ((pred == 0) & (y_test == 1)).sum().item())
    else:
        p = logits.softmax(dim=1)
        pred = p.argmax(dim=1)
    if problem:
        print('정확도', (pred == y_test).float().mean().item())
    for i in range(len(pred)):
        print(i + 1, logits[i].tolist(), p[i].tolist() if problem else '',
              pred[i].item(), y_test[i].item())
