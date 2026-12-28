import { Random, Linear, updater } from './math'
export function fitXor(
  { lr, steps, clear }: Record<string, number>,
  progress = (n: number) => {
    void n
  },
) {
  const r = new Random(),
    a = new Linear(2, 4, r),
    b = new Linear(4, 1, r)
  const x = new Float32Array([0, 0, 0, 1, 1, 0, 1, 1]),
    y = [0, 1, 1, 0],
    loss: number[] = []
  const updates = [a, b].map((layer) => {
    const sum = new Float32Array(layer.g.length),
      update = updater('Adam', sum.length, lr)
    return () => {
      layer.g.forEach((g, i) => (sum[i] = clear ? g : sum[i] + g))
      update(layer.w, sum)
    }
  })
  let p: number[] = []
  for (let i = 0; i <= steps; i++) {
    const h = a.forward(x).map(Math.tanh),
      z = b.forward(h)
    p = Array.from(z, (v) => Math.fround(1 / (1 + Math.exp(-v))))
    loss.push(
      z.reduce((s, v, j) => s + Math.max(0, v) - v * y[j] + Math.log1p(Math.exp(-Math.abs(v))), 0) / 4,
    )
    if (i === steps) break
    const dh = b.backward(
      h,
      z.map((_, j) => (p[j] - y[j]) / 4),
    )
    a.backward(
      x,
      dh.map((v, j) => v * (1 - h[j] * h[j])),
    )
    updates.forEach((fn) => fn())
    if (i % 20 === 0) progress(i / steps)
  }
  return { loss, p }
}
