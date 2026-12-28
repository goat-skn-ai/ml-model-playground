import { particle } from './interpret'
import { regression, type Dataset } from './data'
import { models, controls, maxK, normalize, treeLimit, type Config } from './model'
export type Value = string | number | null
export type Choices = Record<string, Value[]>
export type Search = {
  base: Config
  folds: number
  random: boolean
  iterations: number
  choices: Choices
}
export type Score = { mean: number; sd: number; scores: number[] }
export type Row = Score & { params: Record<string, Value>; rank: number }
export type Outcome = { before: Score; rows: Row[]; failed: number; best: number }
export const limits = {
  count: 100,
  combinations: { svc: { moons: 30 } } as Record<string, Partial<Record<Dataset, number>>>,
  trees: {
    bagging: { cancer: 18300, titanic: 18700, moons: 18300 },
    forest: { cancer: 20000, titanic: 22200, moons: 30000, diabetes: 40000 },
    boost: { cancer: 20000, titanic: 39300, diabetes: 90000 },
  } as Record<string, Partial<Record<Dataset, number>>>,
}
export function cross(base: Config, folds: number): Config {
  return { ...base, folds, method: regression(base.dataset) ? 'kfold' : 'stratified', threshold: 0.5 }
}
export function fields(base: Config, folds: number) {
  const c = cross(base, folds)
  const field = (key: keyof Config, name: string, values: Value[], initial = values) => ({
    key,
    name,
    values,
    initial,
  })
  const C = () => controls(c).find((x) => x.key === 'C')!.values!
  const trees = (initial: number[]) =>
    field(
      'n_estimators',
      '트리 수',
      [100, 200, 300].filter((n) => n <= treeLimit(c)),
      initial,
    )
  switch (models[c.model].view) {
    case 'neighbors':
      return [
        field(
          'k',
          '이웃 수',
          [1, 3, 5, 7, 9, 11, 15, 21, 31, 41, 51].filter((k) => k <= maxK(c)),
          [1, 3, 5, 7, 9, 15],
        ),
      ]
    case 'logistic':
      return [field('C', '규제 조절', C(), [0.01, 0.1, 1, 10])]
    case 'svr':
      return [
        field('kernel', '커널', ['linear', 'rbf'], ['rbf']),
        field('C', '규제 조절', C(), [1, 10]),
        field(
          'epsilon',
          '허용 오차',
          controls(c).find((x) => x.key === 'epsilon')!.values!,
          [0.05, 0.1],
        ),
        field(
          'gamma',
          '한 점의 영향 범위',
          ['scale', 0.01, 0.1, 1, 10],
          ['scale', c.dataset === 'diabetes' ? 0.01 : 0.1],
        ),
      ]
    case 'svc':
      return [
        field('kernel', '커널', ['linear', 'rbf']),
        field('C', '규제 조절', C(), [0.1, 1, 10]),
        field('gamma', '한 점의 영향 범위', ['scale', 0.01, 0.1, 1, 10], ['scale', 0.01, 0.1]),
      ]
    case 'tree':
      return [
        field('max_depth', '최대 깊이', [1, 2, 3, 4, 5, 6, 8, 10, null], [2, 3, 4, 5]),
        field('min_samples_leaf', '잎에 남길 최소 수', [1, 2, 5, 10, 20], [1, 5, 10]),
        field('min_samples_split', '나누는 데 필요한 최소 수', [2, 5, 10, 20], [2]),
        field('criterion', '나누는 기준', ['gini', 'entropy'], ['gini']),
      ]
    case 'regtree':
      return [
        field('max_depth', '최대 깊이', [1, 2, 3, 4, 5, 6, 8, 10, 12, 15], [3, 5, 8]),
        field('min_samples_leaf', '잎에 남길 최소 수', [1, 2, 5, 10, 20, 50], [1, 5, 10, 20]),
      ]
    case 'bagging':
      return [
        field(
          'n_estimators',
          '트리 수',
          [10, 30, 50, 100, 200, 300].filter((n) => n <= treeLimit(c)),
          [100],
        ),
        field('max_samples', '뽑는 행의 비율', [0.2, 0.4, 0.6, 0.8, 1], [0.6, 0.8, 1]),
        field('max_depth', '최대 깊이', [1, 2, 3, 4, 5, 6, 8, 10, null], [3, 5, null]),
      ]
    case 'forest':
      return [
        trees([100]),
        field('max_depth', '최대 깊이', [1, 2, 3, 4, 5, 6, 8], [3, 5, 8]),
        field('max_features', '특성 후보 수', ['log2', 'sqrt', 'all']),
      ]
    case 'boost':
      return [
        trees([100, 200]),
        field('learning_rate', '학습률', [0.01, 0.03, 0.05, 0.1, 0.3], [0.05, 0.1]),
        field('max_depth', '최대 깊이', [1, 2, 3, 4], [1, 2, 3]),
      ]
    default:
      return []
  }
}
export function initial(base: Config): Search {
  const choices = Object.fromEntries(fields(base, 5).map((f) => [f.key, [...f.initial]]))
  const s = { base, folds: 5, choices, iterations: 1, random: false }
  s.iterations = Math.min(8, plan(s).total)
  return s
}
export function plan(s: Search) {
  const { choices: g, base: c, folds: k, random, iterations } = s
  const fs = fields(c, k)
  const invalid =
    !fs.length ||
    !Number.isInteger(k) ||
    k < 3 ||
    k > 10 ||
    Object.keys(g).length !== fs.length ||
    fs.some(
      (f) =>
        !Array.isArray(g[f.key]) ||
        !g[f.key].length ||
        g[f.key].length !== new Set(g[f.key]).size ||
        g[f.key].some((v) => !f.values.includes(v)),
    )
  const limit = limits.combinations[c.model]?.[c.dataset] ?? limits.count
  if (invalid)
    return {
      groups: [] as Choices[],
      total: 0,
      maxIterations: 0,
      count: 0,
      cost: 0,
      cap: undefined,
      fits: 0,
      error: '각 설정에서 사용할 수 있는 후보를 하나 이상 골라 주세요.',
    }
  const groups = g.kernel
    ? ['linear', 'rbf']
        .filter((v) => g.kernel.includes(v))
        .map((kernel) => ({
          kernel: [kernel],
          C: g.C,
          ...(g.epsilon ? { epsilon: g.epsilon } : {}),
          ...(kernel === 'rbf' ? { gamma: g.gamma } : {}),
        }))
    : [g]
  const total = groups.reduce((n, a) => n + Object.values(a).reduce((m, v) => m * v.length, 1), 0)
  const maxIterations = Math.min(total, limits.count, limit)
  const count = random ? iterations : total
  const cap = limits.trees[c.model]?.[c.dataset]
  const trees = g.n_estimators as number[] | undefined
  // 무작위 추출은 트리가 많은 조합부터 뽑는 경우로 계산하고, 재학습에는 가장 큰 후보를 더한다.
  const sizes = trees?.flatMap((n) => Array(total / trees.length).fill(n)).sort((a, b) => b - a)
  const cost = sizes
    ? k * (sizes.slice(0, count).reduce((a, b) => a + b, 0) + c.n_estimators) + sizes[0]
    : 0
  const beforeLimit = maxK(cross(c, k))
  const error =
    g.k && c.k > beforeLimit
      ? '찾기 전 이웃 수가 한 겹의 학습 행 수보다 큽니다. 직접 정하기에서 이웃 수를 ' +
        beforeLimit +
        ' 이하로 줄여 주세요.'
      : !random && total > limit
        ? '조합이 상한 ' +
          limit +
          '개보다 ' +
          (total - limit) +
          '개 많습니다. 후보를 줄이거나 RandomizedSearchCV로 일부만 확인해 보세요.'
        : random && (!Number.isInteger(count) || count < 1 || count > maxIterations)
          ? '뽑을 조합 수를 1부터 ' + maxIterations + ' 사이의 정수로 정해 주세요.'
          : cap && cost > cap
            ? '트리가 ' +
              (random || trees!.length > 1 ? '최대 ' : '총 ') +
              cost.toLocaleString('ko-KR') +
              '그루로 상한 ' +
              cap.toLocaleString('ko-KR') +
              '그루보다 ' +
              (cost - cap).toLocaleString('ko-KR') +
              '그루 많습니다. 트리 수나 겹 수, 확인할 조합 수를 줄여 주세요.'
            : ''
  return { groups, total, maxIterations, count, cost, cap, fits: count * k, error }
}
export const param = (key: string, c?: Config) =>
  c?.model === 'svr'
    ? 'regressor__svr__' + key
    : c?.model === 'bagging' && key === 'max_depth'
      ? 'estimator__max_depth'
      : key === 'k'
        ? 'n_neighbors'
        : key
export function transfer(s: Search, row: Row) {
  return normalize({ ...cross(s.base, s.folds), ...row.params })
}

export type Finding = { request: Search; outcome: Outcome }
export function display(v: Value, key?: string) {
  if (key === 'max_samples') return Number(v).toFixed(1)
  return v === null ? '제한 없음' : v === 'all' ? '모든 열' : String(v)
}
export function explain({ request: s, outcome: o }: Finding) {
  const best = o.rows[o.best],
    before = o.before
  const tied = o.rows.filter((r) => r.rank === 1)
  const diff = best.mean - before.mean
  const wins = best.scores.filter((v, i) => v > before.scores[i]).length
  const tiny = diff < 0.00005
  const amount = tiny ? '0.0001보다 작게' : diff.toFixed(4)
  function summary() {
    if (Object.entries(best.params).every(([k, v]) => s.base[k as keyof Config] === v))
      return '찾기 전부터 확인한 조합 중 점수가 가장 높은 설정을 쓰고 있었습니다.'
    if (best.mean.toFixed(9) === before.mean.toFixed(9))
      return '두 평균이 같습니다. 점수만 보면 설정을 바꿀 이유가 뚜렷하지 않습니다.'
    if (diff < 0)
      return '확인한 조합 중 가장 높은 점수도 찾기 전 설정보다 낮습니다. 찾기 전 설정을 그대로 쓰는 편이 낫습니다.'
    if (diff >= best.sd)
      return `같은 ${s.folds}겹에서 평균이 ${amount} 높아졌습니다. 테스트로 마지막 확인이 남았습니다.`
    if (wins === s.folds) {
      const intro = tiny
        ? '평균이 0.0001보다 작게 올라'
        : `평균 차이는 ${amount}${/[036]$/.test(amount) ? '으로' : '로'}`
      return `${intro} 겹별 표준편차보다 작지만, ${s.folds}겹 모두에서 높아졌습니다. 테스트로 마지막 확인이 남았습니다.`
    }
    return `평균이 ${amount} ${tiny ? '올랐지만' : '높지만'} 겹별 표준편차보다 작은 차이입니다. ${s.folds}겹 중 ${wins}겹에서만 높아져서, 나아졌다고 말하기 어렵습니다.`
  }
  const lines = [summary()]
  if (tied.length > 1)
    lines.push(
      `평균 점수가 똑같이 가장 높은 조합이 ${tied.length}개입니다. best_params_에는 그중 하나만 담깁니다.`,
    )
  const suggestions: string[] = []
  const expanded = { ...s.choices }
  for (const { key, name, values } of fields(s.base, s.folds)) {
    const picked = s.choices[key],
      v = best.params[key]
    if (picked.length < 2 || typeof v !== 'number' || !tied.every((r) => r.params[key] === v)) continue
    const numeric = values.filter((x) => typeof x === 'number')
    const selected = numeric.filter((x) => picked.includes(x))
    if (selected.length < 2) continue
    const dir = v === selected[0] ? -1 : v === selected.at(-1) && !picked.includes(null) ? 1 : 0
    const next = numeric[numeric.indexOf(v) + dir]
    if (!dir || next === undefined) continue
    expanded[key] = [...picked, next]

    suggestions.push(
      `${name}(${param(key, s.base)}) 후보 중 가장 ${dir < 0 ? '작은' : '큰'} 값인 ${particle(String(v), '이가')} 뽑혔습니다. 더 ${dir < 0 ? '작은' : '큰'} ${key === 'max_samples' ? next.toFixed(1) : next}도 후보에 더해 비교해 보세요.${key === 'C' ? ' C를 줄일수록 규제가 강해집니다.' : ''}`,
    )
  }
  if (suggestions.length) {
    if (plan({ ...s, choices: expanded }).error)
      suggestions.push('그대로 더하면 상한을 넘으므로 다른 후보를 먼저 줄여 주세요.')
    lines.push(suggestions.join(' '))
  }
  if (s.random && plan(s).total > o.rows.length)
    lines.push('확인하지 않은 조합 중에 더 좋은 조합이 있을 수 있습니다.')
  lines.push(
    'best_score_는 테스트 점수가 아닙니다. 여러 조합의 검증 점수 중 가장 높은 값을 고른 것이라, 새 데이터에서는 이보다 낮게 나올 수 있습니다.',
  )
  return lines
}
