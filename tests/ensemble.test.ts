import { it, expect } from 'vitest'
import { code } from '../src/domain/code'
import {
  decodeHash,
  hashFor,
  defaults,
  adjustable,
  type Config,
  type Run,
  type Result,
} from '../src/domain/model'
import { compare, comparisonSummary } from '../src/domain/compare'
import { initial, transfer, plan, param } from '../src/domain/search'
import { searchCode } from '../src/domain/searchCode'
import { suggest } from '../src/domain/interpret'
it('모델별 주소와 멤버 복구', () => {
  for (const suffix of ['members=lr', 'members=', 'members=dt,dt', 'voting=x']) {
    const c = decodeHash('#/voting?' + suffix)
    expect(c.members).toEqual(['lr', 'knn', 'dt'])
    expect(c.voting).toBe('hard')
  }
  const c = decodeHash('#/voting?members=knn,lr&voting=soft')
  expect(c.members).toEqual(['lr', 'knn'])
  expect(adjustable(c)).toBe(false)
  expect(decodeHash(hashFor(c))).toEqual(c)
  expect(hashFor(c)).not.toContain('max_samples')
  expect(hashFor(defaults('cancer', 'forest'))).not.toMatch(/members|voting|max_samples/)
  expect(hashFor(defaults('cancer', 'bagging'))).not.toMatch(/members|voting/)
  expect(decodeHash('#/bagging?max_samples=2').max_samples).toBe(0.8)
})
it('Hard 예측에는 기준값과 ROC가 없고 Soft는 확률을 평균 낸다', () => {
  const hard = code(defaults('cancer', 'voting'))
  expect(hard).not.toMatch(/threshold|roc_|auc=/)
  expect(hard).toContain('prediction = model.predict(values)')
  expect(hard).toContain('probs.mean(axis=0)')
  const soft = code(decodeHash('#/voting?voting=soft&dataset=titanic'))
  expect(soft).toContain('model.predict_proba(values)')
  expect(soft).toContain("make_pipeline(SimpleImputer(strategy='median'), StandardScaler())")
})
it('Bagging의 행 비율은 정수 1과 구분하고 깊이는 트리 설정으로 넘긴다', () => {
  const c = decodeHash('#/bagging?max_samples=1')
  expect(code(c)).toContain('max_samples=1.0')
  const s = initial(c)
  expect(plan(s).fits).toBe(45)
  const src = searchCode(s)
  expect(src).toContain("'model__max_samples': [0.6, 0.8, 1.0]")
  expect(src).toContain("'model__estimator__max_depth': [3, 5, None]")
  expect(src).not.toContain('oob_score=True')
  expect(param('max_depth', c)).toBe('estimator__max_depth')
  expect(
    transfer(s, { params: { max_depth: 5, max_samples: 1 }, mean: 0, sd: 0, rank: 1, scores: [] }),
  ).toMatchObject({ max_depth: 5, max_samples: 1, method: 'stratified' })
  s.choices.n_estimators.push(300)
  expect(plan(s).error).toContain('상한')
})
const fake = (config: Config) =>
  ({
    config,
    result: {
      train: { accuracy: 1 },
      score: {
        accuracy: 0.9,
        precision: 0.8,
        recall: 0.8,
        f1: 0.8,
        ...(config.voting === 'soft' ? { auc: 0.9 } : {}),
      },
      matrix: [
        [1, 1],
        [1, 1],
      ],
      tree: {},
    },
  }) as Run
it('Hard와 Soft 비교는 공통 지표만 사용한다', () => {
  const a = fake(defaults('cancer', 'voting')),
    b = fake({ ...a.config, voting: 'soft' })
  for (const [x, y] of [
    [a, b],
    [b, a],
  ]) {
    const r = compare(x, y)
    expect(
      r.rows?.every(
        (v) => Number.isFinite(v.before) && Number.isFinite(v.after) && !v.name.includes('AUC'),
      ),
    ).toBe(true)
    expect(comparisonSummary(x, y)).toContain('합치는 방법')
  }
  const c = fake({ ...a.config, members: ['knn', 'dt'] })
  expect(comparisonSummary(a, c)).toContain('넣을 모델을')
  const d = fake(defaults('cancer', 'bagging'))
  expect(comparisonSummary(d, fake({ ...d.config, max_depth: 3 }))).toContain('제한 없음')
  expect(comparisonSummary(d, fake({ ...d.config, max_samples: 1 }))).toContain('1.0으로')
})
it('낮은 개별 모델과 OOB 미채점 행에 맞춰 권유한다', () => {
  const c = defaults('cancer', 'voting')
  const r = {
    score: { accuracy: 0.85 },
    tree: {
      comparisons: [
        { name: 'lr', score: 0.9 },
        { name: 'dt', score: 0.8 },
        { name: 'knn', score: 0.85 },
      ],
    },
  } as Result
  expect(suggest(c, r).patch).toEqual({ members: ['lr', 'knn'] })
  expect(suggest(defaults('cancer', 'bagging'), { tree: { missing: 2 } } as Result).patch).toEqual({
    n_estimators: 120,
  })
})

it('단일 실행과 조합 찾기는 데이터별로 측정한 상한을 지킨다', () => {
  for (const dataset of ['cancer', 'titanic', 'moons'] as const) {
    const c = decodeHash(
      '#/bagging?dataset=' + dataset + '&n_estimators=999&method=stratified&folds=10&max_samples=1',
    )
    const titanic = dataset === 'titanic'
    expect(c.n_estimators).toBe(titanic ? 250 : 300)
    const s = initial(c)
    s.folds = 10
    s.choices = {
      n_estimators: titanic ? [200] : [200, 300],
      max_samples: titanic ? [0.8, 1] : [1],
      max_depth: titanic ? [6, 8, 10, null] : [8, 10, null],
    }
    const cost = titanic ? 18700 : 18300
    expect(plan(s)).toMatchObject({ cost, cap: cost, error: '' })
    s.choices.max_depth.push(1)
    expect(plan(s).error).toMatch(/상한/)
  }
})

it('전후 점수 하락으로 과소적합을 추정하는 경우는 Bagging의 깊이 변경뿐이다', () => {
  for (const model of ['voting', 'bagging'] as const) {
    const before = fake(defaults('cancer', model))
    before.result.matrix = [
      [40, 10],
      [10, 40],
    ]
    const changed = (patch: Partial<Config>, train: number) => {
      const after = fake({ ...before.config, ...patch })
      after.result.matrix = before.result.matrix
      after.result.train.accuracy = train
      after.result.score.accuracy = 0.7
      return comparisonSummary(before, after)
    }
    for (const patch of model === 'voting'
      ? ([{ members: ['lr', 'dt'] }, { voting: 'soft' }] as Partial<Config>[])
      : [{ n_estimators: 1 }, { max_samples: 0.3 }]) {
      expect(changed(patch, 0.8)).not.toMatch(/과소적합|과대적합/)
      before.result.train.accuracy = 0.9
      expect(changed(patch, 1)).not.toMatch(/과소적합|과대적합/)
    }
    if (model === 'bagging') {
      expect(changed({ max_depth: 2 }, 0.8)).toContain('과소적합')
      expect(changed({ max_depth: 10 }, 1)).toContain('과대적합')
    }
  }
})
it('트리 합 상한 경고에서 세 수 모두 천 단위로 끊는다', () => {
  const s = initial(defaults('cancer', 'bagging'))
  s.choices.n_estimators = [100, 200, 300]
  expect(plan(s).error).toMatch(/27,800그루.*18,300그루.*9,500그루/)
})
