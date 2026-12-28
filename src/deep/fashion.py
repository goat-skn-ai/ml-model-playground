from copy import deepcopy
import gzip
from urllib.request import urlopen

import torch
from torch import nn
from torch.utils.data import DataLoader, TensorDataset

size, k, lr, dropout, epochs = 1000, 8, 0.003, 0, 5
torch.set_num_threads(1)
# 체험에서 사용한 픽셀과 정답을 같은 순서로 읽습니다.
with urlopen("FASHION_URL") as response:
    raw = torch.frombuffer(bytearray(gzip.decompress(response.read())), dtype=torch.uint8)
images = raw[:-2000].reshape(2000, 1, 28, 28).float() / 255
images = (images - 0.5) / 0.5
labels = raw[-2000:].long()

class FashionMNISTCNN(nn.Module):
    def __init__(self):
        super().__init__()
        self.conv1 = nn.Conv2d(1, k, 3, padding=1)
        self.conv2 = nn.Conv2d(k, 2*k, 3, padding=1)
        self.pool = nn.MaxPool2d(2)
        self.dropout1 = nn.Dropout(dropout)
        self.fc1 = nn.Linear(2*k*49, 32)
        self.dropout2 = nn.Dropout(dropout)
        self.fc2 = nn.Linear(32, 10)

    def forward(self, x):
        x = self.pool(self.conv1(x).relu())
        x = self.pool(self.conv2(x).relu())
        x = self.dropout1(x.flatten(1))
        return self.fc2(self.dropout2(self.fc1(x).relu()))

torch.manual_seed(42)
model = FashionMNISTCNN()
train_loader = DataLoader(TensorDataset(images[:size], labels[:size]), batch_size=32, shuffle=True)
optimizer = torch.optim.Adam(model.parameters(), lr=lr)
criterion = nn.CrossEntropyLoss()
best_loss = float("inf")
history = []

@torch.no_grad()
def evaluate(start):
    model.eval()
    logits = model(images[start:start+500])
    targets = labels[start:start+500]
    predictions = logits.argmax(1)
    return criterion(logits, targets).item(), (predictions == targets).sum().item()/500, predictions

print("파라미터 수", sum(p.numel() for p in model.parameters()))
for epoch in range(1, epochs+1):
    model.train()
    total_loss, correct = 0., 0
    for x, y in train_loader:
        optimizer.zero_grad()
        logits = model(x)
        loss = criterion(logits, y)
        loss.backward()
        optimizer.step()
        total_loss += loss.item() * len(y)
        correct += (logits.argmax(1) == y).sum().item()
    val_loss, val_acc, _ = evaluate(1000)
    history.append([total_loss/size, correct/size, val_loss, val_acc])
    print(epoch, "학습 손실·정확도, 검증 손실·정확도", *history[-1])
    if val_loss < best_loss:
        best_loss, best_epoch = val_loss, epoch
        best_state = deepcopy(model.state_dict())

model.load_state_dict(best_state)
test_loss, test_acc, pred = evaluate(1500)
print("고른 에폭, 테스트 손실·정확도", best_epoch, test_loss, test_acc)
print(torch.bincount(labels[1500:]*10 + pred, minlength=100).reshape(10, 10))
for i in (pred != labels[1500:]).nonzero().flatten()[:8]:
    print("테스트 번호, 정답, 예측", i.item()+1, labels[1500+i].item(), pred[i].item())
with torch.no_grad():
    conv1 = model.conv1(images[1:2])
    conv2 = model.conv2(model.pool(conv1.relu()))
    print("특징 지도", conv1.shape, conv2.shape)
