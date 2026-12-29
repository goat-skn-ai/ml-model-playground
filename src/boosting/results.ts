import { p, table, eq, sub, relation } from './book'
export const gb = ['Gradient Boosting', 0.886, 0.876667, 0.652893, 0.719272] as const
export const forest = ['Random Forest', 0.867778, 0.866, 0.5427, 0.662185] as const
export const tree = ['결정트리', 0.872444, 0.864667, 0.614325, 0.687211] as const
type Adult = readonly [string, number, number, number, number]
export function adult(rows: Adult[]) {
  return [
    sub('Adult Income · 연 소득이 5만 달러를 넘을까요?'),
    p(
      '학습 자료와 평가 자료에서 맞힌 비율이 각각 학습 정확도와 평가 정확도입니다. 평가 대상 1,500명 중 고소득은 24.2%입니다. 모두 고소득이 아니라고 해도 높은 정확도가 나옵니다.',
    ),
    eq('모두 저소득으로 답할 때 정확도 = 100% − 24.2% = 75.8%'),
    p(
      '정밀도는 고소득으로 예측한 사람 중 실제 고소득인 비율입니다. 재현율은 실제 고소득인 사람 중 찾아낸 비율입니다. F1은 두 비율을 함께 보는 조화평균입니다. 어느 한쪽이 낮으면 F1도 낮아집니다.',
    ),
    eq('F1 = 2 × 정밀도 × 재현율 ÷ (정밀도 + 재현율)'),
    eq('실제 고소득 인원 = 1,500 × 0.242 = 363명'),
    table(
      ['모델', '학습 정확도', '평가 정확도', '고소득 재현율', '고소득 F1'],
      rows.map(([name, ...r]) => [name, ...r.map((v) => v.toFixed(6))]),
    ),
    p(
      '평가 인원에 정확도를 곱하면 맞힌 수가 됩니다. 고소득 인원에 재현율을 곱하면 찾은 수가 됩니다. 표시된 비율은 반올림했으므로 가장 가까운 정수로 읽습니다.',
    ),
    ...rows.slice(0, 2).map(([name, train, test, recall]) => {
      const right = Math.round(test * 1500),
        found = Math.round(recall * 363),
        miss = 363 - found,
        wrong = 1500 - right
      const count = right.toLocaleString('en-US')
      return eq(
        name,
        '맞힘 = 1,500 × ' + test + relation(test * 1500, 0) + count + '명',
        '틀림 = 1,500 − ' + count + ' = ' + wrong + '명',
        '찾은 고소득 = 363 × ' + recall + ' ≈ ' + found + '명',
        '놓친 고소득 = 363 − ' + found + ' = ' + miss + '명',
        '고소득으로 잘못 예측 = ' + wrong + ' − ' + miss + ' = ' + (wrong - miss) + '명',
        '정밀도 = ' +
          found +
          ' ÷ (' +
          found +
          ' + ' +
          (wrong - miss) +
          ')' +
          relation(found / (found + wrong - miss), 3) +
          (found / (found + wrong - miss)).toFixed(3),
        '학습과 평가 차이 = ' +
          train +
          ' − ' +
          test +
          relation(train - test, 3) +
          (train - test).toFixed(3),
      )
    }),
  ]
}
export function housing(name: string, r2: number, rmse: number) {
  return [
    sub('California Housing · 지역별 집값'),
    p(
      '결정계수 R²는 평균으로 예측할 때에 비해 집값의 변동을 얼마나 설명했는지 나타냅니다. 1에 가까울수록 좋습니다. RMSE는 오차를 제곱해 평균을 낸 뒤 제곱근을 구한 값입니다. 작을수록 좋고 집값과 같은 10만 달러 단위입니다.',
    ),
    table(
      ['모델', 'R²', 'RMSE'],
      [
        [name, r2.toFixed(6), rmse.toFixed(6)],
        ['Gradient Boosting', 0.798463, 0.519742],
        ['Random Forest', 0.766069, 0.559956],
      ],
    ),
  ]
}
