import { examples } from '../boosting/registry'
type Entry = [string, '분류' | '회귀' | '분류·회귀', string]
export const groups: { name: string; items: Entry[] }[] = [
  {
    name: 'KNN',
    items: [
      ['KNN 분류', '분류', '가까운 이웃이 가장 많이 속한 종류를 고릅니다.'],
      ['KNN 회귀', '회귀', '가까운 이웃의 값을 평균 내어 예측합니다.'],
    ],
  },
  {
    name: '회귀',
    items: [
      ['선형 회귀', '회귀', '직선으로 입력과 결과의 관계를 나타냅니다.'],
      ['다항 회귀', '회귀', '제곱과 세제곱을 더해 굽은 모양을 따라갑니다.'],
    ],
  },
  { name: '분류', items: [['로지스틱 회귀', '분류', '각 종류에 속할 확률을 구해 분류합니다.']] },
  {
    name: '트리',
    items: [
      ['결정트리 분류', '분류', '질문을 하나씩 따라가며 종류를 맞힙니다.'],
      ['결정트리 회귀', '회귀', '질문을 따라 도착한 곳에서 평균을 구합니다.'],
    ],
  },
  {
    name: 'SVM',
    items: [
      ['SVC', '분류', '두 무리 사이에 여유가 넓은 경계를 찾습니다.'],
      ['SVR', '회귀', '작은 오차는 허용하면서 추세를 찾습니다.'],
    ],
  },
  {
    name: '앙상블',
    items: [
      ['Voting', '분류', '여러 모델의 예측을 투표나 평균으로 합칩니다.'],
      ['Bagging', '분류', '행을 중복해서 뽑아 여러 트리를 학습하고 종류별 확률을 평균 냅니다.'],
      ['Random Forest', '분류·회귀', '질문 후보를 다르게 뽑은 여러 트리의 예측을 합칩니다.'],
    ],
  },
  {
    name: '부스팅',
    items: [
      ['Gradient Boosting', '분류·회귀', '앞선 예측의 오차를 줄이도록 모델을 더합니다.'],
      ...examples.map(({name, intro}): Entry => [name, '분류·회귀', intro]),
    ],
  },
]
import { link as modelLink } from './model'
export const link = (name: string) => examples.find(e => e.name === name)?.href ?? modelLink(name)
