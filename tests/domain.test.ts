import { describe, it, expect } from 'vitest'
import { comparable, compare, comparisonSummary } from '../src/domain/compare'
import {
  defaults,
  hashFor,
  decodeHash,
  normalize,
  partition,
  adjustable,
  type Config,
  type Result,
  type Run,
} from '../src/domain/model'
import { baseline, direction, counts, gapText, particle, suggest } from '../src/domain/interpret'
import { code } from '../src/domain/code'
import { layout, foldAxis } from '../src/domain/plots'
const base = defaults()
const sample = {
  train: { accuracy: 1 },
  score: { accuracy: 0.95 },
  sd: { accuracy: 0.03 },
  matrix: [
    [25, 2],
    [2, 12],
  ],
} as Result
const run = (patch: Partial<Config>, score = 0.95): Run => ({
  id: 0,
  seenBefore: false,
  config: { ...base, ...patch },
  result: { ...sample, score: { accuracy: score, f1: 0 } },
})
describe('전후 비교', () => {
  it('데이터가 바뀌면 설정만 반환한다', () => {
    expect(compare(run({}), run({ dataset: 'moons' }))).toEqual({ kind: 'settings' })
  })
  it.each([
    { method: 'test' },
    { method: 'kfold' },
    { method: 'stratified', folds: 6 },
  ] as Partial<Config>[])('평가 방법이나 겹 수가 다르면 점수 차이 계산을 하지 않는다 %o', (other) => {
    const result = compare(run({ method: 'stratified' }), run(other))
    expect(result.kind).toBe('side')
    expect(JSON.stringify(result)).not.toContain('difference')
    expect(JSON.stringify(result)).not.toContain('학습 − 평가')
  })
  it('교차검증이 아니면 겹 수는 무관하다', () =>
    expect(comparable(base, { ...base, folds: 9 })).toBe('scores'))
  it('같은 방법과 겹 수에서만 점수 차이와 산포를 확인한다', () => {
    const result = compare(
      run({ method: 'stratified' }),
      run({ method: 'stratified', max_depth: 1 }, 0.94),
    )
    if (result.kind !== 'scores') throw Error('scores')
    expect(result.uncertain).toBe(true)
    expect(result.rows[1].difference).toBeCloseTo(-0.01)
  })
})
describe('결과 상단 요약', () => {
  it.each([
    ['validation', '검증'],
    ['test', '테스트'],
    ['stratified', '검증 평균'],
  ] as const)('%s의 점수와 설정', (method, label) => {
    const a = run({ method })
    const b = run({ method, max_depth: 4 }, 0.81)
    b.result = { ...b.result, train: { accuracy: 0.99, f1: 0.98 } }
    const summary = comparisonSummary(a, b)
    expect(summary).toContain('최대 깊이를 3에서 4로')
    expect(summary).toContain('학습 정확도는 거의 같고')
    expect(summary).toContain(label + ' 정확도는 떨어졌습니다.')
    const report = compare(a, b)
    expect(report.kind === 'scores' && report.rows[1].name).toBe(label + ' 정확도')
  })
  it.each([
    { method: 'test' },
    { method: 'kfold' },
    { method: 'stratified', folds: 8 },
    { dataset: 'moons' },
  ] as Partial<Config>[])('비교 불가능하면 점수 생략 %o', (patch) => {
    const a = run({ method: 'stratified' })
    const b = run(patch, 0.78)
    Object.defineProperty(a, 'result', {
      get() {
        throw Error('점수 접근')
      },
    })
    // 서로 다른 방법일 때 표에 필요한 값도 요약에서는 읽지 않는다.
    const text = comparisonSummary(a, b)
    expect(text).not.toMatch(/정확도|0\.7800|0\.9500/)
    expect(text).toMatch(/계산하지|설정만 비교/)
  })
  it('산포가 차이보다 크면 우열을 가리지 않는다', () => {
    expect(
      comparisonSummary(run({ method: 'kfold' }), run({ method: 'kfold', max_depth: null }, 0.96)),
    ).toContain('어느 쪽이 낫다고 말하기 어렵습니다')
  })
  it('테스트 점수를 본 뒤에는 검증으로 전환한다', () => {
    expect(suggest({ ...base, method: 'test' }, sample).patch).toEqual({ method: 'validation' })
  })
})
describe('겹별 점수 축', () => {
  it.each([
    [0.95, 0.92, 0.98],
    [1, 1],
    [0, 0],
    [0, 0.4, 1],
    [0.3, 0.5, 0.7],
    [0.48, 0.49, 0.51, 0.5],
  ])('범위 및 최소 폭 %s', (...values) => {
    const { low, high, ticks } = foldAxis(values)
    expect(low).toBeGreaterThanOrEqual(0)
    expect(low).toBeLessThanOrEqual(Math.min(...values))
    expect(high).toBeLessThanOrEqual(1)
    expect(high).toBeGreaterThanOrEqual(Math.max(...values))
    expect(high - low).toBeGreaterThanOrEqual(0.2 - 1e-10)
    expect(ticks).toHaveLength(5)
    if (Math.max(...values) - Math.min(...values) < 0.1) expect(high - low).toBeCloseTo(0.2)
  })
})
describe('분할과 범위', () => {
  it.each([60, 99, 100, 101])('100행 미만 %i', (n) => {
    const s = partition(n, '분류', 'test', 5)
    expect(s.validationAllowed).toBe(n >= 100)
    expect(s.defaultMethod).toBe(n < 100 ? 'stratified' : 'validation')
    expect(partition(n, '회귀', 'test', 5).defaultMethod).toBe(n < 100 ? 'kfold' : 'validation')
    expect(s.test).toBe(Math.ceil(n / 5))
    expect(s.impact).toBe(100 / s.test)
    expect(s.valid).toBe(0)
  })
  it('나머지 행도 포함한다', () => {
    expect(partition(1309, '분류', 'stratified', 5).folds).toEqual([210, 210, 209, 209, 209])
    expect(partition(1309, '분류', 'validation', 5)).toMatchObject({ train: 785, valid: 262, test: 262 })
  })
  it('허용하지 않은 기준값과 링크를 정리한다', () => {
    expect(normalize({ ...base, threshold: 0 }).threshold).toBe(0.5)
    expect(adjustable({ ...base, dataset: 'moons' })).toBe(true)
    expect(
      decodeHash(
        '#/decision-tree?dataset=__proto__&max_depth=-1&criterion=exec&method=test&threshold=0',
      ),
    ).toEqual({ ...base, method: 'test' })
    const test = { ...defaults('titanic'), max_depth: null, threshold: 0.4 }
    expect(decodeHash(hashFor(test))).toEqual(test)
  })
})
describe('해석', () => {
  it.each([
    ['명', '명을', '명은'],
    ['송이', '송이를', '송이는'],
    ['점', '점을', '점은'],
    ['개', '개를', '개는'],
  ])('조사 %s', (word, a, b) => {
    expect(particle(word, '을를')).toBe(a)
    expect(particle(word, '은는')).toBe(b)
  })
  it('숫자 뒤의 조사', () => {
    expect([0, 1, 3, 6, 7, 8, 0.3, 0.4, 10, 11, 20].map(direction)).toEqual([
      '0으로',
      '1로',
      '3으로',
      '6으로',
      '7로',
      '8로',
      '0.3으로',
      '0.4로',
      '10으로',
      '11로',
      '20으로',
    ])
  })
  it('생존자 수와 잘못 고른 수', () => {
    const s = counts('titanic', {
      ...sample,
      matrix: [
        [139, 23],
        [23, 77],
      ],
    })
    expect(s.recall).toBe('실제 생존자 100명 중 77명을 찾고 23명을 놓쳤습니다.')
    expect(s.precision).toContain('23명을 잘못')
  })
  it('분모가 0인 경우와 모두 맞힌 경우', () => {
    const none = counts('titanic', {
      ...sample,
      matrix: [
        [2, 0],
        [0, 0],
      ],
    })
    expect(none.precision).toContain('0으로')
    expect(none.recall).toContain('0으로')
    expect(none.accuracy).toContain('모두')
    expect(
      counts('moons', {
        ...sample,
        matrix: [
          [2, 0],
          [5, 0],
        ],
      }).recall,
    ).toContain('한 개도')
    expect(
      counts('titanic', {
        ...sample,
        matrix: [
          [2, 0],
          [0, 5],
        ],
      }).recall,
    ).toContain('모두 찾았')
  })
  it('기준 모델 미달과 동점', () => {
    expect(baseline(-0.01)).toContain('낮습니다')
    expect(baseline(0)).toContain('같습니다')
  })
  it.each([
    [-0.01, '검증 정확도가'],
    [0.04999, '비슷'],
    [0.95 - 0.9, '더 높'],
    [0.0999, '더 높'],
    [1 - 0.9, '과대적합'],
  ])('정확도 차이 %f', (d, msg) => expect(gapText(d, '검증')).toContain(msg))
  it.each(['검증', '검증 평균', '테스트'])('%s 점수와 학습 점수의 차이를 지표별로 설명한다', (label) => {
    const cases = [
      [
        -0.01,
        `${label} 정확도가 학습 정확도보다 높습니다. 어떤 행을 뽑았는지에 따라 이런 차이가 날 수 있습니다.`,
        `${label} R²가 학습 R²보다 높습니다. 어떤 행을 뽑았는지에 따라 이런 차이가 날 수 있습니다.`,
      ],
      [
        0.1,
        '학습 정확도가 훨씬 높습니다. 학습한 사례에 지나치게 맞춘 과대적합인지 살펴봅니다.',
        '학습 R²가 훨씬 높습니다. 학습한 사례에 지나치게 맞춘 과대적합인지 살펴봅니다.',
      ],
      [
        0.05,
        '학습 정확도가 더 높습니다. 설정을 바꿨을 때도 이 차이가 남는지 비교할 만합니다.',
        '학습 R²가 더 높습니다. 설정을 바꿨을 때도 이 차이가 남는지 비교할 만합니다.',
      ],
      [0, `학습 정확도와 ${label} 정확도가 비슷합니다.`, `학습 R²와 ${label} R²가 비슷합니다.`],
    ] as const
    for (const [delta, classification, regression] of cases) {
      expect(gapText(delta, label)).toBe(classification)
      const text = gapText(delta, label, 'R²')
      expect(text).toBe(regression)
      expect(text).not.toContain('정확도')
    }
  })
  it('한 번도 나누지 못한 경우', () => {
    const tree = { rows: 90, depth: 0, nodes: [[-1, -1, -2, -2, 90, 0]] } as Result['tree']
    expect(layout(tree, false).hidden).toBe(0)
    expect(suggest({ ...base, min_samples_split: 200 }, { ...sample, tree }).patch).toEqual({
      min_samples_split: 2,
    })
  })
})
describe('파이썬 코드', () => {
  it('깊이 제한 없음, 기준값, 전처리를 반영한다', () => {
    const s = code({
      ...defaults('titanic'),
      min_samples_leaf: 9,
      threshold: 0.3,
      max_depth: null,
      criterion: 'entropy',
    })
    expect(s).toContain('max_depth=None')
    expect(s).toContain('min_samples_leaf=9')
    expect(s).toContain("criterion='entropy'")
    expect(s).toContain('threshold = 0.3')
    expect(s).toContain('probability > threshold')
    expect(s).toContain('titanic.csv')
    expect(s).toContain('processor.fit_transform(inputs)')
    expect(s).not.toContain('evaluate([(pool, test)])')
  })
  it('교차검증의 겹 수와 마지막 평가', () => {
    const s = code({ ...defaults('moons'), method: 'stratified', folds: 7, threshold: 0.2 }, 'both')
    expect(s).toContain('n_samples=2000, noise=0.25, random_state=42')
    expect(s).toContain('StratifiedKFold(n_splits=7')
    expect(s).toContain('threshold = 0.5')
    expect(s).toContain('final_result = evaluate([(pool, test)])')
  })
})
import { regressionBaseline, regressionMetrics } from '../src/domain/interpret'
describe('새 모델과 비교 풀이', () => {
  it('회귀에는 층화 없음, 열 한 개 이상, 링크 복구', () => {
    const c = defaults('penguins', 'linear')
    expect(normalize({ ...c, columns: [], method: 'stratified' })).toEqual(c)
    expect(decodeHash(hashFor({ ...c, columns: [1, 2] }))).toEqual({ ...c, columns: [1, 2] })
    expect(normalize({ ...defaults('moons', 'knn-classifier'), method: 'validation', k: 999 }).k).toBe(
      51,
    )
    expect(code(defaults('cancer', 'knn-classifier'))).toContain('positive = 0')
  })
  it.each([
    [0.6, 0.2, '과대적합'],
    [0.2, 0.2, '과소적합'],
    [0.6, 0.7, '간격은 좁아'],
    [0.2, 0.8, '간격은 벌어'],
    [0.31, 0.51, '거의 같'],
  ] as const)('방향 %f %f', (train, score, msg) => {
    const a = run({}, 0.5),
      b = run({ max_depth: 2 }, score)
    a.result.train = { accuracy: 0.3, f1: 0 }
    b.result.train = { accuracy: train, f1: 0 }
    expect(comparisonSummary(a, b)).toContain(msg)
  })
  it('변경 없음, 함께 변경, 정밀도와 재현율', () => {
    const a = run({ dataset: 'moons' }),
      b = run({ dataset: 'moons', max_depth: 2, threshold: 0.2 })
    expect(comparisonSummary(a, a)).toContain('바뀐 설정이 없어')
    b.result.matrix = [
      [24, 3],
      [1, 13],
    ]
    Object.assign(a.result.score, { precision: 0.7, recall: 0.6 })
    Object.assign(b.result.score, { precision: 0.5, recall: 0.9 })
    expect(comparisonSummary(a, b)).toMatch(/하나씩.*잘못 고른 수는 2개.*놓친 수는 2개/)
  })
  it('음수 R², 평균 미달, 오차 방향', () => {
    const a = run(defaults('penguins', 'knn-regressor')),
      b = run({ ...a.config, k: 7 })
    Object.assign(a.result.score, { r2: 0.1, mae: 5, rmse: 6 })
    Object.assign(b.result.score, { r2: -0.3, mae: 4, rmse: 9 })
    b.result.dummy = { rmse: 8 } as Result['score']
    expect(regressionBaseline(b.config, b.result)).toContain('더 큽니다')
    expect(regressionMetrics(b.config, b.result, true)[0].text).toContain('음수')
    expect(comparisonSummary(a, b)).toMatch(/MAE는 줄었고.*RMSE는 커졌.*크게 틀린/)
  })
})
describe('세 단계 트리와 교차검증', () => {
  it('깊은 완전 이진트리의 첫 여덟 칸이 결과 폭 안에 들어간다', () => {
    const nodes = Array.from({ length: 31 }, (_, i) => [
      i < 15 ? 2 * i + 1 : -1,
      i < 15 ? 2 * i + 2 : -1,
      0,
      0.5,
      1,
      0,
    ]) as Result['tree']['nodes']
    const drawing = layout({ nodes } as Result['tree'], false)
    expect(drawing.width).toBeLessThanOrEqual(641)
    expect(drawing.nodes.filter((n) => n.depth === 3)).toHaveLength(8)
    expect(drawing.hidden).toBe(16)
  })
  it('한 행 차이는 거의 같다고 읽는다', () => {
    const a = run({}, 0.6),
      b = run({ max_depth: 4 }, 0.7)
    b.result.matrix = [
      [4, 2],
      [1, 3],
    ]
    expect(comparisonSummary(a, b)).toContain('학습과 검증 정확도가 모두 거의 같습니다')
  })
})
import { suffix } from '../src/domain/compare'
import { quantity, coefficient } from '../src/domain/model'
it.each([
  ['켬', '으로'],
  ['중앙값', '으로'],
  ['열', '로'],
  ['10', '으로'],
  ['7', '로'],
  ['linear', '로'],
  ['rbf', '로'],
  ['max', '으로'],
])('방향 조사 %s', (s, v) => expect(suffix(s)).toBe(v))
it('기준값 변화로 과소적합을 진단하지 않는다', () => {
  const a = run({ dataset: 'moons' }),
    b = run({ dataset: 'moons', threshold: 0.7 }, 0.3)
  b.result.train = { accuracy: 0.5, f1: 0.2 }
  Object.assign(a.result.score, { precision: 0.5, recall: 0.8 })
  Object.assign(b.result.score, { precision: 0.7, recall: 0.6 })
  expect(comparisonSummary(a, b)).toMatch(/높였습니다.*잘못 고른 수.*정밀도/)
  expect(comparisonSummary(a, b)).not.toContain('적합')
})
it('비교에서 작은 단위의 계수와 오차를 구분한다', () => {
  expect(coefficient(0.000001)).not.toEqual(coefficient(0))
  expect(quantity('penguins', 4100.54)).toEqual('4100.5g')
  const a = run(defaults('penguins', 'linear')),
    b = run({ ...a.config, columns: [1] })
  Object.assign(a.result.score, { r2: 0.8, mae: 10, rmse: 12 })
  Object.assign(b.result.score, { r2: 0.8, mae: 10.08, rmse: 12.01 })
  expect(comparisonSummary(a, b)).toContain('모두 거의 같습니다')
  expect(code(a.config)).not.toMatch(/binary|positive|threshold|Classifier|Stratified|pairs|add_line/)
})

import { treeLimit, controls, settingsRows } from '../src/domain/model'
describe('추가 모델', () => {
  it('예전 결정트리 링크에 모델별 새 설정이 없어도 연다', () => {
    expect(decodeHash('#/decision-tree?dataset=titanic&max_depth=7&criterion=entropy')).toMatchObject({
      model: 'decision-tree',
      dataset: 'titanic',
      max_depth: 7,
      criterion: 'entropy',
    })
  })
  it.each([
    ['bagging', 'titanic', 5, 300],
    ['bagging', 'titanic', 10, 250],
    ['forest', 'titanic', 5, 500],
    ['forest', 'titanic', 10, 340],
    ['boost', 'titanic', 5, 500],
    ['boost', 'titanic', 10, 400],
    ['forest', 'diabetes', 5, 500],
    ['forest', 'diabetes', 10, 500],
    ['forest', 'cancer', 10, 260],
    ['boost', 'diabetes', 5, 500],
    ['boost', 'diabetes', 10, 500],
    ['boost', 'cancer', 10, 420],
  ] as const)('%s %s %i겹의 상한', (model, dataset, folds, max) => {
    const c = normalize({ model, dataset, method: 'kfold', folds, n_estimators: 500 })
    expect(treeLimit(c)).toEqual(max)
    expect(decodeHash(hashFor(c)).n_estimators).toBe(max)
  })
  it('linear에 gamma를 쓰지 않고 rbf의 gamma는 링크로 복원한다', () => {
    const c = defaults('cancer', 'svc')
    expect(adjustable(c)).toBe(false)
    expect(controls(c).map((o) => o.key)).not.toContain('gamma')
    expect(code(c)).toContain('decision_function(values) * (1 if positive else -1)')
    expect(code(c)).toContain('positive = 0')
    expect(decodeHash(hashFor({ ...c, kernel: 'rbf', gamma: 0.1 })).gamma).toBe(0.1)
  })
  it.each(['poly', 'regtree', 'forest', 'boost'] as const)(
    '%s 회귀 코드에서 그림과 분류용 코드를 제외한다',
    (model) => {
      const s = code({ ...defaults(model === 'poly' ? 'penguins' : 'diabetes', model), method: 'kfold' })
      expect(s).not.toMatch(
        /binary|positive|Classifier|Stratified|pairs|add_line|stage_scores|predict_proba/,
      )
      expect(s.slice(s.indexOf('dataset ='))).not.toMatch(/^from |^import /m)
      expect(s).toContain('KFold')
    },
  )
  it('쓴 열이 바뀌면 차이만 나열한다', () => {
    const a = defaults('diabetes', 'linear'),
      b = { ...a, columns: [0, 1] }
    expect(settingsRows(a, b).find((r) => r.key === 'columns')?.b).toBe('—')
    expect(comparisonSummary(run(a), run(b))).toContain('쓸 열을 10개에서 2개로 줄이니')
  })
  it('학습은 떨어지고 검증은 오르며 간격이 좁아진 경우', () => {
    const a = run({}, 0.6),
      b = run({ max_depth: 2 }, 0.8)
    b.result.train = { accuracy: 0.9, f1: 0.8 }
    expect(comparisonSummary(a, b)).toContain('과대적합이 줄었을 수')
  })
})

import { describe as describeConfig } from '../src/domain/model'
import { changedNames } from '../src/domain/compare'

describe('같은 겹끼리의 비교', () => {
  it('타이타닉 로지스틱만 숫자 파이프라인에 표준화를 적용한다', () => {
    const s = code(defaults('titanic', 'logistic'))
    expect(s).toContain("make_pipeline(SimpleImputer(strategy='median'), StandardScaler())")
    expect(s).toContain('scaler = None if processor else StandardScaler()')
    expect(code(defaults('titanic', 'forest'))).not.toContain('StandardScaler')
  })
  it('복사하는 다항 회귀는 기본값을 쓰고 그림 계산은 생략한다', () => {
    const s = code(defaults('penguins', 'poly'))
    expect(s).toContain('LinearRegression().fit')
    expect(s).not.toMatch(/tol=|lstsq|curve_model/)
  })
  it.each([
    [[-0.2, -0.3, -0.1, -0.5, 0.2], '5겹 중 4겹에서 떨어졌습니다'],
    [[0.1, 0.2, 0.3], '3겹 모두에서 올랐습니다'],
    [[-0.2, -0.3, 0.01], '어느 쪽이 낫다고 말하기 어렵습니다'],
    [[0.1, 0.2, 0.005], '어느 쪽이 낫다고 말하기 어렵습니다'],
  ] as const)('겹별 R² 차이 %j', (deltas, expected) => {
    const a = run({ ...defaults('penguins', 'poly'), method: 'kfold', folds: deltas.length }),
      b = run({ ...a.config, degree: 5 })
    for (const r of [a, b]) {
      r.result.folds = deltas.map((d) => ({
        train: 30,
        counts: [],
        score: { ...sample.score, r2: 0.4 + (r === b ? d : 0) },
      }))
      r.result.score = { ...sample.score, r2: r === a ? 0.4 : 0.2, mae: 2, rmse: 3 }
      r.result.sd = { ...sample.sd, r2: 1 }
    }
    expect(comparisonSummary(a, b)).toContain(expected)
  })
  it('정확도 한 행은 센 방향에서 제외한다', () => {
    const a = run({ method: 'kfold' }),
      b = run({ ...a.config, max_depth: 5 })
    for (const r of [a, b])
      r.result.folds = [0.2, 0.2, 0.2, 0.2, 0.1].map((d) => ({
        train: 40,
        counts: [4, 6],
        score: { ...sample.score, accuracy: 0.5 + (r === b ? d : 0) },
      }))
    expect(comparisonSummary(a, b)).toContain('5겹 중 4겹에서 올랐습니다')
  })
  it('한쪽만 쓰는 gamma와 겹 수, 기준값을 따로 세지 않는다', () => {
    const a = run(defaults('cancer', 'svc')),
      b = run({ ...a.config, kernel: 'rbf' })
    expect(changedNames(a, b)).toBe('바뀐 설정 · 커널')
    expect(comparisonSummary(a, b)).toContain('방사 기저 함수 · rbf')
    expect(describeConfig(defaults('cancer', 'forest'))).toContain('제곱근 · sqrt')
    expect(describeConfig(defaults('diabetes', 'forest'))).toContain('모든 열 · all')
    const v = run(defaults('titanic', 'logistic'))
    expect(changedNames(v, run({ ...v.config, method: 'kfold' }))).toBe('바뀐 설정 · 평가 방법')
  })
  it('두 점수가 모두 하락하면 방향을 한 번만 말한다', () => {
    const a = run({}, 0.7),
      b = run({ max_depth: 1 }, 0.3)
    b.result.train = { ...sample.train, accuracy: 0.4 }
    expect(comparisonSummary(a, b)).toContain('학습과 검증 정확도가 모두 떨어졌습니다')
  })
  it('기준 모델 오차의 차이를 실제 단위로 표시한다', () => {
    const r = {
      ...sample,
      score: { ...sample.score, rmse: 10 },
      dummy: { ...sample.score, rmse: 29.7085 },
    }
    expect(regressionBaseline(defaults('diabetes', 'linear'), r)).toContain('19.7점 더 작습니다')
  })
  it('단계별 점수 축에 음수와 양수를 함께 담는다', () => {
    const axis = foldAxis([-0.025, 0.73])
    expect(axis.low).toBeLessThanOrEqual(-0.025)
    expect(axis.high).toBeGreaterThanOrEqual(0.73)
  })
})

describe('겹별 방향과 규제 조절 풀이', () => {
  it.each([
    {
      name: '펭귄 5겹 검증에서 네 겹의 하락을 설명한다',
      train: [0.81607135, 0.87594864],
      scores: [0.77734432, 0.4997594],
      mae: [283.46716812, 321.786276],
      rmse: [372.12927699, 527.614668],
      sd: [0.03983637, 0.34713132],
      folds: [
        [0.80675644, 0.76667785, 0.70814263, 0.82371537, 0.78142929],
        [0.78563322, 0.57087675, -0.1413776, 0.4625376, 0.82112701],
      ],
      expected: '5겹 중 4겹에서 떨어져 과대적합을 의심해 볼 수 있습니다.',
    },
    {
      name: '다항 회귀에서 모든 겹이 하락한 근거와 과대적합 해석을 잇는다',
      train: [0.8, 0.9],
      scores: [0.7, 0.5],
      mae: [300, 400],
      rmse: [400, 500],
      sd: [0.05, 0.05],
      folds: [
        [0.65, 0.75, 0.7, 0.65, 0.75],
        [0.45, 0.55, 0.5, 0.45, 0.55],
      ],
      expected: '5겹 모두에서 떨어져 과대적합을 의심해 볼 수 있습니다.',
    },
  ])('$name', ({ train, scores, mae, rmse, sd, folds, expected }) => {
    const a = run({ ...defaults('penguins', 'poly'), method: 'kfold' }),
      b = run({ ...a.config, degree: 5 })
    for (const [i, r] of [a, b].entries()) {
      r.result.train = { ...sample.train, r2: train[i] }
      r.result.score = { ...sample.score, r2: scores[i], mae: mae[i], rmse: rmse[i] }
      r.result.sd = { ...sample.sd, r2: sd[i] }
      r.result.folds = folds[i].map((r2, j) => ({
        train: j < 3 ? 218 : 219,
        counts: [],
        score: { ...sample.score, r2 },
      }))
    }
    expect(comparisonSummary(a, b)).toBe(
      '차수를 2에서 5로 늘리니 학습 R²는 오르고 검증 평균 R²는 떨어졌습니다. ' +
        expected +
        ' MAE와 RMSE는 모두 커졌습니다.',
    )
  })
  it('한 설정의 뚜렷한 변화만 해석한다', () => {
    const a = run({ method: 'kfold' }, 0.7),
      b = run({ ...a.config, max_depth: 1 }, 0.5)
    for (const r of [a, b])
      r.result.folds = Array.from({ length: 5 }, () => ({
        train: 40,
        counts: [5, 5],
        score: r.result.score,
      }))
    b.result.train = { ...sample.train, accuracy: 0.75 }
    expect(comparisonSummary(a, b)).toContain(
      '5겹 모두에서 떨어져 규칙이 너무 단순해진 과소적합일 수 있습니다.',
    )
    b.config.min_samples_leaf = 5
    expect(comparisonSummary(a, b)).not.toContain('과소적합')
    b.config.min_samples_leaf = a.config.min_samples_leaf
    b.result.score.accuracy = 0.9
    expect(comparisonSummary(a, b)).toContain('간격이 좁아져 과대적합이 줄었을 수 있습니다.')
    for (const fold of b.result.folds.slice(0, 2)) fold.score = { ...sample.score, accuracy: 0.3 }
    expect(comparisonSummary(a, b)).not.toMatch(/과대적합|과소적합/)
  })
  it.each(['logistic', 'svc'] as const)('%s의 C와 규제 강도는 반대로 변한다', (model) => {
    const a = run(defaults('cancer', model))
    expect(changedNames(a, run({ ...a.config, C: 10 }))).toContain('C (규제 조절)')
    expect(comparisonSummary(a, run({ ...a.config, C: 0.01 }))).toContain(
      'C를 1에서 0.01로 줄여 규제를 강하게 하니',
    )
    expect(comparisonSummary(a, run({ ...a.config, C: 10 }))).toContain(
      'C를 1에서 10으로 늘려 규제를 약하게 하니',
    )
  })
})

describe('펭귄 모델 설정과 복사 코드', () => {
  it.each(['knn-regressor', 'regtree', 'linear', 'poly'] as const)(
    '%s에서 알 수 없는 데이터 링크를 복구한다',
    (model) => {
      const c = decodeHash('#/' + model + '?dataset=unknown')
      expect(c.dataset).toBe('penguins')
      expect(c.method).toBe('validation')
      expect(c.columns).toEqual(model === 'poly' ? [0, 1, 2] : [0])
      expect(code(c)).toContain('penguins.csv')
      if (model !== 'poly') expect(code(c)).toContain('X = X[["flipper_length_mm"]]')
      else expect(code(c)).not.toContain('X = X[[')
    },
  )
  it.each([1, 2, 3, 4, 5])(
    '%i차에서 학습 행 기준으로 표준화하고 곡선도 같은 방법으로 학습한다',
    (degree) => {
      const c = { ...defaults('penguins', 'poly'), degree }
      const s = code(c)
      expect(s).toContain('degree = ' + degree)
      expect(s).toContain('include_bias=False')
      expect(s).toContain('values = scaler.fit_transform(values)')
      expect(s).toContain('values = scaler.transform(values)')
      expect(s).not.toMatch(/if degree|curve_model/)
      expect(code(c, 'run', true)).toContain('fit_curve(axis[:, None], y[rows])')
    },
  )
})
