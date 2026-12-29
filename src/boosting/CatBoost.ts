import { guide } from './Guide'
const { list, step } = guide(
  '방문 기록에서 남은 오차를 구합니다',
  '앞선 기록으로 city 값을 만듭니다',
  '첫 질문을 고릅니다',
  '두 갈래에 같은 질문을 적용합니다',
  '잎 값으로 점수와 확률을 고칩니다',
  '두 번째 트리를 만듭니다',
  '새 방문의 구매 확률을 구합니다',
)
import * as pic from './visitPictures'
import { scoring } from './draw'
import { h } from 'vue'

import {
  book,
  fixed,
  addition,
  relation,
  p,
  eq,
  table,
  sub,
  signed,
  between,
  params,
  depth,
  learning,
  rounds,
  rounding,
  n,
  code,
  note,
  more,
} from './book'
import { city, device, history, ids, y, first, second, prior } from './visits'
import { start, curvature, progress, predict } from './steps'
import small from './visitSmall.json'
import eight from './visitEight.json'
import full from './visitFull.json'
import { adult } from './results'
const numbers = ids.map((i) => i + 1)
const names = ['가', '나', '다', '라']
function questions(list: typeof first.first, chosen: number, other: number) {
  const calc = (q: (typeof list)[number]) => [
    sub(q.label),
    h(
      'div',
      { class: 'sides' },
      q.groups.map(({ rows, errors, g, value }, i) =>
        eq(
          (q.groups.length === 2 ? ['예', '아니요'] : names)[i] +
            ' · ' +
            (rows.map((j) => j + 1).join(', ') || '해당 방문 없음'),
          '남은 오차의 합' + addition(errors, g),
          '그룹의 값' +
            relation(g) +
            signed(g) +
            '² ÷ (' +
            rows.length +
            ' + 1)' +
            relation(value, 4) +
            n(value),
        ),
      ),
    ),
    eq(
      '질문의 점수' +
        (q.groups.some((g) => relation(g.value, 4).includes('≈')) ? ' ≈ ' : ' = ') +
        q.groups.map((g) => fixed(g.value, 4)).join(' + ') +
        between(
          q.groups.reduce((s, g) => s + Number(n(g.value)), 0),
          Number(n(q.total, 3)),
        ) +
        fixed(q.total, 3),
    ),
  ]
  return [
    calc(list[chosen]),
    calc(list[other]),
    more(list.filter((_, i) => i !== chosen && i !== other).map(calc)),
    table(
      ['질문', ...(list[0].groups.length === 2 ? ['예', '아니요'] : names), '질문의 점수'],
      list.map((q) => [q.label, ...q.groups.map((g) => fixed(g.value, 4)), fixed(q.total, 3)]),
      chosen,
    ),
  ]
}
export default book('CatBoost', () => [
  [
    p(
      'Gradient Boosting은 지금까지 합친 예측과 정답의 차이인 남은 오차를 줄이도록 새 트리를 더합니다. 트리는 예와 아니요로 나뉘는 질문을 이어 붙인 구조입니다.',
    ),
    p(
      'city(도시)에는 Seoul(서울), Busan(부산), Daegu(대구)가 있습니다. device(기기)는 mobile(휴대폰)과 pc(컴퓨터)입니다. 이런 이름처럼 순서가 없는 글자를 넣으려면 먼저 숫자로 바꿔야 했습니다. Seoul과 Busan을 각각 한 열로 만들고 해당하면 1, 아니면 0으로 적는 방법을 원핫 인코딩(one-hot encoding)이라고 합니다.',
    ),
    table(
      ['city', 'Seoul인가', 'Busan인가'],
      [
        ['Seoul', 1, 0],
        ['Busan', 0, 1],
      ],
    ),
    p(
      '종류가 많을수록 열이 늘어납니다. CatBoost는 어느 열이 글자인지 알려 주면 스스로 처리합니다. 기본 트리는 같은 층의 모든 가지에 같은 질문을 합니다.',
    ),
  ],
  [
    list,
    step(1, '입력으로 쓸 두 열과 구매 여부를 살펴봅니다.'),
    p(
      '이해하기 쉽게 만든 방문 12회입니다. city와 device로 구매 여부를 맞힙니다. 구매하면 1, 아니면 0입니다. 이미 한 번 섞은 순서라고 보고 이 순서를 유지합니다.',
    ),
    start,
    p(
      '여기서는 시작 점수를 모두 0으로 둡니다. 정답에서 확률을 빼면 남은 오차입니다. 양수면 점수를 올리고 음수면 내릴 방향입니다. 9번 방문을 따라갑니다.',
    ),
    eq('구매 = 1 − 0.5 = 0.5', '미구매 = 0 − 0.5 = −0.5'),
    table(
      ['방문', 'city', 'device', '정답', '남은 오차'],
      ids.map((i) => [i + 1, city[i], device[i], y[i], first.errors[i]]),
      8,
    ),

    step(2, '글자로 된 두 열을 질문에 쓸 수 있게 바꿉니다.'),
    p(
      '이 예에서는 종류가 두 개까지면 해당하는지 바로 묻습니다. 그래서 device는 mobile인지 묻습니다. city는 세 종류이므로 같은 city의 앞선 구매 기록으로 숫자를 만듭니다.',
    ),
    p(
      '처음 나온 city는 기록이 없습니다. 분모에 한 번의 방문을, 분자에 절반의 구매를 더해 시작점을 0.5로 둡니다. 기록이 적을 때 값이 한쪽으로 치우치는 것도 줄입니다.',
    ),
    eq('city 값 = (앞에서 산 횟수 + 0.5) ÷ (앞에 나온 횟수 + 1)', '첫 방문 = (0 + 0.5) ÷ (0 + 1) = 0.5'),
    p(
      '그림에서 동그라미 안은 방문 번호이고 위의 부호는 남은 오차의 방향입니다. 테두리를 두른 9번 앞에 Seoul은 2, 7, 8번입니다. 구매 기록은 차례로 1, 1, 0입니다.',
    ),
    eq(
      '구매 횟수 = 1 + 1 + 0 = 2',
      '9번 city 값 = (2 + 0.5) ÷ (3 + 1) = 0.625',
      '자기 정답까지 넣으면 (3 + 0.5) ÷ (4 + 1) = 0.7',
    ),
    p(
      '자기 정답을 쓰면 미리 답을 본 셈이라 학습 결과가 실제보다 좋아 보일 수 있습니다. city 값을 만들 때만 자기 정답을 뺍니다. 뒤에서 남은 오차를 더할 때는 포함합니다.',
    ),
    p(rounding),
    table(
      ['방문', 'city', '앞선 같은 city', '구매 횟수', 'city 값'],
      history.map((r, i) => [
        i + 1,
        city[i],
        r.rows.map((j) => j + 1).join(', ') || '없음',
        r.count,
        fixed(r.value, 6),
      ]),
      8,
    ),
    pic.order(),
    step(3, 'city 값과 device로 나눴을 때 어느 쪽이 남은 오차를 더 잘 구별하는지 봅니다.'),
    p(
      '여기서 질문의 점수는 질문끼리 비교하기 쉽게 줄인 식입니다. CatBoost가 실제로 쓰는 식과 다릅니다. 확률로 바꾸는 개인의 점수와도 구별합니다.',
    ),
    p(
      '같은 방향의 남은 오차가 모이면 합의 크기가 커집니다. 제곱해 부호의 영향을 없애고 방문 횟수를 분모에 넣어 그룹 크기를 고려합니다. 적은 기록만으로 값이 커지지 않게 분모에 더하는 수가 규제입니다. 여기서는 1입니다.',
    ),
    eq(
      '그룹의 값 = (남은 오차의 합)² ÷ (방문 횟수 + 규제)',
      '질문의 점수 = 나눈 그룹의 값을 모두 더한 수',
    ),
    p('mobile에서는 다섯 번 중 네 번, pc에서는 일곱 번 중 두 번 구매했습니다.'),

    p(
      'city 값은 0에서 1까지를 같은 폭으로 15칸 나눈 안쪽 경계마다 그보다 큰지 묻습니다. 첫 경계는 1을 15로 나눈 값입니다. 비교는 반올림 전에 합니다. 예와 아니요 옆에는 방문 번호를 적었습니다. 양쪽으로 갈리지 않으면 질문 하나로 전부를 묶은 것과 같습니다.',
    ),
    eq('첫 경계 = 1 ÷ 15 ≈ 0.067', '열 번째 경계 = 10 ÷ 15 ≈ 0.667'),
    questions(first.first, 0, 10),
    p(
      'mobile인지 묻는 질문과 city 값이 여덟 번째 또는 아홉 번째 경계를 넘는지 묻는 질문이 동점입니다. 실제로 선택된 첫 질문은 mobile인지입니다.',
    ),
    pic.split(),
    step(4, 'device로 먼저 나눴으니 양쪽에서 함께 쓸 질문을 찾습니다.'),
    p(
      '둘째 질문은 양쪽 모두 city 값이 같은 경계보다 큰지 묻습니다. mobile의 초과와 이하를 가, 나로 부릅니다. pc의 초과와 이하는 다, 라입니다. 네 그룹의 값을 더합니다. 빈 그룹은 합이 0입니다.',
    ),
    eq('여덟 번째 경계 = 8 ÷ 15 ≈ 0.533', '일곱 번째 경계 = 7 ÷ 15 ≈ 0.467'),
    questions(first.second, 7, 6),
    p(
      '여덟 번째와 아홉 번째 경계는 똑같이 나눕니다. 실제로 여덟 번째가 뽑혔습니다. 질문이 끝나 도착한 그룹을 잎이라고 합니다. 같은 층에 같은 질문을 써 좌우 모양이 같은 구조가 대칭 트리입니다.',
    ),
    pic.symmetric(),
    p(
      '층마다 질문 하나만 확인해 예측이 간단합니다. 한쪽에만 필요한 질문을 따로 쓸 수 없어 더 많은 층이나 트리가 필요할 수 있습니다.',
    ),
    step(5, '네 그룹이 정해졌으니 방문마다 얼마나 고칠지 계산합니다.'),
    curvature,
    p(
      '잎마다 점수를 고치기 위해 내놓는 숫자가 잎 값입니다. 위의 질문 비교와 달리 여기서는 분모에 곡률의 합과 규제를 씁니다. 잎 값을 얼마나 반영할지 정하는 비율이 학습률입니다. 여기서는 절반만 반영합니다.',
    ),
    p('가에 도착한 9번과 11번은 모두 구매했습니다.'),
    eq(
      '잎 값 = 남은 오차의 합 ÷ (곡률의 합 + 규제)',
      '남은 오차의 합 = 0.5 + 0.5 = 1',
      '곡률의 합 = 0.25 + 0.25 = 0.5',
      '가의 잎 값 = 1 ÷ (0.5 + 1) ≈ 0.667',
    ),
    progress(first.leaves, numbers, 0, '9번 방문'),
    scoring(
      '9번',
      'mobile → 0.533 초과',
      '가',
      [first.leaves[0].leaf],
      '9번은 잎 가에서 약 0.667을 받아 절반만 더합니다.',
    ),
    p(
      '5번과 8번은 구매하지 않았지만 구매가 더 많은 잎에 속해 확률이 올랐습니다. 한 잎에서 모두 같은 값을 받기 때문입니다.',
    ),
    step(6, '바뀐 확률을 이용해 첫 트리가 남긴 차이를 줄입니다.'),
    p(
      '트리를 더하는 한 단계를 라운드라고 합니다. 첫 트리는 그대로 두고 새 확률로 남은 오차와 곡률을 구합니다. 가의 두 방문은 바뀐 확률도 같습니다.',
    ),
    eq(
      '9번 남은 오차 ≈ 1 − 0.58257 = 0.41743',
      '가의 합 ≈ 2 × 0.41743 = 0.83486',
      '가의 곡률의 합 ≈ 2 × 0.58257 × (1 − 0.58257) ≈ 0.4864',
    ),
    table(
      ['방문', '확률', '남은 오차', '곡률'],
      ids.map((i) => [
        i + 1,
        fixed(second.prob[i], 7),
        fixed(second.errors[i], 7),
        fixed(second.weights[i], 7),
      ]),
      8,
    ),
    p(
      '두 번째에도 같은 질문들이 뽑혔습니다. 첫 질문에서는 가와 나, 다와 라를 각각 합칩니다. 둘째 질문에서는 네 그룹을 따로 계산합니다. 자료가 바뀌면 다른 질문이 뽑힐 수 있습니다.',
    ),
    p(
      '같은 잎에서는 모두 같은 확률을 받았습니다. 구매 횟수에서 방문 횟수에 그 확률을 곱한 값을 빼면 잎 전체의 남은 오차가 됩니다.',
    ),
    eq(
      '나 ≈ 2 − 3 × 0.5356537 ≈ 0.393039',
      '다 ≈ 2 − 3 × 0.5356537 ≈ 0.393039',
      '라 ≈ 0 − 4 × 0.3775407 ≈ −1.510163',
      'mobile 합 ≈ 0.83486 + 0.393039 ≈ 1.2279',
      'pc 합 ≈ 0.393039 − 1.510163 ≈ −1.1171',
    ),
    eq(
      ...[second.first[0], second.second[7]].map(
        (q, i) =>
          (i ? '둘째' : '첫째') +
          ' 질문의 점수 ≈ ' +
          q.groups
            .map((g) => (g.g < 0 ? '(' + n(g.g) + ')' : n(g.g)) + '² ÷ ' + (g.rows.length + 1))
            .join(' + ') +
          ' ≈ ' +
          fixed(q.total, 3),
      ),
    ),
    more(
      [questions(second.first, 0, 10), questions(second.second, 7, 6)],
      '두 번째 트리의 모든 후보 비교 보기',
    ),
    progress(second.leaves, numbers, 0, '9번 방문'),
    scoring(
      '9번',
      'mobile → 0.533 초과',
      '가',
      [first.leaves[0].leaf, second.leaves[0].leaf],
      '약 0.333에 약 0.281이 쌓여 구매 확률이 약 0.649가 됩니다.',
    ),
    step(7, '이제 두 트리에 Busan에서 pc로 방문한 기록을 넣습니다.'),
    p('새 방문에는 학습 순서가 없습니다. Busan의 전체 기록인 1, 4, 5, 6번 중 4번만 구매했습니다.'),
    eq('Busan city 값 = (1 + 0.5) ÷ (4 + 1) = ' + prior('Busan').value),
    p('mobile이 아니고 city 값도 경계 이하라 두 번 모두 라로 갑니다. 각 잎 값에 학습률을 곱합니다.'),
    predict(
      first.leaves[3].leaf,
      second.leaves[3].leaf,
      '구매 확률이 0.5보다 낮아 구매하지 않을 것으로 예측합니다.',
    ),
    scoring(
      'Busan',
      'pc → 0.533 이하',
      '라',
      [first.leaves[3].leaf, second.leaves[3].leaf],
      '두 번 모두 잎 라에 도착해 구매 확률이 판정 기준 아래로 내려갑니다.',
    ),
    p(
      '손계산을 위해 한 경로에서 두 번만 묻는 깊이 2의 트리 두 개와 규제 1을 썼습니다. 표 순서를 고정하고 매번 모든 행을 사용하며 질문에 무작위 값을 더하지 않았습니다. city 값은 한 식으로 만들고 잎 값도 한 번만 계산했습니다. 보통은 여러 순서와 여러 식을 사용할 수 있어 결과가 달라집니다.',
    ),
    p(
      '학습했던 행도 다시 예측할 때는 전체 기록으로 city 값을 만듭니다. 그래서 학습 중에 간 잎과 달라질 수 있습니다.',
    ),
  ],
  [
    params([
      ['iterations', rounds, '작은 예 2 · 8행 예 50 · 소득 200 · 기본값 1,000'],
      ['depth', depth, '작은 예 2 · 8행 예 3 · 소득 5 · 기본값 6'],
      ['learning_rate', learning, '작은 예 0.5 · 8행 예 0.1 · 소득 0.08'],
      [
        'l2_leaf_reg',
        '잎 값의 분모에 더하는 규제입니다. 키우면 작은 잎일수록 더 조심스럽게 바뀝니다. 줄이면 적은 기록에도 크게 바뀔 수 있습니다.',
        '작은 예 1 · 8행 예 3 · 소득 3 · 기본값 3',
      ],
      [
        'one_hot_max_size',
        '종류가 몇 개까지일 때 해당하는지만 물을지 정합니다. 키우면 직접 비교할 열이 늘고 줄이면 구매 기록처럼 숫자로 바꿀 열이 늘 수 있습니다.',
        '작은 예 2 · 두 노트북 코드에서 생략',
      ],
    ]),
    sub('cat_features'),
    p(
      '어느 열이 글자인지 알려 주는 목록입니다. 작은 예와 8행 예는 city와 device, 소득 분류는 여덟 개 글자 열입니다. 숫자 열은 여기에 적지 않습니다.',
    ),
  ],
  [
    p('터미널에서 설치합니다.'),
    eq('uv add catboost pandas scikit-learn'),
    sub('작은 예 · 새 방문의 구매 확률'),
    p(
      '손계산과 맞추기 위해 평소와 다르게 설정합니다. 순서를 고정하고 모든 행을 쓰며 질문에 무작위 값을 더하지 않습니다. city 값은 한 식만 쓰고 잎 값도 한 번만 계산합니다. 보통은 순서를 여러 번 섞고 여러 방식으로 숫자를 만들 수 있습니다.',
    ),
    code(small),
    sub('평소 사용법 · 방문 8회'),
    p(
      '이해하기 쉽게 만든 자료입니다. city와 device는 글자 그대로 넣고 방문 횟수(visit_count)는 숫자로 둡니다. 구매 여부(purchase)를 배운 여덟 행에서 다시 맞힌 비율이 학습 정확도(accuracy)입니다.',
    ),
    code(eight),
    sub('소득 분류 모델'),
    p(
      '앞에서 데이터를 준비한 뒤 이어 쓰는 부분입니다. 원본 입력 표와 정답, 글자 열 이름 목록이 필요합니다.',
    ),
    code(full),
  ],
  [
    note('Adult Income은 데이터 행 없이 저장된 결과 수치만 제공합니다.'),
    adult([
      ['Gradient Boosting', 0.886, 0.877333, 0.655647, 0.721212],
      ['CatBoost', 0.886, 0.871333, 0.652893, 0.710645],
      ['결정트리', 0.872444, 0.865333, 0.61157, 0.687307],
      ['Random Forest', 0.865333, 0.864667, 0.548209, 0.66223],
    ]),
    p(
      'CatBoost는 1,307명, Gradient Boosting은 1,316명을 맞혔습니다. CatBoost의 고소득 재현율은 약 0.653입니다.',
    ),
    sub('입력 열은 왜 달라졌을까요?'),
    p(
      '숫자 여섯 열과 글자 여덟 열이 있습니다. 비교 모델은 글자 열에서 나온 99종류를 각각 한 열로 바꾸고 비어 있는지 표시하는 열도 글자 열마다 붙입니다.',
    ),
    eq('비교 모델 = 6 + 99 + 8 = 113열', 'CatBoost = 6 + 8 = 14열'),
    p(
      '다른 두 예시는 물음표를 결측값으로 처리했습니다. 여기서는 빈 값을 알 수 없음(Unknown)으로 채워 세 열에 종류가 하나씩 늘었습니다. 비교 모델의 입력이 달라져 결과도 조금 다릅니다.',
    ),
    eq('다른 두 예시 = 6 + 96 + 8 = 110열'),
  ],
  [
    p(
      '이번 장점은 글자를 직접 변환하는 부담이 줄었다는 점입니다. CatBoost의 평가 정확도는 Gradient Boosting보다 낮고 Random Forest와 결정트리보다 조금 높았습니다. 여덟 행을 모두 맞힌 결과도 새 방문에 대한 성능을 보여 주지는 않습니다.',
    ),
    eq(
      'city 값은 자기 정답을 빼고 앞선 기록으로 만듭니다.',
      '같은 층의 모든 가지에 같은 질문을 합니다.',
      '새 방문에는 전체 기록을 쓰고 두 트리의 값을 더합니다.',
    ),
  ],
])
