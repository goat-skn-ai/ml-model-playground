import { p, eq, n, exp, score, fixed, exact, relation, table, ids, denom } from './book'
import { sigmoid } from './math'
import type { update } from './binary'
export const start = [
  p(
    '점수는 확률로 바꾸기 전 모델이 더하고 빼는 수입니다. 점수를 0과 1 사이의 확률로 바꾸는 식을 시그모이드라고 합니다. 점수가 높을수록 확률도 커집니다.',
  ),
  p(exp),
  eq('확률 = 1 ÷ (1 + exp(−점수))', '점수 0의 확률 = 1 ÷ (1 + exp(0))', '= 1 ÷ (1 + 1) = 0.5'),
]
export const curvature = [
  p(
    '점수가 조금 바뀔 때 확률이 얼마나 빠르게 변하는지를 곡률이라고 합니다. 두 종류 중 하나를 고르는 이진분류에서는 다음 식을 씁니다.',
  ),
  eq('곡률 = 확률 × (1 − 확률)', '시작 곡률 = 0.5 × (1 − 0.5) = 0.25'),
]
type Leaves = ReturnType<typeof update>['leaves']
export function progress(leaves: Leaves, names: number[], focus: number, who: string) {
  const labels = leaves.map((_, i) => '잎 ' + '가나다라'[i])
  const g = leaves[focus]
  return [
    table(
      ['잎', '해당 행', '잎 값 계산'],
      leaves.map((l, i) => [
        labels[i],
        ids(l, names),
        exact(l.g) + ' ÷ ' + denom(l) + relation(l.leaf) + fixed(l.leaf, 5),
      ]),
      focus,
    ),
    p('각 잎의 이전 점수에 잎 값의 절반을 더합니다. ' + who + '의 점수부터 계산합니다.'),
    eq('새 점수 = 지금 점수 + 학습률 × 잎 값', score(g.before, g.leaf)),
    table(
      ['잎', '이전 점수', '더할 양', '새 점수'],
      leaves.map((l, i) => [labels[i], fixed(l.before, 5), fixed(l.leaf * 0.5, 5), fixed(l.score, 5)]),
      focus,
    ),
    p('점수의 부호를 바꿔 exp에 넣고, 그 결과에 1을 더해 분모를 만듭니다.'),
    eq(
      'exp(' + n(-g.score, 5) + ') ≈ ' + n(Math.exp(-g.score), 5),
      '확률 ≈ 1 ÷ (1 + ' + n(Math.exp(-g.score), 5) + ') ≈ ' + n(g.prob, 5),
    ),
    table(
      ['잎', 'exp(−점수)', '분모', '확률'],
      leaves.map((l, i) => [
        labels[i],
        fixed(Math.exp(-l.score), 5),
        fixed(1 + Math.exp(-l.score), 5),
        fixed(l.prob, 5),
      ]),
      focus,
    ),
  ]
}
export function predict(a: number, b: number, caption: string) {
  const s = 0.5 * (a + b)
  return [
    eq(
      '첫 점수 = ' + score(0, a),
      '최종 점수 ≈ ' + score(0.5 * a, b),
      'exp(' + n(-s, 5) + ') ≈ ' + n(Math.exp(-s), 5),
      '확률 ≈ 1 ÷ (1 + ' + n(Math.exp(-s), 5) + ') ≈ ' + n(sigmoid(s), 3),
    ),
    p(caption),
  ]
}
