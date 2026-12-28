<script setup lang="ts">
import { computed, ref, onMounted, onUnmounted } from 'vue'
import { foldAxis } from '../domain/plots'
import { type Config, type Result, fmt } from '../domain/model'
import { data } from '../domain/data'
import { metrics } from '../domain/interpret'
import Figure from './Figure.vue'
import Glossary from './Glossary.vue'
const props = defineProps<{ c: Config; r: Result }>()
const reg = computed(() => props.r.score.r2 !== undefined)
const measures = computed(() =>
  metrics(props.c, props.r, true).filter((m) => !reg.value || m.k === 'r2' || m.k === 'rmse'),
)
function bars(k: 'r2' | 'rmse') {
  const values = props.r.folds.map((f) => f.score[k]!)
  const min = Math.min(0, ...values),
    max = Math.max(0, ...values)
  const x = (v: number) => 85 + (350 * (v - min)) / (max - min || 1)
  return values.map((v) => ({ v, x: Math.min(x(v), x(0)), w: Math.abs(x(v) - x(0)), zero: x(0) }))
}
const axis = computed(() => foldAxis(props.r.folds.map((f) => f.score.accuracy)))
const chart = ref<HTMLElement>()
const width = ref(600)
const column = computed(() => (width.value - 54) / props.r.folds.length)
const vertical = computed(() => column.value < 60)
const margin = computed(() => (vertical.value ? 76 : 36))
const y = (v: number) =>
  margin.value + (195 * (axis.value.high - v)) / (axis.value.high - axis.value.low)
const belowMean = (v: number) => v < props.r.score.accuracy
function labelTransform(v: number) {
  const offset = belowMean(v) ? (vertical.value ? 12 : 24) : -12
  return 'translate(0 ' + (y(v) + offset) + ')' + (vertical.value ? ' rotate(-90)' : '')
}
// 아래로 내려간 점수와 겹 번호 사이에도 여백을 둔다.
const foldLabelY = computed(() =>
  Math.max(
    margin.value + 225,
    ...props.r.folds
      .filter((f) => belowMean(f.score.accuracy))
      .map((f) => y(f.score.accuracy) + (vertical.value ? 88 : 48)),
  ),
)
const observer = new ResizeObserver(([box]) => {
  const scale = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16
  width.value = Math.max(288, Math.min(704, box.contentRect.width / scale))
})
onMounted(() => {
  if (chart.value) observer.observe(chart.value)
})
onUnmounted(() => observer.disconnect())
</script>
<template>
  <h3>겹마다 점수가 얼마나 달랐을까요?</h3>
  <template v-if="reg"
    ><p>세로선은 0입니다. 왼쪽으로 뻗은 막대는 음수입니다.</p>
    <Figure
      v-for="k in ['r2', 'rmse'] as const"
      :key="k"
      :title="
        '겹별 ' +
        (k === 'r2' ? 'R²' : 'RMSE') +
        ' · 평균 ' +
        fmt(r.score[k]!) +
        ' · 표준편차 ' +
        fmt(r.sd[k]!)
      "
      ><svg
        class="plot"
        :viewBox="'0 0 590 ' + r.folds.length * 38"
        role="img"
        :aria-label="k + ' 겹별 점수'"
      >
        <g v-for="(bar, i) in bars(k)" :key="i" :transform="'translate(0 ' + i * 38 + ')'">
          <text x="12" y="25">{{ i + 1 }}겹</text>
          <rect
            :x="bar.x"
            y="9"
            :width="bar.w"
            height="20"
            :fill="bar.v < 0 ? 'var(--c1)' : 'var(--c0)'"
          />
          <path :d="'M' + bar.zero + ' 0v38'" stroke="var(--ink)" />
          <text x="574" y="25" text-anchor="end">{{ fmt(bar.v) }}</text>
        </g>
      </svg></Figure
    ></template
  >
  <template v-else
    ><p>
      검증 정확도의 평균은 <b>{{ fmt(r.score.accuracy) }}</b>, <Glossary term="표준편차" />는
      <b>{{ fmt(r.sd.accuracy) }}</b>입니다. 점선은 평균입니다.
    </p>
    <div ref="chart">
      <Figure title="겹별 검증 정확도">
        <svg
          class="fold-plot"
          :viewBox="'0 0 ' + width + ' ' + (foldLabelY + 14)"
          role="img"
          :aria-label="r.folds.map((f, i) => i + 1 + '겹 ' + fmt(f.score.accuracy)).join(', ')"
        >
          <g v-for="n in axis.ticks" :key="n">
            <path :d="'M50 ' + y(n) + 'H' + (width - 4)" stroke="var(--line)" />
            <text x="43" :y="y(n) + 5" text-anchor="end">{{ n.toFixed(2) }}</text>
          </g>
          <path
            :d="'M50 ' + y(r.score.accuracy) + 'H' + (width - 4)"
            stroke="var(--c1)"
            stroke-dasharray="6 4"
            stroke-width="2"
          />
          <text v-if="column < 40" x="43" :y="foldLabelY" text-anchor="end">겹</text>
          <g
            v-for="(f, i) in r.folds"
            :key="i"
            :transform="'translate(' + (50 + (i + 0.5) * column) + ' 0)'"
          >
            <circle r="5" :cy="y(f.score.accuracy)" fill="var(--c0)" />
            <text
              :transform="labelTransform(f.score.accuracy)"
              :text-anchor="vertical ? (belowMean(f.score.accuracy) ? 'end' : 'start') : 'middle'"
              :dy="vertical ? 5 : 0"
              stroke="var(--bg)"
              stroke-width="4"
              paint-order="stroke"
              class="point-value"
            >
              {{ fmt(f.score.accuracy) }}
            </text>
            <text :y="foldLabelY" text-anchor="middle">{{ i + 1 }}{{ column < 40 ? '' : '겹' }}</text>
          </g>
        </svg>
      </Figure>
    </div>
    <p v-if="axis.low > 0" class="note">
      겹별 차이를 보기 쉽도록 세로축을 0이 아닌 {{ axis.low.toFixed(2) }}부터 표시했습니다.
    </p>
  </template>
  <div tabindex="0" class="scroll">
    <table class="fold-table">
      <caption>
        {{
          reg ? '겹별 검증 점수' : '검증 점수와 정답 분포 · 종류별 행 수'
        }}
      </caption>
      <thead>
        <tr>
          <th>겹</th>
          <th>학습 행</th>
          <th v-for="m in measures" :key="m.k">{{ m.name }}</th>
          <th v-for="label in data[c.dataset].labels" :key="label">{{ label }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(fold, i) in r.folds" :key="i">
          <th>{{ i + 1 }}</th>
          <td data-label="학습 행">{{ fold.train }}</td>
          <td :data-label="m.name" v-for="m in measures" :key="m.k">
            {{ fold.score[m.k] == null ? '계산 불가' : fmt(fold.score[m.k]!) }}
          </td>
          <td :data-label="data[c.dataset].labels[j]" v-for="(n, j) in fold.counts" :key="j">{{ n }}</td>
        </tr>
        <tr v-for="stat in ['score', 'sd'] as const" :key="stat">
          <th colspan="2">{{ stat === 'score' ? '평균' : '표준편차' }}</th>
          <td :data-label="m.name" v-for="m in measures" :key="m.k">{{ fmt(r[stat][m.k]!) }}</td>
          <td v-if="!reg" :colspan="data[c.dataset].labels.length"></td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
