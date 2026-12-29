import { expect, test } from 'vitest'
import { first, second, history, prior } from '../src/boosting/visits'
import ref from './visitReference.json'
test('CatBoost 1.2.10 · 도시 값과 두 트리의 학습률 적용 후 잎 값', () => {
  history.forEach((g, i) => expect(g.value).toBeCloseTo(ref.city[i], 6))
  expect(first.first[0].total).toBeCloseTo(0.65625, 6)
  expect(first.first[0].total).toEqual(first.first[8].total)
  expect(first.second[7].total).toBeCloseTo(1.258333, 5)
  expect(second.second[7].groups[0].g).toBeCloseTo(0.83486, 4)
  expect(second.leaves[0].score).toBeCloseTo(0.61417, 4)
  expect(second.leaves[0].prob).toBeCloseTo(0.6489, 4)
  expect(prior('Busan').value).toBe(0.3)
  expect(second.leaves[3].prob).toBeCloseTo(ref.prob, 6)
  ;[first, second]
    .flatMap((t) => [...t.leaves].reverse())
    .forEach((g, i) => expect(g.leaf * 0.5).toBeCloseTo(ref.values[i], 6))
})
