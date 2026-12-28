import { Linear, Random } from './math'
import data from './line.json'
export function fitLine(
  { batch, rate, epochs }: Record<string, number>,
  progress = (n: number) => {
    void n
  },
) {
  const [X, Y] = data,
    r = new Random(),
    initial = new Linear(1, 1, r)
  let [w, b] = initial.w
  const weights = [w],
    bias = [b],
    loss: number[] = [],
    f = Math.fround
  const error = (i: number) => f(f(w * X[i] + b) - Y[i])
  const total = epochs * Math.floor(100 / batch)
  for (let epoch = 0; epoch < epochs; epoch++) {
    // DataLoader가 만든 두 시드 중 두 번째의 하위 32비트로 순서를 섞는다.
    r.next()
    r.next()
    r.next()
    const random = new Random(r.next()),
      ids = X.map((_, i) => i)
    for (let i = 0; i < 99; i++) {
      const j = i + (random.next() % (100 - i))
      ;[ids[i], ids[j]] = [ids[j], ids[i]]
    }
    for (let i = 0; i + batch <= 100; i += batch) {
      let dw = 0,
        db = 0,
        sum = 0
      for (let j = i; j < i + batch; j++) {
        const k = ids[j],
          d = error(k),
          g = f(f(2 / batch) * d)
        dw = f(dw + g * X[k])
        db = f(db + g)
        sum += f(d * d)
      }
      if (!Number.isFinite(f(sum))) return { diverged: true, total, loss, weights, bias, mse: 0 }
      loss.push(sum / batch)
      w = f(w - f(rate) * dw)
      b = f(b - f(rate) * db)
      weights.push(w)
      bias.push(b)
    }
    progress((epoch + 1) / epochs)
  }
  const mse = f(X.reduce((s, _, i) => s + error(i) ** 2, 0) / 100)
  return { total, loss, weights, bias, diverged: !Number.isFinite(mse), mse }
}
