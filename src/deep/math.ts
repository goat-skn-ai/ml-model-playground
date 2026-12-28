export const methods = ['SGD', 'Momentum', 'Adagrad', 'RMSProp', 'Adam']
export class Random {
  state = new Uint32Array(624)
  index = 624
  constructor(seed = 42) {
    this.state[0] = seed
    for (let i = 1; i < 624; i++) {
      const v = this.state[i - 1]
      this.state[i] = Math.imul(1812433253, v ^ (v >>> 30)) + i
    }
  }
  next() {
    const a = this.state
    if (this.index === 624) {
      for (let i = 0; i < 624; i++) {
        const y = (a[i] & 0x80000000) | (a[(i + 1) % 624] & 0x7fffffff)
        a[i] = a[(i + 397) % 624] ^ (y >>> 1) ^ (y & 1 ? 0x9908b0df : 0)
      }
      this.index = 0
    }
    let y = a[this.index++]
    y ^= y >>> 11
    y ^= (y << 7) & 0x9d2c5680
    y ^= (y << 15) & 0xefc60000
    return (y ^ (y >>> 18)) >>> 0
  }
  drop(p: number) {
    return !p
      ? 1
      : ((this.next() & 0x1fffff) * 4294967296 + this.next()) / 2 ** 53 < 1 - p
        ? 1 / (1 - p)
        : 0
  }
}
export function updater(method: string, n: number, lr: number, wd = 0, single = false) {
  const Store = single || method === 'Adam' ? Float32Array : Float64Array,
    a = new Store(n),
    b = new Store(n)
  let t = 0
  const update = (w: Float32Array | number[], g: ArrayLike<number>) => {
    t++
    const m = 1 - 0.9 ** t,
      v = 1 - 0.999 ** t
    for (let i = 0; i < n; i++) {
      const f = Math.fround,
        d = method === 'Adam' ? f(g[i] + wd * w[i]) : g[i]
      let step = d
      switch (method) {
        case 'Momentum':
          step = a[i] = 0.9 * a[i] + d
          break
        case 'Adagrad':
          b[i] += d * d
          step = d / (Math.sqrt(b[i]) + 1e-10)
          break
        case 'RMSProp':
          if (single) {
            b[i] = f(f(0.9) * b[i]) + f(f(0.1) * d) * d
            w[i] -= f(f(f(lr) * d) / f(f(Math.sqrt(b[i])) + f(1e-8)))
            continue
          }
          b[i] = 0.9 * b[i] + 0.1 * d * d
          step = d / (Math.sqrt(b[i]) + 1e-8)
          break
        case 'Adam':
          a[i] = a[i] + f(0.1) * f(d - a[i])
          b[i] = f(f(0.999) * b[i]) + f(f(0.001) * d) * d
          step = f(f(lr / m) * a[i]) / f(f(f(Math.sqrt(b[i])) / f(Math.sqrt(v))) + f(1e-8))
      }
      w[i] -= method === 'Adam' ? f(step) : lr * step
    }
  }
  return Object.assign(update, {
    snapshot: () => ({ a: a.slice(), b: b.slice(), t }),
    restore: (state: { a: ArrayLike<number>; b: ArrayLike<number>; t: number }) => {
      a.set(state.a)
      b.set(state.b)
      t = state.t
    },
  })
}

export const relu = (x: number) => Math.max(0, x)
export const reluGrad = (x: number) => (x > 0 ? 1 : 0)
export class Linear {
  w: Float32Array
  g: Float32Array
  update: ReturnType<typeof updater>
  constructor(
    public input: number,
    public output: number,
    r: Random,
    wd = 0,
  ) {
    const limit = Math.fround(1 / Math.sqrt(input))
    this.w = Float32Array.from(
      { length: (input + 1) * output },
      () => ((r.next() & 0xffffff) / 8388608 - 1) * limit,
    )
    this.g = new Float32Array(this.w.length)
    this.update = updater('Adam', this.w.length, 0.01, wd)
  }
  forward(x: Float32Array) {
    const { input: k, output: n, w } = this,
      y = new Float32Array((x.length / k) * n)
    for (let i = 0, j = 0; i < x.length; i += k) {
      for (let a = 0; a < n; a++) {
        let s = 0
        for (let b = 0; b < k; b++) s = Math.fround(s + x[i + b] * w[a * k + b])
        y[j++] = s + w[k * n + a]
      }
    }
    return y
  }
  backward(x: Float32Array, dy: Float32Array) {
    const { input: k, output: n, w, g } = this,
      dx = new Float32Array(x.length)
    g.fill(0)
    // 편향의 기울기는 여덟 부분합을 따로 쌓은 뒤 더한다.
    const bsum = new Float32Array(n * 8)
    for (let i = 0, j = 0; i < x.length; i += k, j += n)
      for (let a = 0; a < n; a++) {
        const d = dy[j + a]
        if (!d) continue
        bsum[((i / k) % 8) * n + a] += d
        for (let b = 0; b < k; b++) {
          g[a * k + b] += x[i + b] * d
          dx[i + b] += w[a * k + b] * d
        }
      }
    for (let j = 0; j < bsum.length; j++) g[k * n + (j % n)] += bsum[j]
    return dx
  }
}
export function mse(y: ArrayLike<number>, target: ArrayLike<number>) {
  let loss = 0
  const grad = new Float64Array(y.length)
  for (let i = 0; i < y.length; i++) {
    const d = y[i] - target[i]
    loss += d * d
    grad[i] = (2 * d) / y.length
  }
  return { loss: loss / y.length, grad }
}
// 두 종류의 로짓 차이로 교차 엔트로피와 기울기를 계산한다.
export function cross(z: Float32Array, y: number[]) {
  const grad = new Float32Array(z.length),
    correct: number[] = []
  let loss = 0,
    hits = 0
  for (let i = 0; i < y.length; i++) {
    const d = Math.fround(z[2 * i + 1] - z[2 * i]),
      a = y[i] ? -d : d
    loss += Math.max(0, a) + Math.log1p(Math.exp(-Math.abs(a)))

    // log_softmax를 거친 두 출력의 기울기를 각각 단정밀도로 계산한다.
    const f = Math.fround,
      l = f(Math.log(f(1 + Math.exp(-Math.abs(d)))))
    grad[2 * i] = f(f(Math.exp(f(-Math.max(0, d) - l))) * f(1 / y.length)) - (1 - y[i]) * f(1 / y.length)
    grad[2 * i + 1] = f(f(Math.exp(f(Math.min(0, d) - l))) * f(1 / y.length)) - y[i] * f(1 / y.length)
    correct.push(+(+(d > 0) === y[i]))
    hits += correct[i]
  }
  return { loss: loss / y.length, grad, acc: hits / y.length, correct }
}
export function normalizeRows(
  rows: number[][],
  running?: { mean: number[]; variance: number[] },
  training = true,
) {
  return rows.map((row, i) => {
    const n = row.length,
      avg = row.reduce((a, b) => a + b) / n,
      v = row.reduce((s, x) => s + (x - avg) ** 2, 0) / n
    if (running && training) {
      running.mean[i] = 0.9 * running.mean[i] + 0.1 * avg
      running.variance[i] = 0.9 * running.variance[i] + (0.1 * v * n) / (n - 1)
    }
    return row.map(
      (x) =>
        (x - (running && !training ? running.mean[i] : avg)) /
        Math.sqrt((running && !training ? running.variance[i] : v) + 1e-5),
    )
  })
}
export const transpose = (x: number[][]) => x[0].map((_, i) => x.map((row) => row[i]))
export const batchNorm = (x: number[][], state: { mean: number[]; variance: number[] }, train = true) =>
  transpose(normalizeRows(transpose(x), state, train))
