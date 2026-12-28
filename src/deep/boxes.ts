export type Box = { x: number; y: number; w: number; h: number }
export function corners({ x, y, w, h }: Box) {
  return [x, y, x + w, y + h]
}
export function overlap(a: Box, b: Box) {
  const x = Math.max(a.x, b.x),
    y = Math.max(a.y, b.y)
  const w = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - x),
    h = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - y)
  const area = w * h,
    union = a.w * a.h + b.w * b.h - area
  return { x, y, w, h, area, union, iou: area / union }
}
export const scores = [0.95, 0.82, 0.9]
export function suppress(boxes: Box[], confidence: number, threshold: number, values = scores) {
  const ids = boxes.map((_, i) => i)
  const rejected = ids.filter((i) => values[i] <= confidence)
  let pending = ids.filter((i) => values[i] > confidence).sort((i, j) => values[j] - values[i])
  const steps: { keep: number; removed: { id: number; iou: number }[] }[] = []
  while (pending.length) {
    const keep = pending.shift()!
    const removed = pending
      .map((id) => ({ id, iou: overlap(boxes[keep], boxes[id]).iou }))
      .filter((x) => x.iou > threshold)
    steps.push({ keep, removed })
    const ids = new Set(removed.map((x) => x.id))
    pending = pending.filter((i) => !ids.has(i))
  }
  return { steps, rejected, kept: steps.map((step) => step.keep) }
}
