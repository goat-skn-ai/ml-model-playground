<script setup lang="ts">
import { batchNorm, normalizeRows, transpose } from './math'
import Chart from './Chart.vue'
const a = [
    [1, 10, 100],
    [2, 20, 110],
    [3, 30, 120],
    [4, 40, 130],
  ],
  b = [
    [1, 2, 3, 4],
    [10, 20, 30, 40],
    [-3, -1, 1, 3],
  ]
const state = { mean: [0, 0, 0], variance: [1, 1, 1] }
const trained = batchNorm(a, state),
  evaluated = batchNorm(a, state, false)
const tables = [a, trained, evaluated, b, normalizeRows(b)]
const losses = [1, 0.8, 0.7, 0.7, 0.7, 0.65, 0.65, 0.65],
  step = Array.from({ length: 10 }, (_, i) => 0.1 * 0.5 ** Math.floor(i / 3))
let best = Infinity,
  wait = 0,
  lr = 0.1
const plateau = losses.map((v) => {
  const used = lr
  if (v < best) {
    best = v
    wait = 0
  } else if (++wait > 1) {
    lr /= 2
    wait = 0
  }
  return used
})
</script>
<template>
  <details>
    <summary>더 알아보기 · 정규화, 학습률 조절과 조기 종료</summary>
    <template v-for="(rows, k) in tables" :key="k">
      <h3 v-if="k === 0">배치 정규화(BatchNorm)</h3>
      <p v-if="k === 0">
        한 배치에서 같은 특성끼리, 즉 열마다 평균을 빼고 표준편차로 나눕니다. 색칠한 열의 네 값은 한
        묶음입니다. 분모가 0이 되지 않도록 분산에 0.00001을 더한 뒤 제곱근을 구합니다.
      </p>
      <h3 v-if="k === 3">층 정규화(LayerNorm)</h3>
      <p v-if="k === 3">
        한 사례 안에서 특성끼리, 즉 행마다 계산합니다. 색칠한 행이 한 묶음입니다. 같은 간격으로 늘어나는
        세 행은 정규화한 값도 네 자리까지 같습니다.
      </p>
      <table class="norm">
        <caption>
          {{
            ['입력', '학습 모드', '평가 모드', '입력', '출력'][k]
          }}
        </caption>
        <tbody>
          <tr v-for="(row, i) in rows" :key="i">
            <td v-for="(v, j) in row" :class="{ 'data-highlight': k < 3 ? j === 0 : i === 0 }" :key="j">
              {{ k === 0 || k === 3 ? v : v.toFixed(4) }}
            </td>
          </tr>
        </tbody>
      </table>
      <p v-if="k === 2">
        이동 평균은 0에서 출발해 현재 평균을 10%만 반영합니다. 한 번 통과한 뒤에는
        {{ state.mean.join(', ') }}입니다. 이동 분산은 1에서 시작하고 사례 수에서 1을 뺀 값으로 나눈
        분산을 10% 반영합니다. 평가할 때는 이 이동 통계를 사용하므로 열 평균이 0이 되지 않고
        {{
          transpose(evaluated)
            .map((r) => (r.reduce((s, v) => s + v) / r.length).toFixed(4))
            .join(', ')
        }}가 됩니다.
      </p>
    </template>
    <h3>학습률을 바꾸는 스케줄러</h3>
    <p>위 체험에서는 학습률을 고정합니다. 아래 두 방법은 적용하지 않았습니다.</p>
    <Chart
      title="StepLR · 3에폭마다 절반"
      axis="에폭"
      :start="1"
      stepped
      :series="[step]"
      :labels="['학습률']"
    />
    <p>{{ step.join(' → ') }}</p>
    <p>
      ReduceLROnPlateau는 검증 손실이 줄지 않아도 한 번은 기다립니다. 두 번 연속 줄지 않으면 다음
      에폭부터 학습률을 절반으로 줄입니다.
    </p>
    <div class="pair">
      <Chart
        title="검증 손실"
        axis="에폭"
        :start="1"
        :series="[losses]"
        :labels="[losses.join(' → ')]"
      /><Chart
        title="학습률"
        axis="에폭"
        :start="1"
        stepped
        :series="[plateau]"
        :labels="[plateau.join(' → ')]"
      />
    </div>
    <p>9번째 에폭에는 {{ lr }}를 씁니다.</p>
    <h3>조기 종료와 가중치 규제</h3>
    <p>
      조기 종료는 검증 손실이 더 줄지 않는 상태가 정해 둔 횟수만큼 이어지면 학습을 멈춥니다. 손실이 가장
      낮을 때 모델을 복사해 두었다가 되돌립니다.
    </p>
    <p>
      여기서 쓰는 Adam은 기울기에 weight decay와 현재 가중치를 곱한 값을 더합니다. 편향에도 적용합니다.
      너무 크게 잡으면 학습 사례도 잘 맞히지 못할 수 있습니다.
    </p>
  </details>
</template>
