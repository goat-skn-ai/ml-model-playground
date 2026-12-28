import { Linear, Random, updater } from './math'

// 2,000장의 픽셀 뒤에 학습 1,000장, 검증 500장, 테스트 500장 순서로 정답이 온다.
export const labelOffset = 2000 * 28 * 28
const batch = 32
const buffer = (n: number) => new Float32Array(batch * n)

// NCHW. 패딩과 풀링 위치를 재사용해 최대값을 낸 칸에만 기울기를 보낸다.
function block(d: number, c: number, o: number, r: Random) {
  const layer = new Linear(c * 9, o, r),
    { w, g } = layer
  const p = d + 2,
    area = d * d,
    plane = p * p,
    count = (o * area) / 4
  const x = buffer(c * plane),
    dx = buffer(c * plane),
    z = buffer(o * area),
    y = buffer(count),
    dy = buffer(count)
  const arg = new Int32Array(y.length)
  function forward(input: Float32Array, n: number) {
    for (let i = 0; i < n * c; i++)
      for (let h = 0; h < d; h++) {
        const a = i * plane + (h + 1) * p + 1,
          b = i * area + h * d
        for (let j = 0; j < d; j++) x[a + j] = input[b + j]
      }
    let t = 0
    for (let i = 0; i < n; i++)
      for (let a = 0; a < o; a++) {
        const start = (i * o + a) * area
        z.fill(w[c * 9 * o + a], start, start + area)
        for (let b = 0; b < c; b++) {
          const l = (a * c + b) * 9,
            A = w[l],
            B = w[l + 1],
            C = w[l + 2],
            D = w[l + 3],
            E = w[l + 4],
            F = w[l + 5],
            G = w[l + 6],
            H = w[l + 7],
            I = w[l + 8]
          for (let h = 0; h < d; h++) {
            let q = (i * c + b) * plane + h * p,
              k = start + h * d
            for (let j = 0; j < d; j++, q++, k++)
              z[k] +=
                x[q] * A +
                x[q + 1] * B +
                x[q + 2] * C +
                x[q + p] * D +
                x[q + p + 1] * E +
                x[q + p + 2] * F +
                x[q + 2 * p] * G +
                x[q + 2 * p + 1] * H +
                x[q + 2 * p + 2] * I
          }
        }
        for (let h = 0; h < d; h += 2)
          for (let j = 0; j < d; j += 2) {
            const k = start + h * d + j
            let m = k
            if (z[k + 1] > z[m]) m = k + 1
            if (z[k + d] > z[m]) m = k + d
            if (z[k + d + 1] > z[m]) m = k + d + 1
            y[t] = Math.max(0, z[m])
            arg[t++] = z[m] > 0 ? h * p + j + m - k + (m >= k + d ? 2 : 0) : -1
          }
      }
  }
  function backward(n: number, prev?: Float32Array) {
    g.fill(0)
    if (prev) dx.fill(0)
    let t = 0
    for (let i = 0; i < n; i++)
      for (let a = 0; a < o; a++)
        for (let j = 0; j < area / 4; j++, t++) {
          const v = dy[t],
            pos = arg[t]
          if (!v || pos < 0) continue
          g[c * 9 * o + a] += v
          for (let b = 0; b < c; b++) {
            let q = (i * c + b) * plane + pos,
              l = (a * c + b) * 9
            for (let h = 0; h < 3; h++, q += p, l += 3) {
              g[l] += v * x[q]
              g[l + 1] += v * x[q + 1]
              g[l + 2] += v * x[q + 2]
              if (prev) {
                dx[q] += w[l] * v
                dx[q + 1] += w[l + 1] * v
                dx[q + 2] += w[l + 2] * v
              }
            }
          }
        }
    if (prev)
      for (let i = 0; i < n * c; i++)
        for (let h = 0; h < d; h++) {
          const a = i * plane + (h + 1) * p + 1,
            b = i * area + h * d
          for (let j = 0; j < d; j++) prev[b + j] = dx[a + j]
        }
  }
  return { layer, forward, backward, y, z, dy }
}
function dense(input: number, output: number, r: Random) {
  const layer = new Linear(input, output, r),
    { w, g } = layer,
    y = buffer(output),
    dy = buffer(output)
  function forward(x: Float32Array, n: number) {
    for (let i = 0; i < n; i++)
      for (let a = 0; a < output; a++) {
        let v = 0
        for (let b = 0; b < input; b++) v = Math.fround(v + w[a * input + b] * x[i * input + b])
        y[i * output + a] = v + w[input * output + a]
      }
  }
  function backward(x: Float32Array, n: number, dx: Float32Array) {
    g.fill(0)
    dx.fill(0)
    for (let i = 0; i < n; i++)
      for (let a = 0; a < output; a++) {
        const v = dy[i * output + a]
        if (!v) continue
        g[input * output + a] += v
        for (let b = 0; b < input; b++) {
          g[a * input + b] += v * x[i * input + b]
          dx[i * input + b] += v * w[a * input + b]
        }
      }
  }
  return { layer, forward, backward, y, dy }
}

export type FashionConfig = { size: number; k: number; lr: number; dropout: number; epochs: number }
export const parameters = (k: number) => 10 * k + 2 * k * (9 * k + 1) + (98 * k + 1) * 32 + 330
export function trainFashion(
  raw: Uint8Array,
  { size, k, lr, dropout, epochs }: FashionConfig,
  progress?: (ratio: number) => void,
  first?: (loss: number, layers: Linear[]) => void,
) {
  const r = new Random(),
    a = block(28, 1, k, r),
    b = block(14, k, k * 2, r),
    hidden = dense(98 * k, 32, r),
    last = dense(32, 10, r)
  const layers = [a.layer, b.layer, hidden.layer, last.layer],
    saved = layers.map((l) => l.w.slice())
  for (const l of layers) l.update = updater('Adam', l.w.length, lr)
  const ids = new Int32Array(size),
    x = buffer(784),
    m1 = buffer(98 * k),
    m2 = buffer(32),
    pred = new Uint8Array(500),
    correct = new Uint8Array(500)
  const history: number[][] = []
  let best = 0,
    done = 0
  const total = epochs * (size + 500) + 500
  function load(id: number, i: number) {
    for (let j = 0; j < 784; j++) x[i * 784 + j] = (Math.fround(raw[id * 784 + j] / 255) - 0.5) * 2
  }
  function pass(start: number, length: number, training = false) {
    let loss = 0,
      hits = 0
    for (let t = 0; t < length; t += batch) {
      const n = Math.min(batch, length - t)
      for (let i = 0; i < n; i++) load(training ? ids[t + i] : start + t + i, i)
      a.forward(x, n)
      b.forward(a.y, n)
      if (training && dropout) for (let j = 0; j < n * 98 * k; j++) b.y[j] *= m1[j] = r.drop(dropout)
      hidden.forward(b.y, n)
      for (let j = 0; j < n * 32; j++) {
        const scale = training ? r.drop(dropout) : 1
        hidden.y[j] *= m2[j] = hidden.y[j] > 0 ? scale : 0
      }
      last.forward(hidden.y, n)
      const { y, dy } = last
      for (let i = 0; i < n; i++) {
        const q = i * 10,
          target = raw[labelOffset + (training ? ids[t + i] : start + t + i)]
        let max = q,
          s = 0
        for (let j = q + 1; j < q + 10; j++) if (y[j] > y[max]) max = j
        for (let j = q; j < q + 10; j++) s += Math.exp(y[j] - y[max])
        loss += Math.log(s) + y[max] - y[q + target]
        if (max - q === target) hits++
        if (training)
          for (let j = q; j < q + 10; j++)
            dy[j] = (Math.exp(y[j] - y[max]) / s - Number(j === q + target)) / n
        else pred[t + i] = max - q
      }
      if (training) {
        last.backward(hidden.y, n, hidden.dy)
        for (let j = 0; j < n * 32; j++) hidden.dy[j] *= m2[j]
        hidden.backward(b.y, n, b.dy)
        if (dropout) for (let j = 0; j < n * 98 * k; j++) b.dy[j] *= m1[j]
        b.backward(n, a.dy)
        a.backward(n)
        if (!done) first?.(loss / n, layers)
        for (const layer of layers) layer.update(layer.w, layer.g)
      }
      done += n
      progress?.(done / total)
    }
    return [loss / length, hits / length]
  }
  for (let epoch = 1; epoch <= epochs; epoch++) {
    // DataLoader 기본 시드와 RandomSampler 시드가 각각 난수 두 개를 쓴다.
    r.next()
    r.next()
    r.next()
    const shuffle = new Random(r.next())
    for (let i = 0; i < size; i++) ids[i] = i
    for (let i = 0; i < size - 1; i++) {
      const j = i + (shuffle.next() % (size - i)),
        v = ids[i]
      ids[i] = ids[j]
      ids[j] = v
    }
    const row = [...pass(0, size, true), ...pass(1000, 500)]
    history.push(row)
    if (!best || row[2] < history[best - 1][2]) {
      best = epoch
      layers.forEach((l, i) => saved[i].set(l.w))
      for (let i = 0; i < 500; i++) correct[i] = Number(pred[i] === raw[labelOffset + 1000 + i])
    }
  }
  layers.forEach((l, i) => l.w.set(saved[i]))
  const [testLoss, testAcc] = pass(1500, 500)
  load(1, 0)
  a.forward(x, 1)
  b.forward(a.y, 1)
  return {
    history,
    best,
    testLoss,
    testAcc,
    pred,
    correct: Array.from(correct),
    maps: [a.z.slice(0, k * 784), b.z.slice(0, 2 * k * 196)],
  }
}
export type FashionResult = ReturnType<typeof trainFashion>
