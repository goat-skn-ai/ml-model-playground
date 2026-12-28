export function pass(w: number[], old: number[], lr: number) {
  const z = 2 * w[0] + w[1],
    h = Math.max(z, 0),
    p = h * w[2] + w[3],
    d = 2 * (p - 1),
    g = z > 0 ? d * w[2] : 0
  const local = [2 * g, g, d * h, d],
    grad = local.map((v, i) => v + old[i])
  return { z, h, p, loss: (p - 1) ** 2, d, local, grad, next: w.map((v, i) => v - lr * grad[i]) }
}
export function review(x: number, t: number, w: number, lr: number) {
  const p = x * w,
    grad = 2 * (p - t) * x,
    next = w - lr * grad
  return { p, loss: (p - t) ** 2, grad, next, after: x * next, end: (x * next - t) ** 2 }
}
export function shapes(n: number, c: number, h: number, w: number, k: number) {
  return { conv: [n, k, h, w], pool: [n, k, h / 2, w / 2], size: c * 9 }
}
export function square(start: number, lr: number, count: number) {
  let x = start
  return Array.from({ length: count + 1 }, () => {
    const row = { x, y: x * x, g: 2 * x }
    x -= lr * row.g
    return row
  })
}
