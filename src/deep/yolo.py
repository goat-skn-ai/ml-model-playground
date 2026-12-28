from pathlib import Path
from ultralytics import YOLO

weights = Path("models/yolo11n.pt")
data = Path("data/my_detection/data.yaml")
assert weights.is_file() and data.is_file()
model = YOLO(str(weights))
model.train(data=str(data), epochs=20, imgsz=640, batch=4, workers=0, device="cpu")
best = YOLO(str(model.trainer.best))
metrics = best.val(data=str(data), split="val", imgsz=640, batch=4, workers=0, device="cpu")
print(metrics.box.mp, metrics.box.mr, metrics.box.map50, metrics.box.map)
# ---
from pathlib import Path
from ultralytics import YOLO

weights = Path("models/yolo11n.pt")
photo = Path("data/yolo_bus.jpg")
assert weights.is_file() and photo.is_file()
model = YOLO(str(weights))
for threshold in [0.25, 0.90]:
    result = model.predict(source=str(photo), conf=threshold, iou=0.70,
                           imgsz=640, device="cpu", verbose=False)[0]
    print("기준", threshold, "탐지 수", len(result.boxes))
    for box in result.boxes:
        print(result.names[int(box.cls.item())], round(box.conf.item(), 3),
              [round(x, 1) for x in box.xyxy[0].tolist()])
