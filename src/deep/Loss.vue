<script setup lang="ts">
import { minus } from './settings'
import { computed } from 'vue'
import { options, range } from './options'
import { averages, costs, softmax } from './functions'
import Chart from './Chart.vue'
import Slide from './Slide.vue'
import Lesson from './Lesson.vue'
const xs = range(-5, 5, 0.1),
  ds = [0.5, 1, 2, 5, 10],
  names = ['MSE', 'MAE', 'Huber']
const { c, link, reset } = options(
  { mode: 0, y: 1, p: 0.7, a: 2, b: 1, d: 0.1, target: 0, out: 0, delta: 1, e: 1 },
  {
    mode: [0, 1, 2],
    y: [0, 1],
    p: range(0.01, 0.99, 0.01),
    a: xs,
    b: xs,
    d: xs,
    target: [0, 1, 2],
    out: [0, 1],
    delta: ds,
    e: xs,
  },
)
const z = computed(() => [c.a, c.b, c.d]),
  prob = computed(() => (c.mode ? softmax(z.value)[c.target] : c.y ? c.p : 1 - c.p))
const means = computed(() => [4, 6].map((n) => averages(n, c.delta)))
const curve = computed(() =>
  c.mode === 2
    ? names.map((_, i) => xs.map((x) => costs(x, c.delta)[i]))
    : [range(0, 1000).map((i) => -Math.log(Math.max(0.00001, c.mode || c.y ? i / 1000 : 1 - i / 1000)))],
)
const source = computed(
  () =>
    `import torch
from torch import nn
` +
    [
      `p = torch.tensor(${c.p}, dtype=torch.float64)
y_true = torch.tensor(${c.y}.0, dtype=torch.float64)
print(nn.BCELoss()(p, y_true).item())`,
      `z = torch.tensor([${JSON.stringify(z.value)}], dtype=torch.float64)
target = torch.tensor([${c.target}])
print(z.softmax(1).tolist(), nn.CrossEntropyLoss()(z, target).item())`,
      `y_true = torch.tensor([3., -0.5, 2., 7., 50.5, 60.], dtype=torch.float64)
y_pred = torch.tensor([2.5, 0., 2.1, 7.8, 15., 7.7], dtype=torch.float64)
e = torch.tensor(${c.e.toFixed(1)}, dtype=torch.float64)
n = ${c.out ? 6 : 4}
for fn in (nn.MSELoss(), nn.L1Loss(), nn.HuberLoss(delta=${c.delta})):
    print(fn, fn(e, torch.zeros_like(e)).item())
    for count in (4, 6):
        print(count, fn(y_pred[:count], y_true[:count]).item(), '선택' if count == n else '')`,
    ][c.mode],
)
</script>
<template>
  <Lesson :source="source" :link="link" :flow="['예측과 정답', '각각의 손실', '평균']" @reset="reset">
    <template #intro
      ><p>
        손실함수는 예측과 정답이 얼마나 다른지 숫자로 나타냅니다. 분류에서는 정답에 준 확률을, 숫자
        예측에서는 예측값에서 정답을 뺀 오차를 봅니다.
      </p>
      <p>
        다른 값과 동떨어진 이상치가 들어오면 어떻게 될까요? 같은 손실의 평균이 얼마나 달라지는지
        살펴보세요.
      </p></template
    >
    <template #controls
      ><label
        >예측할 값<select v-model.number="c.mode">
          <option
            v-for="(s, i) in ['둘 중 하나 · BCE', '여러 개 중 하나 · 교차 엔트로피', '숫자 예측']"
            :value="i"
          >
            {{ s }}
          </option>
        </select></label
      >
      <template v-if="!c.mode"
        ><label
          >정답<select v-model.number="c.y">
            <option>0</option>
            <option>1</option>
          </select></label
        ><Slide v-model="c.p" label="모델이 1에 준 확률 p" :min="0.01" :max="0.99" :step="0.01"
      /></template>
      <template v-else-if="c.mode === 1"
        ><label
          >정답 번호<select v-model.number="c.target">
            <option v-for="i in [0, 1, 2]">{{ i }}</option>
          </select></label
        ><Slide
          v-for="(k, i) in ['a', 'b', 'd'] as const"
          :label="'점수 ' + i"
          :min="-5"
          :max="5"
          v-model="c[k]"
      /></template>
      <template v-else
        ><label
          ><input type="checkbox" v-model="c.out" :true-value="1" :false-value="0" /> 이상치 두 개
          넣기</label
        ><label
          >Huber 경곗값 δ<select v-model.number="c.delta">
            <option v-for="v in ds">{{ v }}</option>
          </select></label
        ><Slide label="한 건의 오차 e" v-model="c.e" :min="-5" :max="5" /></template
    ></template>
    <template v-if="c.mode !== 2"
      ><p v-if="c.mode">
        Softmax 확률 ·
        {{
          softmax(z)
            .map((v) => v.toFixed(6))
            .join(' · ')
        }}
      </p>
      <p class="notice">
        정답 {{ c.mode ? c.target : c.y }}에 준 확률은 {{ c.mode ? '' : c.y ? 'p = ' : '1 − p = ' }}
        {{ prob.toFixed(6) }}입니다. 손실 = −log({{ prob.toFixed(6) }}) ≈
        {{ (-Math.log(prob)).toFixed(4) }}. 정답에 준 확률이 작을수록 손실이 커집니다.
      </p>
      <Chart
        title="확률에 따른 손실"
        :series="curve"
        :step="0.001"
        :mark="(c.mode ? prob : c.p) * 1000"
        :mark-value="-Math.log(prob)"
        :axis="c.mode ? '정답에 준 확률' : '1에 준 확률 p'"
        :labels="['원은 현재 위치']"
      /><small
        >정답에 준 확률이 0에 가까워지면 손실이 계속 커집니다. 그림은 확률 0.00001에서 끊었습니다.</small
      ></template
    >
    <template v-else
      ><p class="notice">
        지금 선택한 {{ c.out ? 6 : 4 }}건의 평균 제곱 오차(MSE)는 {{ means[c.out][0].toFixed(4) }}입니다.
        이상치를 넣기 전과 뒤를 같은 행에서 비교하세요. 계산식이 달라 세 숫자의 크기로 어느 손실이 좋은지
        정할 수 없습니다.
      </p>
      <table>
        <thead>
          <tr>
            <th>손실</th>
            <th v-for="(s, i) in ['처음 4건', '추가 후 6건']">{{ s }}{{ i === c.out ? ' ✓' : '' }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(name, i) in names">
            <th>{{ name }}</th>
            <td v-for="(m, j) in means" :class="{ 'data-highlight': j === c.out }">
              {{ m[i].toFixed(4) }}
            </td>
          </tr>
        </tbody>
      </table>
      <p>
        오차 {{ minus(c.e) }} 한 건에서 제곱, 절댓값, Huber 순으로
        {{
          costs(c.e, c.delta)
            .map((v) => v.toFixed(4))
            .join(' · ')
        }}입니다. 평균 절대 오차(MAE)는 절댓값의 평균입니다.
      </p>
      <p>Huber는 |e| ≤ δ이면 e² ÷ 2, 그 밖에서는 δ × (|e| − δ ÷ 2)를 씁니다.</p>
      <Chart
        title="한 건의 오차에 따른 손실"
        :series="curve"
        :labels="names"
        :start="-5"
        :step="0.1"
        :mark="xs.indexOf(c.e)"
        all-marks
        axis="오차 e"
    /></template>
    <template #more
      ><h3>수업 노트북에 저장된 실행 결과</h3>
      <p>
        학습 정답 700개에 이상치 35개를 넣고 손실함수만 바꿔 학습했습니다. 표준화한 정답으로 잰 테스트
        MSE는 MSE로 학습하면 0.0968, MAE는 0.0575, Huber는 0.0602였습니다.
      </p>
      <table>
        <thead>
          <tr>
            <th>후보를 고른 방법</th>
            <th>후보 수</th>
            <th>넣은 35개 중 찾은 수</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th>IQR · 가운데 50%의 폭 기준</th>
            <td>41</td>
            <td>34</td>
          </tr>
          <tr>
            <th>Z-Score · 평균에서 3표준편차 초과</th>
            <td>24</td>
            <td>24</td>
          </tr>
          <tr>
            <th>IsolationForest · 무작위로 나눠 빨리 고립되는 값</th>
            <td>35</td>
            <td>28</td>
          </tr>
        </tbody>
      </table>
      <p>드문 정상 사례일 수 있어 후보를 오류라고 단정할 수 없습니다.</p></template
    >
  </Lesson>
</template>
