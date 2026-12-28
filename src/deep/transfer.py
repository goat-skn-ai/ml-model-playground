from pathlib import Path
from copy import deepcopy
import torch
from torch import nn
from torch.utils.data import DataLoader, Subset, random_split
from torchvision import datasets, models

# data 폴더에 SVHN 파일과 checkpoints 폴더를 준비합니다.
root = Path("data")
torch.hub.set_dir(str(root))
device = "cuda" if torch.cuda.is_available() else "mps" if torch.backends.mps.is_available() else "cpu"
weights = models.ResNet18_Weights.DEFAULT
transform = weights.transforms()
print(transform)

full = datasets.SVHN(root, split="train", transform=transform, download=False)
test = datasets.SVHN(root, split="test", transform=transform, download=False)
n = int(len(full) * 0.15)
train, val = random_split(full, [len(full)-n, n], generator=torch.Generator().manual_seed(42))
order = torch.randperm(len(test), generator=torch.Generator().manual_seed(42))
train_loader = DataLoader(Subset(train, range(2000)), batch_size=64, shuffle=True)
val_loader = DataLoader(Subset(val, range(500)), batch_size=64)
test_loader = DataLoader(Subset(test, order[:1000].tolist()), batch_size=64)
# ---
torch.manual_seed(42)
model = models.resnet18(weights=weights)
for parameter in model.parameters():
    parameter.requires_grad = False
model.fc = nn.Linear(model.fc.in_features, 10)
model.to(device)
print(model.fc, sum(p.numel() for p in model.parameters() if p.requires_grad))
# ---
optimizer = torch.optim.Adam(model.fc.parameters(), lr=0.001)
criterion = nn.CrossEntropyLoss()

def run(loader, training=False):
    model.eval()
    model.fc.train(training)
    total, correct = 0., 0
    with torch.set_grad_enabled(training):
        for images, labels in loader:
            images, labels = images.to(device), labels.to(device)
            if training:
                optimizer.zero_grad()
            logits = model(images)
            loss = criterion(logits, labels)
            if training:
                loss.backward()
                optimizer.step()
            total += loss.item() * len(labels)
            correct += (logits.argmax(1) == labels).sum().item()
    return total / len(loader.dataset), correct / len(loader.dataset)

best = float("inf")
for epoch in range(1, 4):
    train_scores = run(train_loader, True)
    val_scores = run(val_loader)
    print(epoch, "학습", train_scores, "검증", val_scores)
    if val_scores[0] < best:
        best, best_epoch = val_scores[0], epoch
        state = deepcopy(model.fc.state_dict())
model.fc.load_state_dict(state)
print("고른 에폭", best_epoch, "테스트", run(test_loader))
print("숫자 ‘1’로만 답한 정확도", sum((y == 1).sum().item() for _, y in test_loader) / len(test_loader.dataset))
