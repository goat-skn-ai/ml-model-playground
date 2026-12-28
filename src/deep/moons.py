import torch
from torch import nn
from sklearn.datasets import make_moons
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler

hidden, dropout_p, weight_decay, epochs = 64, 0.0, 0.0, 400
X_numpy, y_numpy = make_moons(600, noise=0.30, random_state=42)
a, b, c, d = train_test_split(X_numpy, y_numpy, train_size=80,
                              stratify=y_numpy, random_state=42)
scaler = StandardScaler()
X_train = torch.tensor(scaler.fit_transform(a), dtype=torch.float32)
X_val = torch.tensor(scaler.transform(b), dtype=torch.float32)
y_train, y_val = torch.tensor(c), torch.tensor(d)


class MoonClassifier(nn.Module):
    def __init__(self, p):
        super().__init__()
        self.layers = nn.Sequential(
            nn.Linear(2, hidden), nn.ReLU(), nn.Dropout(p),
            nn.Linear(hidden, hidden), nn.ReLU(), nn.Dropout(p),
            nn.Linear(hidden, 2))

    def forward(self, x):
        return self.layers(x)


torch.manual_seed(42)
baseline_model = MoonClassifier(0)
model = MoonClassifier(dropout_p)
model.load_state_dict(baseline_model.state_dict())
optimizer = torch.optim.Adam(model.parameters(), lr=0.01, weight_decay=weight_decay)
criterion = nn.CrossEntropyLoss()


def evaluate(x, y):
    logits = model(x)
    return criterion(logits, y).item(), (logits.argmax(1) == y).float().mean().item()


history = []
for epoch in range(1, epochs + 1):
    model.train()
    optimizer.zero_grad()
    criterion(model(X_train), y_train).backward()
    optimizer.step()
    # 갱신을 마친 뒤 Dropout을 끄고 평가합니다.
    model.eval()
    with torch.no_grad():
        history.append([epoch, *evaluate(X_train, y_train), *evaluate(X_val, y_val)])
best = min(history, key=lambda row: row[3])
print("에폭, 학습 손실과 정확도, 검증 손실과 정확도")
print("최저 검증 손실", best)
print("마지막", history[-1])
