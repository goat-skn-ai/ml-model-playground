import { Random, Linear, updater, relu, reluGrad, cross, mse, methods } from './math'
import data from './linear.json'
import points from './points.json'
export function optimize(problem: string, method: string, lr: number, steps: number) {
  const scalar = problem === 'scalar',
    w = scalar ? [-5] : new Float32Array(data.w),
    update = updater(method, w.length, lr, 0, !scalar)
  const losses: number[] = [],
    path: number[][] = []
  for (let t = 0; t <= steps; t++) {
    path.push([...w])
    if (scalar) {
      losses.push((w[0] - 3) ** 2)
      if (t < steps) update(w, [2 * (w[0] - 3)])
    } else {
      const f = Math.fround
      const y = data.y.map((_, i) => {
        let sum = 0
        for (let k = 0; k < 3; k++) sum = f(sum + w[k] * data.x[i * 3 + k])
        return f(sum + w[3])
      })
      const { loss } = mse(y, data.y)
      losses.push(loss)
      // CPU의 단정밀도 합산 순서에 맞춰 편향 기울기를 네 묶음으로 더한다.
      const g = new Float32Array(4),
        bias = new Float32Array(16)
      for (let i = 0; i < y.length; i++) {
        const d = f(f(y[i] - data.y[i]) * f(2 / y.length))
        for (let j = 0; j < 3; j++) g[j] += d * data.x[3 * i + j]
        bias[i % 16] += d
      }
      for (let j = 0; j < 4; j++) {
        for (let k = 4; k < 16; k += 4) bias[j] += bias[k + j]
        g[3] += bias[j]
      }
      if (t < steps) update(w, g)
    }
  }
  return { method, lr, losses, path }
}
export function network(hidden: number, wd: number, r: Random) {
  return [new Linear(2, hidden, r, wd), new Linear(hidden, hidden, r, wd), new Linear(hidden, 2, r, wd)]
}
export function train(
  hidden: number,
  p: number,
  wd: number,
  epochs: number,
  progress?: (epoch: number) => void,
) {
  const rng = new Random(),
    layers = network(hidden, wd, rng)
  // 기준 모델과 같은 가중치를 복사하는 두 번째 모델의 초기화 난수도 소비한다.
  network(hidden, wd, rng)
  const [a, b, c] = layers,
    x = new Float32Array(points.X_train),
    all = new Float32Array([...points.X_train, ...points.X_val])
  // 평가 시 입력 뉴런 하나에 연결된 가중치들을 나란히 놓고, 0인 출력은 건너뛴다.
  const wt = new Float32Array(hidden * hidden)
  const sum = new Float32Array(hidden)
  const logits = new Float32Array(all.length)
  function predict(inputs: Float32Array, out: Float32Array) {
    const h = hidden,
      size = h * h,
      aw = a.w,
      bw = b.w,
      cw = c.w
    for (let j = 0; j < h; j++) for (let k = 0; k < h; k++) wt[k * h + j] = bw[j * h + k]
    for (let i = 0; i < inputs.length; i += 2) {
      sum.fill(0)
      for (let k = 0; k < h; k++) {
        const v = Math.fround(
          Math.fround(Math.fround(inputs[i] * aw[2 * k]) + inputs[i + 1] * aw[2 * k + 1]) +
            aw[2 * h + k],
        )
        if (v <= 0) continue
        const offset = k * h
        for (let j = 0; j < h; j += 4) {
          sum[j] += v * wt[offset + j]
          sum[j + 1] += v * wt[offset + j + 1]
          sum[j + 2] += v * wt[offset + j + 2]
          sum[j + 3] += v * wt[offset + j + 3]
        }
      }
      let left = 0,
        right = 0
      for (let j = 0; j < h; j++) {
        const v = Math.fround(sum[j] + bw[size + j])
        if (v <= 0) continue
        left = Math.fround(left + v * cw[j])
        right = Math.fround(right + v * cw[h + j])
      }
      out[i] = left + cw[h * 2]
      out[i + 1] = right + cw[h * 2 + 1]
    }
    return out
  }
  const history: number[][] = []
  let correct: number[] = [],
    best = 0
  for (let epoch = 1; epoch <= epochs; epoch++) {
    const mask = (v: number) => relu(v) * rng.drop(p)
    const h1 = a.forward(x).map(mask),
      h2 = b.forward(h1).map(mask)
    const grad = cross(c.forward(h2), points.y_train).grad
    const back = (g: Float32Array, h: Float32Array) => {
      for (let i = 0; i < h.length; i++) g[i] *= reluGrad(h[i]) / (1 - p)
      return g
    }
    const d2 = back(c.backward(h2, grad), h2)
    a.backward(x, back(b.backward(h1, d2), h1))
    for (const l of layers) l.update(l.w, l.g)
    const z = predict(all, logits),
      t = cross(z.subarray(0, 160), points.y_train),
      v = cross(z.subarray(160), points.y_val)
    history.push([t.loss, t.acc, v.loss, v.acc])
    correct = v.correct
    if (v.loss < history[best][2]) best = epoch - 1
    if (epoch % 5 === 0) progress?.(epoch)
  }
  const grid: number[] = []
  if (progress) {
    const xy = new Float32Array(96 * 72 * 2)
    for (let i = 0; i < 96 * 72; i++) {
      xy[i * 2] = (((i % 96) + 0.5) / 96 - 0.5) * 6
      xy[i * 2 + 1] = (0.5 - (Math.floor(i / 96) + 0.5) / 72) * 6
    }
    const z = predict(xy, new Float32Array(xy.length))
    for (let i = 0; i < z.length; i += 2) grid.push(1 / (1 + Math.exp(z[i] - z[i + 1])))
  }
  return { history, best, correct, grid }
}
export type Training = ReturnType<typeof train>
export type Trace = ReturnType<typeof optimize>
export function compareAll(problem: string, lr: number, steps: number, lesson: boolean) {
  return methods.map((name, i) =>
    optimize(
      problem,
      name,
      lesson ? (problem === 'scalar' ? [0.1, 0.05, 0.8, 0.1, 0.1][i] : 0.05) : lr,
      steps,
    ),
  )
}
