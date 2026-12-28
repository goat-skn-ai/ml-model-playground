import { it, expect } from 'vitest'
import { overlap, suppress } from '../src/deep/boxes'
import transfer from '../src/deep/transfer.json'
import yolo from '../src/deep/yolo.json'
import reference from './nms.json'
it('15 · 강아지 사진과 SVHN 두 실행의 저장값', () => {
  expect(transfer.dogs).toEqual({
    'golden retriever': 0.819,
    'Great Pyrenees': 0.0978,
    kuvasz: 0.0189,
    'Labrador retriever': 0.0113,
    clumber: 0.0077,
  })
  expect(transfer.epochs).toEqual([
    [2.1775, 0.248, 2.0141, 0.284],
    [1.9089, 0.366, 1.8597, 0.344],
    [1.7623, 0.4195, 1.761, 0.374],
  ])
  expect(transfer.runs).toEqual([
    {
      sizes: [2000, 500, 1000],
      best: 3,
      val: 1.761,
      loss: 1.7572,
      acc: 0.432,
      base: 0.206,
      time: '약 12초',
    },
    {
      sizes: [62269, 10988, 26032],
      best: 10,
      val: 1.0055,
      loss: 1.0396,
      acc: 0.6669,
      base: 0.1959,
      time: '약 21분',
    },
  ])
})
it('16 · 버스 사진의 다섯 상자와 헬멧 검증 기록', () => {
  expect(yolo.detections.map((d) => [d.name, d.score, ...d.box])).toEqual([
    ['bus', 0.94, 3.8, 229.4, 796.2, 728.4],
    ['person', 0.888, 671, 394.8, 809.8, 878.7],
    ['person', 0.878, 47.4, 399.6, 239.3, 904.2],
    ['person', 0.856, 223.1, 408.7, 344.5, 860.4],
    ['person', 0.622, 0, 556.1, 68.9, 872.4],
  ])
  expect(yolo.detections.filter((d) => d.score > 0.9).map((d) => d.name)).toEqual(['bus'])
  expect(yolo.counts).toEqual([40, 106, 10, 37])
  expect(yolo.metrics).toEqual({ Precision: 0.794, Recall: 0.378, mAP50: 0.378, 'mAP50-95': 0.194 })
})
it('16 · 떨어짐, 포함, 일치, 부분 겹침', () => {
  const a = { x: 20, y: 20, w: 100, h: 100 }
  expect(overlap(a, { ...a, x: 50, y: 50 })).toMatchObject({
    area: 4900,
    union: 15100,
    iou: 4900 / 15100,
  })
  expect(overlap(a, { ...a, x: 120 }).iou).toBe(0)
  expect(overlap(a, a).iou).toBe(1)
  expect(overlap(a, { ...a, w: 30, h: 40 }).iou).toBe(0.12)
})
it('16 · 점수가 기준과 같으면 빼고 IoU가 기준과 같으면 남긴다', () => {
  const b = [
    { x: 20, y: 20, w: 100, h: 100 },
    { x: 28, y: 28, w: 90, h: 90 },
    { x: 150, y: 30, w: 85, h: 100 },
  ]
  const result = suppress(b, 0.25, 0.5)
  expect(result.kept).toEqual([0, 2])
  expect(result.steps[0].removed).toEqual([{ id: 1, iou: 0.81 }])
  expect(suppress(b, 0.25, 0.81).kept).toEqual([0, 2, 1])
  expect(suppress(b, 0.82, 0.81).kept).toEqual([0, 2])
  expect(suppress(b, 0.9, 0.5).kept).toEqual([0])
  expect(suppress(b, 0.95, 0.5).kept).toEqual([])
})
it('16 · torchvision.ops.nms와 임의 상자 대조', () => {
  let seed = 42
  function draw(n: number) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed % n
  }
  expect(reference.filter(Boolean)).toHaveLength(98)
  reference.forEach((expected, i) => {
    const boxes = Array.from({ length: 50 }, () => {
      const x = draw(200),
        y = draw(130)
      return { x, y, w: 1 + draw(250 - x), h: 1 + draw(180 - y) }
    })
    const scores = boxes.map((_, j) => draw(1000) * 100 + j)
    if (expected) expect(suppress(boxes, -1, ((i % 9) + 1) / 10, scores).kept).toEqual(expected)
  })
})
