# 머신러닝 모델 체험

[체험 페이지 열기](https://goat-skn-ai.github.io/ml-model-playground/)

데이터와 모델 설정을 바꾸며 예측 결과와 평가 점수를 비교합니다. 처음 열 때 파이썬 실행 환경을 내려받느라 시간이 걸릴 수 있습니다. 학습과 계산은 모두 내 브라우저 안에서 이루어집니다.

- 분류 · 결정트리 분류, KNN 분류, 로지스틱 회귀, SVC, Voting, Bagging
- 회귀 · KNN 회귀, 선형 회귀, 다항 회귀, 결정트리 회귀, SVR
- 분류와 회귀 · Random Forest, Gradient Boosting

## 딥러닝 체험

01 퍼셉트론·XOR부터 13 FashionMNIST까지 값을 바꾸며 결과를 확인합니다. 04 출력층, 06 미분·기울기, 07 오차역전파, 08 최적화 함수, 09 정규화·과적합, 10 저장·복원, 13 FashionMNIST에서는 직접 학습하고 이전 결과와 비교할 수 있습니다. 01은 NumPy, 나머지 체험은 PyTorch 코드를 제공합니다. 14 CIFAR-10, 15 전이학습, 16 YOLO 탐지는 수업 노트북에 저장된 결과를 읽는 예시입니다. 16에서는 상자를 옮겨 IoU와 NMS를 직접 계산합니다. 15·16의 사진과 가중치는 포함하지 않습니다.

## 개발

Node.js 24에서 다음 명령을 사용합니다. 개발 서버는 Ctrl+C로 종료합니다.

~~~sh
npm ci
npm run dev
npm test
npm run build
~~~

## 데이터 출처

12에서는 합성곱과 최대 풀링을 계산합니다. 13은 [Fashion-MNIST, Zalando SE](https://github.com/zalandoresearch/fashion-mnist)의 이미지 2,000장과 정답을 단원을 열 때만 받습니다. [MIT 이용 조건 전문](public/images/deep/fashion/LICENSE.txt)을 함께 제공합니다. 원본 gzip 파일 네 개가 담긴 폴더를 인수로 주면 `python tests/cnn_reference.py <폴더>`로 압축 데이터와 12·13의 PyTorch 기준값을 다시 만듭니다. Python 환경에 torch, NumPy, scikit-learn이 필요합니다.

04 분류는 아래 유방암과 붓꽃 데이터를 학습용과 테스트용으로 나눠 표준화합니다. 04·06과 08·10 회귀 예시는 시드 42로 직접 만든 점을 각각 100개와 200개, 반달 분류는 scikit-learn의 [make_moons](https://scikit-learn.org/stable/modules/generated/sklearn.datasets.make_moons.html)로 만든 점 600개를 씁니다. 데이터와 비교 기준은 `tests/torch_reference.py`로 다시 만들 수 있습니다. CIFAR-10 예시는 직접 그린 그림과 실행 통계만 제공합니다.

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

## 부스팅 예시

XGBoost, LightGBM, CatBoost는 손계산과 저장된 결과로 살펴봅니다. Adult Income과 California Housing은 결과 수치만 제공합니다.

Aeberhard, S. & Forina, M. (1992). Wine. UCI Machine Learning Repository. https://doi.org/10.24432/C5PC7J · CC BY 4.0 · scikit-learn에서 10행의 두 입력 열과 정답을 발췌했습니다.
