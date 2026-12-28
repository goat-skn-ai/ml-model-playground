import { format, power } from '../src/deep/settings'
import { it, expect } from 'vitest'
import ref from './torch-reference.json'
import {
  batchNorm,
  normalizeRows,
  Random,
  cross,
  mse,
  relu,
  reluGrad,
  Linear,
  methods,
  updater,
} from '../src/deep/math'
import { train, network, optimize } from '../src/deep/train'
import cifar from '../src/deep/cifar.json'
function check(x: ArrayLike<number>, y: number[], tol = 1e-5) {
  expect(x.length).toBe(y.length)
  expect(y.reduce((m, v, i) => Math.max(m, Math.abs(v - x[i])), 0)).toBeLessThanOrEqual(tol)
}
it('층별 순전파와 역전파', () => {
  const x = new Float32Array([-1, 2, 3, -4]),
    l = new Linear(2, 2, new Random())
  l.w.set([1, 2, 3, 4, 0.1, 0.2])
  check([...l.forward(x), ...l.backward(x, new Float32Array(4).fill(1)), ...l.g], ref.linear)
  const ce = cross(x, [0, 1]),
    m = mse(x, [1, 1, 1, 1])
  check([ce.loss, ...ce.grad], ref.losses[0])
  check([m.loss, ...m.grad], ref.losses[1])
  check([x.map(relu).reduce((a, b) => a + b), ...x.map(reluGrad)], ref.losses[2])
  const a = [
      [1, 10, 100],
      [2, 20, 110],
      [3, 30, 120],
      [4, 40, 130],
    ],
    s = { mean: [0, 0, 0], variance: [1, 1, 1] }
  check(
    [...batchNorm(a, s).flat(), ...s.mean, ...s.variance, ...batchNorm(a, s, false).flat()],
    ref.norm,
  )
  check(
    normalizeRows([
      [1, 2, 3, 4],
      [10, 20, 30, 40],
      [-3, -1, 1, 3],
    ]).flat(),
    ref.layer,
  )
})
it('시드 42와 Dropout 가림 및 배율', () => {
  for (const [i, h] of [4, 8, 16, 32, 64, 128].entries())
    check(
      network(h, 0, new Random()).flatMap((l) => [...l.w]),
      ref.weights[i],
      1e-6,
    )
  for (const [i, p] of [0.1, 0.3, 0.5].entries()) {
    const r = new Random()
    check(
      Array.from({ length: 5120 }, () => r.drop(p)),
      ref.drop[i],
    )
  }
})
it('최적화 함수 10회와 회귀 손실', () => {
  const expected = [
    [0.959742, 0.012648, 0.009402],
    [2.45415, 0.05306, 0.009558],
    [5.81044, 4.24914, 2.90975],
    [3.09033, 0.288242, 0.01122],
    [4.422964, 0.598431, 0.009798],
  ]
  for (const [i, name] of [...methods, 'Adam'].entries()) {
    const w = [1, -2],
      step = updater(name, 2, 0.05, i === 5 ? 0.01 : 0)
    for (let j = 0; j < 10; j++) step(w, [0.4, -0.3])
    check(w, ref.updates[i], 1e-6)
    if (i === 5) continue
    const out = optimize('linear', name, 0.05, 100)
    expect([0, 10, 40, 100].map((t) => out.losses[t].toFixed(4))).toEqual(
      ref.regression[i].map((v) => v.toFixed(4)),
    )
    check(
      [0, 10, 40, 100].map((t) => out.losses[t]),
      [7.485825, ...expected[i]],
      0.00005,
    )
  }
})
it('포물선에서 다섯 방법의 도착점과 손실', () => {
  for (const [i, lr, n, w, l] of [
    [0, 0.02, 20, -0.536, 12.5034],
    [0, 0.1, 20, 2.9078, 0.0085],
    [0, 0.9, 20, 2.9078, 0.0085],
    [0, 1.1, 20, -303.7008, 94065.3804],
    [0, 0.1, 40, 2.9989, 0.000001],
    [1, 0.05, 40, 2.0719, 0.861401],
    [2, 0.8, 40, 1.4783, 2.315493],
    [3, 0.1, 40, -0.5741, 12.774071],
    [4, 0.1, 40, -1.2587, 18.136207],
    [1, 0.1, 40, 2.0718, 0.86162],
    [2, 0.1, 40, -3.9046, 47.674054],
  ]) {
    const t = optimize('scalar', methods[i], lr, n)
    check([t.path[n][0], t.losses[n]], [w, l], 0.00005)
  }
})
it.each(ref.rows)(
  '반달 Dropout %s 규제 %s 은닉 %s 에폭 %s',
  (p, wd, h, n, a, b, c, d) => {
    const r = train(h, p, wd, n),
      v = r.history[n - 1]
    check([v[0], v[2]], [a, c], 0.03)
    check([v[1], v[3]], [b, d], 0.01)
  },
  60000,
)
it('CIFAR-10 저장 출력', () => {
  expect(cifar).toEqual({
    epochs: [
      [1.7954, 0.3207, 1.5094, 0.4351],
      [1.4011, 0.4814, 1.1913, 0.5596],
      [1.2107, 0.5617, 1.0272, 0.6243],
      [1.0842, 0.612, 0.9331, 0.6643],
      [0.9963, 0.6456, 0.8631, 0.6953],
      [0.9193, 0.6786, 0.8454, 0.7049],
      [0.8666, 0.6957, 0.7609, 0.7311],
      [0.8224, 0.7156, 0.7171, 0.7492],
      [0.7912, 0.7252, 0.7557, 0.7399],
      [0.7602, 0.7339, 0.77, 0.7301],
    ],
    matrix: [
      [829, 24, 32, 11, 13, 1, 3, 12, 43, 32],
      [7, 909, 0, 2, 1, 1, 4, 2, 14, 60],
      [95, 7, 588, 46, 90, 50, 66, 38, 8, 12],
      [26, 9, 79, 520, 50, 183, 57, 51, 7, 18],
      [17, 5, 59, 59, 656, 17, 51, 126, 6, 4],
      [9, 2, 48, 129, 40, 650, 25, 83, 1, 13],
      [13, 6, 51, 43, 34, 17, 823, 9, 0, 4],
      [14, 3, 38, 21, 41, 41, 3, 822, 1, 16],
      [86, 28, 5, 14, 1, 5, 6, 3, 823, 29],
      [30, 67, 2, 7, 0, 2, 3, 14, 13, 862],
    ],
    test: [0.7199, 0.7482],
    sizes: [42500, 7500, 10000],
    best: 8,
    lr: 0.001,
    params: 904718,
  })
  expect(cifar.matrix.reduce((s, row, i) => s + row[i], 0)).toBe(7482)
})

it('한 번에 도착하거나 왕복하거나 발산해도 손실과 위치를 보존한다', () => {
  expect(optimize('scalar', 'SGD', 0.5, 2).losses).toEqual([64, 0, 0])
  expect(optimize('scalar', 'SGD', 1, 3).path).toEqual([[-5], [11], [-5], [11]])
  for (const lr of [1.1, 1.2]) {
    const t = optimize('linear', 'SGD', lr, 100)
    expect(t.losses.every(Number.isFinite)).toBe(true)
    expect(t.losses[100]).toBeGreaterThan(1e32)
  }
})

it('회귀 RMSProp은 단정밀도 PyTorch의 가중치와 편향을 재현한다', () => {
  const t = optimize('linear', 'RMSProp', 0.05, 100)
  check(
    t.path[100],
    [2.008510112762451, -0.9834235906600952, 0.4720504879951477, 0.27209606766700745],
    1e-6,
  )
})

it('작은 손실과 0, 큰 값과 로그 지수를 구분한다', () => {
  expect([0, 1.131e-6, 1e-9, 1.076e31].map(format)).toEqual([
    '0',
    '0.000001',
    '0.000001보다 작음',
    '1.08 × 10³¹',
  ])
  expect(power(-8)).toBe('10⁻⁸')
})
