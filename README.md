# 머신러닝 모델 체험

[체험 페이지 열기](https://goat-skn-ai.github.io/ml-model-playground/)

데이터와 모델 설정을 바꾸며 예측 결과와 평가 점수를 비교합니다. 처음 열 때 파이썬 실행 환경을 내려받느라 시간이 걸릴 수 있습니다. 학습과 계산은 모두 내 브라우저 안에서 이루어집니다.

- 분류 · 결정트리 분류, KNN 분류, 로지스틱 회귀, SVC, Voting, Bagging
- 회귀 · KNN 회귀, 선형 회귀, 다항 회귀, 결정트리 회귀, SVR
- 분류와 회귀 · Random Forest, Gradient Boosting

## 개발

Node.js 24에서 다음 명령을 사용합니다. 개발 서버는 Ctrl+C로 종료합니다.

~~~sh
npm ci
npm run dev
npm test
npm run build
~~~

## 데이터 출처

| 데이터 | 출처와 이용 조건 |
|---|---|
| [붓꽃](https://archive.ics.uci.edu/dataset/53/iris) | R. A. Fisher(1936), UCI Machine Learning Repository, CC BY 4.0 · scikit-learn에 들어 있는 데이터를 사용 |
| [유방암](https://archive.ics.uci.edu/dataset/17/breast+cancer+wisconsin+diagnostic) | Wolberg, Mangasarian, Street, Street(1995), UCI Machine Learning Repository, CC BY 4.0 · scikit-learn에 들어 있는 데이터를 사용 |
| [당뇨병](https://www4.stat.ncsu.edu/~boos/var.select/diabetes.html) | Efron, Hastie, Johnstone, Tibshirani(2004) Least Angle Regression · scikit-learn(BSD 3-Clause)에 들어 있는 데이터를 사용 |
| [반달](https://scikit-learn.org/stable/modules/generated/sklearn.datasets.make_moons.html) | scikit-learn make_moons로 만든 점 |
| [타이타닉](https://hbiostat.org/data/repo/titanic.html) | Data obtained from http://hbiostat.org/data courtesy of the Vanderbilt University Department of Biostatistics. · titanic3의 1,309행에서 8열만 추리고 열 이름을 바꿈 |
| [펭귄](https://allisonhorst.github.io/palmerpenguins/) | Gorman, Williams, Fraser(2014) / palmerpenguins(Horst, Hill, Gorman), CC0 1.0 · 네 열만 추리고 빈칸 있는 2행을 뺌 |

[외부 자료와 라이브러리 이용 조건](public/THIRD_PARTY.txt)

## SVR

`#/svr`에서 커널, C, 허용 오차(epsilon), rbf의 gamma를 바꿉니다. 매번 학습할 행에서 입력과 정답을 표준화하고 예측을 원래 단위로 되돌려 평가합니다. 띠는 예측선 위아래로 허용하는 오차이고 테두리는 서포트 벡터입니다. 학습점이 500개를 넘으면 테두리를 생략합니다. 입력이 여러 열이면 점수는 모든 열로 계산하고 그림은 한 열로 따로 학습합니다.
