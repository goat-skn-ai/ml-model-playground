import { it, expect } from 'vitest'
import {
  defaults,
  hashFor,
  decodeHash,
  normalize,
  type Config,
  type Run,
  type Result,
} from '../src/domain/model'
import { code } from '../src/domain/code'
import { initial, plan, transfer, param } from '../src/domain/search'
import { searchCode } from '../src/domain/searchCode'
import { comparisonSummary } from '../src/domain/compare'
import { suggest } from '../src/domain/interpret'
const base = defaults('diabetes', 'svr')
it('SVR 주소와 후보를 복원하고 다른 주소에는 epsilon을 넣지 않는다', () => {
  expect(base).toMatchObject({ kernel: 'rbf', epsilon: 0.1, C: 1, gamma: 'scale' })
  const c = { ...base, C: 10, epsilon: 0.5, gamma: 1 }
  expect(decodeHash(hashFor(c))).toEqual(c)
  expect(normalize({ ...base, epsilon: 9 }).epsilon).toBe(0.1)
  expect(hashFor(defaults('iris', 'svc'))).not.toContain('epsilon')
})
it('학습할 행에서 입력과 정답을 변환하고 linear에는 gamma를 쓰지 않는다', () => {
  const src = code(base)
  expect(src).toContain('TransformedTargetRegressor(')
  expect(src).toContain("('svr', SVR(**settings))")
  expect(src).toContain('transformer=StandardScaler()')
  expect(src).not.toContain('정확도')
  expect(code({ ...base, kernel: 'linear' })).not.toContain('gamma')
  expect(code({ ...base, kernel: 'linear' }, 'run', true)).not.toContain('gamma')
})
it('조합 찾기는 중첩된 설정 이름을 쓰고 linear에도 epsilon을 적용한다', () => {
  const s = initial(base)
  expect(s.choices).toEqual({
    kernel: ['rbf'],
    C: [1, 10],
    epsilon: [0.05, 0.1],
    gamma: ['scale', 0.01],
  })
  s.choices.kernel.push('linear')
  expect(plan(s).groups[0]).toEqual({ kernel: ['linear'], C: [1, 10], epsilon: [0.05, 0.1] })
  for (const key of Object.keys(s.choices)) {
    expect(param(key, base)).toBe('regressor__svr__' + key)
    expect(searchCode(s)).toContain("'regressor__svr__" + key + "'")
  }
  expect(searchCode(s)).not.toMatch(/SVR\(.*random_state|정확도/)
  expect(
    transfer(s, {
      params: { kernel: 'linear', epsilon: 0.05, C: 10 },
      rank: 1,
      mean: 0,
      sd: 0,
      scores: [],
    }),
  ).toMatchObject({ kernel: 'linear', epsilon: 0.05, C: 10 })
})
function run(patch: Partial<Config>, r2: number) {
  return {
    id: 0,
    seenBefore: false,
    config: { ...base, ...patch },
    result: { train: { r2 }, score: { r2, mae: 1, rmse: 2 }, matrix: [] as number[][] } as Result,
  } satisfies Run
}
it('두 점수가 낮아진 방향을 구분하고 실제 gamma가 같으면 설명한다', () => {
  const summary = (a: Partial<Config>, b: Partial<Config>) => comparisonSummary(run(a, 0.8), run(b, 0.6))
  expect(summary({}, { epsilon: 0.5 })).toContain('허용 오차를 0.1에서 0.5로 늘리니')
  expect(summary({}, { epsilon: 0.5 })).toContain('과소적합')
  expect(summary({}, { C: 10 })).not.toMatch(/과소적합|정확도/)
  expect(summary({}, { C: 0.1 })).toContain('과소적합')
  expect(summary({}, { kernel: 'linear' })).toContain('과소적합')
  expect(summary({ gamma: 1 }, { gamma: 10 })).toContain('한 점의 영향이 좁아져')
  expect(summary({ gamma: 1 }, {})).toContain('과소적합')
  expect(summary({}, { gamma: 0.1 })).toContain('실제 gamma가 같아')
})
it('점수 차이와 허용 오차 순서로 후보 내에서 권한다', () => {
  const pick = (patch: Partial<Config>, r2: number) =>
    suggest({ ...base, ...patch }, { train: { r2: 0.8 }, score: { r2 } } as Result).patch
  expect(pick({ epsilon: 0.5 }, 0.75)).toEqual({ C: 0.1 })
  expect(pick({ epsilon: 0.5 }, 0.8)).toEqual({ epsilon: 0.1 })
  expect(pick({}, 0.8)).toEqual({ C: 10 })
  expect(pick({ C: 100 }, 0.8)).toEqual({ C: 10 })
})
it('펭귄은 날개 길이만 사용해 scale과 1이 같다', () => {
  const c = defaults('penguins', 'svr')
  expect(code(c)).toContain('X = X[["flipper_length_mm"]]')
  expect(initial(c).choices.gamma).toEqual(['scale', 0.1])
  expect(comparisonSummary(run(c, 0.7), run({ ...c, gamma: 1 }, 0.7))).toContain('실제 gamma가 같아')
})
