import { data, type Dataset } from './data'
import {
  controls,
  memberNames,
  treeLimit,
  type Member,
  quantity,
  maxK,
  models,
  defaults,
  adjustable,
  fmt,
  isCV,
  type Config,
  type Result,
  type Scores,
} from './model'
export function particle(noun: string, pair: '을를' | '은는' | '이가') {
  const last = noun.slice(-1)
  const code = last.charCodeAt(0) - 0xac00
  const closed = code >= 0 && code < 11172 ? code % 28 !== 0 : /[013678]/.test(last)
  return noun + pair[closed ? 0 : 1]
}
export function direction(n: number) {
  const end = String(n).slice(-1)
  return String(n) + (/[036]/.test(end) ? '으로' : '로')
}
const roundedGap = (value: number) => Math.round(value * 1e10) / 1e10
export const gap = (r: Result) => (r.train.r2 ?? r.train.accuracy) - (r.score.r2 ?? r.score.accuracy)
export function gapText(delta: number, where: string, metric: '정확도' | 'R²' = '정확도') {
  const d = roundedGap(delta)
  if (d < 0)
    return `${where} ${metric}가 학습 ${metric}보다 높습니다. 어떤 행을 뽑았는지에 따라 이런 차이가 날 수 있습니다.`
  if (d >= 0.1)
    return `학습 ${metric}가 훨씬 높습니다. 학습한 사례에 지나치게 맞춘 과대적합인지 살펴봅니다.`
  if (d >= 0.05)
    return `학습 ${metric}가 더 높습니다. 설정을 바꿨을 때도 이 차이가 남는지 비교할 만합니다.`
  return `학습 ${metric}와 ${where} ${metric}가 비슷합니다.`
}
export function baseline(delta: number) {
  if (Math.abs(delta) < 1e-10) return '가장 많은 종류만 답한 기준 모델과 정확도가 같습니다.'
  return (
    '가장 많은 종류만 답한 기준 모델보다 정확도가 ' +
    fmt(Math.abs(delta)) +
    (delta > 0 ? ' 높습니다.' : ' 낮습니다.')
  )
}
export function counts(d: Dataset, r: Result) {
  const m = r.matrix,
    unit = data[d].unit
  const total = m.flat().reduce((a, b) => a + b, 0),
    correct = m.reduce((s, row, i) => s + row[i], 0)
  const [fp, fn, tp] = [m[0][1], m[1][0], m[1][1]]
  const noun = d === 'titanic' ? '생존자' : d === 'cancer' ? '악성(암) 사례' : '1번 무리의 점'
  const n = (v: number) => v + unit
  const precision =
    !tp && !fp
      ? '찾으려는 쪽으로 예측한 사례가 없어 정밀도를 0으로 표시했습니다.'
      : (d === 'titanic' ? '생존자로' : d === 'cancer' ? '악성(암)으로' : '1번 무리로') +
        ' 예측한 ' +
        n(tp + fp) +
        ' 중 ' +
        (fp === 0
          ? '모두 맞혔습니다.'
          : !tp
            ? '모두 잘못 골랐습니다.'
            : particle(n(fp), '을를') + ' 잘못 골랐습니다.')
  const recall =
    !tp && !fn
      ? '실제 ' + particle(noun, '이가') + ' 없어 재현율을 0으로 표시했습니다.'
      : '실제 ' +
        noun +
        ' ' +
        n(tp + fn) +
        ' 중 ' +
        (fn === 0
          ? '모두 찾았습니다.'
          : !tp
            ? '한 ' + unit + '도 찾지 못했습니다.'
            : particle(n(tp), '을를') + ' 찾고 ' + particle(n(fn), '을를') + ' 놓쳤습니다.')
  return {
    fp,
    fn,
    tp,
    total,
    correct,
    precision,
    recall,
    accuracy:
      '전체 ' +
      n(total) +
      ' 중 ' +
      (correct === total
        ? '모두 맞혔습니다.'
        : correct === 0
          ? '하나도 맞히지 못했습니다.'
          : particle(n(correct), '을를') + ' 맞혔습니다.'),
  }
}
export const keys = (s: Scores) => Object.keys(s) as (keyof Scores)[]
export function metrics(c: Config, r: Result, cv: boolean) {
  if (r.score.r2 !== undefined) return regressionMetrics(c, r, cv)
  const t = counts(c.dataset, r)
  const binary = data[c.dataset].labels.length === 2
  const prefix = cv ? '겹별 평균입니다. 검증 예측을 모두 모으면 ' : ''
  const texts = {
    accuracy: prefix + t.accuracy,
    precision: prefix + t.precision,
    recall: prefix + t.recall,
    f1: binary
      ? r.score.f1 === 0
        ? '정밀도와 재현율 중 적어도 하나가 0이어서 F1-score도 0입니다.'
        : cv
          ? '각 겹에서 정밀도와 재현율을 함께 반영한 F1-score를 구한 뒤 평균 냈습니다.'
          : '정밀도 ' +
            fmt(r.score.precision!) +
            ', 재현율 ' +
            fmt(r.score.recall!) +
            '. 두 값을 함께 반영합니다. 둘 중 하나가 낮아지면 이 값도 낮아집니다.'
      : '세 품종의 F1-score를 같은 비중으로 평균 냈습니다.',
    auc:
      (cv ? '각 겹에서 두 종류를 한 쌍씩 비교한 평균입니다. ' : '') +
      (c.dataset === 'titanic'
        ? '생존자와 사망자를 한 명씩 뽑은 쌍 중 '
        : '두 종류에서 하나씩 뽑은 쌍 중 ') +
      ((r.score.auc ?? 0) * 100).toFixed(1) +
      '%에서 찾으려는 쪽을 더 높게 평가한 셈입니다. 동점은 절반으로 셉니다.',
  }
  const titles = {
    accuracy: '정확도',
    precision: '정밀도',
    recall: '재현율',
    f1: binary ? 'F1-score' : 'macro F1',
    auc: 'ROC-AUC',
  } as const
  return (['accuracy', 'precision', 'recall', 'f1', 'auc'] as const)
    .filter((k) => r.score[k] != null)
    .map((k) => ({ k, name: titles[k], text: texts[k] }))
}
export function suggest(c: Config, r: Result) {
  if (c.method === 'test')
    return {
      patch: { method: defaults(c.dataset, c.model).method },
      text:
        data[c.dataset].size < 100
          ? '교차검증으로 바꿔 여러 묶음에서 설정을 비교합니다.'
          : '학습/검증/테스트 나누기로 바꿉니다. 설정을 비교할 때는 검증 점수를 사용하고 테스트 점수는 마지막에 확인합니다.',
    }
  if (c.model === 'voting') {
    const ranked = [...r.tree.comparisons!].sort((a, b) => a.score - b.score)
    if (c.members.length === 3 && ranked.at(-1)!.score > r.score.accuracy) {
      const members = c.members.filter((m) => m !== ranked[0].name)
      return {
        patch: { members },
        text:
          '개별 점수가 가장 낮은 모델(' +
          memberNames[ranked[0].name as Member] +
          ')을 빼고 비교해 보세요.',
      }
    }
    const voting: Config['voting'] = c.voting === 'hard' ? 'soft' : 'hard'
    return {
      patch: { voting },
      text: '합치는 방법을 ' + (voting === 'hard' ? 'Hard로' : 'Soft로') + ' 바꿔 보세요.',
    }
  }
  if (c.model === 'bagging') {
    if (r.tree.missing && c.n_estimators < treeLimit(c))
      return {
        patch: { n_estimators: Math.min(treeLimit(c), c.n_estimators + 20) },
        text: '트리 수를 늘려 OOB로 채점할 수 없는 행이 줄어드는지 보세요.',
      }
    if (c.max_depth === null)
      return { patch: { max_depth: 5 }, text: '깊이를 5로 제한해 평가 점수를 비교해 보세요.' }
    return {
      patch: { max_samples: c.max_samples === 1 ? 0.8 : 1 },
      text: '뽑는 행의 비율을 ' + (c.max_samples === 1 ? '0.8로' : '1.0으로') + ' 바꿔 보세요.',
    }
  }
  if (models[c.model].view === 'neighbors') {
    const k =
      c.k === 1 || (gap(r) >= 0.05 && c.k < maxK(c)) ? Math.min(c.k + 2, maxK(c)) : Math.max(1, c.k - 2)
    return {
      patch: { k },
      text:
        '이웃 수를 ' +
        direction(k) +
        (k > c.k
          ? ' 늘려 개별 사례의 영향이 줄어드는지 봅니다.'
          : ' 줄여 가까운 사례에 더 집중하면 평가 점수가 달라지는지 봅니다.'),
    }
  }
  if (models[c.model].view === 'linear') {
    const all = data[c.dataset].keys.slice(0, -1).map((_, i) => i)
    const add = all.find((i) => !c.columns.includes(i))
    const columns = add === undefined ? c.columns.slice(0, -1) : [...c.columns, add]
    return {
      patch: { columns },
      text:
        '열을 하나 ' +
        (add === undefined ? '빼고' : '더 넣고') +
        (gap(r) >= 0.05
          ? ' 학습과 검증 점수의 간격이 줄어드는지 봅니다.'
          : ' 검증 오차가 어떻게 달라지는지 봅니다.'),
    }
  }
  const view = models[c.model].view
  const over = gap(r) >= 0.05
  if (view === 'svr') {
    const values = controls(c).find((o) => o.key === 'C')!.values! as number[]
    const i = values.indexOf(c.C)
    const reduce = roundedGap(gap(r)) >= 0.05 && i > 0
    if (!reduce && c.epsilon! >= 0.5)
      return {
        patch: { epsilon: 0.1 },
        text: '허용 오차를 0.1로 줄여 검증 오차가 어떻게 달라지는지 봅니다.',
      }
    const C = values[i + (reduce || i === values.length - 1 ? -1 : 1)]
    return { patch: { C }, text: 'C를 ' + direction(C) + ' 바꿔 학습과 검증 점수의 간격을 비교합니다.' }
  }
  if (view === 'poly') {
    const degree = c.degree > 1 && (over || c.degree === 5) ? c.degree - 1 : c.degree + 1
    return {
      patch: { degree },
      text: '차수를 ' + direction(degree) + ' 바꿔 검증 오차가 작아지는지 살펴봅니다.',
    }
  }
  if (view === 'svc' || view === 'logistic') {
    if (r.tree.failed?.length && c.max_iter < 500)
      return {
        patch: { max_iter: 500 },
        text: '수렴할 시간을 더 주도록 최대 반복 횟수를 500으로 높입니다.',
      }
    const values = controls(c).find((o) => o.key === 'C')!.values! as number[]
    const i = values.indexOf(c.C)
    const C = values[i + ((over && i > 0) || i === values.length - 1 ? -1 : 1)]
    return { patch: { C }, text: 'C를 ' + direction(C) + ' 바꿔 학습과 검증 점수의 간격을 비교합니다.' }
  }
  if (view === 'regtree' || view === 'forest' || view === 'boost') {
    const limit = view === 'regtree' ? 15 : view === 'forest' ? 8 : 4
    const depth = c.max_depth!
    const max_depth = depth === limit || (over && depth > 1) ? depth - 1 : depth + 1
    return {
      patch: { max_depth },
      text: '최대 깊이를 ' + direction(max_depth) + ' 바꿔 검증 점수가 달라지는지 비교합니다.',
    }
  }
  const depth = r.tree.depth,
    rows = r.tree.rows
  const { fn, fp } = counts(c.dataset, r)
  if (!depth && c.min_samples_split > rows)
    return {
      patch: { min_samples_split: 2 },
      text: '학습 행보다 나누는 데 필요한 수가 많습니다. 최소 수를 2로 낮춥니다.',
    }
  if (!depth && c.min_samples_leaf > 1)
    return {
      patch: { min_samples_leaf: 1 },
      text: '양쪽 잎에 남겨야 할 수를 줄여 첫 질문이 생기는지 봅니다. 잎의 최소 수를 1로 낮춥니다.',
    }
  if (roundedGap(gap(r)) >= 0.05 && depth > 1)
    return {
      patch: { max_depth: depth - 1 },
      text:
        '학습과 평가의 차이가 줄어드는지 확인하려고 최대 깊이를 ' + direction(depth - 1) + ' 낮춥니다.',
    }
  if (adjustable(c) && fn > 0 && c.threshold > 0) {
    const threshold = Math.max(0, Math.round(c.threshold * 100 - 10) / 100)
    return {
      patch: { threshold },
      text:
        '놓치는 수를 줄이려면 기준값을 ' +
        direction(threshold) +
        ' 낮춥니다. 대신 잘못 고르는 수가 늘 수 있습니다.',
    }
  }
  if (adjustable(c) && fp > 0 && c.threshold < 1) {
    const threshold = Math.min(1, Math.round(c.threshold * 100 + 10) / 100)
    return {
      patch: { threshold },
      text:
        '잘못 고르는 수를 줄이려면 기준값을 ' +
        direction(threshold) +
        ' 높입니다. 대신 놓치는 수가 늘 수 있습니다.',
    }
  }
  if (c.max_depth && depth >= c.max_depth && c.max_depth < 20)
    return {
      patch: { max_depth: c.max_depth + 1 },
      text:
        '질문을 하나 더 허용하면 점수가 달라지는지 최대 깊이를 ' +
        direction(c.max_depth + 1) +
        ' 늘립니다.',
    }
  const criterion = c.criterion === 'gini' ? 'entropy' : 'gini'
  return {
    patch: { criterion },
    text:
      '첫 질문이 달라지는지 나누는 기준을 ' +
      (criterion === 'gini' ? '지니 불순도로' : '엔트로피로') +
      ' 바꿉니다.',
  }
}
export const where = (c: Config, final = false) =>
  final || c.method === 'test' ? '테스트' : isCV(c.method) ? '검증 평균' : '검증'

export function regressionBaseline(c: Config, r: Result) {
  const d = r.score.rmse! - r.dummy.rmse!
  return (
    '학습 정답의 평균만 예측한 기준 모델(DummyRegressor)과 비교하면 RMSE가 ' +
    (Math.abs(d) < 0.00005
      ? '같습니다.'
      : quantity(c.dataset, Math.abs(d)) + (d > 0 ? ' 더 큽니다.' : ' 더 작습니다.'))
  )
}
export function regressionMetrics(c: Config, r: Result, cv: boolean) {
  const s = r.score
  const prefix = cv ? '겹별로 계산한 값을 평균 내면 ' : ''
  return [
    {
      k: 'r2',
      name: 'R²',
      text:
        s.r2! < 0
          ? cv
            ? '겹별 R²의 평균이 음수입니다. 각 겹의 검증 정답 평균을 예측한 경우와 견주면, 오차 제곱합의 비율이 평균적으로 1보다 큽니다.'
            : 'R²가 음수입니다. 평가 정답의 평균만 답했을 때보다 제곱 오차가 큽니다.'
          : '평가 정답의 평균만 답하면 0이고, 모두 정확히 맞히면 1입니다.',
    },
    {
      k: 'mae',
      name: 'MAE',
      text:
        (cv ? '겹별 절대 오차의 평균은 ' : '실제값과 예측값 차이의 절댓값은 평균 ') +
        quantity(c.dataset, s.mae!) +
        '입니다.',
    },
    { k: 'mse', name: 'MSE', text: '오차를 제곱해 평균을 냅니다. 큰 오차가 더 많이 반영됩니다.' },
    {
      k: 'rmse',
      name: 'RMSE',
      text: prefix + '원래 단위로 환산한 오차는 ' + quantity(c.dataset, s.rmse!) + '입니다.',
    },
  ] as const
}
