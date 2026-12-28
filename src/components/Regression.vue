<script setup lang="ts">
import { computed } from 'vue'
import { data } from '../domain/data'
import { quantity, type Config, type Result } from '../domain/model'
import Figure from './Figure.vue'
import Plot from './Plot.vue'
import Glossary from './Glossary.vue'
const p = defineProps<{ r: Result; c: Config; cv: boolean }>()
const unit = computed(() => data[p.c.dataset].unit)
const worst = computed(() =>
  p.r.pairs!.reduce((a, b) => (Math.abs(a[0] - a[1]) > Math.abs(b[0] - b[1]) ? a : b)),
)
const histogram = computed(() => {
  const residual = p.r.pairs!.map(([a, b]) => a - b)
  const maxError = Math.max(0.01, ...residual.map(Math.abs))
  const base = 10 ** Math.floor(Math.log10(maxError))
  const limit = ([1, 2, 2.5, 5, 10].find((n) => n * base >= maxError) ?? 10) * base
  const bins = Array(10).fill(0)
  for (const v of residual) bins[Math.min(9, Math.max(0, Math.floor(5 + (5 * v) / limit)))]++
  return { bins, limit, max: Math.max(...bins) }
})
</script>
<template>
  <p :class="r.score.rmse! > 1.3 * r.score.mae! ? 'warning' : 'note'">
    {{
      r.score.rmse! > 1.3 * r.score.mae!
        ? 'RMSE가 MAE보다 30% 넘게 큽니다. 크게 틀린 사례를 확인합니다. '
        : ''
    }}가장 크게 틀린 사례의 실제값은 {{ quantity(c.dataset, worst[0]) }}, 예측값은
    {{ quantity(c.dataset, worst[1]) }}입니다.
  </p>
  <p v-if="cv">두 그림은 모든 겹의 검증 예측을 모아 그렸습니다.</p>
  <h3>예측이 실제값과 얼마나 가까울까요?</h3>
  <p>점선 위에서는 예측이 정확합니다. 점선보다 위에 있는 점은 실제보다 크게 예측한 사례입니다.</p>
  <Plot
    :points="r.pairs!"
    diagonal
    :x="'실제값 (' + unit + ')'"
    :y="'예측값 (' + unit + ')'"
    title="실제값과 예측값 · 점 하나가 한 행"
  />
  <details>
    <summary>점과 점선 사이 읽기</summary>
    <Figure title="실제값과 예측값의 차이"
      ><img
        class="concept"
        src="/images/predicted.svg"
        alt="점선에서 위로 떨어진 만큼 실제보다 크게 예측합니다."
    /></Figure>
  </details>
  <h3>어느 방향으로 많이 틀렸을까요?</h3>
  <p>
    <Glossary term="잔차" />는 실제값에서 예측값을 뺀 값입니다. 왼쪽은 크게, 오른쪽은 작게 예측한
    경우입니다. 정확히 맞힌 행은 0부터 시작하는 구간에 들어갑니다.
  </p>
  <Figure :title="'잔차 분포 · ' + unit"
    ><svg class="plot" viewBox="0 0 590 290" role="img" :aria-label="histogram.bins.join(', ') + '행'">
      <g v-for="(n, i) in histogram.bins" :key="i">
        <rect
          :x="55 + i * 48"
          :y="228 - (180 * n) / histogram.max"
          width="46"
          :height="(180 * n) / histogram.max"
          :fill="i < 5 ? 'var(--c1)' : 'var(--c0)'"
        />
        <text text-anchor="middle" :x="78 + i * 48" :y="218 - (180 * n) / histogram.max">{{ n }}</text>
      </g>
      <path d="M55 228H535M294 20V228" stroke="var(--sub)" />
      <text x="12" y="22">행 수</text>
      <text v-for="i in [-1, 0, 1]" :key="i" :x="294 + 240 * i" y="260" text-anchor="middle">
        {{ +(histogram.limit * i).toFixed(2) }}
      </text>
    </svg></Figure
  >
  <details>
    <summary>잔차의 부호 읽기</summary>
    <Figure title="잔차가 음수와 양수인 경우"
      ><img
        class="concept"
        src="/images/residual.svg"
        alt="실제값에서 예측값을 빼서 잔차의 부호를 구합니다."
    /></Figure>
  </details>
</template>
