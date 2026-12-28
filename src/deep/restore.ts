import { Random, Linear, updater, relu, mse } from './math'
import data from './save-data.json'
export function restore(
  { epochs, keep, extra }: Record<string, number>,
  progress = (n: number) => {
    void n
  },
) {
  const x = new Float32Array(data[0]),
    target = data[1],
    r = new Random(),
    probe = new Float32Array([1, 2, -1, 0.5])
  for (let i = 0; i < x.length; i++) r.next()
  function model() {
    const a = new Linear(2, 8, r),
      b = new Linear(8, 1, r),
      layers = [a, b]
    layers.forEach((l) => (l.update = updater('Adam', l.w.length, 0.03)))
    function evaluate() {
      const h = a.forward(x).map(relu)
      return { h, ...mse(b.forward(h), target) }
    }
    function train(n: number, start: number) {
      let state = evaluate()
      const losses: number[] = []
      for (let i = 0; i < n; i++) {
        const dh = b.backward(state.h, new Float32Array(state.grad))
        a.backward(
          x,
          dh.map((v, j) => (state.h[j] > 0 ? v : 0)),
        )
        layers.forEach((l) => l.update(l.w, l.g))
        state = evaluate()
        losses.push(state.loss)
        if (i % 5 === 0) progress((i + start) / (epochs + 2 * extra))
      }
      return losses
    }
    return { train, layers, predict: () => Array.from(b.forward(a.forward(probe).map(relu))) }
  }
  const original = model(),
    saved = original.train(epochs, 0).at(-1)!
  const checkpoint = original.layers.map((l) => ({
    w: l.w.slice(),
    state: keep ? l.update.snapshot() : undefined,
  }))
  const loaded = model()
  loaded.layers.forEach((l, i) => {
    const { w, state } = checkpoint[i]
    l.w.set(w)
    if (state) l.update.restore(state)
  })
  const pred = [original, loaded, model()].map((m) => m.predict())
  return {
    pred,
    continuous: [saved, ...original.train(extra, epochs)],
    loss: [saved, ...loaded.train(extra, epochs + extra)],
  }
}
