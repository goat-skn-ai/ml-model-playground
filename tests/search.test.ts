import { describe, expect, it } from 'vitest'
import { defaults, models, normalize, type ModelId } from '../src/domain/model'
import { fields, initial, plan, transfer, explain } from '../src/domain/search'
import { searchCode } from '../src/domain/searchCode'
import { rawTicks } from '../src/domain/plots'

describe('조합 찾기', () => {
  const counts: Record<ModelId, number> = {
    voting: 0,
    bagging: 9,
    logistic: 4,
    regtree: 12,
    svr: 8,
    svc: 12,
    forest: 9,
    boost: 12,
    'decision-tree': 12,
    'knn-classifier': 6,
    'knn-regressor': 6,
    linear: 0,
    poly: 0,
  }
  for (const id of Object.keys(models) as ModelId[])
    for (const dataset of models[id].datasets) {
      it(id + ' ' + dataset, () => {
        const s = initial(normalize(defaults(dataset, id)))
        const n = counts[id]
        if (!n) {
          expect(plan(s).error).toBeTruthy()
          return
        }
        for (const random of [false, true]) {
          s.random = random
          const count = random ? Math.min(8, n) : n
          expect(plan(s)).toMatchObject({ total: n, count, fits: count * 5, error: '' })
          const src = searchCode(s)
          expect(src).toContain(random ? 'RandomizedSearchCV(' : 'GridSearchCV(')
          expect(src).toContain(id === 'svr' ? "('svr', SVR(" : "('model', ")
          expect(src).toContain('search.fit(X_train, y_train)')
          expect(src).toContain("error_score='raise'")
          expect(src).not.toMatch(/n_jobs|postMessage/)
          expect(
            src.split('\n').filter((line) => !line.startsWith('#') && line.includes('X_test')),
          ).toHaveLength(1)
          if (dataset === 'titanic') expect(src).toContain("('processor', make_processor())")
          if (id === 'forest') expect(src).toContain("'model__max_features': ['log2', 'sqrt', None]")
        }
      })
    }
  it('linear에서는 gamma를 곱하지 않는다', () => {
    const s = initial(defaults('iris', 'svc'))
    s.choices.kernel = ['linear']
    expect(plan(s).total).toBe(3)
    expect(searchCode(s)).not.toContain('model__gamma')
    s.random = true
    expect(() => searchCode(s, true)).toThrow(/뽑을/)
  })
  it('두 상한과 후보를 워커에서도 검사한다', () => {
    const s = initial(defaults())
    s.choices = Object.fromEntries(fields(s.base, 5).map((f) => [f.key, f.values]))
    expect(() => searchCode(s, true)).toThrow(/상한/)
    const h = initial(defaults('cancer', 'forest'))
    h.folds = 10
    h.choices.max_depth = [1, 2, 3, 4, 5, 6, 8]
    expect(() => searchCode(h, true)).toThrow(/트리가/)
    h.choices.n_estimators = [300]
    expect(() => searchCode(h, true)).toThrow()
    const k = initial(defaults('iris', 'knn-classifier'))
    k.folds = 3
    k.choices.k = [53]
    expect(() => searchCode(k, true)).toThrow()
    k.choices.k = [5]
    k.base.method = 'test'
    k.base.k = 53
    expect(plan(k).error).toContain('이웃 수')
    expect(searchCode(k, true)).toContain('n_neighbors=51')
  })
  it('360개 중 일부만 뽑을 때는 전체 후보 수가 아니라 뽑는 수를 제한한다', () => {
    const s = initial(defaults())
    s.choices = Object.fromEntries(fields(s.base, 5).map((f) => [f.key, f.values]))
    expect(plan(s).total).toBe(360)
    expect(plan(s).error).toContain('RandomizedSearchCV')
    s.random = true
    for (const n of [8, 100]) {
      s.iterations = n
      expect(plan(s)).toMatchObject({ total: 360, count: n, fits: 5 * n, error: '' })
      expect(searchCode(s, true)).toContain('n_iter=' + n + ',')
    }
    s.iterations = 101
    expect(() => searchCode(s, true)).toThrow(/뽑을 조합 수/)
  })
  it('모든 겹에서 오른 경우와 일부만 오른 경우를 구분한다', () => {
    const request = initial(defaults('diabetes', 'knn-regressor'))
    const row = {
      params: { k: 9 },
      mean: 0.75,
      rank: 1,
      sd: 0.08,
      scores: [0.71, 0.71, 0.71, 0.71, 0.91],
    }
    const before = { mean: 0.7, scores: [0.7, 0.7, 0.7, 0.7, 0.7], sd: 0 }
    const read = () => explain({ request, outcome: { before, rows: [row], best: 0, failed: 0 } })[0]
    expect(read()).toContain('0.0500으로 겹별 표준편차보다 작지만, 5겹 모두')
    row.mean = 0.72
    row.scores = [0.8, 0.8, 0.7, 0.65, 0.65]
    expect(read()).toMatch(/0.0200 높지만.*2겹에서만/)
    row.mean = 0.70004
    expect(read()).toContain('0.0001보다 작게')
  })
  it('끝값 여러 개를 묶고 후보를 늘린 뒤 상한도 확인한다', () => {
    const request = initial(defaults('cancer', 'boost'))
    const row = {
      params: { n_estimators: 200, learning_rate: 0.1, max_depth: 1 },
      mean: 0.95,
      sd: 0.02,
      scores: [0.95],
      rank: 1,
    }
    const lines = explain({
      request,
      outcome: { before: { mean: 0.9, sd: 0.01, scores: [0.9] }, rows: [row], best: 0, failed: 0 },
    })
    expect(lines[1]).toMatch(/트리 수.*300도.*학습률.*0.3도.*상한/)
    expect(lines[1]).not.toContain('최대 깊이')
  })
  it('겹 수와 유지할 설정을 함께 옮긴다', () => {
    const s = initial({ ...defaults('cancer', 'logistic'), max_iter: 370 })
    s.folds = 10
    expect(transfer(s, { params: { C: 0.03 }, rank: 1, mean: 1, sd: 0, scores: [1] })).toMatchObject({
      folds: 10,
      method: 'stratified',
      C: 0.03,
      max_iter: 370,
    })
  })
  it('상황별 설명과 동점의 안쪽 값', () => {
    const request = initial(defaults('moons', 'knn-classifier'))
    function read(k: number, mean: number, sd: number, tie = false) {
      const row = { params: { k }, mean, sd, rank: 1, scores: [mean] }
      const rows = tie ? [row, { ...row, params: { k: 7 } }] : [row]
      return explain({
        request,
        outcome: { best: 0, failed: 0, rows, before: { mean: 0.8, sd: 0.01, scores: [0.8] } },
      }).join(' ')
    }
    expect(read(5, 0.8, 0.1)).toContain('찾기 전부터')
    expect(read(1, 0.8, 0.1)).toContain('두 평균')
    expect(read(15, 0.7, 0.1)).toContain('그대로 쓰는 편')
    expect(read(15, 0.81, 0.1)).toContain('표준편차')
    expect(read(15, 0.95, 0.01)).toContain('마지막 확인')
    expect(read(15, 0.95, 0.01)).toContain('21')
    expect(read(15, 0.95, 0.01, true)).not.toContain('21')
    expect(read(15, 0.95, 0.01, true)).toContain('2개')
  })
  it('원래 단위 눈금은 범위를 넘지 않는다', () => {
    expect(rawTicks([1.1, 6.2])).toEqual([2, 4, 6])
    expect(rawTicks([-0.005, 0.005])).toContain(0)
  })
})

it('타이타닉 10겹에서 트리 합이 상한에 닿으면 허용하고 초과하면 막는다', () => {
  const forest = initial({ ...defaults('titanic', 'forest'), max_features: 'all', max_depth: 8 })
  forest.folds = 10
  forest.choices = { n_estimators: [200], max_depth: [3, 4, 5, 6, 8], max_features: ['sqrt', 'all'] }
  expect(plan(forest)).toMatchObject({ cost: 22200, cap: 22200, error: '' })
  forest.choices.max_depth.push(2)
  expect(plan(forest).error).toContain('상한')
  const boost = initial({ ...defaults('titanic', 'boost'), n_estimators: 300, max_depth: 4 })
  boost.folds = 10
  boost.choices = { n_estimators: [300], max_depth: [2, 3, 4], learning_rate: [0.01, 0.03, 0.05, 0.1] }
  expect(plan(boost)).toMatchObject({ cost: 39300, cap: 39300, error: '' })
  boost.choices.max_depth.push(1)
  expect(plan(boost).error).toContain('상한')
})
