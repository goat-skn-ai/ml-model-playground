import { updater, mse, methods } from './math'
import data from './linear.json'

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
