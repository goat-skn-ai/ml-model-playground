import torch
from torch import nn
from torchvision import transforms
from torchvision.datasets import CIFAR10
from torch.utils.data import DataLoader, random_split, Subset
from copy import deepcopy

torch.manual_seed(42)
transform = transforms.Compose([
    transforms.ToTensor(),
    transforms.Normalize((0.5,) * 3, (0.5,) * 3)])
train_transform = transforms.Compose([
    transforms.RandomCrop(32, padding=4),
    transforms.RandomHorizontalFlip(),
    *transform.transforms])

def dataset(train, pipeline):
    return CIFAR10('./data', train=train, download=True, transform=pipeline)

original = dataset(True, transform)
train_split, val = random_split(original, [42500, 7500],
                                generator=torch.Generator().manual_seed(42))
train = Subset(dataset(True, train_transform), train_split.indices)
test = dataset(False, transform)
train_loader = DataLoader(train, batch_size=64, shuffle=True)
val_loader = DataLoader(val, batch_size=64)
test_loader = DataLoader(test, batch_size=64)
# ---
def block(inputs, channels):
    return nn.Sequential(
        nn.Conv2d(inputs, channels, 3, padding=1), nn.ReLU(),
        nn.Conv2d(channels, channels, 3, padding=1), nn.ReLU(),
        nn.MaxPool2d(2))

device = 'cuda' if torch.cuda.is_available() else (
    'mps' if torch.backends.mps.is_available() else 'cpu')
torch.manual_seed(42)
model = nn.Sequential(
    block(3, 32), block(32, 64), block(64, 128),
    nn.Flatten(), nn.Dropout(0.5),
    nn.Linear(2048, 300), nn.ReLU(), nn.Dropout(0.3),
    nn.Linear(300, 10)).to(device)
print(sum(p.numel() for p in model.parameters()))
# ---
EPOCHS = 10
optimizer = torch.optim.Adam(model.parameters(), lr=0.001)
scheduler = torch.optim.lr_scheduler.ReduceLROnPlateau(
    optimizer, factor=0.5, patience=2)
criterion = nn.CrossEntropyLoss()

def measure(loader, training=False):
    model.train(training)
    total, hits = 0, 0
    with torch.set_grad_enabled(training):
        for images, labels in loader:
            images, labels = images.to(device), labels.to(device)
            logits = model(images)
            loss = criterion(logits, labels)
            if training:
                optimizer.zero_grad()
                loss.backward()
                optimizer.step()
            total += loss.item() * len(labels)
            hits += (logits.argmax(1) == labels).sum().item()
    return total / len(loader.dataset), hits / len(loader.dataset)

best_loss, wait = float('inf'), 0
for epoch in range(EPOCHS):
    train_result = measure(train_loader, True)
    val_loss, val_acc = measure(val_loader)
    print(epoch + 1, *train_result, val_loss, val_acc)
    scheduler.step(val_loss)
    if val_loss < best_loss:
        best_loss, wait = val_loss, 0
        best_state = deepcopy(model.state_dict())
    else:
        wait += 1
        if wait >= 5:
            break
model.load_state_dict(best_state)
print("테스트", *measure(test_loader))
