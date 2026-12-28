<script setup lang="ts">
import { power, format, minus } from './settings'
import { computed } from 'vue'
import { indices } from './sample'
import { measure } from './measure'
const { plot, width, font } = measure()
const height = computed(() => Math.min(420, Math.max(245, width.value * 0.52)))
const bottom = computed(() => height.value - font.value * 3.8)
const left = computed(() =>
  Math.ceil(
    Math.max(...ticks.value.map((v) => tick(v).length), 2, String(p.start ?? 0).length * 0.55) *
      font.value *
      0.66 +
      12,
  ),
)
const right = computed(() => width.value - font.value * 2)

const p = defineProps<{
  title: string
  series: number[][]
  labels: string[]
  log?: boolean
  stepped?: boolean
  start?: number
  before?: number
  beforeValue?: number
  mark?: number
  markValue?: number
  axis?: string
  limit?: number
  step?: number
  allMarks?: boolean
  gradient?: boolean
  gap?: number
}>()
const colors = ['var(--c0)', 'var(--c1)', 'var(--green)', '#9b70ce', '#bb537e']
const dash = ['', '9 4', '2 4', '10 4 2 4', '16 4 5 4']
const scale = (v: number) => (p.log ? Math.log10(Math.max(p.gradient ? 1e-22 : 1e-8, v)) : v)
function interval(span: number, parts = 4) {
  const rough = span / parts
  const unit = 10 ** Math.floor(Math.log10(rough))
  return ([1, 2, 5, 10].find((v) => v * unit >= rough) ?? 10) * unit
}
const ticks = computed(() => {
  const vals = p.series.flat().filter(Number.isFinite).map(scale)
  const min = p.limit ? -p.limit : p.log ? Math.floor(Math.min(...vals)) : Math.min(0, ...vals)
  const max = p.limit ? p.limit : p.log ? Math.ceil(Math.max(...vals)) : Math.max(0, ...vals)
  const step = p.log ? Math.max(1, interval(max - min || 1, 5)) : interval(max - min || 1)
  const lo = p.log ? min : Math.floor(min / step) * step
  const count = Math.max(1, Math.ceil((max - lo) / step))
  return Array.from({ length: count + 1 }, (_, i) => +(lo + i * step).toPrecision(12))
})
const count = computed(() => Math.max(...p.series.map((s) => s.length)))
const xTicks = computed(() => {
  const first = p.start ?? 0,
    spacing = p.step ?? 1,
    last = first + (count.value - 1) * spacing
  const step = Math.max(
    spacing,
    interval(last - first || 1, Math.max(2, Math.floor((right.value - left.value) / (font.value * 4)))),
  )
  const list = [first]
  for (let i = Math.ceil(first / step); i * step < last; i++) {
    const v = +(i * step).toPrecision(10)
    if (v - first >= step * 0.65 && last - v >= step * 0.65) list.push(v)
  }
  if (last > first) list.push(+last.toPrecision(10))
  return list
})
const x = (i: number) => left.value + (i * (right.value - left.value)) / Math.max(1, count.value - 1)
function y(v: number) {
  const a = ticks.value[0],
    b = ticks.value.at(-1)!
  return bottom.value - ((bottom.value - font.value) * (v - a)) / (b - a)
}
const valid = (v: number) => Number.isFinite(v) && (!p.limit || Math.abs(v) <= p.limit)
function path(s: number[]) {
  return indices(s, width.value)
    .map((i) => {
      const v = s[i]
      if (!valid(v) || i === p.gap) return ''
      const link = i && i - 1 !== p.gap && valid(s[i - 1])
      const py = y(scale(v))
      return link && p.stepped ? 'H' + x(i) + 'V' + py : (link ? 'L' : 'M') + x(i) + ' ' + py
    })
    .join(' ')
}
function tick(v: number) {
  if (p.log) return power(v)
  return Math.abs(v) >= 1e6 ? format(v) : minus(v)
}
</script>
<template>
  <figure class="graph">
    <figcaption>{{ title }}{{ log ? ' · 로그 눈금' : '' }}</figcaption>
    <svg
      ref="plot"
      :viewBox="[0, 0, width, height].join(' ')"
      style="font-size: 0.875rem"
      role="img"
      :aria-label="title"
    >
      <g v-for="t in ticks" :key="t" :transform="'translate(0,' + y(t) + ')'">
        <path :d="'M' + left + ' 0H' + right" stroke="var(--line)" />
        <text :x="left - 9" y="5" text-anchor="end">{{ tick(t) }}</text>
      </g>
      <g v-for="(s, i) in series" :key="i" :stroke="colors[i]" fill="none">
        <path :d="path(s)" stroke-width="3" :stroke-dasharray="dash[i]" />
        <circle v-if="valid(s[0])" :cx="x(0)" :cy="y(scale(s[0]))" r="3" :fill="colors[i]" />
        <rect
          v-if="before !== undefined"
          :x="x(before) - 6"
          :y="y(beforeValue!) - 6"
          width="12"
          height="12"
          fill="var(--c1)"
        />
        <circle
          v-if="mark !== undefined && mark !== gap && (allMarks || i === series.length - 1)"
          :cx="x(mark)"
          :cy="y(scale(markValue ?? s[mark]))"
          r="6"
          fill="var(--bg)"
          stroke-width="3"
        />
        <circle
          v-if="valid(s.at(-1)!)"
          :cx="x(s.length - 1)"
          :cy="y(scale(s.at(-1)!))"
          r="3"
          :fill="colors[i]"
        />
      </g>
      <g
        v-for="t in xTicks"
        :key="t"
        :transform="'translate(' + x((t - (start ?? 0)) / (step ?? 1)) + ',' + bottom + ')'"
      >
        <path d="M0 0V6" stroke="var(--sub)" />
        <text :y="font * 1.65" text-anchor="middle">{{ minus(t) }}</text>
      </g>
      <text :x="(left + right) / 2" :y="height - 6" text-anchor="middle">{{ axis || '갱신 횟수' }}</text>
    </svg>
    <div class="legend">
      <span v-for="(l, i) in labels" :key="l"
        ><svg width="40" height="12">
          <path d="M0 6H40" :stroke="colors[i]" :stroke-dasharray="dash[i]" stroke-width="3" />
        </svg>
        {{ l }}</span
      >
    </div>
    <small v-if="log"
      >로그 눈금에서 같은 간격은 같은 배수의 변화를 뜻합니다.
      <span v-if="!gradient">0을 포함해 10⁻⁸보다 작은 손실은 10⁻⁸에 표시합니다.</span></small
    >
  </figure>
</template>
