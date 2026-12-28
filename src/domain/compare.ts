import { data } from './data'
import { methods, fmt, isCV, type Config, type Run } from './model'
import { gap, keys, where, particle, direction } from './interpret'

import { settingsRows } from './model'
export { settingsRows }
export const measurement = (c: Config) =>
  methods[c.method] + (isCV(c.method) ? ' ' + c.folds + '겹' : '')
export const uncertainty =
  '평가 점수 평균의 차이가 겹별 표준편차보다 작아 어느 쪽이 낫다고 말하기 어렵습니다.'

export function comparable(a: Config, b: Config) {
  if (a.model !== b.model || a.dataset !== b.dataset) return 'settings'
  if (a.method !== b.method || (isCV(a.method) && a.folds !== b.folds)) return 'side'
  return 'scores'
}
function foldTrend(previous: Run, current: Run) {
  if (!isCV(current.config.method)) return
  const a = previous.result,
    b = current.result
  const n = current.config.folds
  if (a.folds?.length === n && b.folds?.length === n) {
    let up = 0,
      down = 0
    for (const [i, fold] of b.folds.entries()) {
      const change = primary(fold.score) - primary(a.folds[i].score)
      const tolerance = fold.score.r2 !== undefined ? 0.005 : 1 / fold.counts.reduce((s, k) => s + k, 0)
      if (Math.abs(change) <= tolerance + 1e-10) continue
      if (change > 0) up++
      else down++
    }
    const count = Math.max(up, down)
    if (count >= (n === 3 ? 3 : n - 1)) {
      const scope = count === n ? n + '겹 모두에서 ' : n + '겹 중 ' + count + '겹에서 '
      return {
        uncertain: false,
        text: scope + (up > down ? '올랐습니다.' : '떨어졌습니다.'),
        prefix: scope + (up > down ? '올랐고 ' : '떨어져 '),
      }
    }
    if (up && down)
      return {
        uncertain: true,
        text: '겹마다 점수 변화의 방향이 달라 어느 쪽이 낫다고 말하기 어렵습니다.',
      }
  }
  if (Math.abs(primary(b.score) - primary(a.score)) < Math.max(primary(b.sd), primary(a.sd)))
    return { uncertain: true, text: uncertainty }
}
export function compare(previous: Run, current: Run) {
  const kind = comparable(previous.config, current.config)
  if (kind === 'settings') return { kind } as const
  const a = previous.result,
    b = current.result
  const label = kind === 'scores' ? where(current.config) + ' ' : ''
  const metric = b.score.r2 === undefined ? '정확도' : 'R²'
  const rows = [
    { name: '학습 ' + metric, before: primary(a.train), after: primary(b.train) },
    ...keys(b.score)
      .filter((k) => a.score[k] != null && b.score[k] != null)
      .map((k) => ({
        name:
          label +
          {
            accuracy: '정확도',
            r2: 'R²',
            mae: 'MAE',
            mse: 'MSE',
            rmse: 'RMSE',
            precision: '정밀도',
            recall: '재현율',
            auc: 'ROC-AUC',
            f1: b.score.precision === undefined ? 'macro F1' : 'F1-score',
          }[k],
        before: a.score[k]!,
        after: b.score[k]!,
      })),
  ]
  if (kind === 'side') return { kind, rows } as const
  rows.push({ name: '학습 − ' + label + metric, before: gap(a), after: gap(b) })
  const changes = rows.map((row) => ({ ...row, difference: row.after - row.before }))
  return {
    kind,
    rows: changes,
    uncertain: foldTrend(previous, current)?.uncertain ?? false,
  } as const
}

export function comparisonSummary(previous: Run, current: Run) {
  const changes = settingsRows(previous.config, current.config).filter((row) => row.a !== row.b)
  if (!changes.length) return '바뀐 설정이 없어 결과가 같습니다.'
  const kind = comparable(previous.config, current.config)
  if (kind === 'settings') return '데이터가 달라 설정만 비교합니다.'
  if (kind === 'side') return '점수를 잰 방법이나 겹 수가 달라 차이를 계산하지 않았습니다.'
  const a = previous.result,
    b = current.result
  const reg = b.score.r2 !== undefined
  const { key, name, a: old, b: next } = changes[0]
  const multiple = changes.length > 1
  const svr = current.config.model === 'svr'
  const gamma = (r: Run) => (r.config.gamma === 'scale' ? 1 / r.config.columns.length : r.config.gamma)
  const gammaDiff = gamma(current) - gamma(previous)
  if (svr && !multiple && key === 'gamma' && gammaDiff === 0)
    return (
      '입력을 표준화하면 이 데이터에서 gamma의 scale 값은 ' +
      gamma(current) +
      '입니다. 두 설정의 실제 gamma가 같아 결과도 같습니다.'
    )
  const unit = data[current.config.dataset].unit
  const n = b.matrix.flat().reduce((s, v) => s + v, 0)
  const limit = reg ? 0.005 : Math.max(0.005, 1 / Math.max(n, 1))
  const delta = (v: number, t = limit) => (Math.abs(v) <= t + 1e-10 ? 0 : Math.sign(v))
  const train = delta(primary(b.train) - primary(a.train)),
    score = delta(primary(b.score) - primary(a.score))
  const diff = delta(Math.abs(gap(b)) - Math.abs(gap(a)))
  const verb = (d: number, join = false) =>
    d === 0
      ? join
        ? '거의 같고'
        : '거의 같습니다'
      : d > 0
        ? join
          ? '오르고'
          : '올랐습니다'
        : join
          ? '떨어지고'
          : '떨어졌습니다'
  const counts =
    '잘못 고른 수는 ' +
    a.matrix[0]?.[1] +
    unit +
    ' → ' +
    b.matrix[0]?.[1] +
    unit +
    ', 놓친 수는 ' +
    a.matrix[1]?.[0] +
    unit +
    ' → ' +
    b.matrix[1]?.[0] +
    unit +
    '입니다.'
  const prec = delta(b.score.precision! - a.score.precision!),
    rec = delta(b.score.recall! - a.score.recall!)
  if (!multiple && key === 'threshold')
    return (
      '기준값을 ' +
      old +
      '에서 ' +
      direction(Number(next)) +
      (next > old ? ' 높였습니다. ' : ' 낮췄습니다. ') +
      counts +
      ' 정밀도는 ' +
      verb(prec, true) +
      ' 재현율은 ' +
      verb(rec) +
      '.'
    )
  const col = key === 'columns',
    before = col ? previous.config.columns.length : old,
    after = col ? current.config.columns.length : next
  const numeric = typeof before === 'number' && typeof after === 'number'
  const action =
    key === 'max_samples'
      ? old + '에서 ' + next + suffix(String(next)) + ' 바꾸니'
      : col && before === after
        ? '‘' + old + '’ 대신 ‘' + next + '’' + particle(String(next), '을를').slice(-1) + ' 사용하니'
        : numeric
          ? before +
            (col ? '개' : '') +
            '에서 ' +
            (col ? after + '개로' : direction(after)) +
            (before < after ? ' 늘리니' : ' 줄이니')
          : '‘' + old + '’에서 ‘' + next + '’' + suffix(String(next)) + ' 바꾸니'
  const metric = reg ? 'R²는 ' : '정확도는 '
  const intro =
    col && !multiple && before === after
      ? '쓸 열의 개수는 유지하고 ' + action
      : multiple
        ? changes.map((x) => x.name).join(', ') + ' 설정을 함께 바꾸니'
        : key === 'C'
          ? 'C를 ' +
            old +
            '에서 ' +
            direction(Number(next)) +
            (next < old ? ' 줄여 규제를 강하게 하니' : ' 늘려 규제를 약하게 하니')
          : particle(name, '을를') + ' ' + action
  const text = [
    train === score
      ? intro +
        ' 학습과 ' +
        where(current.config) +
        (reg ? ' R²가' : ' 정확도가') +
        ' 모두 ' +
        verb(score) +
        '.'
      : intro +
        ' 학습 ' +
        metric +
        verb(train, true) +
        ' ' +
        where(current.config) +
        ' ' +
        metric +
        verb(score) +
        '.',
  ]
  const trend = foldTrend(previous, current)
  let interpretation = ''
  const model = current.config.model
  const explainFit = model !== 'voting' && (model !== 'bagging' || key === 'max_depth')
  if (explainFit && !multiple && !trend?.uncertain) {
    if (train > 0 && score < 0) interpretation = '과대적합을 의심해 볼 수 있습니다.'
    else if (train < 0 && score < 0) {
      if (
        !svr ||
        (key === 'C' && next < old) ||
        (key === 'epsilon' && next > old) ||
        (key === 'kernel' && current.config.kernel === 'linear') ||
        (key === 'gamma' && gammaDiff < 0)
      )
        interpretation = '규칙이 너무 단순해진 과소적합일 수 있습니다.'
      else if (key === 'gamma' && gammaDiff > 0)
        interpretation =
          '한 점의 영향이 좁아져, 학습점에서 떨어진 곳은 평균에 가까운 값으로 예측했을 수 있습니다.'
    } else if (score > 0 && train !== 0)
      interpretation =
        train < 0 && diff < 0
          ? '학습과 평가 점수의 간격이 좁아져 과대적합이 줄었을 수 있습니다.'
          : '학습과 평가 점수의 간격은 ' +
            (diff === 0 ? '거의 같습니다.' : diff > 0 ? '벌어졌습니다.' : '좁아졌습니다.')
  }
  if (interpretation) text.push((trend?.prefix ?? '') + interpretation)
  else if (trend) text.push(trend.text)
  if (multiple) text.push('어느 설정의 영향인지 알려면 하나씩 바꿔 봅니다.')
  if (reg) {
    const error = (k: 'mae' | 'rmse') => delta(b.score[k]! - a.score[k]!, Math.abs(a.score[k]!) * 0.01)
    const mae = error('mae'),
      rmse = error('rmse')
    const say = (v: number) => (v === 0 ? '거의 같' : v > 0 ? '커졌' : '줄었')
    text.push(
      mae === rmse
        ? 'MAE와 RMSE는 모두 ' + say(mae) + '습니다.'
        : 'MAE는 ' +
            say(mae) +
            '고 RMSE는 ' +
            say(rmse) +
            (mae * rmse < 0 ? '는데, 크게 틀린 사례가 RMSE에 더 많이 반영되기 때문입니다.' : '습니다.'),
    )
  } else if (
    prec * rec < 0 &&
    Math.abs(a.matrix[0][1] - b.matrix[0][1]) + Math.abs(a.matrix[1][0] - b.matrix[1][0]) > 1
  )
    text.push('정밀도와 재현율이 반대로 변했고, ' + counts)
  return text.join(' ')
}
export function suffix(word: string) {
  const last = word.trim().slice(-1),
    code = last.charCodeAt(0) - 0xac00
  if (code >= 0 && code < 11172) return [0, 8].includes(code % 28) ? '로' : '으로'
  return /[036mnx]/i.test(last) ? '으로' : '로'
}
const primary = (s: Run['result']['score']) => s.r2 ?? s.accuracy
export function changedNames(a: Run, b: Run) {
  const names = settingsRows(a.config, b.config)
    .filter((r) => r.a !== r.b)
    .map((r) => r.name)
  return names.length ? '바뀐 설정 · ' + names.join(', ') : '바뀐 설정 없음'
}
