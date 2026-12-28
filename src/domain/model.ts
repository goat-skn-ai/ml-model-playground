import { data, regression, type Dataset } from './data'
export const methods = {
  test: '학습/테스트 나누기',
  validation: '학습/검증/테스트 나누기',
  kfold: '교차검증 · K-Fold',
  stratified: '교차검증 · 층화 K-Fold',
}
export type Method = keyof typeof methods
export const memberNames = { lr: '로지스틱 회귀', knn: 'KNN', dt: '결정트리' }
export type Member = keyof typeof memberNames
export const members = Object.keys(memberNames) as Member[]
export function tieNote(c: Config) {
  if (c.voting !== 'hard') return ''
  if (c.dataset === 'iris' && c.members.length === 2)
    return '표 수가 같으면 표를 받은 품종 중 번호가 가장 작은 품종을 고릅니다. 세토사(0), 버시컬러(1), 버지니카(2) 순입니다.'
  return c.members.length === 2 || c.dataset === 'iris'
    ? '표 수가 같으면 번호가 가장 작은 종류를 고릅니다. 여기서는 0번(' +
        data[c.dataset].labels[0] +
        ')입니다.'
    : ''
}
export type Config = {
  voting: 'hard' | 'soft'
  members: Member[]
  max_samples: number
  degree: number
  C: number
  max_iter: number
  kernel: 'linear' | 'rbf'
  epsilon?: number
  gamma: 'scale' | number
  n_estimators: number
  max_features: 'sqrt' | 'log2' | 'all'
  learning_rate: number
  model: ModelId
  k: number
  scale: boolean
  columns: number[]
  dataset: Dataset
  method: Method
  folds: number
  threshold: number
  max_depth: number | null
  min_samples_split: number
  min_samples_leaf: number
  criterion: 'gini' | 'entropy'
}
const limits = { max_depth: 20, min_samples_split: 200, min_samples_leaf: 100 }
export const model = {
  id: 'decision-tree' as const,
  name: '결정트리 분류',
  group: '트리',
  kind: '분류',
  datasets: ['iris', 'titanic', 'moons'] as Dataset[],
  limits: Object.fromEntries(Object.keys(data).map((d) => [d, limits])) as Record<
    Dataset,
    typeof limits
  >,
  learned: ['첫 질문', '실제 깊이', '잎 수', '특성 중요도'],
  numeric: {
    max_depth: {
      name: '최대 깊이',
      min: 1,
      initial: 3,
      hint: '클수록 한 경로에서 질문을 더 많이 할 수 있습니다.',
    },
    min_samples_split: {
      name: '나누는 데 필요한 최소 수',
      min: 2,
      initial: 2,
      hint: '이보다 적은 행이 모이면 더 나누지 않습니다.',
    },
    min_samples_leaf: {
      name: '잎에 남길 최소 수',
      min: 1,
      initial: 1,
      hint: '나눈 뒤 어느 한쪽이라도 이 수보다 적으면 나누지 않습니다.',
    },
  },
  criterion: {
    name: '나누는 기준',
    options: { gini: '지니 불순도', entropy: '엔트로피' },
    initial: 'gini' as const,
  },
}
const reg: Dataset[] = ['penguins', 'diabetes']
export const models = {
  voting: {
    id: 'voting',
    view: 'voting',
    name: 'Voting',
    group: '앙상블',
    datasets: ['cancer', 'titanic', 'iris', 'moons'] as Dataset[],
  },
  bagging: {
    id: 'bagging',
    view: 'bagging',
    name: 'Bagging',
    group: '앙상블',
    datasets: ['cancer', 'titanic', 'moons'] as Dataset[],
  },
  poly: {
    id: 'poly',
    view: 'poly',
    name: '다항 회귀',
    group: '회귀',
    datasets: ['penguins'] as Dataset[],
  },
  logistic: {
    id: 'logistic',
    view: 'logistic',
    name: '로지스틱 회귀',
    group: '분류',
    datasets: ['cancer', 'iris', 'titanic'] as Dataset[],
  },
  regtree: { id: 'regtree', view: 'regtree', name: '결정트리 회귀', group: '트리', datasets: reg },
  svc: {
    id: 'svc',
    view: 'svc',
    name: 'SVC',
    group: 'SVM',
    datasets: ['iris', 'moons', 'cancer'] as Dataset[],
  },
  svr: { id: 'svr', view: 'svr', name: 'SVR', group: 'SVM', datasets: reg },
  forest: {
    id: 'forest',
    view: 'forest',
    name: 'Random Forest',
    group: '앙상블',
    datasets: ['cancer', 'titanic', 'moons', 'diabetes'] as Dataset[],
  },
  boost: {
    id: 'boost',
    view: 'boost',
    name: 'Gradient Boosting',
    group: '부스팅',
    datasets: ['cancer', 'titanic', 'diabetes'] as Dataset[],
  },
  'decision-tree': { ...model, view: 'tree' },
  'knn-classifier': {
    id: 'knn-classifier',
    name: 'KNN 분류',
    group: 'KNN',
    datasets: ['moons', 'iris', 'cancer'] as Dataset[],
    view: 'neighbors',
  },
  'knn-regressor': {
    id: 'knn-regressor',
    name: 'KNN 회귀',
    group: 'KNN',
    datasets: reg,
    view: 'neighbors',
  },
  linear: { id: 'linear', name: '선형 회귀', group: '회귀', datasets: reg, view: 'linear' },
} as const
export type ModelId = keyof typeof models
export const link = (name: string) => {
  const m = Object.values(models).find((m) => m.name === name)
  return m ? '#/' + m.id : undefined
}
export const maxK = (c: Config) =>
  Math.min(
    51,
    partition(data[c.dataset].size, regression(c.dataset) ? '회귀' : '분류', c.method, c.folds).train,
  )
export const numericKeys = Object.keys(model.numeric) as (keyof typeof limits)[]
export const isCV = (m: Method) => m === 'kfold' || m === 'stratified'
export const adjustable = (c: Config) =>
  c.model !== 'voting' &&
  c.model !== 'svc' &&
  c.method === 'validation' &&
  data[c.dataset].labels.length === 2
export function partition(size: number, kind: '분류' | '회귀', method: Method, k: number) {
  const test = Math.ceil(size * 0.2),
    pool = size - test,
    small = size < 100
  const valid = method === 'test' ? 0 : Math.ceil(pool / (isCV(method) ? k : 4))
  return {
    small,
    test,
    pool,
    train: pool - valid,
    valid,
    impact: 100 / test,
    defaultMethod: (!small ? 'validation' : kind === '분류' ? 'stratified' : 'kfold') as Method,
    validationAllowed: !small,
    folds: isCV(method)
      ? Array.from({ length: k }, (_, i) => Math.floor(pool / k) + Number(i < pool % k))
      : [],
  }
}
export function defaults(dataset: Dataset = 'iris', id: ModelId = 'decision-tree'): Config {
  if (!models[id].datasets.includes(dataset)) dataset = models[id].datasets[0]
  const { numeric: n } = model
  return {
    model: id,
    voting: 'hard',
    members: [...members],
    max_samples: 0.8,
    degree: 2,
    C: 1,
    max_iter: 100,
    kernel: id === 'svr' ? 'rbf' : 'linear',
    ...(id === 'svr' ? { epsilon: 0.1 } : {}),
    gamma: 'scale',
    n_estimators: id === 'forest' ? (regression(dataset) ? 300 : 200) : regression(dataset) ? 200 : 100,
    learning_rate: regression(dataset) ? 0.05 : 0.1,
    max_features: regression(dataset) ? 'all' : 'sqrt',
    k: 5,
    scale: ['iris', 'cancer'].includes(dataset),
    columns:
      dataset === 'penguins' && id !== 'poly' ? [0] : data[dataset].keys.slice(0, -1).map((_, i) => i),
    dataset,
    method: partition(data[dataset].size, regression(dataset) ? '회귀' : '분류', 'validation', 5)
      .defaultMethod,
    folds: 5,
    threshold: 0.5,
    max_depth:
      id === 'bagging'
        ? null
        : id === 'regtree' && dataset !== 'penguins'
          ? 8
          : id === 'forest'
            ? 5
            : id === 'boost' && regression(dataset)
              ? 2
              : n.max_depth.initial,
    min_samples_leaf: n.min_samples_leaf.initial,
    min_samples_split: n.min_samples_split.initial,
    criterion: model.criterion.initial,
  }
}
export function normalize(input: Partial<Config>): Config {
  const id = input.model && Object.hasOwn(models, input.model) ? input.model : model.id
  const c = defaults(input.dataset ?? models[id].datasets[0], id)
  const set = data[c.dataset]
  if (
    input.method &&
    Object.hasOwn(methods, input.method) &&
    !(regression(c.dataset) && input.method === 'stratified') &&
    !(input.method === 'validation' && set.size < 100)
  )
    c.method = input.method
  if (
    isCV(c.method) &&
    Number.isInteger(input.folds) &&
    input.folds! >= 3 &&
    input.folds! <= Math.min(10, ...set.pool)
  )
    c.folds = input.folds!
  if (
    adjustable(c) &&
    typeof input.threshold === 'number' &&
    input.threshold >= 0 &&
    input.threshold <= 1
  )
    c.threshold = Math.round(100 * input.threshold) / 100
  if (models[id].view === 'neighbors') {
    c.k = Number.isInteger(input.k) ? Math.max(1, Math.min(input.k!, maxK(c))) : 5
    if (typeof input.scale === 'boolean') c.scale = input.scale
  }
  if (models[id].view === 'linear' && Array.isArray(input.columns)) {
    const selected = set.keys
      .slice(0, -1)
      .map((_, i) => i)
      .filter((i) => input.columns!.includes(i))
    if (selected.length) c.columns = selected
  }
  if (id === 'voting') {
    if (input.voting === 'soft') c.voting = 'soft'
    const selected = members.filter((k) => Array.isArray(input.members) && input.members.includes(k))
    if (selected.length >= 2) c.members = selected
  }
  if (
    id === 'bagging' &&
    Number.isInteger(input.max_depth) &&
    input.max_depth! >= 1 &&
    input.max_depth! <= 15
  )
    c.max_depth = input.max_depth!
  for (const option of controls(c)) {
    const k = option.key,
      v = input[k]
    if (
      option.values
        ? option.values.includes(v as never)
        : typeof v === 'number' && Number.isInteger(v) && v >= option.min && v <= option.max
    )
      Object.assign(c, { [k]: v })
  }
  if (Number.isInteger(input.n_estimators) && input.n_estimators! > treeLimit(c))
    c.n_estimators = treeLimit(c)
  else c.n_estimators = Math.min(c.n_estimators, treeLimit(c))
  if (id === 'svr' && c.kernel === 'linear') c.gamma = 'scale'
  if (c.kernel === 'rbf' && gammas.includes(input.gamma as never)) c.gamma = input.gamma!
  if (id !== model.id) return c
  for (const k of numericKeys) {
    const v = input[k]
    if (
      typeof v === 'number' &&
      Number.isInteger(v) &&
      v >= model.numeric[k].min &&
      v <= model.limits[c.dataset][k]
    )
      c[k] = v
  }
  if (input.max_depth === null) c.max_depth = null
  if (input.criterion === 'entropy') c.criterion = 'entropy'
  return c
}
export function hashFor(c: Config) {
  return (
    '#/' +
    c.model +
    '?' +
    new URLSearchParams(
      Object.entries(normalize(c))
        .filter(
          ([k]) =>
            k !== 'model' &&
            (k !== 'max_samples' || c.model === 'bagging') &&
            (!['voting', 'members'].includes(k) || c.model === 'voting'),
        )
        .map(([k, v]) => [k, k === 'max_samples' ? Number(v).toFixed(1) : String(v)]),
    )
  )
}
export function decodeHash(hash: string): Config {
  const entries = new URLSearchParams(hash.split('?')[1])
  return normalize({
    ...Object.fromEntries(
      [...entries].map(([k, v]) => [
        k,
        k === 'members'
          ? v.split(',')
          : k === 'voting'
            ? v
            : k === 'columns'
              ? v.split(',').map(Number)
              : k === 'scale'
                ? v === 'true'
                : ['dataset', 'method', 'criterion', 'kernel', 'max_features'].includes(k) ||
                    v === 'scale'
                  ? v
                  : v === 'null'
                    ? null
                    : Number(v),
      ]),
    ),
    model: hash.slice(2).split('?')[0] as ModelId,
  })
}
export type Scores = {
  r2?: number
  mae?: number
  mse?: number
  rmse?: number
  accuracy: number
  f1: number
  precision?: number
  recall?: number
  auc?: number
}
export type Learned = {
  comparisons?: {
    name: string
    train: number
    score: number
    small: boolean
    ensembleOnly: number
    individualOnly: number
  }[]
  votes?: {
    index: number
    inputs: Record<string, unknown>
    predictions: number[]
    probabilities: number[][]
    total: number[]
    hard: number
    soft: number
    actual: number
    tie: boolean
  }[]
  missing?: number
  covered?: number
  categories?: string[]
  weights?: number[][]
  biases?: number[]
  iterations?: number[]
  failed?: number[]
  axis?: number
  probabilities?: number[][]
  oob?: number
  stages?: number[][]
  support?: number[]
  vectors?: number[][]
  margins?: number[][]
  bounds?: number[][]
  discrete?: boolean
  fixed?: Record<string, number | string>
  intercept?: number
  probes?: { point: number[]; prediction: number; neighbors: number[][] }[]
  grid?: number[][]
  supportCount?: number
  tube?: number
  effectiveGamma?: number
  curve?: number[][]
  outside?: number[]
  rows: number
  depth: number
  leaves: number
  features: string[]
  importance: number[]
  nodes: [number, number, number, number, number, number][]
  points?: [number, number, number][]
}
export type Result = {
  pairs?: number[][]
  train: Scores
  score: Scores
  dummy: Scores
  sd: Scores
  byClass: number[][]
  matrix: number[][]
  roc: number[][]
  folds: { score: Scores; counts: number[]; train: number }[]
  tree: Learned
  version: string
}
export type Run = { id: number; config: Config; result: Result; final?: Result; seenBefore: boolean }
export const fmt = (n: number) => (Math.abs(n) < 0.00005 ? '0.0000' : n.toFixed(4))
export function describe(c: Config) {
  return [
    methods[c.method] + (isCV(c.method) ? ' ' + c.folds + '겹' : ''),
    ...settingsRows(c, c)
      .filter((r) => !['dataset', 'method', 'folds'].includes(r.key) && r.a !== '해당 없음')
      .map((r) =>
        r.key === 'columns'
          ? c.columns.map((i) => data[c.dataset].columns[i]).join(', ')
          : r.name + ' ' + r.a,
      ),
  ].join(' · ')
}
export function optionLabel(v: string | number) {
  return (
    (
      {
        all: '모든 열 · all',
        sqrt: '제곱근 · sqrt',
        log2: '밑이 2인 로그 · log2',
        linear: '선형 · linear',
        rbf: '방사 기저 함수 · rbf',
        scale: '데이터에 맞춤 · scale',
      } as Record<string, string>
    )[v] ?? v
  )
}
const cLabel = 'C (규제 조절)'
export function settingsRows(a: Config, b: Config) {
  const names: Record<keyof Config, string> = {
    members: '넣을 모델',
    voting: '합치는 방법',
    max_samples: '뽑는 행의 비율',
    degree: '차수',
    C: cLabel,
    max_iter: '최대 반복 횟수',
    kernel: '커널',
    epsilon: '허용 오차',
    gamma: 'gamma',
    n_estimators: '트리 수',
    max_features: '특성 후보 수',
    learning_rate: '학습률',
    model: '모델',
    columns: '쓸 열',
    scale: '표준화',
    k: '이웃 수',
    dataset: '데이터',
    method: '평가 방법',
    folds: '겹 수',
    threshold: '기준값',
    max_depth: model.numeric.max_depth.name,
    min_samples_split: model.numeric.min_samples_split.name,
    min_samples_leaf: model.numeric.min_samples_leaf.name,
    criterion: model.criterion.name,
  }
  function value(c: Config, k: keyof Config) {
    if (k === 'members') return c.members.map((m) => memberNames[m]).join(', ')
    if (k === 'voting') return c.voting === 'hard' ? 'Hard' : 'Soft'
    if (k === 'max_samples') return c.max_samples.toFixed(1)
    if (k === 'gamma' && c.kernel === 'linear') return '해당 없음'
    if (k === 'kernel' || k === 'max_features' || k === 'gamma') return optionLabel(c[k])
    if (k === 'columns') return c.columns.map((i) => data[c.dataset].columns[i]).join(', ')
    if (k === 'scale') return c.scale ? '켬' : '끔'
    if (k === 'method') return methods[c.method]
    if (k === 'dataset') return data[c.dataset].name
    if ((k === 'folds' && !isCV(c.method)) || (k === 'threshold' && !adjustable(c))) return '해당 없음'
    return (c[k] as number | string | null) ?? '제한 없음'
  }
  const fields = {
    voting: ['voting', 'members'],
    bagging: ['n_estimators', 'max_samples', 'max_depth'],
    logistic: ['C', 'max_iter'],
    regtree: ['max_depth', 'min_samples_leaf'],
    poly: ['degree'],
    svr: ['kernel', 'C', 'epsilon', ...(a.kernel === 'rbf' && b.kernel === 'rbf' ? ['gamma'] : [])],
    svc: ['kernel', 'C', ...(a.kernel === 'rbf' || b.kernel === 'rbf' ? ['gamma'] : [])],
    forest: ['n_estimators', 'max_depth', 'max_features'],
    boost: ['n_estimators', 'learning_rate', 'max_depth'],
    tree: ['max_depth', 'min_samples_split', 'min_samples_leaf', 'criterion'],
    neighbors: ['k', 'scale'],
    linear: ['columns'],
  }
  return (
    [
      'dataset',
      'method',
      'folds',
      ...fields[models[b.model].view],
      ...(data[b.dataset].labels.length === 2 || data[a.dataset].labels.length === 2
        ? ['threshold']
        : []),
    ] as (keyof Config)[]
  )
    .map((k) => ({
      key: k,
      name: names[k],
      a: k === 'columns' && a.dataset === b.dataset ? columnDiff(a, b) : value(a, k),
      b: k === 'columns' && a.dataset === b.dataset ? columnDiff(b, a) : value(b, k),
    }))
    .filter((r) => r.a !== '해당 없음' && r.b !== '해당 없음')
}

function columnDiff(a: Config, b: Config) {
  const changed = a.columns.filter((i) => !b.columns.includes(i))
  return changed.map((i) => data[a.dataset].columns[i]).join(', ') || '—'
}
export const coefficient = (n: number) =>
  n !== 0 && Math.abs(n) < 0.00005 ? n.toExponential(3) : fmt(n)
export function quantity(d: Dataset, n: number) {
  return Number(n.toFixed(1)) + data[d].unit
}

const gammas = ['scale', 0.01, 0.1, 1, 10]
type Control = {
  key:
    | 'max_samples'
    | 'degree'
    | 'C'
    | 'epsilon'
    | 'gamma'
    | 'kernel'
    | 'max_depth'
    | 'min_samples_leaf'
    | 'n_estimators'
    | 'learning_rate'
    | 'max_iter'
    | 'max_features'
  name: string
  hint: string
  min: number
  max: number
  values?: (string | number)[]
}
export function treeLimit(c: Config) {
  const extended = isCV(c.method) && c.folds > 5
  if (c.model === 'bagging') return extended && c.dataset === 'titanic' ? 250 : 300
  if (!isCV(c.method)) return 500
  if (extended && c.dataset === 'titanic') {
    if (c.model === 'forest') return 340
    if (c.model === 'boost') return 400
  }
  if (c.model === 'forest') {
    if (extended && c.dataset === 'cancer') return 260
    if (extended && c.dataset === 'moons') return 410
  }
  if (c.model === 'boost') {
    if (extended && c.dataset === 'cancer') return 420
  }
  return 500
}
export function controls(c: Config): Control[] {
  const opt = (
    key: Control['key'],
    name: string,
    hint: string,
    min: number,
    max: number,
    values?: (string | number)[],
  ): Control => ({ key, name, hint, min, max, values })
  const depth = opt(
    'max_depth',
    '최대 깊이',
    '깊을수록 한 경로에 더 많은 질문을 허용합니다.',
    1,
    c.model === 'boost' ? 4 : c.model === 'forest' ? 8 : 15,
  )
  const trees = opt(
    'n_estimators',
    '트리 수',
    '트리가 많을수록 계산 시간이 늘어납니다.',
    c.model === 'bagging' ? 1 : 100,
    treeLimit(c),
  )
  const C = opt(
    'C',
    cLabel,
    'C가 작을수록 규제가 강해집니다.',
    c.model === 'svc' ? 0.01 : 0.001,
    100,
    c.model === 'svc' ? [0.01, 0.1, 1, 10, 100] : [0.001, 0.01, 0.03, 0.1, 0.3, 1, 3, 10, 30, 100],
  )
  switch (c.model) {
    case 'bagging':
      return [
        trees,
        opt(
          'max_samples',
          '뽑는 행의 비율',
          '1.0이면 학습 행 수만큼 중복을 허용해 뽑습니다.',
          0.1,
          1,
          Array.from({ length: 10 }, (_, i) => (i + 1) / 10),
        ),
      ]
    case 'logistic':
      return [C, opt('max_iter', '최대 반복 횟수', '계수를 조정할 기회를 늘립니다.', 1, 500)]
    case 'poly':
      return [opt('degree', '차수', '높이면 곱하거나 거듭제곱한 열이 늘어납니다.', 1, 5)]
    case 'regtree':
      return [
        depth,
        opt('min_samples_leaf', '잎에 남길 최소 수', '높이면 적은 사례만 모인 잎이 줄어듭니다.', 1, 50),
      ]
    case 'svr': {
      const values = [0.01, 0.1, 1, 10, 100]
      return [
        opt('kernel', '커널', 'linear는 직선, rbf는 휘어진 예측선을 만들 수 있습니다.', 0, 1, [
          'linear',
          'rbf',
        ]),
        opt(
          'C',
          cLabel,
          '클수록 허용 범위를 벗어난 오차를 더 무겁게 봅니다.',
          0.01,
          values.at(-1)!,
          values,
        ),
        opt(
          'epsilon',
          '허용 오차',
          '예측선 위아래로 이만큼은 벌점을 주지 않습니다. 정답을 표준화한 값의 크기입니다.',
          0.01,
          1,
          [0.01, 0.05, 0.1, 0.2, 0.5, 1],
        ),
        ...(c.kernel === 'rbf'
          ? [opt('gamma', 'gamma', '클수록 한 점의 영향이 가까운 곳에 집중됩니다.', 0, 10, gammas)]
          : []),
      ]
    }
    case 'svc':
      return [
        opt('kernel', '커널', 'linear는 직선, rbf는 휘어진 경계를 만들 수 있습니다.', 0, 1, [
          'linear',
          'rbf',
        ]),
        C,
        ...(c.kernel === 'rbf'
          ? [opt('gamma', 'gamma', '클수록 한 점의 영향이 가까운 곳에 집중됩니다.', 0, 10, gammas)]
          : []),
      ]
    case 'forest':
      return [
        trees,
        depth,
        opt('max_features', '특성 후보 수', '각 질문에서 살펴볼 열 수를 정합니다.', 0, 2, [
          'log2',
          'sqrt',
          'all',
        ]),
      ]
    case 'boost':
      return [
        trees,
        opt(
          'learning_rate',
          '학습률',
          '한 번에 얼마나 크게 고칠지 정합니다.',
          0.01,
          0.3,
          [0.01, 0.03, 0.05, 0.1, 0.3],
        ),
        depth,
      ]
    default:
      return []
  }
}
