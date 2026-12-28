import preview from './preview.json'
export type Dataset = keyof typeof preview
export const data = {
  cancer: {
    ...preview.cancer,
    name: '유방암',
    question: '세포핵의 모양과 질감으로 종양의 종류를 구분합니다.',
    source:
      'Wolberg, Mangasarian, Street, Street(1995), UCI Machine Learning Repository, CC BY 4.0 · scikit-learn에 들어 있는 데이터를 사용',
    url: 'https://archive.ics.uci.edu/dataset/17/breast+cancer+wisconsin+diagnostic',
    labels: ['악성(암)', '양성 종양(암 아님)'],
    columns: [
      ...['평균', '표준오차', '큰 값 3개의 평균'].flatMap((stat) =>
        [
          '반지름',
          '질감',
          '둘레',
          '면적',
          '매끄러움',
          '조밀도',
          '오목한 정도',
          '오목한 지점 수',
          '대칭성',
          '경계 복잡도',
        ].map((k) => k + ' · ' + stat),
      ),
      '진단',
    ],
    unit: '건',
    note: '원본에서 악성은 0입니다. 악성을 얼마나 잘 찾는지 평가합니다.',
  },
  penguins: {
    ...preview.penguins,
    name: '펭귄',
    question: '펭귄의 날개와 부리 크기로 몸무게를 예측합니다.',
    source:
      'Gorman, Williams, Fraser(2014) / palmerpenguins(Horst, Hill, Gorman), CC0 1.0 · 네 열만 추리고 빈칸 있는 2행을 뺌',
    url: 'https://allisonhorst.github.io/palmerpenguins/',
    labels: [] as string[],
    columns: ['날개 길이(mm)', '부리 길이(mm)', '부리 두께(mm)', '몸무게(g)'],
    unit: 'g',
    note: '날개 길이와 부리 크기는 mm, 몸무게는 g으로 측정했습니다.',
  },
  diabetes: {
    ...preview.diabetes,
    name: '당뇨병 진행도',
    question: '검사 결과 등으로 1년 뒤의 진행 점수를 예측합니다.',
    source:
      'Efron, Hastie, Johnstone, Tibshirani(2004) Least Angle Regression · scikit-learn(BSD 3-Clause)에 들어 있는 데이터를 사용',
    url: 'https://www4.stat.ncsu.edu/~boos/var.select/diabetes.html',
    labels: [] as string[],
    columns: [
      '나이',
      '성별',
      '체질량 지수',
      '평균 혈압',
      '총 콜레스테롤',
      '저밀도 지단백',
      '고밀도 지단백',
      '총 콜레스테롤과 고밀도 지단백 비율',
      '중성지방 로그값',
      '혈당',
      '진행 점수',
    ],
    unit: '점',
    note: '입력값은 이미 표준화되어 원래 측정 단위와 다릅니다.',
  },
  iris: {
    ...preview.iris,
    name: '붓꽃',
    question: '꽃받침과 꽃잎의 길이와 너비로 붓꽃의 품종을 맞힙니다.',
    source:
      'R. A. Fisher(1936), UCI Machine Learning Repository, CC BY 4.0 · scikit-learn에 들어 있는 데이터를 사용',
    url: 'https://archive.ics.uci.edu/dataset/53/iris',
    labels: ['세토사', '버시컬러', '버지니카'],
    columns: ['꽃받침 길이', '꽃받침 너비', '꽃잎 길이', '꽃잎 너비', '품종'],
    unit: '송이',
    note: '길이와 너비의 단위는 cm입니다. 정답은 세 품종 중 하나입니다.',
  },
  titanic: {
    ...preview.titanic,
    name: '타이타닉',
    question: '승객의 나이, 객실 등급 등으로 생존 여부를 맞힙니다.',
    source:
      'Data obtained from http://hbiostat.org/data courtesy of the Vanderbilt University Department of Biostatistics. · titanic3의 1,309행에서 8열만 추리고 열 이름을 바꿈',
    url: 'https://hbiostat.org/data/repo/titanic.html',
    labels: ['사망', '생존'],
    columns: [
      '객실 등급',
      '성별',
      '나이',
      '형제·배우자 수',
      '부모·자녀 수',
      '운임',
      '탑승 항구',
      '생존 여부',
    ],
    unit: '명',
    note: '빈칸은 숫자라면 중앙값, 문자라면 가장 잦은 값으로 채웁니다. 성별과 항구는 항목마다 해당 여부를 1과 0으로 표시합니다. 이 기준은 매번 학습할 행에서만 정합니다.',
  },
  moons: {
    ...preview.moons,
    name: '반달 모양 점',
    question: '점의 가로와 세로 위치로 두 반달 중 어느 무리에 속하는지 맞힙니다.',
    source: 'scikit-learn make_moons로 만든 점',
    url: 'https://scikit-learn.org/stable/modules/generated/sklearn.datasets.make_moons.html',
    labels: ['0번 무리', '1번 무리'],
    columns: ['가로 위치', '세로 위치', '무리'],
    unit: '개',
    note: '두 무리가 조금 겹치도록 점의 위치에 무작위로 작은 변화를 주었습니다.',
  },
}
export const positive = (d: Dataset) => (d === 'cancer' ? 0 : 1)
export const regression = (d: Dataset) => !data[d].labels.length
export const files: Partial<Record<Dataset, string>> = {
  titanic: 'titanic.csv',
  penguins: 'penguins.csv',
}
export function feature(d: Dataset, key: string) {
  const set = data[d]
  if (regression(d)) {
    if (/[ ^]/.test(key) && !set.keys.includes(key)) {
      return key
        .split(' ')
        .map((term) => {
          const [name, power] = term.split('^')
          return (set.columns[set.keys.indexOf(name)] ?? name) + (power ? '^' + power : '')
        })
        .join(' × ')
    }
  }
  return (
    (
      {
        Sex_male: '남성 여부',
        Sex_female: '여성 여부',
        Embarked_C: '셰르부르 탑승',
        Embarked_S: '사우샘프턴 탑승',
        Embarked_Q: '퀸스타운 탑승',
      } as Record<string, string>
    )[key] ??
    set.columns[set.keys.indexOf(key)] ??
    key
  )
}
export function cell(d: Dataset, col: number, value: unknown) {
  if (value === null) return '빈칸'
  if (data[d].labels.length && col === data[d].keys.length - 1) return data[d].labels[Number(value)]
  return (
    (
      { male: '남성', female: '여성', S: '사우샘프턴', C: '셰르부르', Q: '퀸스타운' } as Record<
        string,
        string
      >
    )[String(value)] ?? value
  )
}
