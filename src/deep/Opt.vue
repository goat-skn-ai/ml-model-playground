<script setup lang="ts">
import { vPlot } from './measure'
import { computed } from 'vue'
import Chart from './Chart.vue'
import { format as f, minus } from './settings'
import type { Trace } from './train'
const p = defineProps<{ trace: Trace }>()
const scalar = computed(() => p.trace.path[0].length === 1)
const positions = computed(() => p.trace.path.map((v) => v[0]))
const point = (w: number) => [280 + w * 22 - 66, 211 - (w - 3) ** 2 * 1.85]
const curve = Array.from({ length: 201 }, (_, i) => point(i / 10 - 7).join(',')).join(' ')
const off = (w: number) => Math.abs(w - 3) > 10
const last = (t: Trace) => t.path.at(-1)!.map(f).join(' · ')
const reading = computed(() => {
  const { losses: l } = p.trace,
    end = l.at(-1)!,
    w = positions.value
  if (end === 0 && scalar.value)
    return '갱신 ' + l.indexOf(0) + '번 만에 최소점 w = 3에 도착해 손실이 0이 됐습니다.'
  const text =
    '처음 손실은 ' +
    f(l[0]) +
    '입니다. 마지막 손실은 ' +
    (end > 0 && end < 1e-6 ? '0.000001보다 작습니다. ' : f(end) + '입니다. ')
  const low = Math.min(...l),
    at = l.indexOf(low)
  if (!scalar.value && at > 0 && end >= 0.01 && end > low * 1.05)
    return (
      '가장 낮은 손실은 ' +
      at +
      '번째 갱신의 ' +
      f(low) +
      '입니다. 그 뒤 다시 커져 마지막 손실은 ' +
      f(end) +
      '입니다.'
    )
  if (end > l[0]) return text + '처음보다 커졌습니다. 학습률이 너무 클 수 있습니다. 낮춰 보세요.'
  if (scalar.value && l.length === 2)
    return text + '한 번 갱신해 w가 −5에서 ' + f(w[1]) + '로 바뀌었습니다.'
  if (scalar.value && end === l[0]) return text + '−5와 11 사이를 오가며 최소점에 가까워지지 않습니다.'
  const changes = w.filter((v, i) => i && (v - 3) * (w[i - 1] - 3) < 0).length
  const hit = l.findIndex((v) => v < 0.01)
  return (
    text +
    (scalar.value && changes
      ? changes === w.length - 1
        ? '매번 최소점 양쪽을 왕복하며 다가갑니다. '
        : '최소점을 지나쳤습니다. ' + (changes > 1 ? '반대쪽으로 다시 돌아왔습니다. ' : '')
      : '') +
    (hit > 0
      ? '손실이 처음 0.01보다 작아진 때는 ' +
        hit +
        '번째 갱신입니다. ' +
        (!scalar.value || end < 0.01 ? '최소점에 거의 도착했습니다.' : '이후 다시 커졌습니다.')
      : l.every((v, i) => !i || v < l[i - 1])
        ? '아직 가는 중입니다.'
        : '손실이 계속 줄지는 않았습니다.')
  )
})
</script>
<template>
  <p>마지막 {{ scalar ? 'w' : '가중치 3개와 편향' }} · {{ last(trace) }}</p>
  <p class="notice">{{ reading }}</p>
  <div class="pair">
    <template v-if="scalar">
      <figure class="graph">
        <figcaption>포물선 위의 이동 · 가로축 w, 세로축 손실</figcaption>
        <svg v-plot viewBox="0 0 560 260" role="img" aria-label="시작 네모에서 마지막 원까지의 이동">
          <polyline :points="curve" fill="none" stroke="var(--sub)" stroke-width="2" />
          <rect x="97" y="85" width="14" height="14" fill="var(--c0)" />
          <template v-for="(w, i) in positions" :key="i">
            <g v-if="i && !off(w)" :transform="'translate(' + point(w) + ')'">
              <line
                v-if="!off(positions[i - 1])"
                :x2="point(positions[i - 1])[0] - point(w)[0]"
                :y2="point(positions[i - 1])[1] - point(w)[1]"
                stroke="var(--c0)"
                stroke-width="2"
                stroke-dasharray="5 4"
              />
              <circle
                :r="i === positions.length - 1 ? 7 : 3"
                :fill="i === positions.length - 1 ? 'var(--c1)' : 'var(--green)'"
              />
            </g>
          </template>
          <text v-for="v in [-7, -5, 3, 11, 13]" :key="v" :x="point(v)[0]" y="241" text-anchor="middle">
            {{ minus(v) }}
          </text>
        </svg>
        <small
          >네모는 출발점, 작은 점은 중간 위치, 큰 원은 마지막 위치입니다.
          {{ positions.some(off) ? '−7부터 13까지 표시합니다. 그림 밖으로 나갔습니다.' : '' }}</small
        >
      </figure>
      <Chart
        title="갱신에 따른 위치"
        :series="[positions, positions.map(() => 3)]"
        :labels="['w', '최소점 3']"
        :limit="positions.some(off) ? 13 : undefined"
      />
    </template>
    <template v-else
      ><Chart
        v-for="(target, i) in [2, -1, 0.5, 0.3]"
        :key="i"
        :title="i === 3 ? '편향' : '가중치 ' + (i + 1)"
        :series="[trace.path.map((row) => row[i]), trace.path.map(() => target)]"
        :labels="['학습한 값', '데이터를 만든 값 ' + minus(target)]"
    /></template>
  </div>
  <Chart title="손실" log :series="[trace.losses]" :labels="[trace.method]" />
</template>
