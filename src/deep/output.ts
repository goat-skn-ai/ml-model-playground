import { Linear, Random, updater, relu, mse } from './math'
import { softmax } from './functions'
export const shapes = [
  [2, 10, 1],
  [30, 32, 16, 1],
  [4, 64, 3],
]
export type DataSet = { X_train: number[]; y_train: number[]; X_test: number[]; y_test: number[] }
export function fit(
  data: DataSet,
  problem: number,
  lr: number,
  epochs: number,
  progress?: (i: number) => void,
) {
  const rng = new Random()
  if (!problem) for (let i = 0; i < 216 + 116; i++) rng.next()
  const sizes = shapes[problem]
  const layers = sizes.slice(1).map((out, i) => {
    const l = new Linear(sizes[i], out, rng)
    l.update = updater('Adam', l.w.length, lr)
    return l
  })
  const x = new Float32Array(data.X_train),
    y = data.y_train,
    n = y.length
  function forward(input: Float32Array) {
    const states: Float32Array[] = [input]
    for (const l of layers) {
      const z = l.forward(states.at(-1)!)
      states.push(l === layers.at(-1) ? z : z.map(relu))
    }
    return states
  }
  const loss: number[] = []
  for (let e = 1; e <= epochs; e++) {
    const states = forward(x),
      z = states.at(-1)!
    let g: Float32Array = new Float32Array(z.length),
      cost = 0
    if (!problem) {
      const r = mse(z, y)
      cost = r.loss
      g.set(r.grad)
    } else
      for (let i = 0; i < n; i++) {
        if (problem === 1) {
          const a = y[i] ? -z[i] : z[i]
          cost += (Math.max(a, 0) + Math.log1p(Math.exp(-Math.abs(a)))) / n
          g[i] = (Math.fround(1 / (1 + Math.exp(-z[i]))) - y[i]) / n
        } else {
          const p = softmax(Array.from(z.subarray(i * 3, i * 3 + 3)))
          cost -= Math.log(p[y[i]]) / n
          for (let j = 0; j < 3; j++) g[i * 3 + j] = (p[j] - Number(y[i] === j)) / n
        }
      }
    if (!Number.isFinite(cost)) throw new Error('발산')
    loss.push(cost)
    for (let i = layers.length - 1; i >= 0; i--) {
      const l = layers[i]
      g = l.backward(states[i], g)
      l.update(l.w, l.g)
      if (i) for (let j = 0; j < g.length; j++) if (!states[i][j]) g[j] = 0
    }
    if (e % Math.ceil(epochs / 100) === 0) progress?.(e)
  }
  const scores = forward(new Float32Array(data.X_test)).at(-1)!
  return {
    loss,
    rows: data.y_test.map((target, i) => {
      const z = Array.from(scores.slice(i * sizes.at(-1)!, (i + 1) * sizes.at(-1)!))
      return { target, z, p: problem === 2 ? softmax(z) : [1 / (1 + Math.exp(-z[0]))] }
    }),
  }
}
export type Fit = ReturnType<typeof fit>
export function evaluate(rows: Fit['rows'], problem: number, threshold: number) {
  const pred = rows.map(({ z, p }) =>
    problem === 0 ? z[0] : problem === 1 ? Number(p[0] >= threshold) : p.indexOf(Math.max(...p)),
  )
  const wrong = rows.filter((r, i) => pred[i] !== r.target)
  const missed = wrong.filter((r) => !r.target).length
  return {
    pred,
    missed,
    other: wrong.length - missed,
    errors: wrong.length,
    accuracy: 1 - wrong.length / rows.length,
  }
}
