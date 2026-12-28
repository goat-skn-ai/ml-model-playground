<script setup lang="ts">
import { computed } from 'vue'
import Figure from './Figure.vue'
const p = defineProps<{
  points: number[][]
  line?: number[][]
  x: string
  y: string
  title: string
  tube?: number
  previous?: number[][]
  vectors?: number[][]
  diagonal?: boolean
  step?: boolean
  grid?: number[][]
  selected?: number[]
  neighbors?: number[][]
}>()
function roundRange(low: number, high: number) {
  const raw = (high - low || 1) / 4,
    base = 10 ** Math.floor(Math.log10(raw))
  const step = ([1, 2, 2.5, 5, 10].find((s) => s * base >= raw) ?? 10) * base
  return [Math.floor(low / step) * step, Math.ceil(high / step) * step, step]
}
const bounds = computed(() => {
  if (p.grid) return [-2, 3, -2, 3, 1, 1]
  const rows = [...p.points, ...(p.line ?? []), ...(p.previous ?? [])]
  if (p.tube && p.line) for (const [x, y] of p.line) rows.push([x, y + p.tube], [x, y - p.tube])
  const x = rows.map((r) => r[0]),
    y = rows.map((r) => r[1])
  const low = Math.min(...x, ...y),
    high = Math.max(...x, ...y)
  const [a, b, s] = p.diagonal ? roundRange(low, high) : roundRange(Math.min(...x), Math.max(...x))
  const [c, d, t] = p.diagonal ? [a, b, s] : roundRange(Math.min(...y), Math.max(...y))
  return [a, b, c, d, s, t]
})
const ticks = (j: number) =>
  Array.from(
    { length: 1 + Math.round((bounds.value[j + 1] - bounds.value[j]) / bounds.value[4 + j / 2]) },
    (_, i) => +(bounds.value[j] + i * bounds.value[4 + j / 2]).toPrecision(8),
  )
const tickLabel = (x: number) => x.toLocaleString('ko-KR', { maximumFractionDigits: 8 })
const sx = (n: number) => 94 + (440 * (n - bounds.value[0])) / (bounds.value[1] - bounds.value[0] || 1)
const sy = (n: number) => 320 - (284 * (n - bounds.value[2])) / (bounds.value[3] - bounds.value[2] || 1)
const boundary = computed(() =>
  p.grid
    ?.map((row, i) =>
      row
        .map((v, j) =>
          v
            ? 'M' + (94 + (j - 0.5) * 5.5) + ' ' + (320 - ((i + 0.5) * 284) / 60) + 'h5.55v4.8h-5.55Z'
            : '',
        )
        .join(''),
    )
    .join(''),
)
const linePath = computed(() =>
  p.line
    ?.map(([x, y], i) =>
      i && p.step ? 'H' + sx(x) + 'V' + sy(y) : (i ? 'L' : 'M') + sx(x) + ' ' + sy(y),
    )
    .join(''),
)
const coordinates = (line: number[][], offset = 0) =>
  line.map(([x, y]) => sx(x) + ',' + sy(y + offset)).join(' ')
</script>
<template>
  <Figure :title="title"
    ><svg viewBox="0 0 590 393" role="img" :aria-label="title" class="plot">
      <g v-if="grid">
        <rect x="91" y="33" width="446" height="290" fill="var(--c0)" opacity=".12" />
        <path :d="boundary" fill="var(--c1)" opacity=".25" />
      </g>
      <g v-for="v in ticks(0)" :key="'x' + v">
        <path :d="'M' + sx(v) + ' 36v284'" stroke="var(--line)" />
        <text :x="sx(v)" y="350" text-anchor="middle">{{ tickLabel(v) }}</text>
      </g>
      <g v-for="v in ticks(2)" :key="'y' + v">
        <path :d="'M94 ' + sy(v) + 'h440'" stroke="var(--line)" />
        <text x="84" :y="sy(v) + 6" text-anchor="end">{{ tickLabel(v) }}</text>
      </g>
      <text x="94" y="21">{{ y }}</text>
      <text x="314" y="382" text-anchor="middle">{{ x }}</text>
      <path
        v-if="diagonal"
        d="M94 320L534 36"
        stroke="var(--c1)"
        stroke-width="2"
        stroke-dasharray="6 4"
      />
      <polygon
        v-if="line && tube"
        :points="coordinates(line, tube) + ' ' + coordinates([...line].reverse(), -tube)"
        fill="var(--c1)"
        opacity=".2"
      />
      <polyline
        v-if="previous"
        :points="coordinates(previous)"
        fill="none"
        stroke="var(--c0)"
        stroke-width="4"
        stroke-dasharray="9 6"
      />
      <path v-if="line" :d="linePath" fill="none" stroke="var(--c1)" stroke-width="3" />
      <g :opacity="points.length > 500 ? 0.45 : 0.8">
        <template v-for="([a, b, label], i) in points" :key="i">
          <path v-if="label === 1" :d="'M' + sx(a) + ' ' + (sy(b) - 4) + 'l4 7h-8Z'" fill="var(--c1)" />
          <circle v-else :cx="sx(a)" :cy="sy(b)" :r="points.length > 500 ? 2.5 : 4" fill="var(--c0)" />
        </template>
      </g>
      <circle
        v-for="([x, y], i) in vectors"
        :key="'v' + i"
        :cx="sx(x)"
        :cy="sy(y)"
        r="5.3"
        stroke="var(--ink)"
        stroke-width="1.5"
        fill="none"
      />
      <circle
        v-for="n in neighbors"
        :key="n[0]"
        :cx="sx(n[3])"
        :cy="sy(n[4])"
        r="7"
        stroke="var(--ink)"
        fill="none"
        stroke-width="1.5"
      />
      <path
        v-if="selected"
        :d="'M' + sx(selected[0]) + ' ' + sy(selected[1]) + 'm-10 0h20m-10 -10v20'"
        stroke="var(--ink)"
        stroke-width="4"
      /></svg
  ></Figure>
</template>
