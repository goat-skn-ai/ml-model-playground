<script setup lang="ts">
import { computed } from 'vue'
import Figure from './Figure.vue'
import { data } from '../domain/data'
import type { Config, Learned } from '../domain/model'
const p = defineProps<{ t: Learned; c: Config; cv: boolean }>()
const ds = computed(() => data[p.c.dataset])
const position = (v: number, [lo, hi]: number[]) => (450 * (v - lo)) / (hi - lo)
const x = (v: number) => 70 + position(v, p.t.bounds![0])
const y = (v: number) => 472 - position(v, p.t.bounds![1])
const ticks = (i: number) => rawTicks(p.t.bounds![i])
import { rawTicks, axisName } from '../domain/plots'
const area = computed(() =>
  ds.value.labels.map((_, label) =>
    p.t
      .grid!.map((row, i) =>
        row
          .map((v, j) =>
            v === label
              ? 'M' + (67.2 + j * 5.625) + ' ' + (469.2 - i * 5.625) + 'h5.65v5.65h-5.65Z'
              : '',
          )
          .join(''),
      )
      .join(''),
  ),
)
// -1과 +1을 지나는 격자 모서리에서 선형 보간한다.
const margins = computed(() => {
  const z = p.t.margins!,
    paths = []
  for (const level of [-1, 1])
    for (let i = 0; i < 80; i++)
      for (let j = 0; j < 80; j++) {
        const a = [
          [j, i, z[i][j]],
          [j + 1, i, z[i][j + 1]],
          [j + 1, i + 1, z[i + 1][j + 1]],
          [j, i + 1, z[i + 1][j]],
        ]
        const pts = []
        for (let k = 0; k < 4; k++) {
          const [u, v, s] = a[k],
            [m, n, t] = a[(k + 1) % 4]
          if (s < level === t < level) continue
          const f = (level - s) / (t - s)
          pts.push(70 + 5.625 * (u + (m - u) * f) + ',' + (472 - 5.625 * (v + (n - v) * f)))
        }
        for (let j = 0; j + 1 < pts.length; j += 2) paths.push('M' + pts[j] + 'L' + pts[j + 1])
      }
  return paths.join('')
})
</script>
<template>
  <h3>어떤 점이 경계를 정할까요?</h3>
  <p>
    표준화한 값으로 학습하고 그림에는 원래 값을 표시합니다. 경계를 정하는 데 쓰인 학습점을 서포트
    벡터라고 합니다.
    {{ cv ? '테스트를 뺀 80%로 다시 학습한 ' : '' }}전체 열 모델의 서포트 벡터는
    {{ t.support!.reduce((a, b) => a + b, 0) }}개입니다.
  </p>
  <p>{{ ds.labels.map((s, i) => s + ' ' + t.support![i] + '개').join(' · ') }}</p>
  <p v-if="t.features.length > 2" class="note">
    그림은 표준화한 첫 두 열로 다시 학습했습니다. 위의 점수와 서포트 벡터 수는 모든 열로 계산했습니다.
  </p>
  <p>
    배경색이 바뀌는 경계 양쪽에서 결정 점수가 −1과 1인 선 사이가 마진입니다. 테두리가 있는 점은 그림 속
    모델의 서포트 벡터입니다. {{ ds.labels.length > 2 ? '마진은 첫 두 품종 사이만 표시합니다.' : '' }}
  </p>
  <Figure title="결정 경계와 마진 · 원래 단위">
    <svg
      class="plot"
      viewBox="0 0 590 530"
      role="img"
      aria-label="배경색은 예측한 종류, 두 실선은 마진의 양 끝"
    >
      <path v-for="(d, i) in area" :key="i" :d="d" :fill="'var(--c' + i + ')'" opacity=".18" />
      <path :d="margins" fill="none" stroke="var(--ink)" stroke-width="1.7" />
      <g
        v-for="([a, b, l], i) in t.points"
        :key="i"
        :transform="'translate(' + x(a) + ' ' + y(b) + ')'"
        :fill="'var(--c' + l + ')'"
      >
        <circle v-if="l === 0" r="3" />
        <path v-else-if="l === 1" d="M0 -4L4 3H-4Z" />
        <rect v-else x="-3" y="-3" width="6" height="6" />
      </g>
      <circle
        v-for="([a, b], i) in t.vectors"
        :key="i"
        :cx="x(a)"
        :cy="y(b)"
        r="5"
        fill="none"
        stroke="var(--ink)"
        opacity=".65"
      />
      <text v-for="v in ticks(1)" :key="'y' + v" x="61" :y="y(v) + 6" text-anchor="end">{{ v }}</text>
      <text v-for="v in ticks(0)" :key="'x' + v" :x="x(v)" y="505" text-anchor="middle">{{ v }}</text>
    </svg></Figure
  >
  <p class="note">
    가로 · {{ axisName(c.dataset, t.features[0]) }} / 세로 · {{ axisName(c.dataset, t.features[1])
    }}<br />{{ ds.labels.map((s, i) => ['원', '삼각형', '네모'][i] + ' · ' + s).join(' / ') }}
  </p>
</template>
