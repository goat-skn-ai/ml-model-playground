import { test, expect } from 'vitest'
import { first, second, region2 } from '../src/boosting/wine'
import * as income from '../src/boosting/income'
import { sigmoid } from '../src/boosting/math'
import ref from './boostingReference.json'
function near(values: number[], expected: number[]) {
  expect(values).toHaveLength(expected.length)
  values.forEach((v, i) => expect(Math.abs(v - expected[i])).toBeLessThan(1e-4))
}
test('XGBoost 3.5.0 · 두 라운드의 열 병과 지역 예측', () => {
  ;[first, second].forEach((t, i) => {
    near([...t.prob, t.newProb].flat(), ref.wine[i].prob.flat())
    near([...t.scores, t.next].flat(), ref.wine[i].score.flat())
  })
  near(
    first.trees.map((t) => t.best.gain),
    [1.875, 8 / 3, 8 / 3],
  )
  near(
    second.trees[1].best.sides.flatMap((g) => [g.g, g.w, g.leaf]),
    [1.60754, 1.60754, 0.6165, -1.54704, 1.54704, -0.6074],
  )
  near([region2.next[0], region2.next[5]], ref.reg)
})
test('LightGBM 4.7.0 · 열두 명과 새 사람', () => {
  const rounds = [income.first, income.second]
  rounds.forEach((r, i) => near(r.next.map(sigmoid), ref.income[i]))
  near(
    rounds.flatMap((r) => [r.all[1].gain, r.winners[1].gain]),
    ref.gains,
  )
  near(
    income.first.all.map((q) => q.gain),
    [4 / 9, 4 / 3, 4 / 9, 4 / 9, 0, 4 / 9],
  )
  near(
    income.second.leaves.map((l) => l.g),
    [-0.50458, -0.53788, 1.07576],
  )
  near(
    income.first.leaves.map((l) => l.leaf),
    [-2 / 3, -2, 2],
  )
  near([income.second.leaves[1].prob], [ref.newIncome])
})
